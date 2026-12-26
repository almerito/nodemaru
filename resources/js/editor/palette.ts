/** Library of nodes: on the left, and in the window which opens on the canvas */
import { Engine, type PatchGraph } from '../engine';
import { createNode, FAMILIES, KIND_COLOR, type Catalog, type Family, type Spec } from './catalog';
import { $, h } from './dom';
import type { CableEnd, View } from './view';

const STATE = 'nodemaru.v3.palette';

/** Something to recognize what an effect does */
const SAMPLE = `vec4 render(vec2 uv) {
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    vec3 color = mix(vec3(0.05, 0.16, 0.32), vec3(0.95, 0.55, 0.25), uv.y + 0.15 * sin(uv.x * 7.0 + time));
    float disc = smoothstep(0.23, 0.22, length(p - vec2(0.25 * sin(time * 0.7), 0.05)));
    color = mix(color, vec3(0.98, 0.93, 0.8), disc);
    float bars = step(0.5, fract(p.x * 6.0 + p.y * 6.0)) * step(uv.y, 0.28);
    return vec4(mix(color, vec3(0.1, 0.65, 0.62), bars), 1.0);
}`;

/** The same for the nodes of the audio: notes which jump, their last seconds, and a wave */
const SOUND = `float beat(float t) { return exp(-fract(t) * 4.0); }
vec4 render(vec2 uv) {
    float t = time * 1.9 - uv.y * STORY, x = uv.x;
    float l = 0.95 * exp(-x * 9.0) * beat(t) + 0.75 * exp(-pow((x - 0.35 - 0.1 * sin(floor(t))) * 9.0, 2.0)) * beat(t * 2.0);
    l += 0.55 * exp(-pow((x - 0.75) * 7.0, 2.0)) * beat(t + 0.5) + 0.12 * (0.5 + 0.5 * sin(x * 60.0 + t)) * (1.0 - x);
    return vec4(vec3(min(l, 1.0)), 1.0);
}`;
const SOUNDS: Record<string, string> = {
    spectrum: SOUND.replace('STORY', '0.0'),
    history: SOUND.replace('STORY', '7.6'),
    waveform: 'vec4 render(vec2 uv) { return vec4(vec3(0.5 + 0.4 * sin(uv.x * 38.0) * sin(uv.x * 9.0 + time * 2.0) + 0.1 * sin(uv.x * 170.0)), 1.0); }'
};

/** Small image of the node under the mouse */
class Thumbnail {
    private canvas = h('canvas', { width: 256, height: 144 });
    private text = h('p');
    private element = h('div', { class: 'thumbnail', hidden: true }, this.canvas, this.text);
    private engine: Engine | null = null;
    private timer = 0;
    private frame = 0;

    constructor(private catalog: Catalog) {
        document.body.append(this.element);
    }

    bind(button: HTMLElement, spec: Spec) {
        button.addEventListener('pointerenter', () => {
            clearTimeout(this.timer);
            this.timer = window.setTimeout(() => this.show(button, spec), 220);
        });
        button.addEventListener('pointerleave', () => this.hide());
        button.addEventListener('dragstart', () => this.hide());
    }

