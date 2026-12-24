/**
 * Conversion of the patches created with the first version of Nodemaru.
 *
 * Their nodes only have { id, type, position, currentValue }: everything else
 * (header, slots, parameters) comes from the current definition of the node.
 */
import { buildNodeConfig } from './node_manager.js';
import { fetchNodeDefinitions } from './node_library.js';

const SLOTS = {
    'output': 'out',
    'param-out': 'param_out',
    'input': 'in',
    'param-in': 'param_in'
};

// Selected item of a "multiple" parameter, when its node does not exist anymore
const REFERENCE_TYPES = ['constant', 'array', 'lfo', 'midi_data', 'audio_data'];

const CONNECTION_STYLE = { color: '#667eea', width: 2, dashed: false };

// Nodes are wider now: more space between them
const POSITION_SCALE = { x: 1.4, y: 1.25 };

const getScenePatches = data => (Array.isArray(data?.scenes) ? data.scenes.map(scene => scene.patch) : [data]);

const hasDefinition = node => !!node.data?.shaderData;

/** Project created with the first version */
export function isLegacyProject(data) {
    return getScenePatches(data).some(patch =>
        patch?.nodes?.some?.(node => node.type && !hasDefinition(node)));
}

/** Project of the first version opened and stored without conversion: its nodes are empty */
export function isBrokenProject(data) {
    return getScenePatches(data).some(patch =>
        patch?.nodes?.some?.(node => !node.type && !hasDefinition(node)));
}

/**
 * @param {object} data - Project of the first version (not modified)
 * @returns {Promise<{data: object, skipped: string[]}>} Project in the current format,
 *          names of the nodes which do not exist anymore
 */
export async function convertLegacyProject(data) {
    const definitions = await fetchNodeDefinitions();
    const skipped = new Set();
    const counter = { value: 0 }; // Indexes are unique in the whole project

    // The oldest projects have no scenes
    const scenes = Array.isArray(data.scenes) && data.scenes.length > 0
        ? data.scenes
        : [{ id: 'scene_1', name: 'Scene 1', patch: data }];

    return {
        data: {
            ...(data.sceneCounter && { sceneCounter: data.sceneCounter }),
            ...(data.selectedSceneId && { selectedSceneId: data.selectedSceneId }),
            globalSettings: data.globalSettings || scenes[0].patch?.globalSettings || {},
            scenes: scenes.map(scene => ({
                ...scene,
                patch: convertPatch(scene.patch, definitions, counter, skipped)
            }))
        },
        skipped: [...skipped]
    };
}

function convertPatch(patch, definitions, counter, skipped) {
    const legacyNodes = new Map();
    (patch?.nodes || []).forEach(node => {
        if (definitions.has(node.type)) legacyNodes.set(node.id, node);
        else skipped.add(node.type);
    });

    const getShader = node => definitions.get(node.type).shader;

    // Connections to slots which do not exist had no effect
    const connections = (patch?.connections || []).filter(conn => {
        const source = legacyNodes.get(conn.sourceNodeId);
        const target = legacyNodes.get(conn.targetNodeId);
        return source && target
            && getShader(source)[conn.sourcePortType === 'output' ? 'has_output' : 'has_param_output']
            && getShader(target)[conn.targetPortType === 'input' ? 'has_input' : 'has_param_input'];
    });

    const context = { nodes: legacyNodes, connections, getShader };

    return {
        nodes: [...legacyNodes.values()].map(node => {
            const { shader, color } = definitions.get(node.type);
            const position = {
                x: (Number(node.position?.x) || 0) * POSITION_SCALE.x,
                y: (Number(node.position?.y) || 0) * POSITION_SCALE.y
            };
            const config = buildNodeConfig(structuredClone(shader), color, position, node.id, ++counter.value);
            Object.assign(config.data, convertValues(node, shader, context));
            return config;
        }),
        connections: connections.map(conn => ({
            id: conn.id,
            style: { ...CONNECTION_STYLE },
            outputNodeId: conn.sourceNodeId,
            outputSlotId: SLOTS[conn.sourcePortType],
            inputNodeId: conn.targetNodeId,
            inputSlotId: SLOTS[conn.targetPortType]
        })),
        groups: []
    };
}

/** Values of a node, to merge in its data */
function convertValues(node, shader, context) {
    // Empty objects were saved as arrays (PHP)
    const values = Array.isArray(node.currentValue) ? {} : { ...node.currentValue };

    switch (node.type) {
        case 'out':
        case 'init': {
            const target = parseInt(values.target, 10) || 0;
            const converted = { currentValue: { ...values, target }, paramState: { target: { value: target } } };
            if (node.type === 'init') convertInitFile(converted.currentValue);
            return converted;
        }

        case 'audio': {
            const isFile = values.type === 'file' || values.source === 'file';
            return {
                type: isFile ? 'file' : 'device',
                source: isFile ? 'file' : 'microphone',
                ...(!isFile && values.deviceId && { deviceId: values.deviceId }),
                ...(isFile && values.fileName && { fileState: { fileName: values.fileName } })
            };
        }

        case 'midi':
            return values.portId
                ? { portId: values.portId, currentValue: { portId: values.portId }, paramState: { port: { value: values.portId } } }
                : {};
    }

    const paramState = {};
    Object.entries(shader.params || {}).forEach(([key, param]) => {
        const value = values[key];
        if (value === undefined || value === null) return;
        paramState[key] = param.type === 'multiple' ? convertMultiple(node, value, context) : { value };
    });

    return {
        paramState,
        currentValue: node.type === 'array' && Array.isArray(values.values) ? { values: [...values.values] } : {}
    };
}

/** Local files cannot be opened again: keep their name, to ask for them */
function convertInitFile(values) {
    const { filePath } = values;
    delete values.blobUrl;
    delete values.filePath;
    if (!filePath) return;
    if (values.type === 'local video') values.video = { fileName: filePath, blobUrl: null };
    else if (!values.type || values.type === 'local image') values.image = { fileName: filePath, blobUrl: null };
}

/** Constant, or reference to a data node */
function convertMultiple(node, state, context) {
    if (typeof state !== 'object' || Array.isArray(state)) return { type: 'constant', value: state };
    if (!state.activeIndex) return { type: 'constant', value: state.value };

    const source = context.nodes.get(state.value);
    if (!source) return { type: REFERENCE_TYPES[state.activeIndex] || 'constant', selectedNode: null };

    const target = getEndOfMathChain(source, node, context);
    return {
        type: isMathNode(target, context) ? 'data_math' : target.type,
        selectedNode: target.id
    };
}

const isMathNode = (node, { getShader }) => getShader(node).classname === 'DataMathNode';

/**
 * Data Math nodes used to change the value of the data node they were connected to.
 * Now they have a value of their own: the last one of the chain is the equivalent.
 */
function getEndOfMathChain(source, reader, context) {
    const visited = new Set([source.id]);
    let current = source;

    while (true) {
        const conn = context.connections.find(c => c.sourceNodeId === current.id && c.sourcePortType === 'param-out');
        const next = conn && context.nodes.get(conn.targetNodeId);
        if (!next || !isMathNode(next, context) || visited.has(next.id)) return current;
        if (next.id === reader.id) return source; // Read by the chain itself
        visited.add(next.id);
        current = next;
    }
}
