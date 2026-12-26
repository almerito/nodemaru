/** What every node offers to the editor: family, ports and controls */
import {
    AUDIO_IMAGES, BLEND_MODES, FIT_MODES, MATH_OPERATIONS, parseShader, type PatchNode, type ShaderDefinition, type Value
} from '../engine';

export type Family = 'source' | 'effect' | 'mix' | 'data' | 'output';
export type Kind = 'image' | 'data';

export const FAMILIES: Record<Family, { label: string; color: string; hint: string }> = {
    source: { label: 'Sources', color: '#2fb8a6', hint: 'Start of a chain: they create an image' },
    effect: { label: 'Effects', color: '#8c7bf7', hint: 'They change the image they receive' },
    mix: { label: 'Mix and route', color: '#ef9a4d', hint: 'They join images, or choose where they go' },
    data: { label: 'Data', color: '#e3c34c', hint: 'Numbers which move the parameters of the other nodes' },
    output: { label: 'Output', color: '#ee5f7d', hint: 'What you see on the screen' }
};
export const KIND_COLOR: Record<Kind, string> = { image: '#9db4e8', data: '#e3c34c' };

export interface Port {
    id: string;
    label: string;
    kind: Kind;
    side?: 'left' | 'top';
}

export interface Control {
    key: string;
    label: string;
    type: 'float' | 'int' | 'bool' | 'options' | 'color' | 'vector' | 'text' | 'list';
    default: Value;
    min?: number;
    max?: number;
    options?: readonly string[];
    /** A cable can drive it */
    port?: boolean;
    /** Images can drive it too */
    image?: boolean;
    hint?: string;
    isVisible?: (node: PatchNode) => boolean;
}

export interface LibraryNode {
    slug: string;
    label: string;
    description: string | null;
    /** One tip for each line */
    help: string | null;
    category: string;
    author: { name: string; url: string | null } | null;
    is_mine: boolean;
    status: 'private' | 'pending' | 'published';
    code: string;
}

export interface Spec {
    type: string;
    label: string;
    family: Family;
    category?: string;
    description?: string;
    /** How to use it: one tip for each line */
    help?: string;
    inputs: Port[];
    outputs: Port[];
    controls: Control[];
    /** Node made of GLSL code */
    code?: string;
    error?: { message: string; line?: number };
}

const image = (id: string, label = ''): Port => ({ id, label, kind: 'image' });
const data = (id: string, label = '', side?: 'top'): Port => ({ id, label, kind: 'data', side });
const float = (key: string, label: string, value: number, min: number, max: number, more: Partial<Control> = {}): Control =>
    ({ key, label, type: 'float', default: value, min, max, port: true, ...more });
const options = (key: string, label: string, list: readonly string[], value = list[0], more: Partial<Control> = {}): Control =>
    ({ key, label, type: 'options', options: list, default: value, ...more });
const OUT = [image('out')];
const VALUE = [data('out')];
const UNIT = options('unit', 'Time in', ['seconds', 'beats']);
const is = (key: string, fallback: string, ...values: string[]) => (node: PatchNode) => values.includes(String(node.params?.[key] ?? fallback));
const OPERATORS = ['>', '<', '>=', '<=', '=', '!='];

export const CODE_TEMPLATES = {
    source: `uniform float scale; // 1..50 = 10
uniform float speed; // 0..5 = 1
uniform vec3 tint;   // = #ff8844

vec4 render(vec2 uv) {
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float wave = 0.5 + 0.5 * sin(length(p) * scale - time * speed);
    return vec4(tint * wave, 1.0);
}
`,
    effect: `uniform sampler2D image;
uniform float amount; // 0..1 = 0.2

vec4 render(vec2 uv) {
    vec2 shift = vec2(sin(uv.y * 20.0 + time) * amount * 0.1, 0.0);
    return texture(image, uv + shift);
}
`
};

