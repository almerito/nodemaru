/**
 * HydraCompiler.js
 * Compiles the node graph into executable Hydra Synth code.
 */

import { createNodeInstance } from './system_nodes/BaseNodeFactory.js';

// Nodes that produce values (compiled to a global variable) instead of visuals
const DATA_CLASSES = ['ArrayNode', 'LfoNode', 'MidiDataNode', 'AudioDataNode', 'DataMathNode'];

// Generators whose param input is a texture: they need one even when nothing is connected
const TEXTURE_INPUT_TYPES = ['src', 'offworld'];

/**
 * Lightweight stand-in for a NodeGraph, built from a serialized patch.
 * It has what the compiler reads (nodes, connections), without creating any DOM.
 */
export function createHeadlessGraph(patch, globalSettings) {
    const nodes = new Map();
    const connections = new Map();

    (patch?.nodes || []).forEach(node => nodes.set(node.id, { ...node, data: node.data || {} }));

    (patch?.connections || []).forEach((conn, index) => {
        const outputNode = nodes.get(conn.outputNodeId);
        const inputNode = nodes.get(conn.inputNodeId);
        if (!outputNode || !inputNode || !conn.outputSlotId || !conn.inputSlotId) return;
        connections.set(conn.id ?? index, {
            outputSlot: { id: conn.outputSlotId, node: outputNode },
            inputSlot: { id: conn.inputSlotId, node: inputNode }
        });
    });

    return { nodes, connections, globalSettings };
}

export class HydraCompiler {
    constructor(graph) {
        this.graph = graph;
    }

    /**
     * Main compilation entry point
     * @returns {string} Hydra script
     */
    compile() {
        const { nodes, connections, globalSettings } = this.graph;

        // Friendly variable names (e.g. array_1, lfo_1)
        this._generateVarNames(nodes);

        const byType = (type) => [...nodes.values()].filter(node => this._getNodeType(node) === type);
        const outputs = byType('out');
        const renders = byType('render');

        if (outputs.length === 0 && renders.length === 0) {
            console.warn('[HydraCompiler] No output or render nodes found.');
            return 'hush();\n';
        }

        // Clear previous state
        let script = 'hush();\n';

        script += this._compileGlobalSettings(globalSettings);
        script += this._compileSetupNodes('Init Sources', byType('init'), nodes);
        script += this._compileSetupNodes('MIDI Setup', byType('midi'), nodes);

        // Audio setup is asynchronous: visuals must not wait for it
        const audioSetup = this._compileSetupNodes('Audio Setup', byType('audio'), nodes);
        if (audioSetup) {
            script += `(async () => {\n${audioSetup}})();\n`;
        }

        script += this._compileDataNodes(nodes, connections, globalSettings);

        // Highest buffer first, so o1, o2, etc. are defined before o0
        outputs.sort((a, b) => this._getTarget(b) - this._getTarget(a));
        outputs.forEach(outNode => {
            const source = this._findInputSource(outNode.id, 'main', connections, nodes);
            if (source) {
                script += `${this._compileNode(source, new Set(), nodes, connections)}.out(o${this._getTarget(outNode)});\n`;
            }
        });

        renders.forEach(renderNode => {
            const source = this._findInputSource(renderNode.id, 'main', connections, nodes)
                || this._findInputSource(renderNode.id, 'param', connections, nodes);
            const isBuffer = source && this._getNodeType(source) === 'out';
            script += isBuffer ? `render(o${this._getTarget(source)});\n` : 'render();\n';
        });

        return script;
    }

    // ========================================
    // Phase Compilers
    // ========================================

    _compileGlobalSettings(globalSettings) {
        if (!globalSettings) return '';

        const bpm = Number(globalSettings.bpm) || 30;
        const speed = Number.isFinite(Number(globalSettings.speed ?? 1)) ? Number(globalSettings.speed ?? 1) : 1;

        return `// Global Settings
Object.defineProperty(window, '_baseBpm', { value: ${bpm}, writable: true, configurable: true });
Object.defineProperty(window, 'bpm', {
  get: function() {
    const clock = window._midiClockState;
    if (clock && clock.activePortId && clock.bpm > 0) return clock.bpm;
    return window._baseBpm;
  },
  set: function(v) { window._baseBpm = v; },
  configurable: true
});
speed = ${speed};

`;
    }

