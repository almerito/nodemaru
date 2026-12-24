/**
 * HydraManager.js
 * Manages the Hydra Synth engine instances (Forked GLSL3 version).
 * Two instances (A/B) render offscreen; the compositor draws the active one,
 * or a blend of both during scene transitions.
 */

import { WebGLCompositor } from './webgl_compositor.js';
import { HydraCompiler } from './hydra_compiler.js';
import { executeHydraCode, extractCustomShaders, loadCustomShaders } from './hydra_utils.js';

// Longest step of a single frame: after a pause (e.g. hidden tab) animations resume instead of jumping
const MAX_FRAME_MS = 100;

const otherKey = (key) => key === 'A' ? 'B' : 'A';

export class HydraManager {
    constructor(graph) {
        this.graph = graph;
        this.HydraClass = null;

        this.hydraA = null;
        this.hydraB = null;
        this.canvasA = null;
        this.canvasB = null;
        this.compositor = null;

        this.activeHydra = 'A';
        this.isTransitioning = false;
        this.transitionMode = 'none';
        this.transitionStartTime = 0;
        this.transitionDuration = 0;

        this._rafId = null;
        this._lastFrame = 0;
        this._session = 0; // Changes on stop
    }

    /** True while the render loop is running */
    get isRunning() {
        return this._rafId !== null;
    }

    /** Hydra instance currently on screen */
    get activeInstance() {
        return this._instance(this.activeHydra);
    }

    /** Synth of the active instance */
    get synth() {
        return this.activeInstance?.synth ?? null;
    }

    _instance(key) {
        return key === 'B' ? this.hydraB : this.hydraA;
    }

    /**
     * Load the Hydra Synth library from local resources
     */
    async loadLibrary() {
        if (!this.HydraClass) {
            const module = await import('./lib/hydra-synth.es.js');
            this.HydraClass = module.default || module;
            window.HydraClass = this.HydraClass; // Expose for UI previews
        }
        return this.HydraClass;
    }

    /**
     * Initialize the A/B instances and the compositor.
     * The instances are created again if the number of outputs or sources changed.
     * @param {HTMLCanvasElement} outputCanvas - The visible canvas on screen
     */
    async initExecution(outputCanvas) {
        await this.loadLibrary();

        const numOutputs = this.graph.globalSettings.numOutputs || 4;
        const numSources = this.graph.globalSettings.numSources || 4;
        const key = `${numOutputs}/${numSources}`;

        this.compositor ??= new WebGLCompositor(outputCanvas);
        if (this._instancesKey === key) return;

        this._disposeInstance(this.hydraA);
        this._disposeInstance(this.hydraB);

        const create = () => {
            const canvas = document.createElement('canvas');
            canvas.width = outputCanvas.width;
            canvas.height = outputCanvas.height;
            return new this.HydraClass({
                canvas,
                detectAudio: false,
                numOutputs,
                numSources,
                makeGlobal: false,
                autoLoop: false, // Ticked by our own loop
                enableStreamCapture: false
            });
        };

        this.hydraA = create();
        this.hydraB = create();
        this.canvasA = this.hydraA.canvas;
        this.canvasB = this.hydraB.canvas;
        this.activeHydra = 'A';
        this.isTransitioning = false;
        this._instancesKey = key;
    }

    _disposeInstance(instance) {
        if (!instance) return;
        instance.hush();
        instance.regl?.destroy();
        // Free the WebGL context now: browsers allow only a few of them
        instance.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    }

    /**
     * Resize all canvases
     */
    resize(width, height) {
        this.hydraA?.setResolution(width, height);
        this.hydraB?.setResolution(width, height);
        this.compositor?.resize(width, height);
    }

    /**
     * Execute a patch (the current graph if no code is given)
     * @param {Object} options - { target: 'A' | 'B' | 'Active' | 'Inactive', code: string, customShaders: [] }
     */
    async execute(options = {}) {
        let targetKey = options.target || 'Active';
        if (targetKey === 'Active') targetKey = this.activeHydra;
        else if (targetKey === 'Inactive') targetKey = otherKey(this.activeHydra);

        const instance = this._instance(targetKey);
        if (!instance) return;

        // A new scene continues on the same timeline
        if (targetKey !== this.activeHydra) {
            instance.synth.time = this.synth.time;
        }

        let { code, customShaders = [] } = options;
        if (!code) {
            code = new HydraCompiler(this.graph).compile();
            customShaders = extractCustomShaders(this.graph);
        }

        const session = this._session;
        try {
            await loadCustomShaders(customShaders, instance);
            if (session !== this._session) return; // Stopped meanwhile
            await executeHydraCode(instance, code);
        } catch (e) {
            console.error('[HydraManager] Execution failed:', e);
            window.toastr?.error(e.message, 'Patch Error', { preventDuplicates: true });
        }
    }

    /** Restart the animations from 0 */
    resetTime() {
        [this.hydraA, this.hydraB].forEach(instance => {
            if (instance) instance.synth.time = 0;
        });
    }

    /**
     * Start the Render Loop (Hydra Ticks + Compositor Blend)
     */
    startLoop() {
        if (this.isRunning) return;
        this._lastFrame = performance.now();

        const loop = (now) => {
            this._rafId = requestAnimationFrame(loop);
            const delta = Math.min(MAX_FRAME_MS, Math.max(0, now - this._lastFrame));
            this._lastFrame = now;
            this._renderFrame(now, delta);
        };
        this._rafId = requestAnimationFrame(loop);
    }

    _renderFrame(now, delta) {
        const active = this.activeInstance;
        if (!active || !this.compositor) return;

        this._tick(active, delta);

        if (!this.isTransitioning) {
            this.compositor.copy(active.canvas);
            return;
        }

        const next = this._instance(otherKey(this.activeHydra));
        this._tick(next, delta);

        const progress = Math.max(0, Math.min(1, (now - this.transitionStartTime) / this.transitionDuration));
        this.compositor.blend(active.canvas, next.canvas, progress, this.transitionMode);

        if (progress >= 1) {
            this.isTransitioning = false;
            this._activate(otherKey(this.activeHydra));
        }
    }

    _tick(instance, delta) {
        // Patches set speed and bpm as globals (bpm may follow the MIDI clock)
        const { speed, bpm } = window;
        if (Number.isFinite(speed)) instance.synth.speed = speed;
        if (Number.isFinite(bpm)) instance.synth.bpm = bpm;
        instance.tick(delta);
    }

    stopLoop() {
        if (this._rafId !== null) cancelAnimationFrame(this._rafId);
        this._rafId = null;
    }

    /**
     * Stop rendering and release external sources (webcam, screen capture, videos)
     */
    stop() {
        this._session++;
        this.stopLoop();
        this.isTransitioning = false;
        this.hydraA?.hush();
        this.hydraB?.hush();
    }

    /**
     * Trigger a transition to the inactive instance
     */
    transitionTo(mode, durationMs) {
        if (!(durationMs > 0)) {
            this.isTransitioning = false;
            this._activate(otherKey(this.activeHydra));
            return;
        }

        this.transitionMode = mode;
        this.transitionDuration = durationMs;
        this.transitionStartTime = performance.now();
        this.isTransitioning = true;
    }

    /**
     * Put an instance on screen. The other one stops being rendered: release its sources.
     */
    _activate(key) {
        this.activeHydra = key;
        this._instance(otherKey(key))?.hush();
    }
}