/** Nodes of the engine. The others come from the library. */
export const BUILTIN: Record<string, Omit<Spec, 'type'>> = {
    media: {
        label: 'Media', family: 'source', description: 'Image, video, camera or screen',
        help: [
            'Choose a file, a link, a camera, or a screen or window of the computer.',
            'Files stay in this browser. To share the patch, put them on a website and use their link.'
        ].join('\n'),
        inputs: [], outputs: OUT,
        controls: [options('fit', 'Fit', ['stretch', 'contain', 'cover'], 'cover')]
    },
    layers: {
        label: 'Layers', family: 'mix', description: 'Many images, one over the other. The first one is on top, like in an image editor.',
        help: [
            'Connect each image to "add". Drag the rows to change the order: the first one is on top.',
            'Each layer has its blend mode and its opacity. Click its name for position, size and mask.',
            'To see what is under it, the upper image must have transparent parts, a blend mode, or less opacity.'
        ].join('\n'),
        inputs: [], outputs: OUT, controls: []
    },
    route: {
        label: 'Route', family: 'mix', description: 'Sends the image to one of two chains. The closed one is not computed.',
        help: [
            'Connect the image on the left, a value on the top, and an effect to each side. Then join the two sides with Layers.',
            'For example, with the bass of an Audio node in Value the strong beats take another way.',
            'If it changes too often, raise Tolerance or Minimum time. With Fade the change is soft.'
        ].join('\n'),
        inputs: [image('image'), data('value', 'value', 'top'), data('threshold', 'threshold', 'top')],
        outputs: [image('true', 'true'), image('false', 'false')],
        controls: [
            float('value', 'Value', 0, 0, 1), options('operator', 'Is', OPERATORS), float('threshold', 'Threshold', 0.5, 0, 1),
            float('tolerance', 'Tolerance', 0, 0, 0.5, { port: false, hint: 'Avoids quick changes when the value is close to the threshold' }),
            float('hold', 'Minimum time', 0, 0, 10, { port: false, hint: 'Seconds before it can change again' }),
            float('fade', 'Fade', 0, 0, 5, { port: false, hint: 'Seconds to go from one side to the other' }),
            options('whenOff', 'Loops when closed', ['freeze', 'clear'])
        ]
    },
    switch: {
        label: 'Switch', family: 'mix', description: 'One of many images, chosen by a number',
        help: [
            'Connect the images to "add" and choose one with Index.',
            'To change image in time, connect to Index a Sequence with the values 0, 1, 2, in beats.'
        ].join('\n'),
        inputs: [], outputs: OUT,
        controls: [
            float('index', 'Index', 0, 0, 8, { type: 'int', hint: '0 is the first image. After the last one it starts again.' }),
            float('fade', 'Fade', 0, 0, 5, { port: false, hint: 'Seconds to go from one image to the other' })
        ]
    },
    output: {
        label: 'Output', family: 'output', description: 'On the screen. Many outputs can share it or overlap.',
        help: [
            'Everything that you want to see has to reach an output.',
            'Two outputs with Width 50 share the screen: the second one has Left 50.',
            'If the patch is slow, lower Resolution.'
        ].join('\n'),
        inputs: [image('image')], outputs: [],
        controls: [
            float('x', 'Left %', 0, -100, 100), float('y', 'Top %', 0, -100, 100),
            float('width', 'Width %', 100, 0, 200), float('height', 'Height %', 100, 0, 200),
            float('opacity', 'Opacity', 1, 0, 1), options('blend', 'Blend', BLEND_MODES),
            options('fit', 'Fit', FIT_MODES, 'cover'),
            { key: 'order', label: 'Level', type: 'int', default: 0, min: 0, max: 15, hint: 'Higher numbers are drawn over the lower ones' },
            float('resolution', 'Resolution', 1, 0.1, 2, { port: false, hint: 'Less than 1: faster but softer' }),
            { key: 'visible', label: 'Visible', type: 'bool', default: true }
        ]
    },
    number: {
        label: 'Number', family: 'data', description: 'A constant value',
        help: [
            'Connect it to many parameters to change them all together. Each cable has its own × and +.'
        ].join('\n'),
        inputs: [], outputs: VALUE, controls: [float('value', 'Value', 0.5, 0, 1, { port: false })]
    },
    lfo: {
        label: 'LFO', family: 'data', description: 'A value which moves by itself',
        help: [
            'Connect it to any parameter: drop the cable on a node and choose which one.',
            '"sine" goes back and forth, "saw" starts again from the beginning: use it for turns and loops.',
            'With the time in beats it follows the BPM of the patch.'
        ].join('\n'),
        inputs: [], outputs: VALUE,
        controls: [
            options('shape', 'Shape', ['sine', 'triangle', 'saw', 'square', 'steps', 'random']), UNIT, float('period', 'Period', 1, 0.05, 32),
            float('min', 'From', 0, -10, 10), float('max', 'To', 1, -10, 10), float('phase', 'Phase', 0, 0, 1),
            float('width', 'Width', 0.5, 0, 1, { isVisible: is('shape', 'sine', 'square') })
        ]
    },
    sequence: {
        label: 'Sequence', family: 'data', description: 'A list of values, one after the other',
        help: [
            'Write the values separated by commas, for example 0, 45, 15, 90 for a rotation.',
            'Glide at 0 jumps from one value to the next, at 1 it never stops.',
            'Its values can also choose an image in Switch.'
        ].join('\n'),
        inputs: [], outputs: VALUE,
        controls: [
            { key: 'values', label: 'Values', type: 'list', default: [0, 0.5, 1], hint: 'Numbers separated by commas' },
            UNIT, float('period', 'Step', 1, 0.05, 32), float('glide', 'Glide', 0, 0, 1, { hint: 'How much of each step is used to reach the next value' })
        ]
    },
    math: {
        label: 'Math', family: 'data', description: 'Joins any number of values',
        help: [
            'Connect the values to "add", or write a constant with "Add a value".',
            '"add" joins two movements, "multiply" lets one control how strong the other is, "invert" turns 0 to 1 into 1 to 0.',
            'For a simple × or + you do not need it: they are next to each connected parameter.'
        ].join('\n'),
        inputs: [], outputs: VALUE, controls: [options('operation', 'Operation', MATH_OPERATIONS)]
    },
    smooth: {
        label: 'Smooth', family: 'data', description: 'Follows a value without jumps',
        help: [
            'Put it between a nervous value, like the kick of an Audio node, and the parameter.',
            'Time is how slowly it follows: 0.1 is quick, 1 is very soft.'
        ].join('\n'),
        inputs: [data('value', 'value')], outputs: VALUE, controls: [float('value', 'Value', 0, 0, 1), float('time', 'Time', 0.2, 0, 5, { hint: 'Seconds' })]
    },
    condition: {
        label: 'If Then Else', family: 'data', description: 'Two values: one if the condition is true, the other if it is not',
        help: [
            'Connect a value to "value": over the threshold you get Then, under it Else.',
            'Then and Else can be driven too. Put a Smooth after it to change without jumps.',
            'To choose between two images, use Route.'
        ].join('\n'),
        inputs: [data('value', 'value'), data('threshold', 'threshold'), data('ifTrue', 'then'), data('ifFalse', 'else')], outputs: VALUE,
        controls: [
            float('value', 'If', 0, 0, 1), options('operator', 'Is', OPERATORS), float('threshold', 'Threshold', 0.5, 0, 1),
            float('ifTrue', 'Then', 1, 0, 1), float('ifFalse', 'Else', 0, 0, 1),
            float('tolerance', 'Tolerance', 0, 0, 0.5, { port: false }), float('hold', 'Minimum time', 0, 0, 10, { port: false })
        ]
    },
    audio: {
        label: 'Audio', family: 'data', description: 'Levels of a microphone, a device or a file, and its sound as images',
        help: [
            'Choose a microphone, a device or a file, then connect a port to a parameter: "bass" to a size, "kick" to a jump.',
            '"spectrum", "history" and "waveform" are images: they go to the nodes of the category "Audio spectrum", to the port with the same name.',
            'If the values are nervous, raise Smoothing or put a Smooth after it.'
        ].join('\n'),
        inputs: [], outputs: [
            ...['level', 'bass', 'mid', 'high', 'kick', 'brightness'].map(id => data(id, id)), ...AUDIO_IMAGES.map(id => image(id, id))
        ],
        controls: [
            float('gain', 'Gain', 1, 0, 5, { port: false }), float('smoothing', 'Smoothing', 0.6, 0, 0.95, { port: false }),
            { key: 'auto', label: 'Automatic level', type: 'bool', default: true, hint: 'Quiet and loud sources both use the full range' }
        ]
    },
    midi: {
        label: 'MIDI', family: 'data', description: 'Notes and controls of a MIDI device',
        help: [
            'Press "Learn" and move a control of your device.',
            'From and To are the values at the two ends of the control.',
            '"gate" is 1 while a note is pressed.'
        ].join('\n'),
        inputs: [], outputs: [data('value', 'value'), data('gate', 'gate')],
        controls: [
            options('message', 'Read', ['control', 'note', 'velocity', 'pitch', 'pressure', 'program'], 'control'),
            { key: 'number', label: 'Control', type: 'int', default: 1, min: 0, max: 127, isVisible: is('message', 'control', 'control') },
            { key: 'channel', label: 'Channel', type: 'int', default: 0, min: 0, max: 16, hint: '0: all' },
            float('min', 'From', 0, -10, 10, { port: false }), float('max', 'To', 1, -10, 10, { port: false })
        ]
    },
    mouse: {
        label: 'Mouse', family: 'data', description: 'Position on the preview (0..1) and button',
        help: [
            'Connect "x" and "y" to the position of a node, and move the mouse over the preview.'
        ].join('\n'),
        inputs: [], outputs: [data('x', 'x'), data('y', 'y'), data('pressed', 'pressed')], controls: []
    }
};

