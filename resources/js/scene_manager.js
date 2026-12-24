
import { HydraCompiler, createHeadlessGraph } from './hydra_compiler.js';
import { extractCustomShaders } from './hydra_utils.js';
import { showDrawer, hideDrawer, releaseDrawerNode } from './params_drawer.js';

export class SceneManager {
    constructor(graph) {
        this.graph = graph;
        this.scenes = [];
        this.selectedScene = null;
        this.sceneCounter = 0;

        // Playback State
        this.scenePlaybackActive = false;
        this.playingScene = null;
        this.playbackRepeatCount = 0;
        this.playbackDurationTimer = null;
        this.isHeld = false; // Playing, but the scene timers are not running yet

        // Setup UI
        this.setupPanel();
    }

    setupPanel() {
        const panel = document.getElementById('scenes-panel');
        if (!panel) return;

        const header = panel.querySelector('.scenes-panel-header');
        const btnScenes = document.getElementById('btn-scenes') || document.querySelector('.scenes'); // In case ID missing
        const btnClose = document.getElementById('btn-close-scenes');
        const btnAddScene = document.getElementById('btn-add-scene');

        // Toggle panel
        if (btnScenes) {
            btnScenes.addEventListener('click', (e) => {
                e.preventDefault();
                panel.classList.toggle('d-none');
                if (!panel.classList.contains('d-none')) {
                    this.renderList();
                }
            });
        }

        // Close panel
        if (btnClose) {
            btnClose.addEventListener('click', () => {
                panel.classList.add('d-none');
            });
        }

        // Add Scene
        if (btnAddScene) {
            btnAddScene.addEventListener('click', () => {
                this.add();
            });
        }

        // Draggable Logic
        if (header) {
            let isDragging = false;
            let startX, startY, startLeft, startTop;

            header.addEventListener('mousedown', (e) => {
                if (e.target === btnClose) return;
                isDragging = true;
                startX = e.clientX;
                startY = e.clientY;
                startLeft = panel.offsetLeft;
                startTop = panel.offsetTop;
                e.preventDefault();
            });

            document.addEventListener('mousemove', (e) => {
                if (!isDragging) return;
                const dx = e.clientX - startX;
                const dy = e.clientY - startY;
                panel.style.left = (startLeft + dx) + 'px';
                panel.style.top = (startTop + dy) + 'px';
            });

            document.addEventListener('mouseup', () => {
                isDragging = false;
            });
        }
    }

    getRandomColor() {
        return '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
    }

    createDefault() {
        this.sceneCounter++;
        return {
            id: `scene_${Date.now()}_${this.sceneCounter}`,
            name: `Scene ${this.sceneCounter}`,
            color: this.getRandomColor(),
            // Basic params
            durationType: 'seconds',
            durationValue: 30,
            repetitions: 1,
            follow: 'stay',
            // Transitions
            transitionIn: { type: 'none', duration: 1000 },
            transitionOut: { type: 'none', duration: 1000 },
            patch: {
                nodes: [],
                connections: []
            }
        };
    }

    add() {
        const scene = this.createDefault();
        this.scenes.push(scene);
        this.select(scene);
        this.save();
    }

    /** Persist the scenes */
    save() {
        window.persistenceManager?.debouncedSave();
    }

    serializeCurrentPatch() {
        // Delegate to NodeGraph serialization
        // This includes nodes, connections, groups, and viewport state
        return this.graph.serialize();
    }

    saveCurrentToSelected() {
        if (!this.selectedScene) return;
        this.selectedScene.patch = this.serializeCurrentPatch();
    }

    restorePatch(patchData) {
        if (!patchData) return;

        try {
            this.graph.deserialize(patchData); // Clears the canvas first
            if (!patchData.viewport && patchData.nodes?.length > 0) this.graph.fitView();
        } catch (err) {
            console.error('[SceneManager] Failed to restore patch:', err);
            window.toastr?.error('This scene could not be restored completely');
        }
        window.validateAllNodeConnections?.();
    }

    loadToCanvas(scene) {
        if (!scene) return;
        this.restorePatch(scene.patch);
        window.historyManager?.commit('init'); // First state of the scene, to undo back to
    }

    reset() {
        this.scenes = [];
        this.sceneCounter = 0;
        this.selectedScene = null;
        this.add(); // Adds a default scene 1
    }

    // ==================== Selection & Properties ====================

