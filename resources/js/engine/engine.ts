/**
 * Draws a scene on a canvas.
 *
 *     const engine = new Engine(canvas, { library });
 *     engine.setGraph(scene.graph);          // Compiled in background, then replaces the current one
 *     engine.setParam('node', 'speed', 2);   // Immediate, nothing is compiled
 *     engine.render(seconds);
 */
import { compile, getMainImage, isWhole, OUTPUT_PLACE, SCREEN, type CompileOptions, type Instance, type Plan, type Program, type TextureRef } from './compiler';
import { DataGraph, toNumber, type Data } from './data';
import { GL, type CompiledProgram, type PendingProgram, type Target } from './gl';
import { buildGraph, getStoredValue, type Graph, type ImageNode } from './graph';
import { FIT_MODES, type EngineError, type ParamDef, type PatchGraph, type Value } from './types';

export type MediaSource = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | OffscreenCanvas | ImageBitmap | ImageData;

export interface EngineOptions {
    /** GLSL of the nodes by slug */
    library?: Map<string, string>;
    onError?: (errors: EngineError[]) => void;
    /** The new graph is on the screen */
    onReady?: () => void;
    /** Engines on the same canvas share its context */
    gl?: GL;
}

export interface RenderOptions {
    /** Default: time * bpm. To be given if the tempo changes while playing. */
    beats?: number;
    /** Draw in a texture instead of the canvas */
    target?: Target;
}

export interface Stats {
    /** Programs run in the last frame */
    passes: number;
    /** Programs of the graph */
    programs: number;
    textures: number;
    bytes: number;
}

interface History {
    /** Last frame */
    read: Target;
    write: Target;
    drawn: boolean;
}

interface Media {
    source: MediaSource;
    texture: WebGLTexture;
    ratio: number;
    lastTime: number;
}

/** Weights of the sides of a route or switch */
interface Fade {
    weights: number[];
    frame: number;
    wasOn?: boolean;
}

interface Frame {
    values: Map<string, Data>;
    active: Map<string, boolean>;
    /** Nodes to draw, in order */
    order: string[];
    /** How many programs still have to read each texture */
    pending: Map<string, number>;
    transient: Map<string, Target>;
    sizes: Map<string, [number, number]>;
}

export class Engine {
    readonly gl: GL;
    readonly data = new DataGraph();
    private library: Map<string, string>;
    private plan: Plan | null = null;
    private next: { plan: Plan; pending: Map<string, PendingProgram> } | null = null;
    private programs = new Map<string, CompiledProgram>();
    private histories = new Map<string, History>();
    private media = new Map<string, Media>();
    private fades = new Map<string, Fade>();
    private lastTime: number | null = null;
    private frameCount = 0;
    private isLost = false;
    /** Where the outputs are drawn */
    private screen: WebGLFramebuffer | null = null;
    private patch: PatchGraph = { nodes: [], cables: [] };
    /** Of the last compilation, even if it failed */
    private compiledFor: CompileOptions | null = null;
    settings = { bpm: 30, background: [0, 0, 0] as number[], transparent: false, quality: 1, fixed: 'choices' as CompileOptions['fixed'] };
    stats: Stats = { passes: 0, programs: 0, textures: 0, bytes: 0 };

    constructor(readonly canvas: HTMLCanvasElement | OffscreenCanvas, private options: EngineOptions = {}) {
        this.library = options.library ?? new Map();
        this.gl = options.gl ?? new GL(canvas);
        canvas.addEventListener('webglcontextlost', this.onLost);
    }

    private onLost = (event: Event) => {
        event.preventDefault();
        this.isLost = true;
        this.options.onError?.([{ message: 'The graphics card has been reset: a shader may be too heavy. Reload the page.' }]);
    };

    /** Graph on the screen */
    get graph(): Graph | null {
        return this.plan?.graph ?? null;
    }

    /** A new graph is not on the screen yet */
    get isCompiling(): boolean {
        return this.next !== null;
    }

    setLibrary(library: Map<string, string>) {
        this.library = library;
    }

