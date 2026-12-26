/**
 * Patch format (version 3) and node definitions.
 * Everything here is plain JSON: a patch never contains JavaScript.
 */

export type Value = number | boolean | string | number[];

export interface Cable {
    id: string;
    from: { node: string; port: string };
    to: { node: string; port: string };
    /** Value carried to a parameter: source * gain + offset */
    gain?: number;
    offset?: number;
    /** Reads the previous frame. Set automatically on cables which close a loop. */
    feedback?: boolean;
}

/** Row of a Layers node. The first one is on top. */
export interface Layer {
    id: string;
    visible?: boolean;
    opacity?: number;
    blend?: BlendMode;
    /** Position and size in % of the frame, from the top left corner. Default: whole frame. */
    rect?: { x: number; y: number; width: number; height: number };
}

export interface PatchNode {
    id: string;
    /** Slug of a shader, or one of BUILTIN_TYPES */
    type: string;
    position?: { x: number; y: number };
    params?: Record<string, Value>;
    /** Custom shader written in this patch: used instead of the library */
    code?: string;
    /**
     * Compute the node once in a texture, whatever comes next. Faster if a heavy node goes to many
     * nodes which move it (rotate, repeat...), but what is outside of the frame is mirrored.
     */
    cache?: boolean;
    /** Layers node */
    layers?: Layer[];
    /** Ports of nodes with a variable number of inputs (math, switch), in order */
    inputs?: string[];
    /** Name given by the user */
    label?: string;
    /** Editor: parameters shown as ports on the node, even without a cable */
    ports?: string[];
}

export interface PatchGraph {
    nodes: PatchNode[];
    cables: Cable[];
}

export const TRANSITIONS = ['none', 'fade', 'black', 'wipe-right', 'wipe-up', 'circle', 'melt', 'pixelate', 'zoom', 'glitch'] as const;
export type Transition = typeof TRANSITIONS[number];

export const FOLLOW_ACTIONS = ['next', 'previous', 'first', 'last', 'random', 'random-other', 'stay'] as const;
export type FollowAction = typeof FOLLOW_ACTIONS[number];

export interface PatchScene {
    id: string;
    name: string;
    color?: string;
    graph: PatchGraph;
    /** How long it is played. 0: until the user changes scene. */
    duration?: { value: number; unit: 'seconds' | 'minutes' | 'beats' };
    repeat?: number;
    /** Scene which comes after this one */
    follow?: FollowAction;
    /** How this scene enters */
    transition?: { type: Transition; seconds: number };
}

export interface PatchSettings {
    bpm?: number;
    speed?: number;
    background?: string;
    /** Size of the output in pixels. Default: the one of the screen. */
    size?: [number, number];
}

export interface Patch {
    format: 3;
    settings: PatchSettings;
    scenes: PatchScene[];
}

/** Data nodes whose values come from outside of the graph */
export const EXTERNAL_TYPES = ['audio', 'midi', 'mouse', 'external'] as const;
export const DATA_TYPES = ['number', 'lfo', 'sequence', 'math', 'smooth', 'condition', ...EXTERNAL_TYPES] as const;
export const BUILTIN_TYPES = ['output', 'layers', 'route', 'switch', 'media', ...DATA_TYPES] as const;

/** Ports of the audio node which carry an image: levels by frequency, their last seconds, and the wave */
export const AUDIO_IMAGES = ['spectrum', 'history', 'waveform'] as const;

export const isDataType = (type: string) => (DATA_TYPES as readonly string[]).includes(type);

export const BLEND_MODES = [
    'normal', 'add', 'subtract', 'multiply', 'screen', 'overlay', 'darken', 'lighten',
    'difference', 'exclusion', 'divide', 'dodge', 'burn', 'softlight', 'hardlight'
] as const;
export type BlendMode = typeof BLEND_MODES[number];

export const FIT_MODES = ['stretch', 'contain', 'cover', 'crop'] as const;

export type ParamType = 'float' | 'int' | 'bool' | 'vec2' | 'vec3' | 'vec4';

export interface ParamDef {
    /** Name in the GLSL code */
    name: string;
    /** Name in the patch, also used as port */
    key: string;
    type: ParamType;
    default: Value;
    min?: number;
    max?: number;
    options?: string[];
    color?: boolean;
    /** What it does, for the editor */
    hint?: string;
}

/** How a shader reads an image: decides if the previous node can be part of the same program */
export type Sampling = 'same' | 'moved' | 'many';

export interface ImageDef {
    name: string;
    key: string;
    sampling: Sampling;
}

export interface EngineError {
    message: string;
    node?: string;
    line?: number;
}