    select(scene) {
        if (this.selectedScene === scene) return; // Already on the canvas

        if (this.selectedScene) {
            window.historyManager?.flush();
            this.saveCurrentToSelected();
        }

        this.selectedScene = scene;
        this.loadToCanvas(scene);
        this.renderList();
    }

    renderSceneProperties(scene) {
        const drawer = document.getElementById('nodeParamsDrawer');
        const content = document.getElementById('drawerContent');
        const title = document.getElementById('drawerNodeTitle');

        if (!drawer || !content) return;

        releaseDrawerNode();
        showDrawer();

        if (title) title.textContent = 'Scene Properties';

        content.innerHTML = '';

        // Helper to create input fields
        const createField = (label, type, value, onChange, step = 1, min = 0) => {
            const div = document.createElement('div');
            div.className = 'mb-3';
            const lbl = document.createElement('label');
            lbl.className = 'form-label text-muted small';
            lbl.textContent = label;
            const input = document.createElement('input');
            input.type = type;
            input.className = 'form-control bg-dark text-white border-secondary';
            input.value = value;
            if (step) input.step = step;
            if (min !== undefined) input.min = min;

            if (type === 'color') input.className += ' form-control-color w-100';

            input.addEventListener('input', (e) => onChange(e.target.value));

            div.appendChild(lbl);
            div.appendChild(input);
            return div;
        };

        const createSelect = (label, options, value, onChange) => {
            const div = document.createElement('div');
            div.className = 'mb-3';
            const lbl = document.createElement('label');
            lbl.className = 'form-label text-muted small';
            lbl.textContent = label;
            const select = document.createElement('select');
            select.className = 'form-select bg-dark text-white border-secondary';

            options.forEach(opt => {
                const o = document.createElement('option');
                o.value = opt.value;
                o.textContent = opt.label;
                if (opt.value === value) o.selected = true;
                select.appendChild(o);
            });

            select.addEventListener('change', (e) => onChange(e.target.value));
            div.appendChild(lbl);
            div.appendChild(select);
            return div;
        };

        // Name
        content.appendChild(createField('Name', 'text', scene.name, (val) => {
            scene.name = val;
            this.renderList();
        }));

        // Color
        content.appendChild(createField('Color', 'color', scene.color, (val) => {
            scene.color = val;
            this.renderList();
        }));

        // Duration Section
        const durHeader = document.createElement('h6');
        durHeader.className = 'text-white border-bottom border-secondary pb-2 mt-4 mb-3';
        durHeader.textContent = 'Timing';
        content.appendChild(durHeader);

        // Duration Type
        content.appendChild(createSelect('Duration Type', [
            { value: 'seconds', label: 'Seconds' },
            { value: 'minutes', label: 'Minutes' },
            { value: 'beats', label: 'Beats' }
        ], scene.durationType, (val) => {
            scene.durationType = val;
        }));

        // Duration Value
        content.appendChild(createField('Duration Value', 'number', scene.durationValue, (val) => {
            scene.durationValue = parseFloat(val) || 0;
        }));

        // Repetitions
        content.appendChild(createField('Repetitions', 'number', scene.repetitions || 1, (val) => {
            scene.repetitions = Math.max(1, parseInt(val, 10) || 1);
        }, 1, 1));

        // Follow
        content.appendChild(createSelect('Follow Action', [
            { value: 'stay', label: 'Stay on this scene' },
            { value: 'previous', label: 'Previous scene' },
            { value: 'next', label: 'Next scene' },
            { value: 'first', label: 'First scene' },
            { value: 'last', label: 'Last scene' },
            { value: 'random', label: 'Random (any)' },
            { value: 'random_exclude', label: 'Random (except this)' }
        ], scene.follow, (val) => {
            scene.follow = val;
        }));

        // Transitions Section
        const transHeader = document.createElement('h6');
        transHeader.className = 'text-white border-bottom border-secondary pb-2 mt-4 mb-3';
        transHeader.textContent = 'Transitions';
        content.appendChild(transHeader);

        // Helper for transition UI
        const createTransitionUI = (label, transObj) => {
            const container = document.createElement('div');
            container.className = 'mb-3 border border-secondary rounded p-2';

            const title = document.createElement('div');
            title.className = 'small fw-bold text-info mb-2';
            title.textContent = label;
            container.appendChild(title);

            // Type
            container.appendChild(createSelect('Type', [
                { value: 'none', label: 'None' },
                { value: 'crossFade', label: 'Cross Fade' },
                { value: 'fadeBlack', label: 'Fade to Black' },
                { value: 'wipe_lr', label: 'Wipe L-R' },
                { value: 'wipe_ud', label: 'Wipe U-D' },
                { value: 'radial', label: 'Radial Circ' },
                { value: 'glitch', label: 'Glitch / Noise' },
                { value: 'zoom', label: 'Zoom In/Out' },
                { value: 'pixelate', label: 'Pixelate' },
                { value: 'melt', label: 'Luminance Melt' }
            ], transObj.type || 'none', (val) => {
                transObj.type = val;
            }));

            // Duration
            container.appendChild(createField('Duration (ms)', 'number', transObj.duration ?? 1000, (val) => {
                transObj.duration = Math.max(0, parseFloat(val) || 0);
            }, 100, 0));

            return container;
        };

        // Ensure objects exist (for older saved scenes)
        if (!scene.transitionIn) scene.transitionIn = { type: 'none', duration: 1000 };
        if (!scene.transitionOut) scene.transitionOut = { type: 'none', duration: 1000 };

        content.appendChild(createTransitionUI('Transition In', scene.transitionIn));
        content.appendChild(createTransitionUI('Transition Out', scene.transitionOut));

        // Delete
        const btnDelete = document.createElement('button');
        btnDelete.className = 'btn btn-danger w-100 mt-4';
        btnDelete.textContent = 'Delete Scene';
        btnDelete.addEventListener('click', () => {
            if (confirm('Delete this scene?')) {
                this.remove(scene);
                hideDrawer();
            }
        });
        content.appendChild(btnDelete);
    }

