/**
 * params_drawer.js
 * The side drawer: visibility, node parameters and their change handlers.
 */

import * as bootstrap from 'bootstrap';
import { createNodeInstance } from './system_nodes/BaseNodeFactory.js';
import { findMatchingNodes, PARAM_TYPE_OPTIONS } from './node_manager.js';
import { updateImplicitConnections } from './implicit_connections.js';
import { escapeHtml } from './utils/dom.js';

const getDrawer = () => document.getElementById('nodeParamsDrawer');

// ==================== Visibility ====================

let hideTimer = null;
let showWhenHidden = null;

function cancelPending() {
    clearTimeout(hideTimer);
    if (showWhenHidden) getDrawer()?.removeEventListener('hidden.bs.offcanvas', showWhenHidden);
    showWhenHidden = null;
}

/** Show the drawer. Safe to call while it is closing. */
export function showDrawer() {
    const drawer = getDrawer();
    if (!drawer) return;
    cancelPending();

    const instance = bootstrap.Offcanvas.getOrCreateInstance(drawer);
    if (drawer.classList.contains('hiding')) {
        // Bootstrap cannot reopen a drawer halfway through its closing animation
        showWhenHidden = () => {
            showWhenHidden = null;
            instance.show();
        };
        drawer.addEventListener('hidden.bs.offcanvas', showWhenHidden, { once: true });
    } else {
        instance.show();
    }
}

/** Hide the drawer, unless something else is shown in it right after */
export function hideDrawer() {
    cancelPending();
    hideTimer = setTimeout(() => {
        const drawer = getDrawer();
        if (drawer) bootstrap.Offcanvas.getInstance(drawer)?.hide();
    }, 0);
}

// ==================== Node Parameters ====================

let currentNode = null;

export function openNodeParamsDrawer(node) {
    const title = document.getElementById('drawerNodeTitle');
    const content = document.getElementById('drawerContent');
    const shaderData = node.data?.shaderData;
    if (!title || !content || !shaderData) return;

    currentNode = node;
    title.textContent = `#${node.data.nodeIndex ?? ''} - ${shaderData.label}`;
    content.innerHTML = '';

    node._baseNodeInstance ??= createNodeInstance(shaderData.classname || 'ShaderNode', node);
    node._baseNodeInstance?.renderInspector(content, renderParam);

    if (!content.hasChildNodes()) {
        content.innerHTML = '<p class="text-muted small">No parameters</p>';
    }
    if (shaderData.author) {
        content.insertAdjacentHTML('beforeend', renderAuthor(shaderData.author));
    }

    showDrawer();
}

export function closeNodeParamsDrawer() {
    currentNode = null;
    hideDrawer();
}

export function getDrawerNodeId() {
    return currentNode?.id ?? null;
}

/** The drawer is about to show something other than a node */
export function releaseDrawerNode() {
    currentNode = null;
}

/** After an undo/redo the graph has new node objects: show the new version of the current node */
export function refreshNodeParamsDrawer() {
    if (!currentNode) return;
    const node = window.graph.getNode(currentNode.id);
    if (!node) {
        closeNodeParamsDrawer();
    } else if (getDrawer()?.classList.contains('show')) {
        openNodeParamsDrawer(node);
    } else {
        currentNode = node;
    }
}

