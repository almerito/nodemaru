/**
 * From the graph to WebGL programs.
 *
 * Nodes are joined in one program as long as possible: a texture is only written when a node is read many times
 * for each pixel (blur), by many nodes, or in the next frame (loops).
 */
import { BLEND_GLSL, screenDefinition } from './builtins';
import { getStoredValue, type Graph, type ImageNode } from './graph';
import { toGlsl, type ShaderDefinition } from './shader';
import type { EngineError, ParamDef, Value } from './types';

export const SCREEN = ':screen';

/** Texture units granted by WebGL2 */
const MAX_SAMPLERS = 16;
/** Evaluations of nodes for each pixel, over which a texture is cheaper */
const MAX_CALLS = 48;

export type TextureRef =
    | { kind: 'pass' | 'feedback' | 'media'; node: string }
    | { kind: 'empty' };

export interface UniformRef {
    uniform: string;
    node: string;
    param: ParamDef;
}

/** Node evaluated in a program */
export interface Instance {
    node: string;
    index: number;
    inputs: { port: string; modulator: boolean; ref: TextureRef | { kind: 'inline'; instance: Instance } }[];
}

export interface Program {
    /** Node written by the program (or SCREEN) */
    node: string;
    source: string;
    root: Instance;
    samplers: { name: string; ref: TextureRef }[];
    uniforms: UniformRef[];
    /** Uniforms set by the engine: gain and offset of images on parameters, state of the nodes after a route */
    modulations: { uniform: string; node: string; key: string }[];
    switches: { uniform: string; node: string }[];
    /** Node of each source number, for the errors */
    instances: Instance[];
}

export interface Plan {
    graph: Graph;
    programs: Map<string, Program>;
    /** Textures to keep for the next frame */
    history: Set<string>;
    /** Nodes which can be turned off by a route */
    switchable: Set<string>;
    /** Parameters written in the code of the programs ("node|key"): to change them, compile again */
    fixed: Set<string>;
    options: CompileOptions;
    errors: EngineError[];
}

export interface CompileOptions {
    /** Outputs can be drawn directly on the screen (not with a reduced quality) */
    direct: boolean;
    transparent: boolean;
    /**
     * Choices (blend modes, options, switches) are always written in the code. With "all" numbers and colors too:
     * for a patch which is only played, because every change needs a new compilation.
     */
    fixed: 'choices' | 'all';
}

/** Changing one of these values can change the programs */
export const OUTPUT_PLACE: Record<string, number> = { x: 0, y: 0, width: 100, height: 100, resolution: 1 };

/** The output takes the whole screen at its resolution: it can be drawn without a texture */
export function isWhole(graph: Graph, id: string): boolean {
    const node = graph.nodes.get(id)!;
    return Object.entries(OUTPUT_PLACE).every(([key, value]) =>
        !graph.dataCables.has(`${id}|${key}`) && Number(getStoredValue(node, key) ?? value) === value);
}

/** Value to write in the code, or undefined if the parameter must be a uniform */
function getConstant(plan: Plan, image: ImageNode, param: ParamDef): Value | undefined {
    const { graph, options } = plan;
    let node = image.source;
    let { key } = param;
    if (image.id === SCREEN) {
        if (key === 'transparent') return options.transparent;
        const dot = key.lastIndexOf('.');
        if (dot < 0) return undefined; // Background
        node = graph.nodes.get(key.slice(0, dot))!;
        key = key.slice(dot + 1);
        if (key === 'ratio') return undefined;
    } else if (image.kind === 'gate' || image.kind === 'switch' || (image.kind === 'media' && key === 'ratio')) return undefined;

    if (key.endsWith('opacity') && (image.id === SCREEN || image.kind === 'layers')) {
        const layer = image.id === SCREEN ? null : node.layers?.find(l => `layer.${l.id}.opacity` === key);
        plan.fixed.add(`${node.id}|${layer ? `layer.${layer.id}.` : ''}visible`);
        if ((layer ? layer.visible : node.params?.visible) === false) return 0;
        // An output after a closed route
        if (!layer && plan.switchable.has(node.id)) return undefined;
    }
    const isChoice = !!param.options || param.type === 'bool';
    if (!isChoice && options.fixed !== 'all') return undefined;
    if (['', '.x', '.y', '.z', '.w'].some(part => graph.dataCables.has(`${node.id}|${key}${part}`))) return undefined;
    plan.fixed.add(`${node.id}|${key}`);
    return getStoredValue(node, key) ?? param.default;
}