    // ==================== Scene Playback Runtime ====================

    /**
     * @param {object} options - { hold: do not start the scene timers until releaseHold() }
     */
    startPlayback({ hold = false } = {}) {
        if (this.scenes.length === 0) return;

        // The scenes are played from their saved patch: include the current edits
        if (this.selectedScene) this.saveCurrentToSelected();

        this.stopPlayback();
        this.scenePlaybackActive = true;
        this.isHeld = hold;
        this.play(0);
    }

    releaseHold() {
        if (!this.isHeld) return;
        this.isHeld = false;
        if (this.playingScene) this.scheduleNext(this.playingScene);
    }

    stopPlayback() {
        this.scenePlaybackActive = false;
        this.isHeld = false;
        this.playingScene = null;
        this.playbackRepeatCount = 0;
        clearTimeout(this.playbackDurationTimer);
        this.playbackDurationTimer = null;
    }

    async play(index) {
        const scene = this.scenes[index];
        const manager = window.hydraManager;
        if (!this.scenePlaybackActive || !scene || !manager) return;

        // The scene is compiled from its data: canvas and selection do not change
        const patch = createHeadlessGraph(scene.patch, this.graph.globalSettings);
        const previous = this.playingScene;

        await manager.execute({
            target: previous ? 'Inactive' : 'Active',
            code: new HydraCompiler(patch).compile(),
            customShaders: extractCustomShaders(patch)
        });
        if (!this.scenePlaybackActive || this.playingScene !== previous) return; // Stopped or restarted meanwhile

        if (previous) {
            // "Transition Out" of the previous scene wins over "Transition In" of the new one
            const transition = [previous.transitionOut, scene.transitionIn].find(t => t && t.type !== 'none');
            manager.transitionTo(transition?.type || 'none', transition?.duration || 0);
        }

        this.playingScene = scene;
        this.scheduleNext(scene);
    }

    scheduleNext(scene) {
        clearTimeout(this.playbackDurationTimer);
        this.playbackDurationTimer = null;
        if (this.isHeld || !(scene.durationValue > 0)) return;

        const bpm = window.bpm || this.graph.globalSettings.bpm || 30; // May follow the MIDI clock
        const unitMs = { seconds: 1000, minutes: 60000, beats: 60000 / bpm }[scene.durationType] ?? 1000;

        this.playbackDurationTimer = setTimeout(() => {
            this.playbackRepeatCount++;
            if (this.playbackRepeatCount < (scene.repetitions || 1)) {
                this.scheduleNext(scene);
                return;
            }

            this.playbackRepeatCount = 0;
            const nextIndex = this.getNextIndex(scene);
            if (nextIndex === null) return;

            if (this.scenes[nextIndex] === scene) this.scheduleNext(scene); // Already playing
            else this.play(nextIndex);
        }, scene.durationValue * unitMs);
    }