function renderAuthor({ name, url }) {
    const label = escapeHtml(name || 'Unknown');
    const isLink = /^https?:\/\//i.test(url || '');
    return `
        <div class="mt-3 pt-3 border-top border-secondary text-muted small">
            <div class="fw-bold">Author</div>
            ${isLink
            ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener" class="text-info text-decoration-none">${label} ↗</a>`
            : `<span>${label}</span>`}
        </div>`;
}

// ==================== Param Rendering ====================

const INPUT_CLASS = 'form-control form-control-sm bg-dark text-white border-secondary';
const SELECT_CLASS = 'form-select form-select-sm bg-dark text-white border-secondary';

/** Value of a parameter, looking also at the plain values (currentValue) */
function getValue(node, key, defaultValue) {
    return node.data?.paramState?.[key]?.value ?? node.data?.currentValue?.[key] ?? defaultValue;
}

function renderOptions(options, current) {
    return options.map(({ value, label, disabled }) => `<option value="${escapeHtml(value)}"
        ${String(value) === String(current) ? 'selected' : ''} ${disabled ? 'disabled' : ''}>${escapeHtml(label)}</option>`
    ).join('');
}

export function renderParam(key, param, node) {
    const name = escapeHtml(key);
    const hint = param.hint ? `<span title="${escapeHtml(param.hint)}" class="param-hint">ℹ️</span>` : '';
    const attrs = `data-param="${name}" data-node="${escapeHtml(node.id)}"`;
    const field = (control) => `
        <div class="mb-3">
            <label class="form-label small text-muted mb-1">${name} ${hint}</label>
            ${control}
        </div>`;

    if (param.type === 'multiple') {
        return field(renderMultipleControl(key, param, node, attrs));
    }

    if (param.type === 'checkbox') {
        const id = `param-${escapeHtml(node.id)}-${name}`;
        // Older versions stored the "on" string
        const value = getValue(node, key, param.default ?? false);
        const checked = value && value !== 'false' && value !== '0';
        return `
            <div class="mb-3 form-check">
                <input type="checkbox" class="form-check-input" id="${id}" ${checked ? 'checked' : ''} ${attrs}
                       onchange="window._onSimpleParamChange(this)">
                <label class="form-check-label small text-muted" for="${id}">${name} ${hint}</label>
            </div>`;
    }

    // From, To
    if (param.type === 'range') {
        const value = getValue(node, key, param.default);
        const range = Array.isArray(value) ? value : null;
        // An empty default means the range is not applied until it is filled
        const optional = param.default === '';
        const input = (index, placeholder) => `
            <input type="number" step="any" class="form-control bg-dark text-white border-secondary" placeholder="${placeholder}"
                   value="${escapeHtml(range ? range[index] : (optional ? '' : index))}" ${attrs} data-index="${index}"
                   onchange="window._onRangeChange(this)">`;
        return field(`<div class="input-group input-group-sm">${input(0, 'From')}${input(1, 'To')}</div>`);
    }

    if (param.type === 'select') {
        const options = (param.values || []).map(option => {
            const { value, label } = typeof option === 'object' ? option : { value: option, label: option };
            // Labels starting with // are section titles
            return { value, label, disabled: String(label).trim().startsWith('//') };
        });
        return field(`<select class="${SELECT_CLASS}" ${attrs} onchange="window._onSimpleParamChange(this)">
            ${renderOptions(options, getValue(node, key, param.default ?? ''))}</select>`);
    }

    if (param.type === 'textarea') {
        return field(`<textarea class="${INPUT_CLASS}" rows="3" ${attrs}
            onchange="window._onSimpleParamChange(this)">${escapeHtml(getValue(node, key, param.default ?? ''))}</textarea>`);
    }

    // Buffer of out/init nodes
    const nodeName = node.data?.shaderData?.name;
    if (key === 'target' && (nodeName === 'out' || nodeName === 'init')) {
        const targets = Array.from({ length: getMaxTargets(nodeName) }, (_, i) => ({ value: i, label: `Target ${i}` }));
        return field(`<select class="${SELECT_CLASS}" ${attrs} onchange="window._onTargetChange(this)">
            ${renderOptions(targets, getTarget(node))}</select>`);
    }

    const isNumber = param.type === 'float' || param.type === 'int';
    return field(`<input type="${isNumber ? 'number' : 'text'}" step="${param.type === 'int' ? 1 : 'any'}"
        class="form-control form-control-sm bg-secondary text-white border-0"
        value="${escapeHtml(getValue(node, key, param.default ?? ''))}" ${attrs} onchange="window._onSimpleParamChange(this)">`);
}

/** Parameter that accepts a constant or the value of a data node */
function renderMultipleControl(key, param, node, attrs) {
    const constant = (param.items || []).find(item => item.item === 'constant');
    const state = node.data?.paramState?.[key] || {};
    const type = state.type || 'constant';

    let control;
    if (type === 'constant') {
        const hasLimits = constant?.min !== undefined && constant?.max !== undefined;
        control = `<input type="text" class="${INPUT_CLASS}" ${attrs}
            value="${escapeHtml(state.value ?? constant?.default ?? '')}"
            placeholder="${hasLimits ? escapeHtml(`${constant.min} - ${constant.max}`) : ''}"
            onchange="window._onParamValueChange(this)">`;
    } else {
        const nodes = getSelectableNodes(type, node).map(n => ({
            value: n.id,
            label: `#${n.data?.nodeIndex ?? n.id} - ${n.data?.shaderData?.label || 'Node'}`
        }));
        control = `<select class="${SELECT_CLASS}" ${attrs} onchange="window._onNodeSelectChange(this)">
            <option value="">-- Select Node --</option>${renderOptions(nodes, state.selectedNode || '')}</select>`;
    }

    return `
        <div class="input-group input-group-sm">
            <select class="form-select form-select-sm bg-secondary text-white border-0" style="max-width: 120px;"
                    ${attrs} onchange="window._onParamTypeChange(this)">
                ${renderOptions(PARAM_TYPE_OPTIONS, type)}
            </select>
            ${control}
        </div>`;
}