    /**
     * Compile the nodes that only prepare a resource (sources, MIDI ports, audio inputs)
     */
    _compileSetupNodes(title, setupNodes, nodes) {
        let script = '';
        setupNodes.forEach(node => {
            // Null connections = setup phase
            script += this._compileWithInstance(node, null, nodes, null, '');
        });
        return script ? `// ${title}\n${script}\n` : '';
    }

    _compileDataNodes(nodes, connections, globalSettings) {
        let script = '';
        nodes.forEach(node => {
            if (this._isDataNode(node)) {
                script += this._compileWithInstance(node, connections, nodes, globalSettings, '');
            }
        });
        return script ? `// Data Nodes\n${script}\n` : '';
    }

    // ========================================
    // Node Compilers
    // ========================================

    _compileWithInstance(node, connections, nodes, settings, fallback) {
        try {
            const instance = createNodeInstance(node.data?.shaderData?.classname || 'ShaderNode', node);
            return instance ? instance.compile(this, connections, nodes, settings) : fallback;
        } catch (err) {
            console.error(`[HydraCompiler] Error compiling node ${node.id}:`, err);
            return fallback;
        }
    }

    /**
     * Compile a node and everything upstream of it into a Hydra chain
     * @param {Set<string>} path - Nodes being compiled, used to detect cycles
     */
    _compileNode(node, path, nodes, connections) {
        const nodeType = this._getNodeType(node);

        if (nodeType === 'out') return `src(o${this._getTarget(node)})`;
        if (nodeType === 'init') return `src(s${this._getTarget(node)})`;
        if (this._isDataNode(node)) return 'solid(0,0,0,0)'; // Values are not visuals

        if (path.has(node.id)) {
            console.warn(`[HydraCompiler] Cycle detected at node ${node.id}`);
            return 'solid(1,0,0)';
        }

        path.add(node.id);
        try {
            return this._compileWithInstance(node, connections, nodes, { path }, 'solid(1,0,1)');
        } finally {
            path.delete(node.id);
        }
    }

    /**
     * Compile what is connected to the param input of a node with a texture/chain input
     * @returns {string|null} null when nothing usable is connected
     */
    _compileParamInput(node, path, nodes, connections) {
        const source = this._findInputSource(node.id, 'param', connections, nodes);
        if (!source || this._isDataNode(source)) return null;

        // Buffers and external sources are passed as they are
        const sourceType = this._getNodeType(source);
        if (sourceType === 'out') return `o${this._getTarget(source)}`;
        if (sourceType === 'init') return `s${this._getTarget(source)}`;

        // Only buffers and external sources are textures, not the result of other nodes
        if (this._needsTexture(node)) return null;

        const endOfChain = this._findEndOfChain(source.id, node.id, path, connections, nodes);
        return this._compileNode(endOfChain, path, nodes, connections);
    }

    /**
     * True if the generator cannot work without a texture as first argument
     */
    _needsTexture(node) {
        return TEXTURE_INPUT_TYPES.includes(this._getNodeType(node));
    }

    _compileParams(node, path, nodes, connections) {
        const params = node.data?.shaderData?.params || {};
        const hasParamInput = node.data?.shaderData?.has_param_input ?? false;
        const keys = Object.keys(params).sort((a, b) => (params[a]?.order ?? 999) - (params[b]?.order ?? 999));

        return keys.map((key, index) => {
            const conf = params[key];
            const acceptsOnlyNodes = conf.type === 'multiple'
                && conf.items?.length > 0
                && conf.items.every(item => item.item === 'nodeList');

            // The param input drives the first parameter, unless it carries a texture
            if (index === 0 && (!hasParamInput || acceptsOnlyNodes)) {
                const source = this._findInputSource(node.id, 'param', connections, nodes);
                if (source) {
                    return this._isDataNode(source)
                        ? this._dataReference(source, acceptsOnlyNodes)
                        : this._compileNode(source, path, nodes, connections);
                }
            }

            return this._compileParamValue(node, key, conf, nodes, acceptsOnlyNodes);
        });
    }