    private show(button: HTMLElement, spec: Spec) {
        const author = this.catalog.nodes.get(spec.type)?.author?.name;
        this.text.replaceChildren(h('b', {}, spec.label), spec.description ? ` ${spec.description}` : '', author ? h('small', {}, `by ${author}`) : '');
        this.canvas.hidden = !spec.code;
        this.element.hidden = false;
        const box = button.getBoundingClientRect();
        const { offsetWidth: width, offsetHeight: height } = this.element;
        this.element.style.left = `${box.right + 12 + width < innerWidth ? box.right + 12 : Math.max(8, box.left - width - 12)}px`;
        this.element.style.top = `${Math.max(8, Math.min(box.top - 20, innerHeight - height - 8))}px`;
        if (!spec.code) return;

        this.engine ??= new Engine(this.canvas, { library: this.catalog.library });
        this.engine.setLibrary(this.catalog.library);
        this.engine.reset();
        const graph: PatchGraph = {
            nodes: [{ id: 'node', type: 'thumbnail', code: spec.code }, ...spec.inputs.map(({ id }) => ({ id: `s${id}`, type: 'sample', code: SOUNDS[id] ?? SAMPLE })), { id: 'out', type: 'output' }],
            cables: [
                { id: 'o', from: { node: 'node', port: 'out' }, to: { node: 'out', port: 'image' } },
                ...spec.inputs.map(({ id }) => ({ id: `c${id}`, from: { node: `s${id}`, port: 'out' }, to: { node: 'node', port: id } }))
            ]
        };
        this.engine.setGraph(graph);
        const start = performance.now();
        cancelAnimationFrame(this.frame);
        const draw = () => {
            this.frame = requestAnimationFrame(draw);
            this.engine!.render((performance.now() - start) / 1000);
        };
        draw();
    }

    hide() {
        clearTimeout(this.timer);
        cancelAnimationFrame(this.frame);
        this.element.hidden = true;
    }
}

const matches = (spec: Spec, words: string[], catalog: Catalog) => {
    const label = spec.label.toLowerCase();
    const text = [label, spec.type, spec.description, spec.category, FAMILIES[spec.family].label, catalog.nodes.get(spec.type)?.author?.name].join(' ').toLowerCase();
    if (!words.every(word => text.includes(word))) return 0;
    return label.startsWith(words[0]) ? 3 : label.includes(words[0]) ? 2 : 1;
};

function find(specs: Spec[], query: string, catalog: Catalog): Spec[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return specs;
    return specs.map(spec => ({ spec, score: matches(spec, words, catalog) })).filter(r => r.score > 0).sort((a, b) => b.score - a.score).map(r => r.spec);
}

export class Palette {
    private search = $<HTMLInputElement>('palette-search');
    private list = $('palette-list');
    private thumbnail: Thumbnail;
    private open: Record<string, boolean> = { source: true };

    constructor(private catalog: Catalog, private view: View) {
        try { Object.assign(this.open, JSON.parse(localStorage.getItem(STATE) ?? '{}')); } catch { /* Default */ }
        this.thumbnail = new Thumbnail(catalog);
        this.search.addEventListener('focus', () => this.search.select());
        this.search.addEventListener('input', () => this.draw());
        this.search.addEventListener('keydown', event => {
            if (event.key === 'Escape') { this.search.value = ''; this.search.blur(); this.draw(); }
            if (event.key === 'Enter') this.list.querySelector<HTMLButtonElement>('.palette-node')?.click();
        });
        view.on('add', request => this.openFinder(request));
    }

    draw() {
        const specs = this.catalog.palette;
        const query = this.search.value.trim();
        const button = (spec: Spec) => this.createButton(spec, () => this.view.addNext(spec.type));
        if (query) {
            const found = find(specs, query, this.catalog);
            this.list.replaceChildren(...(found.length ? found.map(button) : [h('p', { class: 'empty' }, 'No node with this name. You can write your own with a custom shader.')]));
            return;
        }

        const section = (key: string, title: string, count: number, props: { class: string; style?: string; title?: string }, ...children: HTMLElement[]) => {
            const element = h('details', { ...props, open: !!this.open[key] }, h('summary', {}, title, h('small', {}, String(count))), ...children);
            element.addEventListener('toggle', () => {
                this.open[key] = element.open;
                localStorage.setItem(STATE, JSON.stringify(this.open));
            });
            return element;
        };
        this.list.replaceChildren(...(Object.keys(FAMILIES) as Family[]).map(family => {
            const { label, color, hint } = FAMILIES[family];
            const members = specs.filter(s => s.family === family);
            const loose = members.filter(s => !s.category);
            const categories = this.catalog.categories.map(({ name, label: title }) => ({ name, title, nodes: members.filter(s => s.category === name) })).filter(c => c.nodes.length > 0);
            return section(family, label, members.length, { class: 'family', style: `--family:${color}`, title: hint },
                ...loose.map(button), ...categories.map(c => section(`${family}/${c.name}`, c.title, c.nodes.length, { class: 'category' }, ...c.nodes.map(button))));
        }));
    }