const getSelectableNodes = (type, node) => findMatchingNodes(window.graph, type).filter(n => n.id !== node.id);

// ==================== Change Handlers ====================

/** Write the state of a parameter and record the change */
function updateParam(input, changes, action) {
    const node = window.graph.getNode(input.dataset.node);
    if (!node) return null;

    const key = input.dataset.param;
    node.data.paramState ??= {};
    node.data.paramState[key] = { ...node.data.paramState[key], ...changes };

    updateImplicitConnections(node);
    window.historyManager?.pushState(action);
    window.persistenceManager?.debouncedSave();
    return node;
}

window._onSimpleParamChange = function (input) {
    updateParam(input, { value: input.type === 'checkbox' ? input.checked : input.value }, 'param:val');
};

window._onParamValueChange = function (input) {
    updateParam(input, { value: input.value }, 'param:value');
};

window._onNodeSelectChange = function (select) {
    updateParam(select, { selectedNode: select.value }, 'param:node');
};

window._onParamTypeChange = function (select) {
    const key = select.dataset.param;
    const type = select.value;
    const node = window.graph.getNode(select.dataset.node);
    if (!node) return;

    // A node of another type cannot stay selected
    const selectedNode = node.data.paramState?.[key]?.selectedNode;
    const isValid = type !== 'constant' && getSelectableNodes(type, node).some(n => n.id === selectedNode);
    updateParam(select, { type, selectedNode: isValid ? selectedNode : '' }, 'param:type');

    const wrapper = document.createElement('div');
    wrapper.innerHTML = renderParam(key, node.data.shaderData.params[key], node);
    select.closest('.input-group').replaceWith(wrapper.querySelector('.input-group'));
};

window._onRangeChange = function (input) {
    const inputs = [...input.closest('.input-group').querySelectorAll('input')];
    // Both empty: back to the default
    const value = inputs.every(i => i.value.trim() === '') ? '' : inputs.map(i => parseFloat(i.value) || 0);
    updateParam(input, { value }, 'param:range');
};

// ==================== Buffers (target of out/init nodes) ====================

export function getMaxTargets(nodeName) {
    const { numOutputs, numSources } = window.graph.globalSettings;
    return (nodeName === 'out' ? numOutputs : numSources) || 4;
}

export function getTarget(node) {
    return parseInt(node.data?.currentValue?.target ?? node.data?.paramState?.target?.value, 10) || 0;
}

/** Write the target in a node, or in the config of a node being created */
export function setTarget(nodeOrConfig, target) {
    const data = nodeOrConfig.data ??= {};
    data.paramState = { ...data.paramState, target: { value: target } }; // UI
    data.currentValue = { ...data.currentValue, target }; // Compiler
}

window._onTargetChange = function (select) {
    const node = window.graph.getNode(select.dataset.node);
    if (!node) return;

    const nodeName = node.data.shaderData.name;
    const target = parseInt(select.value, 10);

    // Two nodes cannot use the same buffer: swap
    const other = [...window.graph.nodes.values()].find(n =>
        n !== node && n.data?.shaderData?.name === nodeName && getTarget(n) === target);
    if (other) setTarget(other, getTarget(node));
    setTarget(node, target);

    window.historyManager?.pushState('target:swap');
    window.persistenceManager?.debouncedSave();
};

window.renderParam = renderParam; // Used by system nodes to redraw their inspector