    _compileParamValue(node, key, conf, nodes, acceptsArray) {
        // The editor stores the full state (type, selectedNode) in paramState;
        // currentValue only holds plain values
        const state = node.data.paramState?.[key] ?? node.data.currentValue?.[key] ?? node.data[key];
        const isObject = state !== null && typeof state === 'object' && !Array.isArray(state);

        if (isObject) {
            // Reference to a data node (activeIndex: format of older patches)
            const isLegacyRef = state.activeIndex !== undefined
                && conf.items?.[state.activeIndex]?.item === 'nodeList';
            const isRef = isLegacyRef || (state.type && state.type !== 'constant' && conf.type === 'multiple');

            if (isRef) {
                const target = nodes.get(isLegacyRef ? state.value : state.selectedNode);
                if (target) return this._dataReference(target, acceptsArray);
                return acceptsArray ? '[]' : '0';
            }
        }

        let value = isObject ? state.value : state;
        if (value === undefined || value === null || String(value).trim() === '') {
            value = conf.items?.find(item => item.item === 'constant')?.default ?? conf.default ?? (acceptsArray ? [] : 0);
        }

        return Array.isArray(value) ? `[${value.join(', ')}]` : value;
    }

    /**
     * Expression reading a data node as a Hydra argument
     */
    _dataReference(node, acceptsArray = false) {
        const varName = this._getVarName(node.id);

        // Hydra steps through arrays by itself (speed, smoothing, easing)
        if (this._getNodeType(node) === 'array' && !acceptsArray) return `window.${varName}`;

        return acceptsArray
            ? `() => window._readArray("${varName}")`
            : `() => window._readNumber("${varName}")`;
    }

    // ========================================
    // Helper Methods
    // ========================================

    _isDataNode(node) {
        return DATA_CLASSES.includes(node.data?.shaderData?.classname);
    }

    /**
     * Get node type from nested structure
     * In nodegraph-js, the type is stored in node.data.shaderData.name
     */
    _getNodeType(node) {
        if (node.data?.shaderData?.classname === 'OutputNode') return 'out';
        const type = node.data?.shaderData?.name || node.type || node.data?.type;
        // Normalize labels used as names
        if (type === 'Output') return 'out';
        if (type === 'Render') return 'render';
        return type;
    }

    /**
     * Buffer index of an out (o0, o1...) or init (s0, s1...) node
     */
    _getTarget(node) {
        const data = node.data || {};
        let target = data.currentValue?.target
            ?? data.paramState?.target?.value
            ?? data.target
            ?? data.shaderData?.params?.target?.default;
        if (target && typeof target === 'object') target = target.value ?? target.default;
        return parseInt(target, 10) || 0;
    }

    _findInputSource(nodeId, inputType, connections, nodes) {
        const targetPort = inputType === 'main' ? 'in' : 'param_in';

        for (const conn of connections.values()) {
            // Symbolic connections have no slots
            if (conn.inputSlot?.id === targetPort && conn.inputSlot.node?.id === nodeId) {
                return nodes.get(conn.outputSlot?.node?.id);
            }
        }
        return null;
    }

    /**
     * Follow the main connections downstream, up to the last node before an output
     */
    _findEndOfChain(startNodeId, blockNodeId, compilePath, connections, nodes) {
        const visited = new Set([blockNodeId]);
        let currentId = startNodeId;

        while (currentId && !visited.has(currentId)) {
            visited.add(currentId);
            let nextId = null;

            for (const conn of connections.values()) {
                if (conn.outputSlot?.id !== 'out' || conn.outputSlot.node?.id !== currentId) continue;
                const target = nodes.get(conn.inputSlot?.node?.id);
                if (!target || this._getNodeType(target) === 'out') continue;
                if (visited.has(target.id) || compilePath?.has(target.id)) continue;
                nextId = target.id;
                break;
            }

            if (!nextId) break;
            currentId = nextId;
        }

        return nodes.get(currentId);
    }

    _generateVarNames(nodes) {
        this.varNames = new Map();

        nodes.forEach(node => {
            const type = String(this._getNodeType(node) || 'node').toLowerCase().replace(/[^a-z0-9_]/g, '');
            const index = node.data?.nodeIndex;
            this.varNames.set(node.id, index !== undefined && index !== null
                ? `${type}_${index}`
                : 'var_' + node.id.replace(/[^a-zA-Z0-9_]/g, '_'));
        });
    }

    _getVarName(id) {
        return this.varNames?.get(id) ?? (id ? 'var_' + id.replace(/[^a-zA-Z0-9_]/g, '_') : '');
    }
}
