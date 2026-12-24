/**
 * Implicit connections: dashed links between a node and the data nodes used by its parameters.
 * They are derived from the parameters, so they can always be rebuilt.
 */

/** Ids of the data nodes referenced by the parameters of a node */
function getReferencedNodes(node) {
    const params = node.data.shaderData?.params || {};
    const paramState = node.data.paramState || {};
    const targets = new Set();

    // "source" param of midi_data and audio_data
    if (params.source) {
        const id = paramState.source?.selectedNode || paramState.source?.value;
        if (id) targets.add(id);
    }

    Object.entries(params).forEach(([key, param]) => {
        const state = paramState[key];
        if (param?.type === 'multiple' && state?.type && state.type !== 'constant' && state.selectedNode) {
            targets.add(state.selectedNode);
        }
    });

    targets.delete(node.id);
    return targets;
}

/**
 * Align the implicit connections of a node with its parameters.
 * Only differences are applied: nothing happens if they are already right.
 */
export function updateImplicitConnections(node) {
    const graph = window.graph;
    if (!graph || !node?.data) return;

    delete node.data._implicitTargets; // Written by older versions

    const wanted = new Set([...getReferencedNodes(node)].filter(id => graph.getNode(id)));

    // Symbolic connections have the nodes themselves as slots
    [...(node.connections || [])].forEach(conn => {
        if (conn.outputSlot !== node) return;
        // Not deleted: still missing, so it is created below
        if (!wanted.delete(conn.inputSlot.id)) graph.disconnect(conn.id);
    });

    wanted.forEach(id => {
        graph.connectSymbolic(node, graph.getNode(id), { color: '#888888', width: 2, dash: [5, 5] });
    });

    checkMissingNodeConnections(node);
}

/**
 * Show a warning in the header of a node if a parameter needs a node which is not selected
 * or does not exist anymore.
 */
export function checkMissingNodeConnections(node) {
    if (!node?.data) return;

    const paramState = node.data.paramState || {};
    const missing = [];

    Object.entries(node.data.shaderData?.params || {}).forEach(([key, param]) => {
        const state = paramState[key];
        if (param?.type !== 'multiple' || !state?.type || state.type === 'constant') return;
        if (!state.selectedNode || !window.graph?.getNode(state.selectedNode)) {
            missing.push(`${param.label || key}: needs ${state.type} node`);
        }
    });

    setMissingConnectionState(node, missing);
}

const TITLE_PREFIX = 'Missing node connections';

function setMissingConnectionState(node, missing) {
    const header = node.element?.querySelector('.ng-node-header');
    const titleEl = header?.querySelector('.ng-node-header-content') || header?.querySelector('strong');
    if (!titleEl) return;

    const icon = titleEl.querySelector('.missing-connection-icon');
    header.classList.toggle('node-missing-connection', missing.length > 0);

    if (missing.length > 0) {
        if (!icon) {
            const warningIcon = document.createElement('span');
            warningIcon.className = 'missing-connection-icon';
            warningIcon.textContent = '⚠️';
            warningIcon.style.cssText = 'margin-right: 4px; filter: grayscale(100%) brightness(0.5);';
            titleEl.prepend(warningIcon);
        }
        header.title = `${TITLE_PREFIX}:\n${missing.join('\n')}`;
    } else {
        icon?.remove();
        // Do not clear titles set by other warnings
        if (header.title.startsWith(TITLE_PREFIX)) header.removeAttribute('title');
    }
}

/**
 * Validate all nodes in the graph
 */
export function validateAllNodeConnections() {
    // Snapshot: connections change while iterating
    [...(window.graph?.nodes?.values() || [])].forEach(updateImplicitConnections);
}

// Used by system nodes and managers
window.updateImplicitConnections = updateImplicitConnections;
window.validateAllNodeConnections = validateAllNodeConnections;