    /** The current graph stays on the screen until the new one is compiled, or if it has errors */
    setGraph(patch: PatchGraph) {
        this.patch = patch;
        this.compiledFor = this.getCompileOptions();
        const plan = compile(buildGraph(patch, this.library), this.compiledFor);
        if (plan.errors.length > 0) this.options.onError?.(plan.errors);

        const pending = new Map<string, PendingProgram>();
        for (const { source } of plan.programs.values()) {
            if (this.programs.has(source) || pending.has(source)) continue;
            pending.set(source, this.next?.pending.get(source) ?? this.gl.startProgram(source));
            this.next?.pending.delete(source);
        }
        this.next?.pending.forEach(({ program }) => this.gl.gl.deleteProgram(program));
        this.next = { plan, pending };
        this.activate(false);
    }

    private getCompileOptions(): CompileOptions {
        const { quality, transparent, fixed } = this.settings;
        return { direct: quality === 1, transparent, fixed };
    }

    /** Wait for the new graph (recording, tests) */
    finish() {
        this.activate(true);
    }

    /** Go on with the compilation, without drawing */
    poll() {
        this.activate(false);
    }

    private activate(wait: boolean) {
        if (!this.next) return;
        const { plan, pending } = this.next;
        if (!wait && ![...pending.values()].every(program => this.gl.isReady(program))) return;
        this.next = null;

        const errors: EngineError[] = [];
        for (const [source, program] of pending) {
            const result = this.gl.finishProgram(program);
            if (typeof result !== 'string') this.programs.set(source, result);
            else errors.push(...readLog(result, [...plan.programs.values()].find(p => p.source === source)!));
        }
        if (errors.length > 0) {
            this.options.onError?.(errors);
            return;
        }

        this.plan = plan;
        this.data.update(plan.graph.nodes, plan.graph.dataCables);
        for (const [id, history] of this.histories) {
            if (plan.history.has(id)) continue;
            this.gl.release(history.read);
            this.gl.release(history.write);
            this.histories.delete(id);
        }
        for (const id of this.fades.keys()) if (!plan.graph.nodes.has(id)) this.fades.delete(id);
        for (const id of this.media.keys()) if (!plan.graph.images.has(id)) this.setMedia(id, null);
        this.gl.trim();

        // Programs of recent graphs are kept, so that undo is immediate
        const used = new Set([...plan.programs.values()].map(p => p.source));
        for (const [source, program] of this.programs) {
            if (used.has(source)) program.lastUse = this.frameCount;
            else if (this.programs.size > used.size + 32) {
                this.gl.gl.deleteProgram(program.program);
                this.programs.delete(source);
            }
        }
        this.options.onReady?.();
    }

    setParam(node: string, key: string, value: Value) {
        const getState = () => {
            const plan = this.next?.plan ?? this.plan;
            const target = plan?.graph.nodes.get(node);
            if (!plan || !target) return '';
            // Written in the code, or an output which starts or stops to take the whole screen
            const isPlace = key in OUTPUT_PLACE && target.type === 'output';
            const [, id, name] = /^layer\.(.+)\.(\w+)$/.exec(key) ?? [];
            const row = target.layers?.find(l => l.id === id);
            return JSON.stringify([
                plan.fixed.has(`${node}|${key}`) ? (name === 'visible' ? row?.visible : getStoredValue(target, key)) : null,
                isPlace && isWhole(plan.graph, node), name && !!row?.rect
            ]);
        };
        const before = getState();
        for (const graph of [this.plan?.graph, this.next?.plan.graph]) {
            const target = graph?.nodes.get(node);
            if (!target) continue;
            const layer = /^layer\.(.+)\.(\w+)$/.exec(key);
            if (!layer) (target.params ??= {})[key] = value;
            else {
                const row = target.layers?.find(l => l.id === layer[1]);
                if (!row) continue;
                if (['x', 'y', 'width', 'height'].includes(layer[2])) (row.rect ??= { x: 0, y: 0, width: 100, height: 100 })[layer[2] as 'x'] = Number(value);
                else Object.assign(row, { [layer[2]]: value });
            }
        }
        if (before !== getState()) this.setGraph(this.patch);
    }

    /** Content of a media node. Videos are read again when they change. */
    setMedia(node: string, source: MediaSource | null) {
        const current = this.media.get(node);
        if (current && current.source === source) return;
        if (!source) {
            if (current) this.gl.gl.deleteTexture(current.texture);
            this.media.delete(node);
            return;
        }
        this.media.set(node, { source, texture: current?.texture ?? this.gl.createMediaTexture(), ratio: 0, lastTime: -1 });
    }

    /** Forget the previous frames */
    reset() {
        this.lastTime = null;
        this.data.reset();
        this.fades.clear();
        for (const { read, write } of this.histories.values()) [read, write].forEach(t => this.gl.clear(t));
    }

