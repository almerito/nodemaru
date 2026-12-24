/**
 * Live value readouts shown in the body of data nodes (LFO, MIDI Data, Audio Data, Data Math).
 * All readouts share a single animation frame loop, which stops when there is nothing to show.
 */

/** Name of the global variable the compiler assigns to a node (e.g. lfo_3) */
export function getNodeVarName(node) {
    const index = node.data?.nodeIndex;
    if (index === undefined || index === null) {
        return 'var_' + node.id.replace(/[^a-zA-Z0-9_]/g, '_');
    }
    const type = String(node.data?.shaderData?.name || node.type || 'node').toLowerCase().replace(/[^a-z0-9_]/g, '');
    return `${type}_${index}`;
}

const displays = new Set();
let frame = null;

function setText(el, text) {
    if (el.textContent !== text) el.textContent = text;
}

function update() {
    displays.forEach(display => {
        if (display.wrapper.isConnected) display.update();
        else displays.delete(display);
    });
    frame = displays.size > 0 ? requestAnimationFrame(update) : null;
}

/**
 * @param {Node} node - Graph node
 * @param {HTMLElement} container - Node body
 * @param {object} options - { range: show min/max with a reset button }
 */
export function attachLiveValue(node, container, { range = true } = {}) {
    const wrapper = document.createElement('div');
    wrapper.className = 'node-body-text';

    const valueEl = document.createElement('div');
    valueEl.className = 'small text-center';
    valueEl.style.fontFamily = 'monospace';
    valueEl.textContent = '--.---';
    wrapper.appendChild(valueEl);

    let min = Infinity, max = -Infinity, rangeEl = null;

    if (range) {
        const row = document.createElement('div');
        row.style.cssText = 'display: flex; align-items: center; justify-content: center; gap: 4px;';

        rangeEl = document.createElement('span');
        rangeEl.className = 'small';
        rangeEl.style.cssText = 'color: #888; font-size: 0.7em;';
        rangeEl.textContent = 'range: -- - --';

        const resetBtn = document.createElement('span');
        resetBtn.textContent = '🔄';
        resetBtn.style.cssText = 'cursor: pointer; font-size: 0.7em; opacity: 0.6;';
        resetBtn.title = 'Reset range';
        resetBtn.onclick = (e) => {
            e.stopPropagation();
            min = Infinity;
            max = -Infinity;
        };

        row.append(rangeEl, resetBtn);
        wrapper.appendChild(row);
    }

    container.appendChild(wrapper);

    displays.add({
        wrapper,
        update() {
            let value;
            try {
                value = window[getNodeVarName(node)]?.();
            } catch (e) {
                value = undefined;
            }

            if (Array.isArray(value)) {
                setText(valueEl, `[${value.length} values]`);
                return;
            }
            if (typeof value !== 'number' || isNaN(value)) {
                setText(valueEl, '--.---');
                return;
            }

            const text = value.toFixed(3);
            if (valueEl.textContent !== text) {
                valueEl.textContent = text;
                if (range) valueEl.style.color = `hsl(${Math.max(0, Math.min(120, value * 120))}, 70%, 60%)`;
            }
            if (range) {
                min = Math.min(min, value);
                max = Math.max(max, value);
                setText(rangeEl, `range: ${min.toFixed(3)} - ${max.toFixed(3)}`);
            }
        }
    });

    frame ??= requestAnimationFrame(update);
}
