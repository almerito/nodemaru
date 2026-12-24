/** Preview, full screen and playback of the scenes: always the same canvas */
import { Player, type EngineError, type PatchGraph, type PatchNode, type PatchScene } from '../engine';
import type { Catalog } from './catalog';
import { $, Emitter, toast } from './dom';
import { getFixed, preferences } from './preferences';
import { Recorder } from './recorder';
import { AudioSources, MediaSources, MidiSource, MouseSource } from './sources';
import type { Store } from './store';

const LOOK = ':look';

export const parseColor = (hex = '#000000') => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255 || 0);

export class Stage extends Emitter<{ problems: EngineError[]; scene: PatchScene; state: void; frame: void }> {
    readonly canvas = $<HTMLCanvasElement>('stage-canvas');
    private box = $('stage');
    readonly player: Player;
    readonly media: MediaSources;
    readonly audio: AudioSources;
    readonly midi: MidiSource;
    private mouse: MouseSource;
    readonly recorder: Recorder;

    isRunning = true;
    time = 0;
    private last = 0;
    private frames = 0;
    private since = 0;
    /** Node shown instead of the outputs */
    private looked: string | null = null;
    /** What was connected to the outputs when the user started to look at a node */
    private lookedOutputs = '';
    private compileErrors: EngineError[] = [];
    private sourceErrors = new Map<string, string>();

    constructor(private store: Store, catalog: Catalog) {
        super();
        this.player = new Player(this.canvas, {
            library: catalog.library,
            onError: errors => { this.compileErrors = errors; this.report(); },
            onScene: scene => this.emit('scene', scene)
        });
        const report = (node: string, message: string | null) => {
            if (message) this.sourceErrors.set(node, message);
            else this.sourceErrors.delete(node);
            this.report();
        };
        this.media = new MediaSources(report);
        this.audio = new AudioSources(report);
        this.midi = new MidiSource(report);
        this.mouse = new MouseSource(this.canvas);
        this.recorder = new Recorder(this.canvas, this.audio);

        new ResizeObserver(() => this.resize()).observe(this.box);
        document.addEventListener('fullscreenchange', () => {
            this.box.classList.toggle('is-full', this.isFull);
            this.resize();
            this.emit('state', undefined);
        });
        requestAnimationFrame(now => { this.last = now; this.tick(now); });
    }

    get isFull() { return document.fullscreenElement === this.box; }
    get lookedNode(): PatchNode | undefined { return this.looked ? this.store.getNode(this.looked) : undefined; }

    // --- Content ---

    /** The current scene, or one of its nodes */
    show() {
        const { scene } = this.store;
        const node = this.lookedNode;
        if (!node) this.looked = null;
        this.compileErrors = [];
        this.player.show(scene, node ? this.getLookGraph(scene.graph, node) : scene.graph);
        this.report();
        this.emit('state', undefined);
    }

    /** Something has changed in the current scene */
    update() {
        const { scene } = this.store;
        // Who connects an output wants to see it
        if (this.looked && this.lookedOutputs !== this.getOutputCables()) this.looked = null;
        if (!this.player.isPlaying) return this.show();
        this.compileErrors = [];
        for (const engine of this.player.enginesOf(scene.id)) engine.setGraph(scene.graph);
        this.report();
    }

    private getLookGraph(graph: PatchGraph, node: PatchNode): PatchGraph {
        const port = node.type === 'route' ? 'true' : node.type === 'audio' ? 'spectrum' : 'out';
        const outputs = new Set(graph.nodes.filter(n => n.type === 'output').map(n => n.id));
        return {
            nodes: [...graph.nodes.filter(n => !outputs.has(n.id)), { id: LOOK, type: 'output' }],
            cables: [...graph.cables.filter(c => !outputs.has(c.to.node)), { id: LOOK, from: { node: node.id, port }, to: { node: LOOK, port: 'image' } }]
        };
    }

    private getOutputCables(): string {
        const { nodes, cables } = this.store.graph;
        const outputs = new Set(nodes.filter(n => n.type === 'output').map(n => n.id));
        return JSON.stringify(cables.filter(c => outputs.has(c.to.node)).map(c => [c.from, c.to]));
    }