    // =========================================================================================
    // FRAME
    // =========================================================================================

    /** @param time - Seconds: with the same times the result is always the same */
    render(time: number, { beats = time * this.settings.bpm / 60, target }: RenderOptions = {}) {
        if (this.isLost) return;
        const used = this.compiledFor;
        const wanted = this.getCompileOptions();
        if (used && (Object.keys(wanted) as (keyof CompileOptions)[]).some(key => used[key] !== wanted[key])) this.setGraph(this.patch);
        this.activate(false);
        if (!this.plan) return;

        this.frameCount++;
        const delta = this.lastTime === null ? 0 : Math.max(0, time - this.lastTime);
        this.lastTime = time;
        this.data.clock = { time, delta, beats, frame: this.frameCount };
        this.screen = target?.framebuffer ?? null;
        this.uploadMedia();

        const frame: Frame = {
            values: new Map(), active: new Map(), order: [], pending: new Map(), transient: new Map(), sizes: new Map()
        };
        this.collect(frame);
        this.clearClosedRoutes(frame);

        for (const id of frame.order) this.draw(id, frame);

        for (const id of frame.order) {
            const history = this.histories.get(id);
            if (history) [history.read, history.write, history.drawn] = [history.write, history.read, false];
        }
        this.stats = { passes: frame.order.length, programs: this.plan.programs.size, ...this.gl.memory };
    }

    private uploadMedia() {
        for (const media of this.media.values()) {
            const { source } = media;
            let [width, height] = [source.width, source.height] as [number, number];
            if (source instanceof HTMLVideoElement) {
                if (source.readyState < 2 || source.currentTime === media.lastTime) continue;
                media.lastTime = source.currentTime;
                [width, height] = [source.videoWidth, source.videoHeight];
            } else if (source instanceof HTMLImageElement) {
                if (media.ratio > 0 || !source.complete || source.naturalWidth === 0) continue;
                [width, height] = [source.naturalWidth, source.naturalHeight];
            } else if (source instanceof ImageBitmap && media.ratio > 0) continue;
            if (!width || !height) continue;
            this.gl.upload(media.texture, source);
            media.ratio = width / height;
        }
    }

    /** Find what is needed from the screen backwards: nothing else is drawn */
    private collect(frame: Frame) {
        const plan = this.plan!;
        const visited = new Set<string>();
        const later: string[] = [];

        const visit = (id: string) => {
            if (visited.has(id)) return;
            visited.add(id);
            const read = new Set<string>();
            this.walk(plan.programs.get(id)!.root, frame, ref => {
                if (ref.kind === 'pass') read.add(ref.node);
                else if (ref.kind === 'feedback') later.push(ref.node);
            });
            for (const node of read) {
                visit(node);
                frame.pending.set(node, (frame.pending.get(node) ?? 0) + 1);
            }
            frame.order.push(id);
        };
        visit(SCREEN);
        // Read in the next frame
        while (later.length > 0) visit(later.pop()!);
        frame.order.push(...frame.order.splice(frame.order.indexOf(SCREEN), 1));

        // Resolution: the biggest one requested by who reads the texture
        const { width, height } = this.canvas;
        const enlarge = (id: string, w: number, h: number) => {
            const [a, b] = frame.sizes.get(id) ?? [0, 0];
            frame.sizes.set(id, [Math.max(a, w), Math.max(b, h)]);
        };
        frame.sizes.set(SCREEN, [width, height]);
        for (const id of [SCREEN, ...frame.order.filter(n => n !== SCREEN).reverse()]) {
            const size = frame.sizes.get(id) ?? [width, height];
            for (const { ref } of plan.programs.get(id)!.samplers) {
                if (ref.kind !== 'pass' && ref.kind !== 'feedback') continue;
                if (ref.kind === 'feedback' && ref.node === id) continue;
                // The screen also reads textures inside of the chains which are joined to it
                const isOutput = id === SCREEN && plan.graph.images.get(ref.node)?.kind === 'output';
                enlarge(ref.node, ...(isOutput ? this.getOutputSize(ref.node, frame) : size));
            }
            if (!frame.sizes.has(id)) frame.sizes.set(id, size as [number, number]);
        }
    }