export function compile(graph: Graph, options: CompileOptions = { direct: true, transparent: false, fixed: 'choices' }): Plan {
    const plan: Plan = { graph, programs: new Map(), history: new Set(), switchable: findSwitchable(graph), fixed: new Set(), options, errors: [...graph.errors] };

    // Who reads every node
    const readers = new Map<string, number>(graph.outputs.map(id => [id, 1])); // The screen
    for (const node of graph.images.values()) {
        if (node.definition.usesPrevious) plan.history.add(node.id);
        for (const link of [...node.images.values(), ...node.modulators.values()]) {
            readers.set(link.node, (readers.get(link.node) ?? 0) + 1);
            if (link.feedback) plan.history.add(link.node);
        }
    }

    const screen: ImageNode = {
        id: SCREEN, source: { id: SCREEN, type: SCREEN }, kind: 'layers', definition: screenDefinition(graph.outputs.map(id => ({ id, isWhole: options.direct && isWhole(graph, id) }))),
        images: new Map(graph.outputs.map(id => [id, { node: id, feedback: false }])), modulators: new Map()
    };

    const queue = [SCREEN];
    while (queue.length > 0) {
        const id = queue.pop()!;
        if (plan.programs.has(id)) continue;
        const program = buildProgram(id === SCREEN ? screen : graph.images.get(id)!, plan, readers);
        plan.programs.set(id, program);
        for (const { ref } of program.samplers) if (ref.kind === 'pass' || ref.kind === 'feedback') queue.push(ref.node);
        if (program.samplers.length > MAX_SAMPLERS) {
            plan.errors.push({ node: id === SCREEN ? undefined : id, message: `Too many images in one node (${program.samplers.length}, maximum ${MAX_SAMPLERS})` });
        }
    }
    return plan;
}

/** Nodes whose main image can be off: they are off too, so nothing after a closed route is computed */
function findSwitchable(graph: Graph): Set<string> {
    const result = new Set<string>();
    const visit = (node: ImageNode): boolean => {
        if (node.kind === 'gate' || result.has(node.id)) {
            result.add(node.id);
            return true;
        }
        const link = getMainImage(node);
        if (!link || !visit(graph.images.get(link)!)) return false;
        result.add(node.id);
        return true;
    };
    graph.images.forEach(visit);
    return result;
}

/** Node before this one in the chain. Nodes which join images do not depend on a single one. */
export function getMainImage(node: ImageNode): string | null {
    if (node.kind === 'layers' || node.kind === 'switch' || node.kind === 'media') return null;
    const first = node.definition.images[0];
    const link = first && node.images.get(first.key);
    return link && !link.feedback ? link.node : null;
}

function buildProgram(root: ImageNode, plan: Plan, readers: Map<string, number>): Program {
    const forced = new Set<string>();
    while (true) {
        const { program, joined } = writeProgram(root, plan, readers, forced);
        if (program.samplers.length <= MAX_SAMPLERS || joined.length === 0) return program;
        // Too many textures: split the program where it uses most of them
        joined.sort((a, b) => b.samplers - a.samplers);
        forced.add(joined[0].node);
    }
}

