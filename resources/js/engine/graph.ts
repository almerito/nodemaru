/**
 * From the graph of a scene to a graph ready to be compiled:
 * wrong cables are removed, loops are cut, and nodes like Route become simple nodes with a shader.
 */
import { audioDefinition, gateDefinition, layersDefinition, mediaDefinition, outputDefinition, switchDefinition } from './builtins';
import { parseShader, ShaderError, type ShaderDefinition } from './shader';
import { AUDIO_IMAGES, isDataType, type Cable, type EngineError, type PatchGraph, type PatchNode, type Value } from './types';

/** Layers in one shader: every one can need two textures (image and mask), and 16 are available */
const LAYERS_PER_PASS = 7;

export interface ImageNode {
    id: string;
    /** Node of the patch it comes from */
    source: PatchNode;
    kind: 'shader' | 'layers' | 'gate' | 'switch' | 'output' | 'media';
    definition: ShaderDefinition;
    /** Images by port */
    images: Map<string, { node: string; feedback: boolean }>;
    /** Parameters driven by an image */
    modulators: Map<string, { node: string; feedback: boolean; cable: Cable }>;
    /** Gate: side of the route */
    side?: boolean;
}

export interface Graph {
    images: Map<string, ImageNode>;
    data: Map<string, PatchNode>;
    /** Data cables by "node|port" */
    dataCables: Map<string, Cable>;
    /** Outputs from bottom to top */
    outputs: string[];
    nodes: Map<string, PatchNode>;
    errors: EngineError[];
}

const definitions = new Map<string, ShaderDefinition>();

export function getDefinition(code: string): ShaderDefinition {
    let definition = definitions.get(code);
    if (!definition) definitions.set(code, definition = parseShader(code));
    return definition;
}

/** Value of a parameter as written in the patch (cables excluded) */
export function getStoredValue(node: PatchNode, key: string): Value | undefined {
    const layer = /^layer\.(.+)\.(\w+)$/.exec(key);
    if (layer) {
        const row = node.layers?.find(l => l.id === layer[1]);
        const name = layer[2];
        if (!row) return undefined;
        if (name === 'opacity') return row.visible === false ? 0 : row.opacity;
        if (name === 'blend') return row.blend;
        return row.rect?.[name as 'x'];
    }
    return node.params?.[key];
}

