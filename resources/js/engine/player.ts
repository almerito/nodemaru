/**
 * Plays the scenes of a patch on one canvas, one after the other, with transitions.
 *
 *     player.show(scene);        // One scene, e.g. the one which is being edited
 *     player.play(scenes, 0);    // All of them
 *     player.render(seconds);
 */
import { Engine, type EngineOptions, type RenderOptions } from './engine';
import { GL, type CompiledProgram, type Target } from './gl';
import { TRANSITIONS, type PatchGraph, type PatchScene } from './types';

export interface PlayerOptions extends Pick<EngineOptions, 'library' | 'onError'> {
    /** A scene starts to be visible */
    onScene?: (scene: PatchScene) => void;
}

const TRANSITION = `#version 300 es
precision highp float;
in vec2 nm_uv;
out vec4 result;
uniform sampler2D from;
uniform sampler2D to;
uniform float progress;
uniform float aspect;
uniform int type;

float random(vec2 p) {
    p = fract(p * vec2(0.1031, 0.1137));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x);
}

void main() {
    vec2 uv = nm_uv;
    float t = smoothstep(0.0, 1.0, progress);
    float amount = t; // How much of the new scene
    float peak = 1.0 - abs(2.0 * progress - 1.0);

    if (type == 2) {
        result = progress < 0.5 ? texture(from, uv) * (1.0 - progress * 2.0) : texture(to, uv) * (progress * 2.0 - 1.0);
        result.a = 1.0;
        return;
    }
    if (type == 3) amount = smoothstep(uv.x - 0.02, uv.x + 0.02, t * 1.04 - 0.02);
    else if (type == 4) amount = smoothstep(uv.y - 0.02, uv.y + 0.02, t * 1.04 - 0.02);
    else if (type == 5) {
        float radius = length(vec2(aspect, 1.0)) * 0.5;
        float d = length((uv - 0.5) * vec2(aspect, 1.0));
        amount = 1.0 - smoothstep(t * (radius + 0.02) - 0.02, t * (radius + 0.02), d);
    } else if (type == 6) {
        // Bright parts go first
        float level = 1.0 - dot(texture(from, uv).rgb, vec3(0.2126, 0.7152, 0.0722));
        amount = smoothstep(level * 0.8, level * 0.8 + 0.2, t);
        uv.y += (1.0 - amount) * t * 0.15;
    } else if (type == 7) {
        float cells = mix(400.0, 12.0, peak);
        vec2 grid = vec2(cells * aspect, cells);
        if (peak > 0.02) uv = (floor(uv * grid) + 0.5) / grid;
    } else if (type == 8) {
        vec4 old = texture(from, (uv - 0.5) * (1.0 - 0.6 * t) + 0.5);
        vec4 next = texture(to, (uv - 0.5) * (1.6 - 0.6 * t) + 0.5);
        result = mix(old, next, t);
        return;
    } else if (type == 9) {
        float turn = floor(progress * 24.0);
        float row = floor(uv.y * 24.0);
        float jump = random(vec2(row, turn)) - 0.5;
        uv.x += jump * peak * peak * 0.4;
        amount = step(random(vec2(row + 7.0, turn + 3.0)), t);
        vec2 split = vec2(0.02 * peak, 0.0);
        result = mix(vec4(texture(from, uv + split).r, texture(from, uv).g, texture(from, uv - split).b, 1.0),
            vec4(texture(to, uv + split).r, texture(to, uv).g, texture(to, uv - split).b, 1.0), amount);
        return;
    }
    result = mix(texture(from, uv), texture(to, uv), amount);
}`;

const UNITS = { seconds: 1, minutes: 60 };

export class Player {
    readonly gl: GL;
    settings = { bpm: 30, background: [0, 0, 0] as number[], quality: 1, fixed: 'choices' as Engine['settings']['fixed'] };
    private engines: [Engine, Engine];
    /** Scene of each engine */
    private scenes: [PatchScene | null, PatchScene | null] = [null, null];
    private program: CompiledProgram | null = null;

    private list: PatchScene[] | null = null;
    private following: PatchScene | null = null;
    private transition: { type: number; seconds: number; start: number } | null = null;
    private time = 0;
    private beats = 0;
    private isStarted = false;
    /** When the current scene started */
    private since = { time: 0, beats: 0, isOver: false };

    constructor(readonly canvas: HTMLCanvasElement, private options: PlayerOptions = {}) {
        this.gl = new GL(canvas);
        const create = () => new Engine(canvas, { library: options.library, onError: options.onError, gl: this.gl });
        this.engines = [create(), create()];
    }

    /** Engine of the scene on the screen */
    get engine(): Engine {
        return this.engines[0];
    }

    get scene(): PatchScene | null {
        return this.scenes[0];
    }

    get isPlaying(): boolean {
        return this.list !== null;
    }

    /** Engines which are drawing or getting ready */
    get active(): Engine[] {
        return this.engines.filter((_, i) => this.scenes[i]);
    }

    get stats() {
        return this.engine.stats;
    }

    /** Engines which have a scene: a change of its nodes goes to all of them */
    enginesOf(scene: string): Engine[] {
        return this.engines.filter((_, i) => this.scenes[i]?.id === scene);
    }

    setLibrary(library: Map<string, string>) {
        this.engines.forEach(engine => engine.setLibrary(library));
    }