function writeProgram(root: ImageNode, plan: Plan, readers: Map<string, number>, forced: Set<string>) {
    const { graph, history, switchable } = plan;
    const instances = new Map<string, Instance & { calls: number; textures: Set<string> }>();
    const joined: { node: string; samplers: number }[] = [];
    const samplers = new Map<string, { name: string; ref: TextureRef }>();
    const program: Program = {
        node: root.id, source: '', root: null!, samplers: [], uniforms: [], modulations: [], switches: [], instances: []
    };
    let functions = '';

    const getSampler = (ref: TextureRef) => {
        const key = ref.kind === 'empty' ? 'empty' : `${ref.kind}:${ref.node}`;
        if (!samplers.has(key)) samplers.set(key, { name: `nm_t${samplers.size}`, ref });
        return { name: samplers.get(key)!.name, key };
    };

    /** @param moved - Read somewhere else than at the position of the pixel */
    const add = (node: ImageNode, moved: boolean): Instance & { calls: number; textures: Set<string> } => {
        const key = `${node.id}|${moved}`;
        const existing = instances.get(key);
        if (existing) return existing;

        const { definition } = node;
        const links: Parameters<ShaderDefinition['emit']>[0]['images'] = {};
        const instance = { node: node.id, index: -1, inputs: [] as Instance['inputs'], calls: 1, textures: new Set<string>() };

        /** Expression to read an image */
        const link = (port: string, source: { node: string; feedback: boolean } | undefined, sampling: string, modulator: boolean) => {
            let ref: TextureRef = { kind: 'empty' };
            if (source) {
                const previous = graph.images.get(source.node)!;
                const isMoved = moved || sampling === 'moved';
                const canJoin = !source.feedback && sampling !== 'many' && !history.has(source.node)
                    && !forced.has(source.node) && !previous.source.cache
                    // Outputs have their own resolution, unless they take the whole screen
                    && (node.id === SCREEN ? sampling === 'same' : previous.kind !== 'output')
                    && (isMoved || readers.get(source.node) === 1);
                if (canJoin) {
                    const child = add(previous, isMoved);
                    if (instance.calls + child.calls <= MAX_CALLS) {
                        instance.calls += child.calls;
                        child.textures.forEach(t => instance.textures.add(t));
                        instance.inputs.push({ port, modulator, ref: { kind: 'inline', instance: child } });
                        joined.push({ node: previous.id, samplers: child.textures.size });
                        return { call: `n${child.index}` };
                    }
                    forced.add(source.node); // Written again without it, see below
                    throw new RetryError();
                }
                ref = { kind: source.feedback ? 'feedback' : 'pass', node: source.node };
            }
            const { name, key } = getSampler(ref);
            instance.textures.add(key);
            instance.inputs.push({ port, modulator, ref });
            return { sampler: name };
        };

        for (const image of definition.images) {
            if (node.kind === 'media') {
                const { name, key } = getSampler({ kind: 'media', node: node.id });
                instance.textures.add(key);
                links[image.name] = { sampler: name };
            } else links[image.name] = link(image.key, node.images.get(image.key), image.sampling, false);
        }
        if (definition.usesPrevious) {
            const { name, key } = getSampler({ kind: 'feedback', node: node.id });
            instance.textures.add(key);
            links.previous = { sampler: name };
        }

        const modulators = definition.params.filter(param => node.modulators.has(param.key))
            .map(param => ({ param, source: link(param.key, node.modulators.get(param.key), 'same', true) }));

        // After its images: functions must be declared before they are used
        const index = instance.index = program.instances.length;
        const prefix = `n${index}x`;
        const constants = new Map<string, string>();
        for (const param of definition.params) {
            const value = node.modulators.has(param.key) ? undefined : getConstant(plan, node, param);
            if (value !== undefined) constants.set(param.name, toGlsl(param, value));
        }
        const { declarations, body } = definition.emit({ prefix, images: links, variables: new Set(modulators.map(m => m.param.name)), constants });

        let setup = '';
        if (switchable.has(node.id)) {
            program.switches.push({ uniform: `n${index}_on`, node: node.id });
            setup += `    if (!n${index}_on) return vec4(0.0);\n`;
        }
        for (const { param, source } of modulators) {
            const uniform = `n${index}_mod_${param.name}`;
            program.modulations.push({ uniform, node: node.id, key: param.key });
            const color = 'call' in source ? `${source.call}(uv)` : `texture(${source.sampler}, uv)`;
            const value = `nm_level(${color}) * ${uniform}.x + ${uniform}.y`;
            setup += `    ${prefix}${param.name} = ${param.type === 'float' ? value : param.type === 'int' ? `int(${value})` : `(${value}) > 0.5`};\n`;
        }
        for (const param of definition.params) {
            if (!node.modulators.has(param.key) && !constants.has(param.name)) program.uniforms.push({ uniform: prefix + param.name, node: node.id, param });
        }

        functions += (switchable.has(node.id) ? `uniform bool n${index}_on;\n` : '')
            + modulators.map(m => `uniform vec2 n${index}_mod_${m.param.name};\n`).join('')
            + `${declarations}#line 1 ${index + 1}\n${body}\n#line 1 0\n`
            + `vec4 n${index}(vec2 uv) {\n${setup}    return ${prefix}render(uv);\n}\n`;

        instances.set(key, instance);
        program.instances.push(instance);
        return instance;
    };

    let instance: Instance;
    try {
        instance = add(root, false);
    } catch (error) {
        if (error instanceof RetryError) return writeProgram(root, plan, readers, forced);
        throw error;
    }

    program.root = instance;
    program.samplers = [...samplers.values()];
    program.source = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 nm_uv;
out vec4 nm_color;
uniform float time;
uniform float delta;
uniform vec2 resolution;
uniform float aspect;
uniform float bpm;
${program.samplers.map(({ name }) => `uniform sampler2D ${name};\n`).join('')}
float nm_level(vec4 c) { return dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)) * clamp(c.a, 0.0, 1.0); }
${functions.includes('nm_blend(') ? BLEND_GLSL : ''}
${functions}
void main() {
    vec4 color = n${instance.index}(nm_uv);
    ${root.id === SCREEN ? 'nm_color = color;' : `// Invalid numbers would spread in loops. isnan() is not used: on Windows it slows down the whole program.
    bvec4 invalid = greaterThan(floatBitsToUint(color) & 0x7fffffffu, uvec4(0x7f800000u));
    nm_color = mix(clamp(color, -65000.0, 65000.0), vec4(0.0), invalid);`}
}`;
    return { program, joined };
}

class RetryError extends Error {}