/** Images which only come from the audio node: who reads them is a source */
export const isAudioImage = (key: string) => (AUDIO_IMAGES as readonly string[]).includes(key);

/** "colorShift" => "Color shift" */
const toLabel = (name: string) => {
    const words = name.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase();
    return words[0].toUpperCase() + words.slice(1);
};

function getControls({ params }: ShaderDefinition): Control[] {
    return params.map(({ key, type, default: value, min, max, options: list, color, hint }) => {
        const base = { key, label: toLabel(key), default: value, min, max, hint };
        if (list) return { ...base, type: 'options', options: list, port: true, default: list[Number(value)] };
        if (color) return { ...base, type: 'color', port: true };
        if (Array.isArray(value)) return { ...base, type: 'vector', port: true };
        const isWide = type === 'int' ? 10 : Math.max(1, Math.abs(Number(value)) * 2);
        return { ...base, type: type as 'float' | 'int' | 'bool', min: min ?? 0, max: max ?? isWide, port: true, image: true };
    });
}

export class Catalog {
    readonly nodes = new Map<string, LibraryNode>();
    /** Code by slug, for the engine: always the same object */
    readonly library = new Map<string, string>();
    categories: { name: string; label: string }[] = [];
    private specs = new Map<string, Pick<Spec, 'inputs' | 'controls' | 'family' | 'error'>>();

