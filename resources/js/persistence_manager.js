
import { setNodeCounter } from './node_manager.js';
import { DEFAULT_GLOBAL_SETTINGS } from './editor.js';
import { HydraCompiler, createHeadlessGraph } from './hydra_compiler.js';
import { extractCustomShaders } from './hydra_utils.js';
import { convertLegacyProject, isBrokenProject, isLegacyProject } from './legacy_patches.js';
import toastr from 'toastr';

export class PersistenceManager {
    constructor(graph) {
        this.graph = graph;
        this.STORAGE_KEY = 'Nodemaru-state';

        // Cloud patch being edited (null = not saved in the cloud yet)
        this.currentPatchId = null;
        this.isPatchOwner = false;
        this.currentPatchLabel = null;

        this.saveTimer = null;

        this.setupAutoSave();
        this.setupMenuActions();
    }

    /** Auto-save after a second without changes */
    debouncedSave() {
        clearTimeout(this.saveTimer);
        this.saveTimer = setTimeout(() => this.saveToLocalStorage(), 1000);
    }

    /** Set (or forget, without arguments) the cloud patch being edited */
    setIdentity(id = null, label = null, isOwner = false) {
        this.currentPatchId = id;
        this.currentPatchLabel = label;
        this.isPatchOwner = isOwner;
        const nameEl = document.getElementById('patch-name');
        if (nameEl) nameEl.textContent = label || 'New Patch';
    }

    /** Request to the patches API. Throws the message of the server on failure. */
    async request(url, method = 'GET', body = undefined) {
        const response = await fetch(url, {
            method,
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content || ''
            },
            body: body && JSON.stringify(body)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            const expired = response.status === 419 ? 'Session expired: please reload the page' : null;
            throw new Error(expired || result.message || result.error || `Request failed (${response.status})`);
        }
        return result;
    }

    setupAutoSave() {
        this.graph.on('change', () => this.debouncedSave());

        // Do not lose the last changes when leaving the page
        window.addEventListener('pagehide', () => {
            if (this.saveTimer) this.saveToLocalStorage();
        });

        // Also hook into global window events for property changes which might not fire graph events
        // (e.g. typing in inputs inside the drawer)
        window.addEventListener('mouseup', () => {
            this.debouncedSave();
        });

        window.addEventListener('keyup', () => {
            this.debouncedSave();
        });
    }

    resetProject() {
        if (!confirm('Create new project? Unsaved changes will be lost.')) return;

        this.setIdentity(); // The next save must not overwrite the previous patch
        this.graph.globalSettings = { ...DEFAULT_GLOBAL_SETTINGS };
        setNodeCounter(0);
        window.sceneManager.reset();
        window.historyManager.reset();
        this.saveToLocalStorage();
        toastr.info('New project created');
    }

    checkAuthOrLogin() {
        if (!window.user) {
            toastr.warning('Please login to perform this action');
            const loginModal = document.getElementById('loginModal');
            if (loginModal && window.bootstrap) {
                const modal = window.bootstrap.Modal.getOrCreateInstance(loginModal);
                modal.show();
            }
            return false;
        }
        return true;
    }

    setupMenuActions() {
        const btnExport = document.getElementById('menu-export');
        const btnImport = document.getElementById('menu-import');
        const btnNew = document.getElementById('menu-new');

        // --- API Integration Hooks ---
        const btnSave = document.getElementById('menu-save');
        const btnLoad = document.getElementById('menu-load');
        const btnSaveAs = document.getElementById('menu-save-as'); // explicit Save As button

        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = '.json';
        fileInput.style.display = 'none';
        document.body.appendChild(fileInput);

        if (btnNew) {
            btnNew.addEventListener('click', (e) => {
                e.preventDefault();
                this.resetProject();
            });
        }

        if (btnExport) {
            btnExport.addEventListener('click', (e) => {
                e.preventDefault();
                if (this.checkAuthOrLogin()) {
                    this.exportState();
                }
            });
        }

        if (btnImport) {
            btnImport.addEventListener('click', (e) => {
                e.preventDefault();
                if (this.checkAuthOrLogin()) {
                    fileInput.click();
                }
            });
        }

        if (btnSave) {
            btnSave.addEventListener('click', (e) => {
                e.preventDefault();
                if (!this.checkAuthOrLogin()) return;

                if (this.currentPatchId && this.isPatchOwner) {
                    this.savePatch(false); // Quick Save
                } else {
                    // Trigger Save As Modal
                    const modalEl = document.getElementById('saveAsModal');
                    if (modalEl && window.bootstrap) {
                        const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);
                        modal.show();
                    }
                }
            });
        }