    /** Images really read by a program: the branches turned off are skipped */
    private walk(instance: Instance, frame: Frame, onRead: (ref: TextureRef) => void) {
        if (instance.node !== SCREEN && !this.isActive(instance.node, frame)) return;
        for (const { port, modulator, ref } of instance.inputs) {
            if (!modulator && !this.isNeeded(instance.node, port, frame)) continue;
            if (ref.kind === 'inline') this.walk(ref.instance, frame, onRead);
            else if (ref.kind === 'pass' && !this.isActive(ref.node, frame)) continue;
            else onRead(ref);
        }
        const node = this.plan!.graph.images.get(instance.node);
        if (node?.definition.usesPrevious) onRead({ kind: 'feedback', node: instance.node });
    }

    /** False after a closed route */
    private isActive(id: string, frame: Frame): boolean {
        const plan = this.plan!;
        if (!plan.switchable.has(id)) return true;
        let active = frame.active.get(id);
        if (active === undefined) {
            const node = plan.graph.images.get(id)!;
            const previous = getMainImage(node);
            active = (node.kind !== 'gate' || this.getWeight(node, 0) > 0) && (!previous || this.isActive(previous, frame));
            frame.active.set(id, active);
        }
        return active;
    }

    private isNeeded(id: string, port: string, frame: Frame): boolean {
        if (id === SCREEN) return this.getNumber(port, 'opacity', frame, 1) > 0 && this.isActive(port, frame);
        const node = this.plan!.graph.images.get(id)!;
        if (node.kind === 'layers' && port !== 'base') {
            return this.getNumber(node.source.id, `layer.${port.slice(port.indexOf('.') + 1)}.opacity`, frame, 1) > 0;
        }
        if (node.kind === 'switch') return this.getWeight(node, node.source.inputs!.indexOf(port.slice(3))) > 0;
        return true;
    }

    // --- Routes ---

    /** Gate: its opacity. Switch: weight of an input. */
    private getWeight({ source, kind, side }: ImageNode, index: number): number {
        const count = kind === 'switch' ? source.inputs?.length ?? 0 : 2;
        let fade = this.fades.get(source.id);
        const isFirst = !fade || fade.weights.length !== count;
        if (isFirst) this.fades.set(source.id, fade = { weights: Array(count).fill(0), frame: -1 });
        if (fade!.frame !== this.frameCount) {
            fade!.frame = this.frameCount;
            let selected: number;
            if (kind === 'switch') {
                const value = Math.floor(toNumber(this.data.readPort(source.id, 'index') ?? Number(source.params?.index ?? 0)));
                selected = count > 0 ? ((value % count) + count) % count : 0;
            } else selected = this.data.evaluateCondition(source) ? 0 : 1;

            const seconds = Number(source.params?.fade ?? 0);
            const step = isFirst || seconds <= 0 ? 1 : this.data.clock.delta / seconds;
            fade!.weights = fade!.weights.map((w, i) => (i === selected ? Math.min(1, w + step) : Math.max(0, w - step)));
        }
        return fade!.weights[kind === 'switch' ? index : side ? 0 : 1] ?? 0;
    }

    /** By default a loop waits frozen while its route is closed. With "whenOff: clear" it starts again from nothing. */
    private clearClosedRoutes(frame: Frame) {
        for (const [id, history] of this.histories) {
            if (!this.plan!.switchable.has(id)) continue;
            let node: ImageNode | undefined = this.plan!.graph.images.get(id);
            while (node && node.kind !== 'gate') node = this.plan!.graph.images.get(getMainImage(node)!);
            if (node?.source.params?.whenOff !== 'clear') continue;

            const key = `${id}|loop`;
            const isOn = this.isActive(id, frame);
            const state = this.fades.get(key);
            if (state?.wasOn && !isOn) [history.read, history.write].forEach(t => this.gl.clear(t));
            this.fades.set(key, { weights: [], frame: 0, wasOn: isOn });
        }
    }

    // --- Values ---

    private getValue(node: string, key: string, frame: Frame): Value | Data | undefined {
        const id = `${node}|${key}`;
        const cached = frame.values.get(id);
        if (cached !== undefined) return cached;
        const driven = this.data.readPort(node, key);
        if (driven === undefined) return getStoredValue(this.plan!.graph.nodes.get(node)!, key);
        // A hidden layer stays hidden
        const layer = /^layer\.(.+)\.opacity$/.exec(key);
        const isHidden = layer && this.plan!.graph.nodes.get(node)!.layers?.find(l => l.id === layer[1])?.visible === false;
        const value = isHidden ? 0 : driven;
        frame.values.set(id, value);
        return value;
    }

