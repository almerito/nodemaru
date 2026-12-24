import { NodeGraph } from 'nodegraph-js';
import 'nodegraph-js/style.css';
import * as bootstrap from 'bootstrap';
import toastr from 'toastr';
import { createNodeInstance } from './system_nodes/BaseNodeFactory.js';
import { matchesAcceptRule, getNextNodeIndex } from './node_manager.js';
import { HydraManager } from './hydra_manager.js';
import { HistoryManager } from './history_manager.js';
import { loadCustomShaders, executeHydraCode } from './hydra_utils.js';
import { updateImplicitConnections } from './implicit_connections.js';
import {
    openNodeParamsDrawer, closeNodeParamsDrawer, refreshNodeParamsDrawer, getDrawerNodeId,
    getMaxTargets, getTarget, setTarget
} from './params_drawer.js';
import { escapeHtml, isTypingText } from './utils/dom.js';

export const DEFAULT_GLOBAL_SETTINGS = {
    bpm: 30,
    speed: 1,
    renderEngine: 'glsl3',
    numOutputs: 4,
    numSources: 4
};

const DEFAULT_RECORDING_SETTINGS = {
    fps: 60,
    format: 'webm',
    qualityMbps: 50,
    audioEnabled: false,
    audioSource: 'internal', // 'internal' (Nodemaru), 'external' (device), 'both'
    audioDeviceId: '',
    audioGain: 100
};

export function createEditor(container) {
    const graph = new NodeGraph(container, {
        grid: { enabled: true, step: 20 },
        zoom: { min: 0.25, max: 4 },
        snapToGrid: true,
        bidirectional: true,
        enforceDirection: true,
        enforceSlotGroups: true,
    });
    window.graph = graph;

    graph.globalSettings = { ...DEFAULT_GLOBAL_SETTINGS };
    graph.recordingSettings = { ...DEFAULT_RECORDING_SETTINGS, ...loadRecordingSettings() };

    window.hydraManager = new HydraManager(graph);
    window.historyManager = new HistoryManager();

    // Used by the load modal previews
    window.loadCustomShaders = loadCustomShaders;
    window.executeHydraCode = executeHydraCode;

    setupDrawer(graph);
    setupConnectionRules(graph);
    setupNodeCreation(graph);
    setupPaste(graph);
    setupHistory(graph);
    setupEditMenu(graph);
    setupShortcuts(graph);

    return graph;
}

function loadRecordingSettings() {
    try {
        return JSON.parse(localStorage.getItem('Nodemaru-recording-settings')) || {};
    } catch (e) {
        console.warn('Failed to load settings', e);
        return {};
    }
}

/** Empty canvas (not a node, a group or a connection) */
function isCanvas(container, target) {
    return target === container
        || ['ng-viewport', 'ng-grid', 'ng-container'].some(name => target.classList.contains(name));
}

function toGraphPosition(graph, event) {
    const rect = graph.container.getBoundingClientRect();
    const { panX, panY, scale } = graph.viewport.getState();
    return { x: (event.clientX - rect.left - panX) / scale, y: (event.clientY - rect.top - panY) / scale };
}

// ==================== Parameters Drawer ====================

function setupDrawer(graph) {
    graph.on('node:select', (node) => {
        if (node?.data?.shaderData) openNodeParamsDrawer(node);
    });

    graph.on('node:remove', (nodeOrId) => {
        if ((nodeOrId?.id || nodeOrId) === getDrawerNodeId()) closeNodeParamsDrawer();
    });

    // Undo/redo rebuild the graph too, but the drawer stays open
    graph.on('graph:clear', () => {
        if (!window.historyManager.isLocked && getDrawerNodeId()) closeNodeParamsDrawer();
    });
    graph.on('graph:deserialize', refreshNodeParamsDrawer);

    graph.container.addEventListener('click', (e) => {
        if (isCanvas(graph.container, e.target)) closeNodeParamsDrawer();
    });
}

// ==================== Connection Rules ====================

function setupConnectionRules(graph) {
    graph.on('connection:validate', (context) => {
        const { source, target } = context;
        if (source.group !== target.group) return;

        const [input, output] = source.type === 'input' ? [source, target] : [target, source];
        const rules = input.node.data?.shaderData || {};
        const outShader = output.node.data?.shaderData;
        const kind = source.group === 'nodes' ? 'nodes' : 'params';

        const accept = rules[`accept_${kind}`]; // whitelist
        const refuse = rules[`refuse_${kind}`]; // blacklist
        if ((accept && !matchesAcceptRule(outShader, accept)) || (refuse && matchesAcceptRule(outShader, refuse))) {
            context.valid = false;
        }
    });
}

// ==================== Node Creation ====================

function openNodeSelector() {
    const modal = document.getElementById('nodeSelectorModal');
    if (modal) bootstrap.Modal.getOrCreateInstance(modal).show();
}

