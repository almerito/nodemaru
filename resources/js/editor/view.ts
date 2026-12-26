/** The canvas with nodes and cables. It shows the graph of the store, and writes there what the user does. */
import { NodeGraph, type Connection, type GraphNode, type Slot } from 'nodegraph-js';
import { findLoops, type Cable, type EngineError, type PatchGraph, type PatchNode } from '../engine';
import { createNode, FAMILIES, KIND_COLOR, type Catalog, type Kind, type Port, type Spec } from './catalog';
import { Emitter, escapeHtml, newId, openMenu } from './dom';
import type { Store } from './store';

export interface CableEnd {
    node: string;
    port: string;
    kind: Kind;
    /** The user started from an output, or went back from an input */
    isOutput: boolean;
}

interface Position { x: number; y: number }

const CLIPBOARD = 'nodemaru.v3.clipboard';

export class View extends Emitter<{
    select: PatchNode[];
    /** Nodes or cables have changed: compile again */
    edit: void;
    /** Choose a node to add here */
    add: { position: Position; screen: Position; from?: CableEnd };
    look: PatchNode;
    rename: PatchNode;
    /** The user has added this node */
    added: PatchNode;
}> {
    private canvas: NodeGraph;
    /** Changes made by the program, not by the user */
    private isDrawing = false;
    private pending = false;
    private drag: { slot: Slot; isConnected: boolean } | null = null;
    private problems = new Map<string, string>();
    private looked: string | undefined;

    constructor(readonly container: HTMLElement, private store: Store, private catalog: Catalog) {
        super();
        this.canvas = new NodeGraph(container, {
            grid: { step: 20, color: '#1d2029' }, enforceSlotGroups: true, maxConnectDistance: 8, zoom: { min: 0.15, max: 2.5 }
        });
        this.bindGraph();
        this.bindDrop();
        this.bindClipboard();
        this.bindMenus();
        store.on('graph', () => this.draw());
    }

    private drawnScene: unknown = null;

    // --- Drawing ---

    private silently(action: () => void) {
        const before = this.isDrawing;
        this.isDrawing = true;
        try { action(); } finally { this.isDrawing = before; }
    }

    draw() {
        const { scene } = this.store;
        const isNew = scene !== this.drawnScene;
        const selected = isNew ? [] : this.selected.map(n => n.id);
        this.drawnScene = scene;
        this.silently(() => {
            this.canvas.clear();
            for (const node of scene.graph.nodes) this.drawNode(node);
            for (const cable of scene.graph.cables) this.drawCable(cable);
        });
        this.markLoops();
        this.showProblems();
        if (isNew && scene.graph.nodes.length > 0) this.canvas.fitView();
        this.select(selected);
    }

    private drawNode(node: PatchNode): GraphNode {
        const spec = this.catalog.getSpec(node);
        const { color } = FAMILIES[spec.family];
        const shown = new Set(spec.inputs.map(p => p.id));
        const inputs = [...spec.inputs];

        // Parameters with a cable, or chosen by the user
        const used = this.store.graph.cables.filter(c => c.to.node === node.id).map(c => c.to.port);
        const params = new Map([...this.catalog.getParamPorts(node, 'image'), ...this.catalog.getParamPorts(node, 'data')].map(p => [p.id, p]));
        for (const id of new Set([...node.ports ?? [], ...used])) {
            const port = params.get(id);
            if (port && !shown.has(id)) inputs.push(port);
        }

        const toSlot = ({ id, label, kind, side }: Port, isInput: boolean) => ({
            id, label, group: kind, side: side ?? (isInput ? 'left' : 'right'), color: KIND_COLOR[kind], edge: true, clickAreaSize: 26,
            shape: id.endsWith('.+') ? 'diamond' : kind === 'data' ? 'square' : 'circle', size: kind === 'data' ? 10 : 12
        });
        // A private node always has a copy of its code: it is changed only when it is different
        const entry = this.catalog.nodes.get(node.type), isEdited = !!entry && !!node.code && node.code !== entry.code;
        const drawn = this.canvas.addNode({
            id: node.id,
            position: { ...node.position ?? { x: 0, y: 0 } },
            className: `nm-${spec.family}`,
            header: { content: `<span>${escapeHtml(node.label || spec.label)}</span>${isEdited ? '<em title="Its code has been changed in this patch">edited</em>' : ''}` },
            body: { content: this.getBody(node, spec) },
            inputs: inputs.map(p => toSlot(p, true)),
            outputs: spec.outputs.map(p => toSlot(p, false))
        });
        drawn.element.style.setProperty('--family', color);
        const widest = (ports: { label: string }[]) => Math.max(0, ...ports.map(p => p.label.length));
        const side = inputs.filter(p => p.side !== 'top');
        drawn.element.style.width = `${Math.min(300, Math.max(150, (widest(side) + widest(spec.outputs)) * 7 + 70))}px`;
        drawn.element.title = spec.description ?? '';
        return drawn;
    }

    private getBody(node: PatchNode, spec: Spec): string {
        if (spec.family === 'data' && !['audio', 'mouse'].includes(node.type)) return '<output class="nm-value"></output>';
        if (node.type === 'media') {
            const name = escapeHtml(String(node.params?.name || node.params?.source || 'image'));
            return `<small title="${name}">${name}</small>`;
        }
        return '';
    }

    private drawCable(cable: Cable) {
        const output = this.canvas.nodes.get(cable.from.node)?.getOutput(cable.from.port);
        const input = this.canvas.nodes.get(cable.to.node)?.getInput(cable.to.port);
        if (!output || !input) return;
        const color = KIND_COLOR[(output.group ?? 'image') as Kind];
        this.canvas.connect(output, input, { color, width: 2.5 }, cable.id)?.pathElement.style.setProperty('stroke', color);
    }

    /** Draw a node again: other ports, name or code */
    refresh(id: string) {
        const node = this.store.getNode(id);
        const drawn = this.canvas.nodes.get(id);
        if (!node || !drawn) return;
        const isSelected = this.canvas.selection.selectedNodes.has(drawn);
        this.silently(() => {
            this.canvas.removeNode(id);
            const created = this.drawNode(node);
            for (const cable of this.store.graph.cables) if (cable.from.node === id || cable.to.node === id) this.drawCable(cable);
            if (isSelected) this.canvas.selection.addToSelection(created);
        });
        this.markLoops();
        this.showProblems();
    }

    /** Cables which carry the previous frame */
    private markLoops() {
        const loops = new Set(findLoops(this.store.graph.cables).filter(c => c.feedback).map(c => c.id));
        for (const { id, pathElement } of this.canvas.connections.values()) pathElement.classList.toggle('nm-feedback', loops.has(id));
    }

    setProblems(errors: EngineError[]) {
        this.problems = new Map(errors.filter(e => e.node).map(e => [e.node!.split(':')[0], (e.line ? `Line ${e.line}: ` : '') + e.message]));
        this.showProblems();
    }

    private showProblems() {
        for (const [id, { element }] of this.canvas.nodes) {
            const message = this.problems.get(id);
            element.classList.toggle('nm-problem', !!message);
            if (message) element.title = message;
        }
        this.setLooked(this.looked);
    }

    /** The only node in the preview */
    setLooked(id: string | undefined) {
        this.looked = id;
        for (const [key, { element }] of this.canvas.nodes) element.classList.toggle('nm-looked', key === id);
    }

    /** Numbers on the data nodes */
    showValues(read: (node: PatchNode) => string) {
        for (const node of this.store.graph.nodes) {
            const output = this.canvas.nodes.get(node.id)?.bodyElement.querySelector('.nm-value');
            if (!output) continue;
            const text = read(node);
            if (output.textContent !== text) output.textContent = text;
        }
    }

    // --- Changes of the user ---

    /** Many events can come from one action: they are only one step for undo */
    changed() {
        if (this.pending) return;
        this.pending = true;
        queueMicrotask(() => {
            this.pending = false;
            this.markLoops();
            this.store.commit();
            this.emit('edit', undefined);
        });
    }

    private bindGraph() {
        const { canvas, store } = this;
        const onUser = <T>(event: string, action: (detail: T) => void) => canvas.on(event, (detail: T) => { if (!this.isDrawing) action(detail); });

        onUser<Connection>('connection:create', connection => {
            if (this.drag) this.drag.isConnected = true;
            const { outputSlot, inputSlot, id } = connection;
            const from = { node: outputSlot.node.id, port: outputSlot.id };
            const to = { node: inputSlot.node.id, port: inputSlot.id };
            // The node can get other ports: it is drawn again when the library has finished
            queueMicrotask(() => {
                this.silently(() => canvas.disconnect(id));
                this.connect(from, to);
            });
        });
        onUser<string>('connection:remove', id => this.removeCables(cable => cable.id === id));
        onUser<string>('node:remove', id => {
            store.graph.nodes = store.graph.nodes.filter(node => node.id !== id);
            this.removeCables(cable => cable.from.node === id || cable.to.node === id);
            this.changed();
        });
        const move = () => {
            for (const node of store.graph.nodes) {
                const position = canvas.nodes.get(node.id)?.position;
                if (position) node.position = { x: Math.round(position.x), y: Math.round(position.y) };
            }
            store.commit();
        };
        onUser('node:dragend', move);
        onUser('graph:arrange', () => { move(); canvas.fitView(); });
        canvas.on('selection:change', () => { if (!this.isDrawing) this.emit('select', this.selected); });

        canvas.on('connection:validate', (context: { source: Slot; target: Slot; valid: boolean }) => {
            const [output, input] = context.source.type === 'output' ? [context.source, context.target] : [context.target, context.source];
            const node = store.getNode(input.node.id);
            if (!node || output.type !== 'output' || input.type !== 'input' || output.node === input.node) return;
            context.valid = this.catalog.accepts(node, input.id, output.group as Kind);
            // On the body of a node with parameters: the user chooses which one
            const { x, y } = canvas.lastMousePos ?? { x: 0, y: 0 };
            const isOnPort = !!document.elementFromPoint(x, y)?.closest('.ng-slot-click-area');
            if (!isOnPort && context.source === output && output.group === 'data' && this.catalog.getParamPorts(node, 'data').length > 0) context.valid = false;
        });

        this.container.addEventListener('slot:dragstart', event => {
            this.drag = { slot: (event as CustomEvent<{ slot: Slot }>).detail.slot, isConnected: false };
        });
        // After the library, which listens on the document
        window.addEventListener('mouseup', event => {
            const { drag } = this;
            this.drag = null;
            if (!drag || drag.isConnected) return;
            const { slot } = drag;
            const from: CableEnd = { node: slot.node.id, port: slot.id, kind: slot.group as Kind, isOutput: slot.type === 'output' };
            const target = document.elementFromPoint(event.clientX, event.clientY);
            const element = target?.closest<HTMLElement>('.ng-node');
            if (element) {
                const node = store.getNode(element.dataset.nodeId!);
                if (node && node.id !== from.node && from.isOutput && !target!.closest('.ng-slot-click-area')) this.choosePort(node, from, event);
            } else if (target && this.container.contains(target)) {
                const screen = { x: event.clientX, y: event.clientY };
                this.emit('add', { position: canvas.viewport.screenToGraph(screen.x, screen.y), screen, from });
            }
        });
        this.container.addEventListener('dblclick', event => {
            if (!(event.target as Element).closest('.ng-node')) this.askNode({ x: event.clientX, y: event.clientY });
        });
    }

    private choosePort(node: PatchNode, from: CableEnd, { clientX, clientY }: MouseEvent) {
        const spec = this.catalog.getSpec(node);
        const ports = [...spec.inputs.filter(p => p.kind === from.kind), ...this.catalog.getParamPorts(node, from.kind)];
        const used = new Set(this.store.graph.cables.filter(c => c.to.node === node.id).map(c => c.to.port));
        openMenu(clientX, clientY, `Connect to ${node.label || spec.label}`, ports.map(port => ({
            label: port.label || port.id, hint: used.has(port.id) ? 'replace' : '', color: KIND_COLOR[from.kind],
            action: () => this.connect(from, { node: node.id, port: port.id })
        })));
    }

    askNode(screen?: Position) {
        const box = this.container.getBoundingClientRect();
        const at = screen ?? { x: box.left + box.width / 2 - 150, y: box.top + box.height / 3 };
        this.emit('add', { position: this.canvas.viewport.screenToGraph(at.x, at.y), screen: at });
    }

    private removeCables(match: (cable: Cable) => boolean) {
        const { graph } = this.store;
        const removed = graph.cables.filter(match);
        if (removed.length === 0) return;
        graph.cables = graph.cables.filter(cable => !removed.includes(cable));
        // Ports of parameters are only shown with a cable
        const targets = new Set(removed.map(c => c.to.node));
        queueMicrotask(() => targets.forEach(id => this.refresh(id)));
        this.changed();
    }

    disconnect(node: string, port: string) {
        this.removeCables(cable => cable.to.node === node && cable.to.port === port);
    }

    connect(from: { node: string; port: string }, to: { node: string; port: string }): boolean {
        const { graph } = this.store;
        const [source, target] = [this.store.getNode(from.node), this.store.getNode(to.node)];
        const kind = source && this.catalog.getOutput(source, from.port)?.kind;
        if (!source || !target || !kind || !this.catalog.accepts(target, to.port, kind)) {
            this.refresh(to.node);
            return false;
        }
        let { port } = to;
        if (port === 'layer.+') {
            const id = newId('l');
            // New layers go on top
            (target.layers ??= []).unshift({ id });
            port = `layer.${id}`;
        } else if (port === 'in.+') {
            const id = newId('i');
            (target.inputs ??= []).push(id);
            port = `in.${id}`;
        }
        graph.cables = graph.cables.filter(c => c.to.node !== to.node || c.to.port !== port);
        graph.cables.push({
            id: newId('c'), from: { node: from.node, port: from.port }, to: { node: to.node, port }, ...this.getRange(source, kind, target, port)
        });
        this.refresh(to.node);
        this.changed();
        return true;
    }

    /** What goes from 0 to 1 covers the whole range of the parameter. The user can change it in the inspector. */
    private getRange(source: PatchNode, kind: Kind, target: PatchNode, port: string): { gain?: number; offset?: number } {
        const goesToOne = (node: PatchNode | undefined, depth = 0): boolean => {
            if (!node || depth > 8) return false;
            if (node.type === 'lfo' || node.type === 'midi') return node.params?.min === undefined && node.params?.max === undefined;
            if (node.type === 'smooth') {
                const cable = this.store.graph.cables.find(c => c.to.node === node.id && c.to.port === 'value');
                return !!cable && cable.gain === undefined && goesToOne(this.store.getNode(cable.from.node), depth + 1);
            }
            return node.type === 'audio' || node.type === 'mouse';
        };
        const [key] = port.split('.');
        const control = this.catalog.getSpec(target).controls.find(c => c.key === (port.startsWith('layer.') ? port : key));
        const isPlace = (target.type === 'output' && ['x', 'y', 'width', 'height'].includes(port)) || /^layer\..+\.(x|y|width|height)$/.test(port);
        const [min, max] = isPlace ? [0, 100] : [control?.min ?? 0, control?.max ?? 1];
        // Data nodes work with the value as it is
        const isParam = isPlace || (control && this.catalog.getSpec(target).family !== 'data' && target.type !== 'route' && target.type !== 'switch');
        if (!isParam || (min === 0 && max === 1) || (kind === 'data' && !goesToOne(source))) return {};
        return { gain: max - min, offset: min };
    }

    /** Move the canvas, if the node is not completely visible */
    private reveal(id: string) {
        const node = this.canvas.nodes.get(id);
        if (!node) return;
        const [area, box] = [this.container.getBoundingClientRect(), node.element.getBoundingClientRect()];
        const shift = (start: number, end: number, from: number, to: number) => (end > to - 40 ? to - 40 - end : start < from + 40 ? from + 40 - start : 0);
        const [x, y] = [shift(box.left, box.right, area.left, area.right), shift(box.top, box.bottom, area.top, area.bottom)];
        if (x || y) this.canvas.viewport.setPan(this.canvas.viewport.panX + x, this.canvas.viewport.panY + y);
    }

    /** The canvas starts from another point of the window: the nodes stay where they are */
    keepPlace(change: () => void) {
        const before = this.container.getBoundingClientRect().left;
        change();
        const { viewport } = this.canvas;
        viewport.setPan(viewport.panX + before - this.container.getBoundingClientRect().left, viewport.panY);
    }

    /** First free place from here, going down */
    private findPlace({ x, y }: Position): Position {
        const boxes = [...this.canvas.nodes.values()].map(n => n.getBounds());
        const isBusy = () => boxes.find(b => x < b.x + b.width + 20 && x + 170 > b.x && y < b.y + b.height + 20 && y + 90 > b.y);
        for (let busy = isBusy(); busy; busy = isBusy()) y = busy.y + busy.height + 40;
        return { x, y };
    }

    /** @param from - Cable to connect to the new node */
    add(type: string, position: Position, from?: CableEnd, init: Partial<PatchNode> = {}): PatchNode {
        const node: PatchNode = { ...createNode(type, newId(), { x: Math.round(position.x / 20) * 20, y: Math.round(position.y / 20) * 20 }), ...init };
        // Not in the public library: the patch must work for everyone
        const entry = this.catalog.nodes.get(type);
        if (entry && entry.status !== 'published' && !node.code) node.code = entry.code;
        this.store.graph.nodes.push(node);
        this.silently(() => this.drawNode(node));
        if (from) this.attach(node, from);
        this.select([node.id]);
        this.reveal(node.id);
        this.changed();
        this.emit('added', node);
        return node;
    }

    private attach(node: PatchNode, from: CableEnd) {
        const spec = this.catalog.getSpec(node);
        if (!from.isOutput) {
            const output = spec.outputs.find(p => p.kind === from.kind && p.id === from.port) ?? spec.outputs.find(p => p.kind === from.kind) ?? spec.outputs[0];
            if (output) this.connect({ node: node.id, port: output.id }, from);
            return;
        }
        const input = spec.inputs.find(p => p.kind === from.kind && p.id === from.port) ?? spec.inputs.find(p => p.kind === from.kind) ?? this.catalog.getParamPorts(node, from.kind)[0];
        if (input) this.connect(from, { node: node.id, port: input.id });
    }

    /** New node after the selected one, or in the middle */
    addNext(type: string) {
        const [last] = this.selected.length === 1 ? this.selected : [];
        const spec = this.catalog.getSpec(createNode(type, '', { x: 0, y: 0 }));
        // The port with the same name first: "spectrum", "history"...
        const outputs = last ? this.catalog.getSpec(last).outputs : [];
        const output = outputs.find(p => spec.inputs.some(i => i.kind === p.kind && i.id === p.id)) ?? outputs[0];
        const canFollow = output && (spec.inputs.some(p => p.kind === output.kind) || (output.kind === 'data' && spec.controls.some(c => c.port)));
        if (last && canFollow) {
            const box = this.canvas.nodes.get(last.id)!.getBounds();
            this.add(type, this.findPlace({ x: box.x + box.width + 80, y: box.y }), { node: last.id, port: output.id, kind: output.kind, isOutput: true });
            return;
        }
        const box = this.container.getBoundingClientRect();
        const center = this.canvas.viewport.screenToGraph(box.left + box.width / 2 - 80, box.top + box.height / 2 - 40);
        this.add(type, this.findPlace(center));
    }

    get selected(): PatchNode[] {
        return [...this.canvas.selection.selectedNodes].map(n => this.store.getNode(n.id)).filter(n => n !== undefined);
    }

    select(ids: string[]) {
        this.silently(() => {
            this.canvas.selection.clearSelection();
            for (const id of ids) {
                const node = this.canvas.nodes.get(id);
                if (node) this.canvas.selection.addToSelection(node);
            }
        });
        this.emit('select', this.selected);
    }

    remove() { this.canvas.selection.deleteSelected(); }
    arrange() { this.canvas.arrange(); }
    fit() { this.canvas.fitView(); }
    selectAll() { this.canvas.selection.selectAll(); }

    // --- Library of nodes dropped here ---

    private bindDrop() {
        this.container.addEventListener('dragover', event => {
            if (event.dataTransfer?.types.includes('nodemaru/node')) event.preventDefault();
        });
        this.container.addEventListener('drop', event => {
            const type = event.dataTransfer?.getData('nodemaru/node');
            if (!type) return;
            event.preventDefault();
            const { x, y } = this.canvas.viewport.screenToGraph(event.clientX, event.clientY);
            this.add(type, { x: x - 75, y: y - 20 });
        });
    }

    // --- Clipboard: works between scenes, patches and tabs ---

    private bindClipboard() {
        const read = (): PatchGraph | null => {
            try { return JSON.parse(localStorage.getItem(CLIPBOARD) ?? 'null'); } catch { return null; }
        };
        const take = (): PatchGraph | null => {
            const nodes = this.selected;
            if (nodes.length === 0) return null;
            const ids = new Set(nodes.map(n => n.id));
            return structuredClone({ nodes, cables: this.store.graph.cables.filter(c => ids.has(c.from.node) && ids.has(c.to.node)) });
        };
        const put = (content: PatchGraph | null, isAtMouse: boolean) => {
            if (!content?.nodes?.length) return false;
            const ids = new Map(content.nodes.map(n => [n.id, newId()]));
            const [left, top] = (['x', 'y'] as const).map(axis => Math.min(...content.nodes.map(n => n.position?.[axis] ?? 0)));
            let shift = { x: 40, y: 40 };
            const { lastMousePos: mouse } = this.canvas;
            const box = this.container.getBoundingClientRect();
            if (isAtMouse && mouse && mouse.x > box.left && mouse.x < box.right && mouse.y > box.top && mouse.y < box.bottom) {
                const at = this.canvas.viewport.screenToGraph(mouse.x, mouse.y);
                shift = { x: Math.round((at.x - left) / 20) * 20, y: Math.round((at.y - top) / 20) * 20 };
            }
            for (const node of content.nodes) {
                node.id = ids.get(node.id)!;
                node.position = { x: (node.position?.x ?? 0) + shift.x, y: (node.position?.y ?? 0) + shift.y };
            }
            for (const cable of content.cables) {
                cable.id = newId('c');
                cable.from.node = ids.get(cable.from.node)!;
                cable.to.node = ids.get(cable.to.node)!;
            }
            this.store.graph.nodes.push(...content.nodes);
            this.store.graph.cables.push(...content.cables);
            this.silently(() => {
                content.nodes.forEach(node => this.drawNode(node));
                content.cables.forEach(cable => this.drawCable(cable));
            });
            this.select([...ids.values()]);
            this.changed();
            return true;
        };
        const copy = () => {
            const content = take();
            if (content) localStorage.setItem(CLIPBOARD, JSON.stringify(content));
            return !!content;
        };
        Object.assign(this.canvas.clipboard, {
            copy,
            cut: () => { const done = copy(); if (done) this.remove(); return done; },
            paste: () => put(read(), true),
            duplicate: () => put(take(), false),
            hasData: () => !!read()?.nodes?.length
        });
    }

    copy() { this.canvas.clipboard.copy(); }
    cut() { this.canvas.clipboard.cut(); }
    paste() { this.canvas.clipboard.paste(); }
    duplicate() { this.canvas.clipboard.duplicate(); }

    private bindMenus() {
        const { contextMenu } = this.canvas;
        // Groups are not part of the patch
        for (const id of ['add-node', 'add-group']) contextMenu.removeItem('canvas', id);
        contextMenu.addItem('canvas', { id: 'add', label: 'Add node', icon: '＋', shortcut: 'A', action: () => this.askNode(this.canvas.lastMousePos) });
        contextMenu.addItem('node', { type: 'separator' });
        contextMenu.addItem('node', { id: 'look', label: 'Look at this node', icon: '👁', action: ({ node }: { node: GraphNode }) => this.emit('look', this.store.getNode(node.id)!) });
        contextMenu.addItem('node', { id: 'rename', label: 'Rename', icon: '✎', shortcut: 'F2', action: ({ node }: { node: GraphNode }) => this.emit('rename', this.store.getNode(node.id)!) });
    }
}
