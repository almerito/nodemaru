const STORAGE_KEY = 'Nodemaru-history';
const STORED_STATES = 10; // States per scene kept in localStorage

const clone = (value) => JSON.parse(JSON.stringify(value));

/**
 * What makes two states different for the user. Everything else is left out: viewport,
 * derived connections, and the HTML of the nodes (it shows live values).
 */
function getSignature(state) {
    return JSON.stringify([
        state.nodes.map(({ id, position, data }) => [id, position, data]),
        state.connections
            .filter(c => c.outputSlotId && c.inputSlotId)
            .map(c => [c.outputNodeId, c.outputSlotId, c.inputNodeId, c.inputSlotId].join('|'))
            .sort(),
        state.groups
    ]);
}

/**
 * Undo/redo. Each scene has its own history: the last undo state is the current one.
 */
export class HistoryManager {
    constructor(limit = 50) {
        this.limit = limit;
        this.histories = new Map(); // scene id -> { undo: [], redo: [] }

        this.isLocked = false; // Prevents recursive history pushes during undo/redo
        this.bufferMs = 500; // Rapid changes are grouped into a single state
        this.pendingPush = null;
        this.saveTimer = null;

        this.loadFromStorage();
        window.addEventListener('pagehide', () => this.saveToStorage());
    }

    get sceneManager() {
        return window.sceneManager;
    }

    get current() {
        const id = this.sceneManager?.selectedScene?.id;
        if (!id) return null;
        if (!this.histories.has(id)) this.histories.set(id, { undo: [], redo: [] });
        return this.histories.get(id);
    }

    get undoStack() {
        return this.current?.undo ?? [];
    }

    get redoStack() {
        return this.current?.redo ?? [];
    }

    /**
     * Record a change. Calls within bufferMs of each other are grouped into one state.
     */
    pushState(actionType = 'generic') {
        if (this.isLocked) return;
        clearTimeout(this.pendingPush);
        this.pendingPush = setTimeout(() => this.commit(actionType), this.bufferMs);
    }

    /**
     * Record the current state now, if it changed
     */
    commit(actionType = 'generic') {
        clearTimeout(this.pendingPush);
        this.pendingPush = null;

        const history = this.current;
        if (!history || this.isLocked) return;

        window.validateAllNodeConnections?.();

        const data = clone(this.sceneManager.serializeCurrentPatch());
        const signature = getSignature(data);
        const last = history.undo[history.undo.length - 1];
        if (last) {
            last.signature ??= getSignature(last.data);
            if (last.signature === signature) return;
        }

        history.undo.push({ action: actionType, data, signature });
        if (history.undo.length > this.limit) history.undo.shift();
        history.redo = [];
        this.scheduleSave();
    }

    /** Record pending changes before the scene is replaced on the canvas */
    flush() {
        if (this.pendingPush) this.commit('flush');
    }

    undo() {
        this.commit('undo');
        const history = this.current;
        if (!history || history.undo.length <= 1) return;

        history.redo.push(history.undo.pop());
        this.restore(history.undo[history.undo.length - 1]);
    }

    redo() {
        this.commit('redo'); // A new change clears the redo stack
        const history = this.current;
        if (!history || history.redo.length === 0) return;

        const entry = history.redo.pop();
        history.undo.push(entry);
        this.restore(entry);
    }

    restore(entry) {
        this.isLocked = true;
        try {
            // Keep looking at the same point of the canvas
            const viewport = window.graph.viewport.getState();
            this.sceneManager.restorePatch({ ...clone(entry.data), viewport });
        } finally {
            this.isLocked = false;
        }
        this.scheduleSave();
        window.persistenceManager?.debouncedSave();
    }

    /** Forget the history of a removed scene */
    removeScene(sceneId) {
        this.histories.delete(sceneId);
        this.scheduleSave();
    }

    /** Forget everything (another project was loaded) and start from the current state */
    reset() {
        clearTimeout(this.pendingPush);
        this.pendingPush = null;
        this.histories.clear();
        this.commit('init');
        this.saveToStorage();
    }

    // ==================== Persistence ====================

    scheduleSave() {
        clearTimeout(this.saveTimer);
        this.saveTimer = setTimeout(() => this.saveToStorage(), 1000);
    }

    saveToStorage() {
        clearTimeout(this.saveTimer);
        const pack = (stack, count) => stack.slice(-count).map(({ action, data }) => ({ action, data }));

        for (let count = STORED_STATES; count > 0; count = Math.floor(count / 2)) {
            const scenes = {};
            this.histories.forEach(({ undo, redo }, id) => {
                scenes[id] = { undo: pack(undo, count), redo: pack(redo, count) };
            });
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, scenes }));
                return;
            } catch (e) {
                // Storage full: retry with fewer states
            }
        }
        // The project itself is more important than its history
        localStorage.removeItem(STORAGE_KEY);
    }

    loadFromStorage() {
        try {
            const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
            // The format of older versions mixed the states of all scenes: not usable
            if (stored?.version !== 2) return;
            Object.entries(stored.scenes).forEach(([id, { undo, redo }]) => this.histories.set(id, { undo, redo }));
        } catch (e) {
            console.warn('Failed to load history', e);
        }
    }
}