    set(nodes: LibraryNode[], categories: { name: string; label: string }[]) {
        this.categories = categories;
        this.nodes.clear();
        this.library.clear();
        for (const node of nodes) {
            this.nodes.set(node.slug, node);
            this.library.set(node.slug, node.code);
        }
    }

    private parse(code: string) {
        let spec = this.specs.get(code);
        if (!spec) {
            try {
                const definition = parseShader(code);
                const { images } = definition;
                spec = {
                    family: images.length === 0 || (images.length === 1 && isAudioImage(images[0].key)) ? 'source' : 'effect',
                    inputs: images.map(({ key }, i) => image(key, images.length > 1 || i > 0 || isAudioImage(key) ? key : '')),
                    controls: getControls(definition)
                };
            } catch (error) {
                const { message, line } = error as Error & { line?: number };
                spec = { family: 'effect', inputs: /sampler2D\s+image\b/.test(code) ? [image('image')] : [], controls: [], error: { message, line } };
            }
            if (this.specs.size > 600) this.specs.clear();
            this.specs.set(code, spec);
        }
        return spec;
    }

    /** Type of the palette, or node of a patch: its ports can depend on its content */
    getSpec(node: PatchNode): Spec {
        const { type } = node;
        const builtin = Object.hasOwn(BUILTIN, type) ? BUILTIN[type] : undefined;
        if (builtin) {
            const spec: Spec = { type, ...builtin };
            if (type === 'layers') {
                const layers = node.layers ?? [];
                spec.inputs = [...layers.map((layer, i) => image(`layer.${layer.id}`, `${i + 1}`)), image('layer.+', 'add')];
            } else if (type === 'switch') {
                const inputs = node.inputs ?? [];
                spec.inputs = [...inputs.map((id, i) => image(`in.${id}`, `${i}`)), image('in.+', 'add'), data('index', 'index', 'top')];
            } else if (type === 'math') {
                const inputs = node.inputs ?? [];
                spec.inputs = [...inputs.map((id, i) => data(`in.${id}`, String.fromCharCode(97 + i % 26))), data('in.+', 'add')];
            }
            return spec;
        }
        const entry = this.nodes.get(type);
        const code = node.code ?? entry?.code;
        if (code === undefined) {
            return {
                type, label: type, family: 'effect', inputs: [image('image')], outputs: OUT, controls: [],
                error: { message: 'This node does not exist in the library' }
            };
        }
        return {
            type, code, label: entry?.label ?? 'Custom shader', category: entry?.category, description: entry?.description ?? undefined, help: entry?.help ?? undefined,
            outputs: OUT, ...this.parse(code)
        };
    }