    getNextIndex(scene) {
        const currentIndex = this.scenes.indexOf(scene);
        const total = this.scenes.length;

        // Follow Logic
        switch (scene.follow) {
            case 'stay': return null;
            case 'next': return currentIndex < total - 1 ? currentIndex + 1 : 0;
            case 'previous': return currentIndex > 0 ? currentIndex - 1 : total - 1;
            case 'first': return 0;
            case 'last': return total - 1;
            case 'random': return Math.floor(Math.random() * total);
            case 'random_exclude':
                if (total <= 1) return null;
                let r;
                do { r = Math.floor(Math.random() * total); } while (r === currentIndex);
                return r;
            default: return null;
        }
    }

    remove(scene) {
        const index = this.scenes.indexOf(scene);
        if (index === -1) return;

        this.scenes.splice(index, 1);

        if (this.selectedScene === scene) {
            this.selectedScene = null; // Its patch must not be saved
            if (this.scenes.length > 0) {
                this.select(this.scenes[Math.min(index, this.scenes.length - 1)]);
            } else {
                this.add();
            }
        }

        window.historyManager?.removeScene(scene.id);
        this.renderList();
        this.save();
    }

    // ==================== UI Rendering ====================

    renderList() {
        const list = document.getElementById('scenes-list');
        if (!list) return;

        list.innerHTML = '';

        this.scenes.forEach(scene => {
            const item = document.createElement('div');
            item.className = 'scene-item';
            item.dataset.sceneId = scene.id; // Added ID for D&D logic
            if (this.selectedScene === scene) item.classList.add('selected');

            // Color dot
            const dot = document.createElement('div');
            dot.className = 'scene-color-dot';
            dot.style.backgroundColor = scene.color;
            item.appendChild(dot);

            // Name
            const name = document.createElement('span');
            name.className = 'scene-name';
            name.textContent = scene.name;
            item.appendChild(name);

            // Handle
            const handle = document.createElement('span');
            handle.className = 'scene-drag-handle';
            handle.innerHTML = '⋮⋮';
            item.appendChild(handle);

            // Selection Click
            item.addEventListener('click', () => {
                this.select(scene);
                // Only open properties if we want to? User requested specific behavior.
                this.renderSceneProperties(scene);
            });

            // Drag and Drop
            item.draggable = true;
            item.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('text/plain', this.scenes.indexOf(scene));
                item.classList.add('dragging');
            });

            // Fired wherever the scene is dropped: the list already shows the new order
            item.addEventListener('dragend', () => {
                item.classList.remove('dragging');
                const order = [...list.children].map(el => el.dataset.sceneId);
                this.scenes.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
                this.save();
            });

            item.addEventListener('dragover', (e) => {
                e.preventDefault();
                const draggingItem = list.querySelector('.dragging');
                if (draggingItem && draggingItem !== item) {
                    const rect = item.getBoundingClientRect();
                    const midY = rect.top + rect.height / 2;
                    if (e.clientY < midY) {
                        list.insertBefore(draggingItem, item);
                    } else {
                        list.insertBefore(draggingItem, item.nextSibling);
                    }
                }
            });

            item.addEventListener('drop', (e) => e.preventDefault());

            list.appendChild(item);
        });
    }

    // ==================== Persistence ====================

    exportState() {
        // Ensure at least one scene exists
        if (this.scenes.length === 0) {
            this.add();
        }

        if (this.selectedScene) {
            this.saveCurrentToSelected();
        }

        return {
            scenes: this.scenes,
            sceneCounter: this.sceneCounter,
            selectedSceneId: this.selectedScene ? this.selectedScene.id : null
        };
    }

    importState(data) {
        if (!Array.isArray(data?.scenes) || data.scenes.length === 0) {
            throw new Error('Unsupported project format');
        }

        this.scenes = data.scenes;
        this.sceneCounter = data.sceneCounter || this.scenes.length;
        this.selectedScene = this.scenes.find(s => s.id === data.selectedSceneId) || this.scenes[0];
        this.renderList();
        this.loadToCanvas(this.selectedScene);
    }
}

export function setupSceneManager(graph) {
    window.sceneManager = new SceneManager(graph);
    //console.log('Scene Manager Initialized');
}