    /** @param graph - Something else than the graph of the scene, e.g. to look at a single node */
    show(scene: PatchScene, graph: PatchGraph = scene.graph) {
        this.stop();
        if (this.scenes[0]?.id !== scene.id) this.engine.reset();
        this.scenes[0] = scene;
        this.applySettings();
        this.engine.setGraph(graph);
    }

    /** The scenes are read while playing: their changes are visible immediately */
    play(scenes: PatchScene[], index = 0) {
        this.stop();
        if (!scenes[index]) return;
        this.list = scenes;
        if (this.scenes[0]?.id !== scenes[index].id) this.engine.reset();
        this.scenes[0] = scenes[index];
        this.applySettings();
        this.engine.setGraph(scenes[index].graph);
        this.start();
    }

    /** The current scene stays on the screen */
    stop() {
        this.list = this.following = this.transition = null;
        this.scenes[1] = null;
    }

    /** Go to a scene now, or to the one which follows */
    next(scene = this.following) {
        if (!this.list || !scene || this.transition) return;
        if (scene !== this.following) this.prepare(scene);
        this.since.isOver = true;
    }

    /** First frame of the next playback: LFOs and loops start again */
    restart() {
        this.isStarted = false;
        this.time = this.beats = 0;
        this.engines.forEach(engine => engine.reset());
        this.since = { time: 0, beats: 0, isOver: false };
    }

    private start() {
        const scene = this.scenes[0]!;
        this.since = { time: this.time, beats: this.beats, isOver: false };
        this.options.onScene?.(scene);
        this.prepare(this.choose(scene));
    }

    /** Compile the next scene while the current one is playing */
    private prepare(scene: PatchScene | null) {
        this.following = scene;
        this.scenes[1] = scene;
        if (!scene) return;
        this.applySettings();
        this.engines[1].reset();
        this.engines[1].setGraph(scene.graph);
    }

    private choose(scene: PatchScene): PatchScene | null {
        const list = this.list!;
        const index = list.findIndex(s => s.id === scene.id);
        const others = list.filter(s => s.id !== scene.id);
        const pick = (from: PatchScene[]) => from[Math.floor(Math.random() * from.length)] ?? null;
        let next: PatchScene | null;
        switch (scene.follow ?? 'next') {
            case 'stay': return null;
            case 'previous': next = list[(index - 1 + list.length) % list.length]; break;
            case 'first': next = list[0]; break;
            case 'last': next = list[list.length - 1]; break;
            case 'random': next = pick(list); break;
            case 'random-other': next = pick(others); break;
            default: next = list[(index + 1) % list.length];
        }
        return next && next.id !== scene.id ? next : null;
    }

    private isOver(scene: PatchScene): boolean {
        const { value, unit } = scene.duration ?? { value: 0, unit: 'seconds' };
        const repeat = Math.max(1, scene.repeat ?? 1);
        if (this.since.isOver) return true;
        if (!(value > 0)) return false;
        const elapsed = unit === 'beats' ? this.beats - this.since.beats : (this.time - this.since.time) / UNITS[unit];
        return elapsed >= value * repeat;
    }

    private applySettings() {
        for (const { settings } of this.engines) Object.assign(settings, this.settings);
    }

    render(time: number) {
        const delta = Math.max(0, time - this.time);
        this.beats = this.isStarted && time >= this.time ? this.beats + delta * this.settings.bpm / 60 : time * this.settings.bpm / 60;
        this.isStarted = true;
        this.time = time;
        this.applySettings();
        if (this.list) this.advance();
        const frame: RenderOptions = { beats: this.beats };

        if (!this.transition) {
            this.engine.render(time, frame);
            // Compiled in background
            if (this.scenes[1]) this.engines[1].poll();
            return;
        }

        const { width, height } = this.canvas;
        const targets = [0, 1].map(() => this.gl.acquire(width, height)) as [Target, Target];
        this.engines.forEach((engine, i) => engine.render(time, { ...frame, target: targets[i] }));
        this.mix(targets, (time - this.transition.start) / this.transition.seconds);
        targets.forEach(target => this.gl.release(target));
    }

    private advance() {
        const [scene, next] = this.scenes;
        if (this.transition) {
            if (this.time - this.transition.start < this.transition.seconds && this.time >= this.transition.start) return;
            this.transition = null;
            this.swap();
            return;
        }
        if (!scene || !next || !this.isOver(scene) || this.engines[1].isCompiling) return;
        const { type, seconds } = next.transition ?? { type: 'none', seconds: 0 };
        if (type === 'none' || !(seconds > 0)) this.swap();
        else {
            this.transition = { type: TRANSITIONS.indexOf(type), seconds, start: this.time };
            this.options.onScene?.(next);
        }
    }

    private swap() {
        this.engines.reverse();
        this.scenes = [this.scenes[1], null];
        this.start();
    }

    private mix([from, to]: [Target, Target], progress: number) {
        const { gl } = this.gl;
        if (!this.program) {
            const result = this.gl.finishProgram(this.gl.startProgram(TRANSITION));
            if (typeof result === 'string') throw new Error(result);
            this.program = result;
        }
        const { program, uniforms } = this.program;
        gl.useProgram(program);
        [from, to].forEach((target, unit) => {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, target.texture);
        });
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1i(uniforms.get('from')!, 0);
        gl.uniform1i(uniforms.get('to')!, 1);
        gl.uniform1f(uniforms.get('progress')!, Math.min(1, Math.max(0, progress)));
        gl.uniform1f(uniforms.get('aspect')!, this.canvas.width / this.canvas.height);
        gl.uniform1i(uniforms.get('type')!, this.transition!.type);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
}