        if (btnSaveAs) {
            btnSaveAs.addEventListener('click', (e) => {
                e.preventDefault();
                if (!this.checkAuthOrLogin()) return;

                const modalEl = document.getElementById('saveAsModal');
                if (modalEl && window.bootstrap) {
                    const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);
                    modal.show();
                }
            });
        }

        if (btnLoad) {
            btnLoad.addEventListener('click', (e) => {
                e.preventDefault();
                if (!this.checkAuthOrLogin()) return;

                // Just open modal, let it handle fetching via infinite scroll
                window.dispatchEvent(new CustomEvent('open-load-modal'));
            });
        }

        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.importState(file);
            }
            fileInput.value = ''; // reset
        });

    }

    // --- API Methods ---

    async loadPatch(id) {
        try {
            const patch = await this.request(`/patches/${id}`);
            this.deserialize(await this.upgrade(patch.data));
            this.setIdentity(patch.id, patch.label, patch.is_owner);
            this.saveToLocalStorage();
            toastr.success(`Loaded "${patch.label}"`);
            return true;
        } catch (error) {
            console.error('Load Patch Error:', error);
            toastr.error('Failed to load patch: ' + error.message);
            return false;
        }
    }

    /**
     * @param {boolean} saveAs Force new creation
     * @param {object} metadata { label, description, is_public }
     */
    async savePatch(saveAs = false, metadata = {}) {
        if (!window.user) {
            toastr.warning('You must be logged in to save.');
            return;
        }

        const isUpdate = !saveAs && this.currentPatchId && this.isPatchOwner;
        if (!isUpdate && !metadata.label) {
            toastr.warning('Please use Save As to name your patch');
            return false;
        }

        const state = {
            globalSettings: this.graph.globalSettings,
            ...window.sceneManager.exportState()
        };

        // Compiled code, for the preview in the load modal
        try {
            state.previewCode = new HydraCompiler(this.graph).compile();
            state.previewShaders = extractCustomShaders(this.graph);
        } catch (err) {
            console.warn('[PersistenceManager] Failed to compile preview code:', err);
        }

        try {
            const result = await this.request(
                isUpdate ? `/patches/${this.currentPatchId}` : '/patches',
                isUpdate ? 'PUT' : 'POST',
                { data: state, ...metadata }
            );
            this.setIdentity(result.patch_id, metadata.label || this.currentPatchLabel, true);
            this.saveToLocalStorage();
            toastr.success(result.message);
            return true;
        } catch (error) {
            console.error('Save Patch Error:', error);
            toastr.error(error.message);
            return false;
        }
    }

    async deletePatch(id) {
        if (!confirm('Are you sure you want to delete this patch?')) return false;

        try {
            await this.request(`/patches/${id}`, 'DELETE');
            toastr.success('Patch deleted');

            // The current project stays open, but it is not in the cloud anymore
            if (this.currentPatchId == id) {
                this.setIdentity();
                this.saveToLocalStorage();
            }
            return true;
        } catch (error) {
            console.error('Delete Patch Error:', error);
            toastr.error(error.message);
            return false;
        }
    }

    // --- End API Methods ---

    serialize() {
        return {
            version: '2.0',
            timestamp: Date.now(),
            globalSettings: this.graph.globalSettings,
            ...window.sceneManager.exportState(),

            // Session Metadata (Patch Identity)
            currentPatchId: this.currentPatchId,
            isPatchOwner: this.isPatchOwner,
            currentPatchLabel: this.currentPatchLabel
        };
    }

    /** Convert a project to the current format, if it was created with the first version */
    async upgrade(data) {
        if (!isLegacyProject(data)) return data;

        const { data: converted, skipped } = await convertLegacyProject(data);
        if (skipped.length > 0) {
            toastr.warning(`These nodes do not exist anymore: ${skipped.join(', ')}`);
        }
        return converted;
    }

    /** Code and custom shaders to show the preview of a cloud patch */
    async getPreview(data) {
        if (data?.previewCode || !isLegacyProject(data)) {
            return { code: data?.previewCode, shaders: data?.previewShaders || [] };
        }

        // Patches of the first version were saved without code
        const { data: project } = await convertLegacyProject(data);
        const scene = project.scenes.find(s => s.id === project.selectedSceneId) || project.scenes[0];
        const graph = createHeadlessGraph(scene.patch, { ...DEFAULT_GLOBAL_SETTINGS, ...project.globalSettings });
        return { code: new HydraCompiler(graph).compile(), shaders: extractCustomShaders(graph) };
    }

    /**
     * Replace the project with a saved one
     * @param {object} options - { keepHistory: the undo history belongs to this project }
     */
    deserialize(data, { keepHistory = false } = {}) {
        if (!Array.isArray(data?.scenes) || data.scenes.length === 0) {
            throw new Error('unsupported format');
        }

        // Settings first: they limit the number of out/init nodes
        this.graph.globalSettings = { ...DEFAULT_GLOBAL_SETTINGS, ...data.globalSettings };
        this.initializeNodeCounter(data);
        window.sceneManager.importState(data);
        if (!keepHistory) window.historyManager.reset();
    }

    initializeNodeCounter(data) {
        // Find max node id across all scenes
        let maxId = 0;

        // Helper to parsing
        const checkNodes = (nodes) => {
            if (!nodes) return;
            nodes.forEach(n => {
                let idx = undefined;
                if (n.nodeIndex !== undefined) idx = n.nodeIndex;
                else if (n.data && n.data.nodeIndex !== undefined) idx = n.data.nodeIndex;

                if (idx !== undefined) {
                    const num = parseInt(idx);
                    if (!isNaN(num) && num > maxId) maxId = num;
                } else if (n.id && typeof n.id === 'string' && n.id.startsWith('node-')) {
                    // Fallback for legacy nodes
                    const num = parseInt(n.id.replace('node-', ''));
                    if (!isNaN(num) && num > maxId) maxId = num;
                }
            });
        };

        if (data.scenes) {
            data.scenes.forEach(scene => {
                if (scene.patch && scene.patch.nodes) {
                    checkNodes(scene.patch.nodes);
                }
            });
        }

        setNodeCounter(maxId);
    }

    saveToLocalStorage() {
        clearTimeout(this.saveTimer);
        this.saveTimer = null;

        const json = JSON.stringify(this.serialize());
        try {
            localStorage.setItem(this.STORAGE_KEY, json);
        } catch (e) {
            // Storage full: the project is more important than its undo history
            localStorage.removeItem('Nodemaru-history');
            try {
                localStorage.setItem(this.STORAGE_KEY, json);
            } catch (err) {
                console.warn('Failed to save state', err);
                toastr.warning('The project is too big for the auto-save of the browser: save or export it', '', { preventDuplicates: true });
            }
        }
    }

    restoreFromLocalStorage() {
        const raw = localStorage.getItem(this.STORAGE_KEY);
        if (!raw) return;
        try {
            const data = JSON.parse(raw);

            // Old cloud patch stored with empty nodes: nothing to restore, open it again.
            // Without its identity, saving cannot replace the original.
            if (isBrokenProject(data)) {
                if (data.currentPatchId) this.loadPatch(data.currentPatchId);
                return;
            }

            this.deserialize(data, { keepHistory: true });
            this.setIdentity(data.currentPatchId, data.currentPatchLabel, data.isPatchOwner);
            toastr.success('Session restored');
        } catch (e) {
            console.warn('Failed to restore state', e);
        }
    }

    // Export to file
    exportState() {
        const blob = new Blob([JSON.stringify(this.serialize(), null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `nodemaru-patch-${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        toastr.success('Project exported');
    }

    // Import from file
    async importState(file) {
        try {
            this.deserialize(await this.upgrade(JSON.parse(await file.text())));
            this.setIdentity(); // A file is a new project, even if exported from a cloud patch
            this.saveToLocalStorage();
            toastr.success('Project imported');
        } catch (err) {
            console.error(err);
            toastr.error('Invalid project file: ' + err.message);
        }
    }
}

export function setupPersistence(graph) {
    const pm = new PersistenceManager(graph);
    window.persistenceManager = pm;
    pm.restoreFromLocalStorage();

    // Ensure at least one scene exists (first visit or corrupted data)
    if (window.sceneManager && window.sceneManager.scenes.length === 0) {
        window.sceneManager.add();
    }
}