    private getNumber(node: string, key: string, frame: Frame, fallback: number): number {
        if (key === 'opacity' && this.plan!.graph.nodes.get(node)?.params?.visible === false) return 0;
        const value = this.getValue(node, key, frame);
        return typeof value === 'number' || Array.isArray(value) ? toNumber(value) : fallback;
    }

    /** An output has the resolution of the space it takes. If its size is animated, the one of the screen. */
    private getOutputSize(id: string, frame: Frame): [number, number] {
        const { graph } = this.plan!;
        const { width, height } = this.canvas;
        const scale = this.settings.quality * Math.min(2, Math.max(0.05, this.getNumber(id, 'resolution', frame, 1)));
        const isAnimated = graph.dataCables.has(`${id}|width`) || graph.dataCables.has(`${id}|height`);
        const isWhole = isAnimated || graph.nodes.get(id)?.params?.fit === 'crop';
        const side = (size: number, key: string) => {
            const part = isWhole ? 1 : Math.min(1, Math.max(0, this.getNumber(id, key, frame, 100) / 100));
            return Math.min(this.gl.maxSize, Math.max(2, Math.round(size * part * scale)));
        };
        return [side(width, 'width'), side(height, 'height')];
    }

    private getUniform(node: string, param: ParamDef, frame: Frame): Value | Data {
        const { graph } = this.plan!;
        if (node === SCREEN) {
            if (param.name === 'background') return this.settings.background;
            if (param.name === 'transparent') return this.settings.transparent;
            const dot = param.key.lastIndexOf('.');
            const [output, key] = [param.key.slice(0, dot), param.key.slice(dot + 1)];
            if (key === 'opacity') return this.isActive(output, frame) ? this.getNumber(output, key, frame, 1) : 0;
            if (key === 'fit') return Math.max(0, FIT_MODES.indexOf((graph.nodes.get(output)!.params?.fit ?? 'cover') as 'cover'));
            if (key === 'ratio') {
                const [w, h] = frame.sizes.get(output) ?? [1, 1];
                return w / h;
            }
            return this.getValue(output, key, frame) ?? param.default;
        }

        const image = graph.images.get(node)!;
        if (param.name === 'weight' && image.kind === 'gate') return this.getWeight(image, 0);
        if (image.kind === 'switch') return this.getWeight(image, Number(param.key.slice(7)));
        if (image.kind === 'media' && param.name === 'ratio') return this.media.get(node)?.ratio ?? 0;

        const value = this.getValue(image.source.id, param.key, frame) ?? param.default;
        if (!Array.isArray(param.default)) return value;
        // Single components of a vector can be driven too: "center.x"
        const list = Array.isArray(value) ? value : param.default.map(() => Number(value));
        return param.default.map((component, i) => {
            const driven = this.data.readPort(image.source.id, `${param.key}.${'xyzw'[i]}`);
            return driven === undefined ? list[i] ?? component : toNumber(driven);
        });
    }

    // --- Drawing ---

    private getHistory(id: string, width: number, height: number): History {
        let history = this.histories.get(id);
        if (history && history.read.width === width && history.read.height === height) return history;

        const [read, write] = [this.gl.acquire(width, height), this.gl.acquire(width, height)];
        [read, write].forEach(t => this.gl.clear(t));
        if (history) {
            this.gl.copy(history.read, read);
            this.gl.release(history.read);
            this.gl.release(history.write);
        }
        this.histories.set(id, history = { read, write, drawn: false });
        return history;
    }

    private getTexture(ref: TextureRef, frame: Frame): WebGLTexture {
        switch (ref.kind) {
            case 'media': return this.media.get(ref.node)?.ratio ? this.media.get(ref.node)!.texture : this.gl.empty;
            case 'feedback': return this.isActive(ref.node, frame) ? this.histories.get(ref.node)?.read.texture ?? this.gl.empty : this.gl.empty;
            case 'pass': {
                const history = this.histories.get(ref.node);
                if (history?.drawn) return history.write.texture;
                return frame.transient.get(ref.node)?.texture ?? this.gl.empty;
            }
        }
        return this.gl.empty;
    }