    /** Everything which can be added */
    get palette(): Spec[] {
        const custom = (type: string, description: string) => {
            const node = createNode(type, '', { x: 0, y: 0 });
            return { ...this.getSpec(node), type, label: node.label!, description };
        };
        return [
            custom('custom:source', 'Write your own image in GLSL: its controls appear by themselves'),
            custom('custom:effect', 'Write your own effect in GLSL: its controls appear by themselves'),
            ...Object.keys(BUILTIN).map(type => this.getSpec({ id: '', type })),
            ...[...this.nodes.keys()].map(type => this.getSpec({ id: '', type }))
        ];
    }

    /** Ports of the parameters: "speed", "center.x", "layer.abc.opacity" */
    getParamPorts(node: PatchNode, kind: Kind): Port[] {
        const spec = this.getSpec(node);
        const fixed = new Set(spec.inputs.map(p => p.id));
        const ports = spec.controls.filter(c => c.port && (kind === 'data' || c.image) && !fixed.has(c.key)).flatMap(({ key, label, type, default: value }) =>
            (type === 'vector' || type === 'color' ? (value as number[]).map((_, i) => data(`${key}.${'xyzw'[i]}`, `${label.toLowerCase()} ${(type === 'color' ? 'rgba' : 'xyzw')[i]}`)) : [data(key, label.toLowerCase())]));
        if (node.type === 'layers') {
            node.layers?.forEach(({ id }, i) => {
                if (kind === 'image') ports.push(image(`mask.${id}`, `${i + 1} mask`));
                else for (const name of ['opacity', 'x', 'y', 'width', 'height']) ports.push(data(`layer.${id}.${name}`, `${i + 1} ${name}`));
            });
        }
        return ports;
    }

    /** Can a cable of this kind end here? */
    accepts(node: PatchNode, port: string, kind: Kind): boolean {
        const input = this.getSpec(node).inputs.find(p => p.id === port);
        if (input) return input.kind === kind;
        return this.getParamPorts(node, kind).some(p => p.id === port);
    }

    getOutput(node: PatchNode, port: string): Port | undefined {
        return this.getSpec(node).outputs.find(p => p.id === port);
    }
}

/** Node with its initial content */
export function createNode(type: string, id: string, position: { x: number; y: number }): PatchNode {
    const [name, template] = type.split(':');
    if (name === 'custom') {
        const isSource = template === 'source';
        return { id, type: 'custom', position, code: CODE_TEMPLATES[isSource ? 'source' : 'effect'], label: isSource ? 'Custom source' : 'Custom effect' };
    }
    const node: PatchNode = { id, type, position };
    if (type === 'layers') node.layers = [];
    if (type === 'math' || type === 'switch') node.inputs = [];
    return node;
}
