/** Nodes which produce numbers. Evaluated on the CPU, once for each frame and only if needed. */
import { EXTERNAL_TYPES, type Cable, type PatchNode } from './types';

export type Data = number | number[];

export interface Clock {
    /** Seconds */
    time: number;
    delta: number;
    /** Beats since the start: not time * bpm, because the tempo can change */
    beats: number;
    frame: number;
}

interface State {
    frame: number;
    value: Data;
    /** Condition: current side and time of the last change */
    result?: boolean;
    changedAt?: number;
}

type Combine = (a: number, b: number) => number;

const COMBINE: Record<string, Combine> = {
    add: (a, b) => a + b,
    subtract: (a, b) => a - b,
    multiply: (a, b) => a * b,
    divide: (a, b) => (b === 0 ? 0 : a / b),
    min: Math.min,
    max: Math.max,
    power: (a, b) => Math.sign(a) * Math.abs(a) ** b,
    modulo: (a, b) => (b === 0 ? 0 : ((a % b) + b) % b),
    average: (a, b) => a + b // Divided at the end
};

const TRANSFORM: Record<string, (a: number) => number> = {
    absolute: Math.abs,
    negate: a => -a,
    invert: a => 1 - a,
    round: Math.round,
    floor: Math.floor,
    ceil: Math.ceil,
    sqrt: a => Math.sign(a) * Math.sqrt(Math.abs(a)),
    sine: Math.sin
};

export const MATH_OPERATIONS = [...Object.keys(COMBINE), ...Object.keys(TRANSFORM)];

/** Element by element: the shorter list starts again */
function zip(a: Data, b: Data, combine: Combine): Data {
    if (typeof a === 'number' && typeof b === 'number') return combine(a, b);
    const [x, y] = [[a].flat(), [b].flat()];
    if (x.length === 0 || y.length === 0) return 0;
    return Array.from({ length: Math.max(x.length, y.length) }, (_, i) => combine(x[i % x.length], y[i % y.length]));
}

const map = (value: Data, transform: (a: number) => number): Data => (typeof value === 'number' ? transform(value) : value.map(transform));

const finite = (value: number) => (Number.isFinite(value) ? value : 0);

export const toNumber = (value: Data | undefined): number => (Array.isArray(value) ? finite(value[0] ?? 0) : finite(value ?? 0));

/** Always the same sequence, so that a recording is identical to the preview */
function random(seed: number): number {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
}

/** Value between 0 and 1 */
function wave(shape: string, phase: number, width: number): number {
    const step = Math.floor(phase);
    const t = phase - step;
    switch (shape) {
        case 'triangle': return 1 - Math.abs(2 * t - 1);
        case 'saw': return t;
        case 'square': return t < width ? 1 : 0;
        case 'steps': return random(step);
        case 'random': return random(step) + (random(step + 1) - random(step)) * t * t * (3 - 2 * t);
        default: return 0.5 - 0.5 * Math.cos(t * Math.PI * 2);
    }
}

function compare(a: number, b: number, operator: string): boolean {
    switch (operator) {
        case '<': return a < b;
        case '>=': return a >= b;
        case '<=': return a <= b;
        case '=': return Math.abs(a - b) < 1e-6;
        case '!=': return Math.abs(a - b) >= 1e-6;
        default: return a > b;
    }
}

export class DataGraph {
    private nodes = new Map<string, PatchNode>();
    private cables = new Map<string, Cable>();
    private states = new Map<string, State>();
    /** Values from outside: audio, MIDI, mouse... */
    private externals = new Map<string, Data>();
    clock: Clock = { time: 0, delta: 0, beats: 0, frame: 0 };

    update(nodes: Map<string, PatchNode>, cables: Map<string, Cable>) {
        this.nodes = nodes;
        this.cables = cables;
        for (const id of this.states.keys()) if (!nodes.has(id)) this.states.delete(id);
    }

    reset() {
        this.states.clear();
    }

    setExternal(node: string, port: string, value: Data) {
        this.externals.set(`${node}|${port}`, value);
    }

    /** Value carried by the cable connected to a port */
    readPort(node: string, port: string): Data | undefined {
        const cable = this.cables.get(`${node}|${port}`);
        if (!cable) return undefined;
        const { gain = 1, offset = 0 } = cable;
        const value = this.read(cable.from.node, cable.from.port);
        return gain === 1 && offset === 0 ? value : map(value, v => v * gain + offset);
    }