export function buildGraph(patch: PatchGraph, library: Map<string, string>): Graph {
    const graph: Graph = {
        images: new Map(), data: new Map(), dataCables: new Map(), outputs: [], nodes: new Map(), errors: []
    };
    const { errors, images, nodes } = graph;
    for (const node of patch.nodes) nodes.set(node.id, node);

    const cables = findLoops(patch.cables.filter(cable => nodes.has(cable.from.node) && nodes.has(cable.to.node)));

    // One cable for each port: the last one wins
    const byTarget = new Map<string, Cable>();
    for (const cable of cables) byTarget.set(`${cable.to.node}|${cable.to.port}`, cable);

    const addImage = (id: string, source: PatchNode, kind: ImageNode['kind'], definition: ShaderDefinition, side?: boolean) => {
        const node: ImageNode = { id, source, kind, definition, images: new Map(), modulators: new Map(), side };
        images.set(id, node);
        return node;
    };

    // 1. Nodes
    for (const node of patch.nodes) {
        if (isDataType(node.type)) {
            graph.data.set(node.id, node);
            if (node.type === 'audio') {
                // Only the ones which are connected
                for (const port of AUDIO_IMAGES) {
                    if (cables.some(({ from }) => from.node === node.id && from.port === port)) addImage(`${node.id}:${port}`, node, 'media', audioDefinition());
                }
            }
            continue;
        }
        switch (node.type) {
            case 'output':
                addImage(node.id, node, 'output', outputDefinition());
                graph.outputs.push(node.id);
                break;
            case 'media':
                addImage(node.id, node, 'media', mediaDefinition());
                break;
            case 'route':
                addImage(`${node.id}:true`, node, 'gate', gateDefinition(), true);
                addImage(`${node.id}:false`, node, 'gate', gateDefinition(), false);
                break;
            case 'switch':
                addImage(node.id, node, 'switch', switchDefinition(node.inputs ?? []));
                break;
            case 'layers': {
                const slots = (node.layers ?? []).map(layer => ({
                    id: layer.id,
                    hasRect: !!layer.rect || ['x', 'y', 'width', 'height'].some(name => byTarget.has(`${node.id}|layer.${layer.id}.${name}`)),
                    hasMask: byTarget.has(`${node.id}|mask.${layer.id}`)
                }));
                // The rows at the bottom go first, the others are drawn over their result
                const parts: typeof slots[] = [];
                for (let end = slots.length; end > 0; end -= LAYERS_PER_PASS) parts.push(slots.slice(Math.max(0, end - LAYERS_PER_PASS), end));
                if (parts.length === 0) parts.push([]);
                parts.forEach((part, i) => {
                    const isLast = i === parts.length - 1;
                    const item = addImage(isLast ? node.id : `${node.id}:${i}`, node, 'layers', layersDefinition(part, i > 0));
                    if (i > 0) item.images.set('base', { node: `${node.id}:${i - 1}`, feedback: false });
                });
                break;
            }
            default: {
                const code = node.code ?? library.get(node.type);
                if (code === undefined) {
                    errors.push({ node: node.id, message: `Unknown node: ${node.type}` });
                    break;
                }
                try {
                    addImage(node.id, node, 'shader', getDefinition(code));
                } catch (error) {
                    errors.push({ node: node.id, message: (error as Error).message, line: (error as ShaderError).line });
                }
            }
        }
    }

    // 2. Cables
    const getSource = ({ from }: Cable) => {
        const type = nodes.get(from.node)!.type;
        if (type === 'audio') return `${from.node}:${from.port}`;
        return type === 'route' ? `${from.node}:${from.port === 'false' ? 'false' : 'true'}` : from.node;
    };
    const isData = ({ from }: Cable) => graph.data.has(from.node) && !(nodes.get(from.node)!.type === 'audio' && (AUDIO_IMAGES as readonly string[]).includes(from.port));

    for (const [key, cable] of byTarget) if (isData(cable)) graph.dataCables.set(key, cable);

    for (const node of images.values()) {
        const connect = (port: string) => {
            const cable = byTarget.get(`${node.source.id}|${port}`);
            const source = cable && !isData(cable) ? getSource(cable) : null;
            return source && images.has(source) ? { node: source, feedback: !!cable!.feedback, cable: cable! } : null;
        };
        for (const { key } of node.definition.images) {
            const link = node.images.has(key) ? null : connect(key);
            if (link) node.images.set(key, { node: link.node, feedback: link.feedback });
        }
        for (const { key, type } of node.definition.params) {
            const link = ['float', 'int', 'bool'].includes(type) && node.kind === 'shader' ? connect(key) : null;
            if (link) node.modulators.set(key, link);
        }
    }

    // 3. Outputs: position in the stack, then order of creation
    const order = (id: string) => Number(nodes.get(id)!.params?.order ?? 0);
    graph.outputs.sort((a, b) => order(a) - order(b));
    return graph;
}

/** Cables are added one by one: the one which closes a loop reads the previous frame */
export function findLoops(cables: Cable[]): Cable[] {
    const next = new Map<string, string[]>();
    const reaches = (from: string, to: string, visited = new Set<string>()): boolean => {
        if (from === to) return true;
        if (visited.has(from)) return false;
        visited.add(from);
        return (next.get(from) ?? []).some(node => reaches(node, to, visited));
    };

    return cables.map(cable => {
        if (cable.feedback || reaches(cable.to.node, cable.from.node)) return cable.feedback ? cable : { ...cable, feedback: true };
        next.set(cable.from.node, [...(next.get(cable.from.node) ?? []), cable.to.node]);
        return cable;
    });
}
