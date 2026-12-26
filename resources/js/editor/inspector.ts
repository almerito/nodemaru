/** Properties of the selected node, or of the scene and of the patch when nothing is selected */
import {
    BLEND_MODES, FOLLOW_ACTIONS, TRANSITIONS, toNumber, type Cable, type FollowAction, type Layer, type PatchNode, type Transition, type Value
} from '../engine';
import { FAMILIES, type Catalog, type Control, type Spec } from './catalog';
import { $, createTips, h, newId, openMenu, round, toast } from './dom';
import { saveFile } from './files';
import { icon, type IconName } from './icons';
import type { Stage } from './stage';
import type { Store } from './store';
import type { View } from './view';

type Row = HTMLElement | null;

const HELP_STATE = 'nodemaru.v3.help';

const toHex = (color: number[]) => `#${color.slice(0, 3).map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
const fromHex = (hex: string) => [1, 3, 5].map(i => round(parseInt(hex.slice(i, i + 2), 16) / 255));
const toLabel = (name: string) => name[0].toUpperCase() + name.slice(1).replace(/-/g, ' ');
const button = (name: IconName, title: string, onClick: (event: MouseEvent) => void, text = '', className = '') =>
    h('button', { type: 'button', title, 'aria-label': title, class: className || 'icon-button', onClick }, icon(name), text);
const group = (title: string, ...rows: Row[]) => h('section', { class: 'group' }, h('h3', {}, title), ...rows);
const field = (label: string, input: HTMLElement, hint = '') => h('label', { class: 'field', title: hint }, h('span', {}, label), input);
const select = (list: readonly (string | { value: string; label: string })[], value: string, onChange: (value: string) => void) => {
    const options = list.map(o => (typeof o === 'string' ? { value: o, label: toLabel(o) } : o));
    if (!options.some(o => o.value === value)) options.push({ value, label: value || '—' });
    const element = h('select', { onChange: () => onChange(element.value) }, ...options.map(o => h('option', { value: o.value, selected: o.value === value }, o.label)));
    return element;
};

/** Slider and number: the number can go over the range of the slider */
function createSlider({ min = 0, max = 1, type }: Pick<Control, 'min' | 'max' | 'type'>, value: number, onInput: (value: number) => void) {
    const step = type === 'int' ? 1 : (max - min) / 500;
    const slider = h('input', { type: 'range', min, max, step, value, tabIndex: -1 });
    const number = h('input', { type: 'number', step: type === 'int' ? 1 : Number(((max - min) / 100).toPrecision(1)), value: round(value) });
    const paint = (v: number) => slider.style.setProperty('--fill', `${Math.min(100, Math.max(0, (v - min) / (max - min) * 100))}%`);
    const change = (v: number) => { paint(v); onInput(v); };
    slider.addEventListener('input', () => {
        const v = round(Number(slider.value), 4);
        number.value = String(round(v));
        change(v);
    });
    number.addEventListener('input', () => {
        const v = number.valueAsNumber;
        if (!Number.isFinite(v)) return;
        slider.value = String(v);
        change(type === 'int' ? Math.round(v) : v);
    });
    paint(value);
    return h('div', { class: 'slider' }, slider, number);
}

export class Inspector {
    private root = $('inspector');
    private nodes: PatchNode[] = [];
    /** Values which move by themselves, drawn at each update of the screen */
    private live: (() => void)[] = [];
    private openLayers = new Set<string>();
    private isHelpOpen = localStorage.getItem(HELP_STATE) === '1';

    constructor(
        private store: Store, private catalog: Catalog, private view: View, private stage: Stage,
        private actions: { openCode: (node: PatchNode) => void }
    ) {
        view.on('select', nodes => { this.nodes = nodes; this.draw(); });
        // Cables decide what can be changed by hand
        view.on('edit', () => {
            this.nodes = view.selected;
            if (!this.root.contains(document.activeElement) || this.nodes.length === 0) this.draw();
        });
        stage.on('problems', () => this.showProblem());
        stage.on('frame', () => { if (!this.root.closest('[hidden]')) this.live.forEach(show => show()); });
    }

    get current(): PatchNode | undefined {
        return this.nodes.length === 1 ? this.store.getNode(this.nodes[0].id) : undefined;
    }

    draw() {
        this.live = [];
        const { scrollTop } = this.root;
        const node = this.current;
        if (node) this.root.replaceChildren(...this.drawNode(node));
        else if (this.nodes.length > 1) {
            this.root.replaceChildren(h('header', { class: 'node-title' }, h('h2', {}, `${this.nodes.length} nodes selected`)), h('div', { class: 'buttons' },
                button('copy', 'Duplicate', () => this.view.duplicate(), 'Duplicate', 'button'), button('trash', 'Delete', () => this.view.remove(), 'Delete', 'button danger')));
        } else this.root.replaceChildren(...this.drawScene());
        this.root.scrollTop = scrollTop;
        this.showProblem();
    }

    /** Draw again the node and its properties: other ports or other rows */
    private rebuild(node: PatchNode) {
        this.view.refresh(node.id);
        this.stage.update();
        this.draw();
    }

    private problems: { node?: string; message: string; line?: number }[] = [];
    setProblems(errors: typeof this.problems) {
        this.problems = errors;
        this.showProblem();
    }

    private showProblem() {
        const place = this.root.querySelector('.problem');
        const node = this.current;
        const problem = node && this.problems.find(e => e.node?.split(':')[0] === node.id);
        if (place) place.textContent = problem ? (problem.line ? `Line ${problem.line}: ` : '') + problem.message : '';
    }

    // =========================================================================================
    // VALUES
    // =========================================================================================

    private getCable(node: PatchNode, port: string): Cable | undefined {
        return this.store.graph.cables.find(c => c.to.node === node.id && c.to.port === port);
    }

    private getValue(node: PatchNode, { key, default: fallback }: Pick<Control, 'key' | 'default'>): Value {
        const [, id, name] = /^layer\.(.+)\.(\w+)$/.exec(key) ?? [];
        if (!id) return node.params?.[key] ?? fallback;
        const layer = node.layers?.find(l => l.id === id);
        const value = name in { x: 1, y: 1, width: 1, height: 1 } ? layer?.rect?.[name as 'x'] : layer?.[name as 'opacity' | 'blend' | 'visible'];
        return value ?? fallback;
    }

    /** The engine first: it compares the new value with the one of the patch */
    private setValue(node: PatchNode, key: string, value: Value) {
        this.stage.setParam(node.id, key, value);
        const [, id, name] = /^layer\.(.+)\.(\w+)$/.exec(key) ?? [];
        if (!id) (node.params ??= {})[key] = value;
        else {
            const layer = node.layers?.find(l => l.id === id);
            if (layer && name in { x: 1, y: 1, width: 1, height: 1 }) (layer.rect ??= { x: 0, y: 0, width: 100, height: 100 })[name as 'x'] = Number(value);
            else if (layer) Object.assign(layer, { [name]: value });
        }
        this.store.commit(`${node.id}|${key}`);
    }

    /** A choice: it can change the order or the shape of the programs */
    private choose(node: PatchNode, key: string, value: Value) {
        this.setValue(node, key, value);
        this.stage.update();
    }

    private getSourceName({ from }: Cable) {
        const source = this.store.getNode(from.node);
        if (!source) return '?';
        return (source.label || this.catalog.getSpec(source).label) + (from.port === 'out' ? '' : ` · ${from.port}`);
    }

    /** Port of a parameter: shown on the node to connect a cable */
    private createPortButton(node: PatchNode, ports: string[], label: string) {
        const isDriven = ports.some(port => this.getCable(node, port));
        const isShown = isDriven || ports.some(port => node.ports?.includes(port));
        return h('button', {
            type: 'button', class: `port ${isDriven ? 'is-driven' : isShown ? 'is-shown' : ''}`, 'aria-pressed': isShown,
            title: isDriven ? `${label} is driven by a cable` : isShown ? 'Hide this input on the node' : 'Show this input on the node, to drive it with a cable',
            onClick: () => {
                if (isDriven) return;
                node.ports = isShown ? node.ports?.filter(p => !ports.includes(p)) : [...node.ports ?? [], ...ports];
                if (!node.ports?.length) delete node.ports;
                this.view.refresh(node.id);
                this.store.commit();
                this.draw();
            }
        });
    }

    private createRow(node: PatchNode, control: Control): HTMLElement {
        const { key, label, type, hint = '', default: fallback } = control;
        const isList = type === 'vector' || type === 'color';
        const ports = control.port ? (isList ? (fallback as number[]).map((_, i) => `${key}.${'xyzw'[i]}`) : [key]) : [];
        const driven = ports.map(port => this.getCable(node, port)).filter(c => c !== undefined);
        const value = this.getValue(node, control);
        const set = (v: Value) => this.setValue(node, key, v);

        let input: HTMLElement;
        if (type === 'bool') input = h('input', { type: 'checkbox', role: 'switch', checked: Boolean(value), onChange: (e: Event) => this.choose(node, key, (e.target as HTMLInputElement).checked) });
        else if (type === 'options') {
            // Old values can be numbers
            const current = typeof value === 'number' ? control.options![value] : String(value);
            input = select(control.options!, current, v => {
                this.choose(node, key, v);
                this.draw(); // Other properties can depend on it
            });
        } else if (type === 'color') {
            const color = [...(fallback as number[])].map((v, i) => (Array.isArray(value) ? value[i] ?? v : v));
            const picker = h('input', { type: 'color', value: toHex(color), 'aria-label': label, onInput: () => { color.splice(0, 3, ...fromHex(picker.value)); set([...color]); } });
            input = h('div', { class: 'color' }, picker, color.length > 3 ? createSlider({ type: 'float' }, color[3], v => { color[3] = v; set([...color]); }) : h('output', {}, toHex(color)));
            if (color.length === 3) picker.addEventListener('input', () => { input.lastElementChild!.textContent = picker.value; });
        } else if (type === 'vector') {
            const list = (fallback as number[]).map((v, i) => (Array.isArray(value) ? value[i] ?? v : Number(value)));
            input = h('div', { class: 'vector' }, ...list.map((v, i) => createSlider({ min: control.min ?? 0, max: control.max ?? 1, type: 'float' }, v, next => { list[i] = next; set([...list]); })));
        } else if (type === 'list') {
            const text = h('input', {
                type: 'text', value: [value].flat().join(', '), spellcheck: false, onInput: () => {
                    const numbers = text.value.split(/[,;\s]+/).filter(Boolean).map(Number);
                    text.classList.toggle('is-wrong', numbers.length === 0 || numbers.some(n => !Number.isFinite(n)));
                    if (!text.classList.contains('is-wrong')) set(numbers);
                }
            });
            input = text;
        } else if (type === 'text') {
            const text = h('input', { type: 'text', value: String(value), onInput: () => set(text.value) });
            input = text;
        } else input = createSlider(control, Number(value), set);

        const isOne = driven.length === 1 && !isList;
        const title = h('span', { class: hint ? 'label has-hint' : 'label', title: [hint, 'Double click: default value'].filter(Boolean).join('\n') }, label);
        title.addEventListener('dblclick', () => {
            if (driven.length > 0) return;
            this.choose(node, key, structuredClone(fallback));
            this.draw();
        });
        return h('div', { class: `row row-${type}` }, ports.length > 0 ? this.createPortButton(node, ports, label) : h('i'), title, isOne ? this.createDriver(driven[0]) : input,
            ...(isOne ? [] : driven.map(cable => h('div', { class: 'component' }, h('span', {}, cable.to.port.split('.').at(-1)!), this.createDriver(cable)))));
    }

    /** What moves a parameter, and how much */
    private createDriver(cable: Cable) {
        const source = this.store.getNode(cable.from.node);
        const isData = !!source && this.catalog.getOutput(source, cable.from.port)?.kind === 'data';
        const output = h('output', { title: 'Current value' }, isData ? '' : 'image');
        if (isData) {
            this.live.push(() => {
                const { gain = 1, offset = 0 } = cable;
                output.textContent = String(round(toNumber(this.stage.player.engine.data.peek(cable.from.node, cable.from.port)) * gain + offset));
            });
        }
        const number = (name: 'gain' | 'offset', symbol: string, fallback: number, title: string) => {
            const input = h('input', {
                type: 'number', step: 0.1, value: cable[name] ?? fallback, title, 'aria-label': title, onInput: () => {
                    if (!Number.isFinite(input.valueAsNumber)) return;
                    cable[name] = input.valueAsNumber;
                    this.store.commit(`${cable.id}|${name}`);
                    this.stage.update();
                }
            });
            return h('label', {}, symbol, input);
        };
        return h('div', { class: `driver ${isData ? '' : 'is-image'}` },
            h('button', { type: 'button', class: 'link', title: 'Select this node', onClick: () => this.view.select([cable.from.node]) }, this.getSourceName(cable)), output,
            number('gain', '×', 1, 'Multiplied by'), number('offset', '+', 0, 'Added to it'),
            button('unlink', 'Disconnect', () => { this.view.disconnect(cable.to.node, cable.to.port); this.draw(); }));
    }

    // =========================================================================================
    // NODE
    // =========================================================================================

    private drawNode(node: PatchNode): HTMLElement[] {
        const spec = this.catalog.getSpec(node);
        const { color, label: family } = FAMILIES[spec.family];
        const entry = this.catalog.nodes.get(node.type);
        const isLooked = this.stage.lookedNode === node;
        const canLook = spec.outputs.some(p => p.kind === 'image');
        const controls = spec.controls.filter(c => !c.isVisible || c.isVisible(node));

        const name = h('input', {
            type: 'text', class: 'name', id: 'node-name', value: node.label ?? '', placeholder: spec.label, 'aria-label': 'Name of the node', spellcheck: false,
            onInput: () => {
                if (name.value.trim()) node.label = name.value.trim();
                else delete node.label;
                this.view.refresh(node.id);
                this.store.commit(`${node.id}|name`);
            }
        });
        const author = entry?.author;
        return [
            h('header', { class: 'node-title', style: `--family:${color}` }, h('i'), name, h('small', {}, family)),
            h('p', { class: 'problem', role: 'alert' }),
            spec.description || author ? h('p', { class: 'about' }, spec.description, author ? h('small', {}, ' by ', author.url ? h('a', { href: author.url, target: '_blank', rel: 'noopener' }, author.name) : author.name) : null) : null,
            spec.help ? this.drawHelp(spec.help) : null,
            h('div', { class: 'buttons' },
                canLook ? button('eye', isLooked ? 'Back to the outputs' : 'Show only this node in the preview (L)', () => { this.stage.look(isLooked ? null : node); this.draw(); }, isLooked ? 'Stop looking' : 'Look', `button${isLooked ? ' is-on' : ''}`) : null,
                spec.code !== undefined ? button('code', 'Read and change its shader', () => this.actions.openCode(node), 'Code', 'button') : null,
                button('copy', 'Duplicate (Ctrl+D)', () => this.view.duplicate()), button('trash', 'Delete (Del)', () => this.view.remove())),
            ...this.drawSpecial(node, spec),
            controls.length > 0 ? group(spec.controls === controls || node.type !== 'output' ? 'Parameters' : 'Place and blend', ...controls.map(c => this.createRow(node, c))) : null,
            spec.code !== undefined ? group('Speed', h('label', { class: 'field', title: 'The node is computed once in a texture, whatever comes next. Useful when a heavy node goes to nodes which move it (repeat, rotate...). What is outside of the frame is mirrored.' },
                h('span', {}, 'Compute once'), h('input', { type: 'checkbox', role: 'switch', checked: !!node.cache, onChange: (e: Event) => {
                    if ((e.target as HTMLInputElement).checked) node.cache = true;
                    else delete node.cache;
                    this.store.commit();
                    this.stage.update();
                } }))) : null
        ].filter(e => e !== null) as HTMLElement[];
    }

    /** Open or closed for all the nodes */
    private drawHelp(help: string) {
        const element = h('details', {
            class: 'help', open: this.isHelpOpen, onToggle: () => {
                this.isHelpOpen = element.open;
                localStorage.setItem(HELP_STATE, element.open ? '1' : '0');
            }
        }, h('summary', {}, 'How to use'), createTips(help));
        return element;
    }

    private drawSpecial(node: PatchNode, spec: Spec): Row[] {
        switch (node.type) {
            case 'layers': return [this.drawLayers(node)];
            case 'math': case 'switch': return [this.drawInputs(node, spec)];
            case 'media': return [this.drawMedia(node)];
            case 'audio': return [this.drawAudio(node)];
            case 'midi': return [this.drawMidi(node)];
        }
        return [];
    }

    /** Rows which can be moved with the mouse or with the arrows */
    private makeSortable(row: HTMLElement, handle: HTMLElement, index: number, count: number, move: (from: number, to: number) => void) {
        handle.addEventListener('keydown', event => {
            const to = index + (event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0);
            if (to === index || to < 0 || to >= count) return;
            event.preventDefault();
            move(index, to);
        });
        handle.addEventListener('pointerdown', event => {
            event.preventDefault();
            handle.setPointerCapture(event.pointerId);
            const rows = [...row.parentElement!.children].filter(e => e.classList.contains(row.classList[0])) as HTMLElement[];
            const start = event.clientY;
            const centers = rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; });
            let to = index;
            row.classList.add('is-moving');
            const onMove = (e: PointerEvent) => {
                row.style.transform = `translateY(${e.clientY - start}px)`;
                const center = centers[index] + e.clientY - start;
                to = centers.filter((c, i) => i !== index && c < center).length;
                rows.forEach((r, i) => { r.classList.toggle('drop-before', i !== index && i === (to < index ? to : -1)); r.classList.toggle('drop-after', i !== index && i === (to > index ? to : -1)); });
            };
            const onUp = () => {
                handle.removeEventListener('pointermove', onMove);
                row.classList.remove('is-moving');
                row.style.transform = '';
                rows.forEach(r => r.classList.remove('drop-before', 'drop-after'));
                if (to !== index) move(index, to);
            };
            handle.addEventListener('pointermove', onMove);
            handle.addEventListener('lostpointercapture', onUp, { once: true });
        });
    }

    private drawLayers(node: PatchNode) {
        const layers = node.layers ??= [];
        const rows = layers.map((layer, index) => this.drawLayer(node, layer, index));
        return group('Layers', h('div', { class: 'layers' }, ...rows), h('p', { class: 'about' }, layers.length === 0
            ? 'Connect an image to the "add" input of the node: each cable is a layer.' : 'The first one is on top. The blend mode acts on everything below.'));
    }

    private drawLayer(node: PatchNode, layer: Layer, index: number) {
        const layers = node.layers!;
        const key = `layer.${layer.id}.`;
        const isOpen = this.openLayers.has(layer.id);
        const isVisible = layer.visible !== false;
        const cable = this.getCable(node, `layer.${layer.id}`);
        const mask = this.getCable(node, `mask.${layer.id}`);
        const handle = button('grip', 'Drag to change the order (or use the arrows)', () => { }, '', 'icon-button grip');
        const row = h('div', { class: `layer ${isVisible ? '' : 'is-hidden'}` },
            h('div', { class: 'layer-head' }, handle,
                button(isVisible ? 'eye' : 'hidden', isVisible ? 'Hide' : 'Show', () => { this.choose(node, `${key}visible`, !isVisible); this.draw(); }),
                h('button', { type: 'button', class: 'link', title: 'Position, size and mask', 'aria-expanded': isOpen, onClick: () => { if (isOpen) this.openLayers.delete(layer.id); else this.openLayers.add(layer.id); this.draw(); } },
                    `${index + 1}. ${cable ? this.getSourceName(cable) : 'not connected'}`),
                select(BLEND_MODES, layer.blend ?? 'normal', v => this.choose(node, `${key}blend`, v)),
                button('trash', 'Delete this layer', () => {
                    layers.splice(index, 1);
                    this.store.graph.cables = this.store.graph.cables.filter(c => c.to.node !== node.id || !(c.to.port === `layer.${layer.id}` || c.to.port === `mask.${layer.id}` || c.to.port.startsWith(key)));
                    node.ports = node.ports?.filter(p => !p.includes(`.${layer.id}`));
                    this.store.commit();
                    this.rebuild(node);
                })),
            this.createRow(node, { key: `${key}opacity`, label: 'Opacity', type: 'float', default: 1, min: 0, max: 1, port: true }));
        if (isOpen) {
            row.append(...(['x', 'y', 'width', 'height'] as const).map((name, i) => this.createRow(node, {
                key: key + name, label: ['Left %', 'Top %', 'Width %', 'Height %'][i], type: 'float', default: i < 2 ? 0 : 100, min: i < 2 ? -100 : 0, max: i < 2 ? 100 : 200, port: true
            })));
            row.append(h('div', { class: 'row' }, this.createPortButton(node, [`mask.${layer.id}`], 'The mask'), h('span', { class: 'label', title: 'An image: the layer is visible where it is bright' }, 'Mask'),
                mask ? h('div', { class: 'driver is-image' }, h('span', { class: 'link' }, this.getSourceName(mask)), button('unlink', 'Disconnect', () => { this.view.disconnect(node.id, mask.to.port); this.draw(); }))
                    : h('small', {}, 'Show its input with the dot, then connect an image')));
        }
        this.makeSortable(row, handle, index, layers.length, (from, to) => {
            layers.splice(to, 0, ...layers.splice(from, 1));
            this.store.commit();
            this.rebuild(node);
        });
        return row;
    }

    /** Sources of Math and Switch */
    private drawInputs(node: PatchNode, spec: Spec) {
        const inputs = node.inputs ??= [];
        const isMath = node.type === 'math';
        const rows = inputs.map((id, index) => {
            const port = `in.${id}`;
            const cable = this.getCable(node, port);
            const handle = button('grip', 'Drag to change the order (or use the arrows)', () => { }, '', 'icon-button grip');
            const value = cable ? (isMath ? this.createDriver(cable) : h('span', { class: 'link' }, this.getSourceName(cable)))
                : isMath ? createSlider({ min: 0, max: 1, type: 'float' }, Number(node.params?.[port] ?? 0), v => this.setValue(node, port, v)) : h('small', {}, 'not connected');
            const row = h('div', { class: 'input-row' }, handle, h('b', {}, spec.inputs[index].label), value, button('trash', 'Remove', () => {
                inputs.splice(index, 1);
                delete node.params?.[port];
                this.store.graph.cables = this.store.graph.cables.filter(c => c.to.node !== node.id || c.to.port !== port);
                this.store.commit();
                this.rebuild(node);
            }));
            this.makeSortable(row, handle, index, inputs.length, (from, to) => {
                inputs.splice(to, 0, ...inputs.splice(from, 1));
                this.store.commit();
                this.rebuild(node);
            });
            return row;
        });
        return group(isMath ? 'Values' : 'Images', h('div', { class: 'inputs' }, ...rows),
            isMath ? h('div', { class: 'buttons' }, button('plus', 'A constant, or a value to connect', () => { inputs.push(newId('i')); this.store.commit(); this.rebuild(node); }, 'Add a value', 'button')) : null,
            inputs.length === 0 ? h('p', { class: 'about' }, `Connect ${isMath ? 'numbers' : 'images'} to the "add" input of the node.`) : null);
    }

    // =========================================================================================
    // SOURCES FROM OUTSIDE
    // =========================================================================================

    private setSource(node: PatchNode, values: Record<string, Value>) {
        for (const [key, value] of Object.entries(values)) {
            this.stage.setParam(node.id, key, value);
            (node.params ??= {})[key] = value;
        }
        this.store.commit();
        this.view.refresh(node.id);
        this.draw();
    }

    private createFileRows(node: PatchNode, accept: string, onType?: (type: string) => Record<string, Value>): HTMLElement[] {
        const { file = '', name = '', url = '' } = node.params ?? {};
        const input = h('input', {
            type: 'file', accept, hidden: true, onChange: async () => {
                const [chosen] = input.files ?? [];
                if (!chosen) return;
                try {
                    const id = newId('f');
                    await saveFile(id, chosen);
                    this.setSource(node, { file: id, name: chosen.name, url: '', ...onType?.(chosen.type) });
                } catch {
                    toast('This file cannot be kept in the browser: there may be no space left', 'error');
                }
            }
        });
        const link = h('input', { type: 'url', value: String(url), placeholder: 'https://...', onChange: () => this.setSource(node, { url: link.value.trim(), file: '', name: link.value.trim().split('/').pop() ?? '' }) });
        return [
            h('div', { class: 'field', title: 'It stays in this browser: other people have to choose their own' }, h('span', {}, 'File'),
                h('button', { type: 'button', class: 'button', title: file ? String(name) : '', onClick: () => input.click() }, h('span', { class: 'link' }, file ? String(name) : 'Choose...')), input),
            field('Link', link, 'The website must allow it (CORS)')
        ];
    }

    private createDeviceRow(node: PatchNode, kind: MediaDeviceKind) {
        const element = select([{ value: '', label: 'Default' }], '', v => this.setSource(node, { device: v }));
        const current = String(node.params?.device ?? '');
        const fill = async () => {
            const devices = (await navigator.mediaDevices?.enumerateDevices() ?? []).filter(d => d.kind === kind && d.deviceId);
            element.replaceChildren(h('option', { value: '' }, 'Default'), ...devices.map(d => h('option', { value: d.deviceId }, d.label || 'Device')));
            if (current && !devices.some(d => d.deviceId === current)) element.append(h('option', { value: current }, 'Not connected'));
            element.value = current;
        };
        void fill();
        // Names are only known after the permission
        element.addEventListener('pointerdown', () => { if ([...element.options].some(o => o.text === 'Device')) void fill(); });
        if (!navigator.mediaDevices) return h('p', { class: 'about' }, 'Cameras and microphones need a secure address (https or localhost).');
        return field('Device', element);
    }

    private drawMedia(node: PatchNode) {
        const source = String(node.params?.source ?? 'image');
        return group('Content', field('Type', select(['image', 'video', 'camera', 'screen'], source, v => this.setSource(node, { source: v, file: '', url: '', name: '' }))),
            ...(source === 'camera' ? [this.createDeviceRow(node, 'videoinput')]
                : source === 'screen' ? [h('div', { class: 'buttons' }, h('button', {
                    type: 'button', class: 'button', onClick: () => this.stage.media.chooseScreen(node).catch(() => toast('No window has been chosen', 'warning'))
                }, 'Choose the window...'))]
                    : this.createFileRows(node, 'image/*,video/*', type => ({ source: type.startsWith('video') ? 'video' : 'image' }))));
    }

    private drawAudio(node: PatchNode) {
        const source = String(node.params?.source ?? 'device');
        const meters = this.catalog.getSpec(node).outputs.filter(p => p.kind === 'data').map(({ id }) => {
            const bar = h('i');
            this.live.push(() => { bar.style.transform = `scaleX(${toNumber(this.stage.player.engine.data.peek(node.id, id))})`; });
            return h('div', { class: 'meter' }, h('span', {}, id), h('div', {}, bar));
        });
        return group('Sound', field('From', select([{ value: 'device', label: 'Microphone or device' }, { value: 'file', label: 'File' }], source, v => this.setSource(node, { source: v }))),
            ...(source === 'device' ? [this.createDeviceRow(node, 'audioinput')] : [
                ...this.createFileRows(node, 'audio/*,video/*'),
                this.createRow(node, { key: 'volume', label: 'Volume', type: 'float', default: 1, min: 0, max: 1, hint: 'What you hear: the values do not change' })
            ]), ...meters);
    }

    private drawMidi(node: PatchNode) {
        const current = String(node.params?.device ?? '');
        const device = select([{ value: '', label: 'Any device' }], '', v => this.setSource(node, { device: v }));
        const { midi } = this.stage;
        midi.open().then(inputs => {
            device.replaceChildren(h('option', { value: '' }, 'Any device'), ...inputs.map(i => h('option', { value: i.id }, i.name ?? 'MIDI device')));
            if (current && !inputs.some(i => i.id === current)) device.append(h('option', { value: current }, 'Not connected'));
            device.value = current;
        }).catch(() => device.replaceChildren(h('option', { value: current }, 'MIDI not available')));
        const learn = h('button', {
            type: 'button', class: 'button', title: 'Move a control of your device: it will be used by this node', onClick: () => {
                learn.textContent = 'Move a control...';
                midi.onLearn = ({ device: id, channel, control }) => this.setSource(node, { device: id, channel, number: control, message: 'control' });
            }
        }, 'Learn');
        const output = h('output');
        this.live.push(() => { output.textContent = String(round(toNumber(this.stage.player.engine.data.peek(node.id, 'value')))); });
        return group('Device', field('From', device), h('div', { class: 'field two' }, h('span', {}, 'Control'), learn, output));
    }

    // =========================================================================================
    // SCENE AND PATCH
    // =========================================================================================

    private drawScene(): HTMLElement[] {
        const { store } = this;
        const { scene, patch: { settings, scenes }, info } = store;
        const touch = () => store.touch();
        const number = (value: number, min: number, step: number, onInput: (value: number) => void) => {
            const input = h('input', { type: 'number', min, step, value, onInput: () => { if (input.valueAsNumber >= min) { onInput(input.valueAsNumber); store.touch(false); } } });
            return input;
        };
        const color = (value: string, onInput: (value: string) => void) => {
            const input = h('input', { type: 'color', value, onInput: () => { onInput(input.value); store.touch(); } });
            return input;
        };
        const text = (value: string, onInput: (value: string) => void) => {
            const input = h('input', { type: 'text', value, maxLength: 150, onInput: () => { onInput(input.value); store.touch(); } });
            return input;
        };
        const duration = scene.duration ??= { value: 0, unit: 'seconds' };
        const transition = scene.transition ??= { type: 'none', seconds: 1 };
        const size = settings.size ? settings.size.join('x') : '';
        const sizes = ['1280x720', '1920x1080', '2560x1440', '3840x2160', '1080x1920', '1080x1080'];

        return [
            group('Scene', field('Name', text(scene.name, v => { scene.name = v; })), field('Color', color(scene.color ?? '#2fb8a6', v => { scene.color = v; })),
                h('div', { class: 'field two', title: '0: until you choose another scene' }, h('span', {}, 'Duration'), number(duration.value, 0, 1, v => { duration.value = v; }),
                    select(['seconds', 'minutes', 'beats'], duration.unit, v => { duration.unit = v as typeof duration.unit; touch(); })),
                field('Repetitions', number(scene.repeat ?? 1, 1, 1, v => { scene.repeat = Math.round(v); })),
                field('Then', select(FOLLOW_ACTIONS.map(value => ({ value, label: { next: 'Next scene', previous: 'Previous scene', first: 'First scene', last: 'Last scene', random: 'Any scene', 'random-other': 'Any other scene', stay: 'Stay here' }[value] })),
                    scene.follow ?? 'next', v => { scene.follow = v as FollowAction; touch(); })),
                h('div', { class: 'field two', title: 'How this scene enters, and in how many seconds' }, h('span', {}, 'Transition'),
                    select(TRANSITIONS, transition.type, v => { transition.type = v as Transition; touch(); }), number(transition.seconds, 0, 0.5, v => { transition.seconds = v; })),
                scenes.length > 1 ? h('div', { class: 'buttons' }, button('trash', 'Delete this scene', () => { if (confirm(`Delete "${scene.name}"? This cannot be undone.`)) store.removeScene(scene); }, 'Delete the scene', 'button danger')) : null),
            group('Patch', field('Name', text(info.label, v => { info.label = v; })),
                field('BPM', number(settings.bpm ?? 60, 1, 1, v => { settings.bpm = v; }), 'Used by the nodes which work in beats'),
                h('div', { class: 'field' }, h('span', {}, 'Speed'), createSlider({ min: 0, max: 4, type: 'float' }, settings.speed ?? 1, v => { settings.speed = Math.max(0, v); store.touch(false); })),
                field('Background', color(settings.background ?? '#000000', v => { settings.background = v; })),
                field('Size', select([{ value: '', label: 'The one of the screen' }, ...sizes.map(value => ({ value, label: value.replace('x', ' × ') }))], size, v => {
                    if (v) settings.size = v.split('x').map(Number) as [number, number];
                    else delete settings.size;
                    touch();
                    this.stage.resize();
                }), 'Full screen and recordings')),
            h('p', { class: 'about' }, 'Select a node to change its parameters.')
        ];
    }

    /** Menu of a scene in the strip at the bottom */
    openSceneMenu(id: string, x: number, y: number) {
        const { store } = this;
        const scene = store.patch.scenes.find(s => s.id === id)!;
        openMenu(x, y, scene.name, [
            { label: 'Duplicate', action: () => store.addScene(scene) },
            { label: 'Properties', action: () => { store.selectScene(id); this.view.select([]); } },
            ...(store.patch.scenes.length > 1 ? [{ label: 'Delete', action: () => { if (confirm(`Delete "${scene.name}"? This cannot be undone.`)) store.removeScene(scene); } }] : [])
        ]);
    }
}