    private draw(id: string, frame: Frame) {
        const { gl } = this.gl;
        const program = this.plan!.programs.get(id)!;
        const compiled = this.programs.get(program.source)!;
        const [width, height] = frame.sizes.get(id)!;

        let framebuffer = this.screen;
        if (id !== SCREEN) {
            if (this.plan!.history.has(id)) framebuffer = this.getHistory(id, width, height).write.framebuffer;
            else {
                const target = this.gl.acquire(width, height);
                frame.transient.set(id, target);
                framebuffer = target.framebuffer;
            }
        }

        gl.useProgram(compiled.program);
        const set = (name: string, apply: (location: WebGLUniformLocation) => void) => {
            const location = compiled.uniforms.get(name);
            if (location) apply(location); // Unused uniforms are removed by the browser
        };

        const { time, delta } = this.data.clock;
        set('time', l => gl.uniform1f(l, time));
        set('delta', l => gl.uniform1f(l, delta));
        set('bpm', l => gl.uniform1f(l, this.settings.bpm));
        set('resolution', l => gl.uniform2f(l, width, height));
        set('aspect', l => gl.uniform1f(l, width / height));

        for (const { uniform, node, param } of program.uniforms) {
            set(uniform, l => this.setUniform(l, param, this.getUniform(node, param, frame)));
        }
        for (const { uniform, node, key } of program.modulations) {
            const { cable } = this.plan!.graph.images.get(node)!.modulators.get(key) as { cable: { gain?: number; offset?: number } } & object;
            set(uniform, l => gl.uniform2f(l, cable.gain ?? 1, cable.offset ?? 0));
        }
        for (const { uniform, node } of program.switches) set(uniform, l => gl.uniform1i(l, this.isActive(node, frame) ? 1 : 0));

        program.samplers.forEach(({ name, ref }, unit) => {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, this.getTexture(ref, frame));
            set(name, l => gl.uniform1i(l, unit));
        });
        gl.activeTexture(gl.TEXTURE0);

        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.viewport(0, 0, width, height);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        const history = this.histories.get(id);
        if (history) history.drawn = true;

        // Textures already read by everyone are used again in this frame
        const read = new Set<string>();
        this.walk(program.root, frame, ref => ref.kind === 'pass' && read.add(ref.node));
        for (const node of read) {
            const left = frame.pending.get(node)! - 1;
            frame.pending.set(node, left);
            const target = frame.transient.get(node);
            if (left === 0 && target) {
                this.gl.release(target);
                frame.transient.delete(node);
            }
        }
    }

    private setUniform(location: WebGLUniformLocation, param: ParamDef, value: Value | Data) {
        const { gl } = this.gl;
        if (Array.isArray(param.default)) {
            const list = value as number[];
            if (param.type === 'vec2') gl.uniform2f(location, list[0], list[1]);
            else if (param.type === 'vec3') gl.uniform3f(location, list[0], list[1], list[2]);
            else gl.uniform4f(location, list[0], list[1], list[2], list[3]);
            return;
        }
        let number: number;
        if (typeof value === 'string') number = param.options ? Math.max(0, param.options.indexOf(value)) : Number(value) || 0;
        else if (typeof value === 'boolean') number = value ? 1 : 0;
        else number = toNumber(value);

        if (param.type === 'float') gl.uniform1f(location, number);
        else if (param.type === 'bool') gl.uniform1i(location, number > 0.5 ? 1 : 0);
        else gl.uniform1i(location, Math.round(number));
    }

    dispose() {
        this.canvas.removeEventListener('webglcontextlost', this.onLost);
        for (const id of [...this.media.keys()]) this.setMedia(id, null);
        this.programs.forEach(({ program }) => this.gl.gl.deleteProgram(program));
        this.histories.forEach(({ read, write }) => [read, write].forEach(t => this.gl.release(t)));
        this.histories.clear();
        if (this.options.gl) return;
        this.gl.dispose();
        this.gl.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
}

/** "ERROR: 3:12: message" => line 12 of the third node of the program */
function readLog(log: string, program: Program): EngineError[] {
    const errors = [...log.matchAll(/ERROR:\s*(\d+):(\d+):\s*([^\n\0]*)/g)].map(([, source, line, message]) => {
        const node = program.instances[Number(source) - 1]?.node;
        // Names have a prefix in the program
        const text = message.replace(/\bn\d+x(?=\w)/g, '');
        return node ? { node, line: Number(line), message: text } : { message: text };
    });
    return errors.length > 0 ? errors : [{ node: program.node === SCREEN ? undefined : program.node, message: log.trim() }];
}