    /** Current value of a node, to show it */
    peek(node: string, port = 'out'): Data {
        return this.read(node, port);
    }

    /** True once the value has been different for enough time, and over the tolerance */
    evaluateCondition(node: PatchNode): boolean {
        const { time, frame } = this.clock;
        const state = this.getState(node.id);
        if (state.frame === frame && state.result !== undefined) return state.result;

        const value = toNumber(this.input(node, 'value', 0));
        const threshold = toNumber(this.input(node, 'threshold', 0.5));
        const operator = String(node.params?.operator ?? '>');
        const tolerance = Number(node.params?.tolerance ?? 0);
        const hold = Number(node.params?.hold ?? 0);

        let result = compare(value, threshold, operator);
        const ordered = operator !== '=' && operator !== '!=';
        if (state.result !== undefined && result !== state.result) {
            const isNear = ordered && Math.abs(value - threshold) <= tolerance;
            const isEarly = state.changedAt !== undefined && time >= state.changedAt && time - state.changedAt < hold;
            if (isNear || isEarly) result = state.result;
        }
        if (result !== state.result) state.changedAt = time;
        state.result = result;
        state.frame = frame;
        return result;
    }

    private getState(id: string): State {
        let state = this.states.get(id);
        if (!state) this.states.set(id, state = { frame: -1, value: 0 });
        return state;
    }

    private input(node: PatchNode, port: string, fallback: number): Data {
        const value = this.readPort(node.id, port) ?? node.params?.[port] ?? fallback;
        return typeof value === 'boolean' || typeof value === 'string' ? Number(value) || 0 : value;
    }

    private read(id: string, port: string): Data {
        const node = this.nodes.get(id);
        if (!node) return 0;
        if ((EXTERNAL_TYPES as readonly string[]).includes(node.type)) return this.externals.get(`${id}|${port}`) ?? 0;

        const state = this.getState(id);
        if (node.type === 'condition') {
            const side = this.evaluateCondition(node) ? 'ifTrue' : 'ifFalse';
            return this.input(node, side, side === 'ifTrue' ? 1 : 0);
        }
        // Already read in this frame, or in a loop: the last value
        if (state.frame === this.clock.frame) return state.value;
        const isFirst = state.frame < 0;
        state.frame = this.clock.frame;
        state.value = map(this.evaluate(node, state, isFirst), finite);
        return state.value;
    }

    private evaluate(node: PatchNode, state: State, isFirst: boolean): Data {
        const { time, delta, beats } = this.clock;
        const number = (port: string, fallback: number) => toNumber(this.input(node, port, fallback));
        const clock = () => (node.params?.unit === 'beats' ? beats : time);

        switch (node.type) {
            case 'number':
                return this.input(node, 'value', 0);

            case 'lfo': {
                const phase = clock() / Math.max(number('period', 1), 1e-3) + number('phase', 0);
                const [min, max] = [number('min', 0), number('max', 1)];
                return min + (max - min) * wave(String(node.params?.shape ?? 'sine'), phase, number('width', 0.5));
            }

            case 'sequence': {
                const values = [node.params?.values ?? 0].flat().map(v => Number(v) || 0);
                if (values.length === 0) return 0;
                const position = clock() / Math.max(number('period', 1), 1e-3) + number('phase', 0);
                const step = Math.floor(position);
                const at = (index: number) => values[((index % values.length) + values.length) % values.length];
                // The last part of each step moves to the next value
                const glide = Math.min(1, Math.max(0, number('glide', 0)));
                const t = glide > 0 ? Math.max(0, position - step - 1 + glide) / glide : 0;
                return at(step) + (at(step + 1) - at(step)) * t * t * (3 - 2 * t);
            }

            case 'math': {
                const operation = String(node.params?.operation ?? 'add');
                const values = (node.inputs ?? []).map(id => this.input(node, `in.${id}`, 0));
                if (values.length === 0) return 0;
                if (TRANSFORM[operation]) return map(values[0], TRANSFORM[operation]);
                const total = values.reduce((a, b) => zip(a, b, COMBINE[operation] ?? COMBINE.add));
                return operation === 'average' ? map(total, v => v / values.length) : total;
            }

            case 'smooth': {
                const target = this.input(node, 'value', 0);
                const seconds = number('time', 0.2);
                if (isFirst || seconds <= 0) return target;
                // Independent from the frame rate
                const amount = 1 - Math.exp(-delta / seconds);
                return zip(state.value, target, (a, b) => a + (b - a) * amount);
            }
        }
        return 0;
    }
}