    private createButton(spec: Spec, onClick: () => void): HTMLButtonElement {
        const entry = this.catalog.nodes.get(spec.type);
        const button = h('button', {
            type: 'button', class: 'palette-node', draggable: true, style: `--family:${FAMILIES[spec.family].color}`,
            onClick: () => { this.thumbnail.hide(); onClick(); },
            onDragstart: (event: DragEvent) => event.dataTransfer?.setData('nodemaru/node', spec.type)
        }, h('i'), spec.label, entry && entry.status !== 'published' ? h('small', {}, entry.status === 'pending' ? 'waiting' : 'mine') : null);
        this.thumbnail.bind(button, spec);
        return button;
    }

    /** Search next to the mouse. With a cable, only what can be connected to it. */
    private openFinder({ position, screen, from }: { position: { x: number; y: number }; screen: { x: number; y: number }; from?: CableEnd }) {
        document.querySelector('.finder')?.remove();
        const candidates = this.catalog.palette.filter(spec => {
            if (!from) return true;
            const node = createNode(spec.type, '', position);
            if (!from.isOutput) return spec.outputs.some(p => p.kind === from.kind);
            return spec.inputs.some(p => p.kind === from.kind) || (from.kind === 'data' && this.catalog.getParamPorts(node, 'data').length > 0);
        });
        // The common ones first
        const rank = (spec: Spec) => (spec.category ? 1 : 0);
        candidates.sort((a, b) => rank(a) - rank(b));

        const input = h('input', { type: 'search', placeholder: 'Search a node', autocomplete: 'off', spellcheck: false, 'aria-label': 'Search a node' });
        const results = h('div', { class: 'finder-results' });
        const finder = h('div', { class: 'finder', role: 'dialog', 'aria-label': 'Add a node' },
            from ? h('header', { style: `--kind:${KIND_COLOR[from.kind]}` }, from.isOutput ? `Send this ${from.kind} to` : `Take the ${from.kind} from`) : null, input, results);
        let index = 0;
        const close = () => {
            this.thumbnail.hide();
            finder.remove();
            document.removeEventListener('pointerdown', onOutside, true);
        };
        const onOutside = (event: Event) => { if (!finder.contains(event.target as Node)) close(); };
        const mark = (next: number) => {
            const buttons = [...results.children];
            index = Math.max(0, Math.min(next, buttons.length - 1));
            buttons.forEach((b, i) => b.classList.toggle('is-current', i === index));
            buttons[index]?.scrollIntoView({ block: 'nearest' });
        };
        const draw = () => {
            results.replaceChildren(...find(candidates, input.value, this.catalog).slice(0, 80).map(spec => this.createButton(spec, () => {
                close();
                this.view.add(spec.type, position, from);
            })));
            if (!results.firstChild) results.append(h('p', { class: 'empty' }, 'Nothing found'));
            mark(0);
        };
        input.addEventListener('input', draw);
        finder.addEventListener('keydown', event => {
            event.stopPropagation();
            if (event.key === 'Escape') close();
            else if (event.key === 'ArrowDown') mark(index + 1);
            else if (event.key === 'ArrowUp') mark(index - 1);
            else if (event.key === 'Enter') (results.children[index] as HTMLElement)?.click();
            else return;
            event.preventDefault();
        });
        document.body.append(finder);
        draw();
        finder.style.left = `${Math.max(8, Math.min(screen.x, innerWidth - finder.offsetWidth - 8))}px`;
        finder.style.top = `${Math.max(8, Math.min(screen.y, innerHeight - finder.offsetHeight - 8))}px`;
        document.addEventListener('pointerdown', onOutside, true);
        input.focus();
    }
}