function setupNodeCreation(graph) {
    graph.contextMenu.addItem('canvas', {
        id: 'add-node',
        label: 'Add Node',
        icon: '➕',
        action: (context) => {
            window._nodeAddPosition = context.position;
            openNodeSelector();
        }
    });

    graph.container.addEventListener('dblclick', (e) => {
        if (!isCanvas(graph.container, e.target)) return;
        window._nodeAddPosition = toGraphPosition(graph, e);
        openNodeSelector();
    });

    // Where to add nodes from the keyboard
    graph.container.addEventListener('mousemove', (e) => {
        window._lastMousePosition = toGraphPosition(graph, e);
    });

    // Out and init nodes: limited number, each one with its own buffer
    graph.on('node:create', (context) => {
        const { config } = context;
        const name = config.data?.shaderData?.name;
        if (name !== 'out' && name !== 'init') return;

        const max = getMaxTargets(name);
        const existing = [...graph.nodes.values()].filter(n => n.data?.shaderData?.name === name);
        if (existing.length >= max) {
            context.cancel = true;
            toastr.warning(`Cannot add more ${name} nodes. Limit is ${max}. Increase in Settings.`);
            return;
        }

        // Nodes of a loaded patch already have one
        if (config.data.paramState?.target?.value !== undefined || config.data.currentValue?.target !== undefined) return;

        const used = new Set(existing.map(getTarget));
        let target = 0;
        while (used.has(target)) target++;
        setTarget(config, target);
    });

    graph.on('node:add', (node) => {
        const classname = node?.data?.shaderData?.classname;
        if (!classname || node._baseNodeInstance) return;

        node._baseNodeInstance = createNodeInstance(classname, node);
        const body = node.element?.querySelector('.ng-node-body');
        if (body && node._baseNodeInstance) {
            body.innerHTML = '';
            node._baseNodeInstance.renderNodeBody(body);
        }
    });
}

// ==================== Paste ====================

function setupPaste(graph) {
    graph.on('clipboard:pasting', (e) => {
        const config = e?.data;
        const shaderData = config?.data?.shaderData;
        if (!shaderData) return;

        config.data.nodeIndex = getNextNodeIndex();
        config.data._copiedFrom = e.originalId; // Removed when the paste is complete

        // Out and init nodes get a free buffer when they are created
        if (shaderData.name === 'out' || shaderData.name === 'init') {
            delete config.data.paramState?.target;
            delete config.data.currentValue?.target;
        }

        config.header = {
            content: `<strong>#${config.data.nodeIndex} - ${escapeHtml(shaderData.label || 'Node')}</strong>`,
            style: {
                background: config.data.nodeColor || '#4caf50',
                color: 'white',
                padding: '8px 12px',
                fontSize: '14px'
            }
        };
    });

    graph.on('clipboard:paste', (e) => {
        const nodes = (e?.nodes || []).filter(node => node?.data);
        const copies = new Map(nodes.map(node => [node.data._copiedFrom, node.id]));

        nodes.forEach(node => {
            delete node.data._copiedFrom;

            // Parameters follow the data nodes that were copied together
            Object.values(node.data.paramState || {}).forEach(state => {
                if (copies.has(state?.selectedNode)) state.selectedNode = copies.get(state.selectedNode);
                if (copies.has(state?.value)) state.value = copies.get(state.value);
            });
            const current = node.data.currentValue;
            if (copies.has(current?.source)) current.source = copies.get(current.source);
        });
        nodes.forEach(updateImplicitConnections);
    });
}

// ==================== History ====================

function setupHistory(graph) {
    const history = window.historyManager;

    ['node:add', 'node:remove', 'connection:create', 'connection:remove'].forEach(event => {
        graph.on(event, () => history.pushState(event));
    });

    // Any other interaction (move, group, resize...): unchanged states are not recorded
    graph.container.addEventListener('mouseup', () => history.pushState('canvas_interaction'));
    graph.container.addEventListener('keyup', (e) => {
        if (!e.ctrlKey && !e.metaKey) history.pushState('keyboard_interaction');
    });
}

// ==================== Menu & Shortcuts ====================

function setupEditMenu(graph) {
    const onClick = (id, action) => document.getElementById(id)?.addEventListener('click', (e) => {
        e.preventDefault();
        action();
    });

    onClick('menu-copy', () => {
        if (!graph.clipboard.copy()) toastr.info('Select some nodes first');
    });
    onClick('menu-cut', () => {
        if (!graph.clipboard.cut()) toastr.info('Select some nodes first');
    });
    onClick('menu-delete', () => graph.selection.deleteSelected());
    onClick('menu-paste', () => {
        // The mouse is on the menu: paste at the center of the view
        const mouse = graph.lastMousePos;
        graph.lastMousePos = null;
        if (!graph.clipboard.paste()) toastr.info('Nothing to paste');
        graph.lastMousePos = mouse;
    });
}

function setupShortcuts(graph) {
    window.addEventListener('keydown', (e) => {
        const key = e.key?.toLowerCase();
        const mod = (e.ctrlKey || e.metaKey) && !e.altKey;
        const isModalOpen = !!document.querySelector('.modal.show');

        if (mod && key === 's') {
            e.preventDefault();
            if (isModalOpen) return;
            document.activeElement?.blur(); // Applies the parameter being edited
            document.getElementById('menu-save')?.click();
            return;
        }

        if (isModalOpen || isTypingText()) return;

        if (mod && (key === 'z' || key === 'y')) {
            e.preventDefault();
            if (key === 'y' || e.shiftKey) window.historyManager.redo();
            else window.historyManager.undo();
        } else if (key === 'home' && !mod) {
            e.preventDefault();
            graph.viewport.reset();
        }
    });
}
