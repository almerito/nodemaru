/** The patch which is being edited: the only source of truth. The canvas and the engine only show it. */
import type { Patch, PatchGraph, PatchNode, PatchScene } from '../engine';
import { Emitter, newId } from './dom';

const STORAGE = 'nodemaru.v3.work';
const HISTORY_LIMIT = 100;
const SCENE_COLORS = ['#2fb8a6', '#8c7bf7', '#ef9a4d', '#ee5f7d', '#5aa7f0', '#e3c34c', '#7bc96f', '#c678dd'];

interface History {
    /** JSON of the graph: the last one of "past" is the current state */
    past: string[];
    future: string[];
    key: string;
    at: number;
}

export interface PatchInfo {
    /** Id on the server */
    id: number | null;
    label: string;
    description: string;
    isPublic: boolean;
    isOwner: boolean;
}

const NEW_INFO: PatchInfo = { id: null, label: 'New patch', description: '', isPublic: true, isOwner: true };

export const emptyPatch = (): Patch => ({
    format: 3,
    settings: { bpm: 60, speed: 1, background: '#000000' },
    scenes: [{ id: newId('s'), name: 'Scene 1', color: SCENE_COLORS[0], graph: { nodes: [], cables: [] } }]
});

export class Store extends Emitter<{
    /** Another graph: draw everything again */
    graph: void;
    /** Something in the current graph has changed */
    change: void;
    /** List of scenes, their properties, settings and name of the patch */
    patch: void;
}> {
    patch: Patch = emptyPatch();
    info: PatchInfo = { ...NEW_INFO };
    isDirty = false;
    private sceneId = '';
    private histories = new Map<string, History>();
    private saving = 0;

    constructor() {
        super();
        this.sceneId = this.patch.scenes[0].id;
        this.start();
        window.addEventListener('pagehide', () => this.saveLocally());
    }

    get scene(): PatchScene {
        return this.patch.scenes.find(s => s.id === this.sceneId) ?? this.patch.scenes[0];
    }

    get graph(): PatchGraph {
        return this.scene.graph;
    }

    getNode(id: string): PatchNode | undefined {
        return this.graph.nodes.find(node => node.id === id);
    }

    // --- Patch ---

    open(patch: Patch, info: Partial<PatchInfo> = {}, isDirty = false) {
        this.patch = patch;
        this.info = { ...NEW_INFO, ...info };
        this.sceneId = patch.scenes[0].id;
        this.histories.clear();
        this.isDirty = isDirty;
        this.start();
        this.emit('patch', undefined);
        this.emit('graph', undefined);
        this.saveLocally();
    }

    /** Work left in this browser */
    restore(): boolean {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE) ?? 'null');
            if (saved?.patch?.format !== 3 || !saved.patch.scenes?.length) return false;
            this.open(saved.patch, saved.info, saved.isDirty);
            if (saved.scene) this.selectScene(saved.scene);
            return true;
        } catch {
            return false;
        }
    }

    private saveLocally() {
        clearTimeout(this.saving);
        try {
            localStorage.setItem(STORAGE, JSON.stringify({ patch: this.patch, info: this.info, isDirty: this.isDirty, scene: this.sceneId }));
        } catch { /* No space: the patch can still be saved on the server */ }
    }

    markSaved(info: Partial<PatchInfo>) {
        Object.assign(this.info, info);
        this.isDirty = false;
        this.saveLocally();
        this.emit('patch', undefined);
    }

    /** A change of the settings or of the properties of a scene */
    touch(isListed = true) {
        this.isDirty = true;
        clearTimeout(this.saving);
        this.saving = window.setTimeout(() => this.saveLocally(), 500);
        if (isListed) this.emit('patch', undefined);
    }

    // --- Undo ---

    private start() {
        if (!this.histories.has(this.sceneId)) {
            this.histories.set(this.sceneId, { past: [JSON.stringify(this.graph)], future: [], key: '', at: 0 });
        }
    }

    /** Remember the current state. Quick changes with the same key are only one step, e.g. a slider. */
    commit(key = '') {
        const history = this.histories.get(this.sceneId)!;
        const state = JSON.stringify(this.graph);
        if (state === history.past.at(-1)) return;
        const now = performance.now();
        if (key && key === history.key && now - history.at < 1000 && history.past.length > 1) history.past.pop();
        history.past.push(state);
        if (history.past.length > HISTORY_LIMIT) history.past.shift();
        Object.assign(history, { future: [], key, at: now });
        this.touch(false);
        this.emit('change', undefined);
    }

    get canUndo() { return this.histories.get(this.sceneId)!.past.length > 1; }
    get canRedo() { return this.histories.get(this.sceneId)!.future.length > 0; }

    undo() {
        const history = this.histories.get(this.sceneId)!;
        if (!this.canUndo) return;
        history.future.push(history.past.pop()!);
        this.goTo(history);
    }

    redo() {
        const history = this.histories.get(this.sceneId)!;
        if (!this.canRedo) return;
        history.past.push(history.future.pop()!);
        this.goTo(history);
    }

    private goTo(history: History) {
        history.key = '';
        this.scene.graph = JSON.parse(history.past.at(-1)!);
        this.touch(false);
        this.emit('graph', undefined);
        this.emit('change', undefined);
    }

    // --- Scenes ---

    selectScene(id: string) {
        if (id === this.sceneId || !this.patch.scenes.some(s => s.id === id)) return;
        this.sceneId = id;
        this.start();
        this.emit('patch', undefined);
        this.emit('graph', undefined);
    }

    addScene(copy?: PatchScene) {
        const { scenes } = this.patch;
        const scene: PatchScene = {
            ...(copy ? structuredClone(copy) : { graph: { nodes: [], cables: [] } }),
            id: newId('s'), name: copy ? `${copy.name} copy` : `Scene ${scenes.length + 1}`, color: SCENE_COLORS[scenes.length % SCENE_COLORS.length]
        };
        scenes.splice(copy ? scenes.indexOf(copy) + 1 : scenes.length, 0, scene);
        this.touch(false);
        this.selectScene(scene.id);
    }

    removeScene(scene: PatchScene) {
        const { scenes } = this.patch;
        const index = scenes.indexOf(scene);
        if (index < 0 || scenes.length < 2) return;
        scenes.splice(index, 1);
        this.histories.delete(scene.id);
        this.touch();
        if (scene.id === this.sceneId) this.selectScene(scenes[Math.min(index, scenes.length - 1)].id);
    }

    moveScene(id: string, index: number) {
        const { scenes } = this.patch;
        const from = scenes.findIndex(s => s.id === id);
        if (from < 0 || from === index) return;
        scenes.splice(index, 0, ...scenes.splice(from, 1));
        this.touch();
    }
}