    look(node: PatchNode | null) {
        this.looked = node && node.type !== 'output' ? node.id : null;
        this.lookedOutputs = this.getOutputCables();
        this.show();
    }

    setParam(node: string, key: string, value: Parameters<Player['engine']['setParam']>[2]) {
        for (const engine of this.player.enginesOf(this.store.scene.id)) engine.setParam(node, key, value);
    }

    private report() {
        const nodes = new Set(this.store.graph.nodes.map(n => n.id));
        const errors = [...this.compileErrors];
        for (const [node, message] of this.sourceErrors) if (nodes.has(node)) errors.push({ node, message });
        this.emit('problems', errors);
    }

    // --- Playback ---

    /** All the scenes, from the first one */
    play() {
        this.looked = null;
        this.restart();
        this.player.play(this.store.patch.scenes);
        this.isRunning = true;
        this.emit('state', undefined);
    }

    stop() {
        this.show();
    }

    restart() {
        this.time = 0;
        this.player.restart();
        this.media.restart();
        this.audio.restart();
    }

    toggle() {
        this.isRunning = !this.isRunning;
        this.emit('state', undefined);
    }

    async setFull(isFull: boolean) {
        try {
            if (isFull) await this.box.requestFullscreen();
            else if (this.isFull) await document.exitFullscreen();
        } catch {
            toast('The browser does not allow the full screen', 'warning');
        }
    }

    async record() {
        if (this.recorder.isRecording) {
            this.recorder.stop();
            setTimeout(() => { this.resize(); this.emit('state', undefined); });
            return;
        }
        // The size cannot change while recording
        this.setSize(...(this.store.patch.settings.size ?? [1920, 1080]));
        await this.recorder.start(this.store.info.label, () => {
            if (this.store.patch.scenes.length > 1) this.play();
            else {
                this.look(null);
                this.restart();
                this.isRunning = true;
            }
        });
        if (!this.recorder.isRecording) this.resize();
        this.emit('state', undefined);
    }

    // --- Size ---

    resize() {
        const { size } = this.store.patch.settings;
        const [w, h] = size ?? [screen.width, screen.height];
        this.box.style.setProperty('--ratio', String(w / h));
        if (this.recorder.isRecording) return;
        if (this.isFull && size) this.setSize(w, h);
        else {
            // As many pixels as the ones on the screen
            const { clientWidth, clientHeight } = this.canvas;
            this.setSize(clientWidth * devicePixelRatio, clientHeight * devicePixelRatio);
        }
    }

    private setSize(width: number, height: number) {
        [width, height] = [width, height].map(v => Math.max(2, Math.round(v)));
        if (this.canvas.width === width && this.canvas.height === height) return;
        Object.assign(this.canvas, { width, height });
    }

    // --- Clock ---

    private tick(now: number) {
        requestAnimationFrame(next => this.tick(next));
        const delta = Math.min(0.1, Math.max(0, now - this.last) / 1000);
        this.last = now;
        const { settings } = this.store.patch;
        if (this.isRunning) this.time += delta * (settings.speed ?? 1);

        const { player, midi } = this;
        const bpm = (preferences.midiClock && midi.bpm) || settings.bpm || 60;
        Object.assign(player.settings, { bpm, background: parseColor(settings.background), fixed: getFixed() });
        if (preferences.midiClock !== midi.clockInput) {
            Object.assign(midi, { clockInput: preferences.midiClock, bpm: 0 });
            if (preferences.midiClock) midi.open().catch(() => toast('MIDI is not available', 'warning'));
        }

        const engines = player.active;
        this.media.update(engines);
        this.audio.update(engines, delta, this.isRunning);
        midi.update(engines);
        this.mouse.update(engines);
        player.render(this.time);

        this.frames++;
        if (now - this.since < 100) return;
        if (now - this.since >= 1000 || this.since === 0) {
            this.fps = Math.round(this.frames * 1000 / (now - this.since));
        }
        this.emit('frame', undefined);
        if (now - this.since >= 1000) {
            this.frames = 0;
            this.since = now;
        }
    }

    fps = 0;
}
