/** Shader of a node: compiled while writing. The editor is only downloaded when it is needed. */
import type { EngineError, PatchNode } from '../engine';
import type { EditorView } from '@codemirror/view';
import { boot } from './api';
import type { Catalog } from './catalog';
import { $, h, newId } from './dom';
import type { Stage } from './stage';
import type { Store } from './store';
import type { View } from './view';

const loadEditor = () => Promise.all([
    import('codemirror'), import('@codemirror/lang-cpp'), import('@codemirror/language'), import('@codemirror/lint'), import('@codemirror/view'), import('@codemirror/commands'), import('@codemirror/theme-one-dark')
]);

export class CodePanel {
    private panel = $('code');
    private place = $('code-editor');
    private editor: EditorView | null = null;
    private lint: typeof import('@codemirror/lint') | null = null;
    private nodeId: string | null = null;
    private errors: EngineError[] = [];
    private timer = 0;
    private opening = '';

    constructor(
        private store: Store, private catalog: Catalog, private view: View, private stage: Stage,
        private actions: { save: (node: PatchNode) => void; onChange: () => void }
    ) {
        $('code-close').addEventListener('click', () => this.close());
        $('code-reset').addEventListener('click', () => this.reset());
        $('code-save').addEventListener('click', () => { const { node } = this; if (node) { this.apply(); this.actions.save(node); } });
        // Ctrl+Z and the other shortcuts of the page do not belong to who is writing
        this.place.addEventListener('keydown', event => { if (event.key !== 'Escape' && !(event.ctrlKey && event.key === 's')) event.stopPropagation(); });
        store.on('graph', () => {
            const { node } = this;
            if (!node) this.close();
            else if (this.editor && this.getCode(node) !== this.editor.state.doc.toString()) void this.open(node);
        });
        view.on('edit', () => { if (this.nodeId && !this.node) this.close(); });
    }

    get node(): PatchNode | undefined {
        return this.nodeId ? this.store.getNode(this.nodeId) : undefined;
    }

    private getCode = (node: PatchNode) => node.code ?? this.catalog.nodes.get(node.type)?.code ?? '';

    async open(node: PatchNode) {
        if (this.nodeId && this.nodeId !== node.id) this.apply();
        this.nodeId = node.id;
        const opening = this.opening = newId();
        this.panel.hidden = false;
        this.showState();

        const [{ basicSetup, EditorView }, { cpp }, { indentUnit }, lint, { keymap }, { indentWithTab }, { oneDark }] = await loadEditor();
        if (opening !== this.opening) return;
        this.lint = lint;
        this.editor?.destroy();
        this.editor = new EditorView({
            parent: this.place, doc: this.getCode(node),
            extensions: [
                basicSetup, cpp(), indentUnit.of('    '), oneDark, lint.lintGutter(), keymap.of([indentWithTab]), EditorView.contentAttributes.of({ 'aria-label': 'Shader code' }),
                EditorView.updateListener.of(update => {
                    if (!update.docChanged) return;
                    clearTimeout(this.timer);
                    this.timer = window.setTimeout(() => this.apply(), 350);
                })
            ]
        });
        this.editor.focus();
        this.showErrors();
    }

    close() {
        if (this.node) this.apply();
        clearTimeout(this.timer);
        this.opening = '';
        this.nodeId = null;
        this.panel.hidden = true;
        this.editor?.destroy();
        this.editor = null;
    }

    private showState() {
        const { node } = this;
        if (!node) return;
        const entry = this.catalog.nodes.get(node.type);
        const isChanged = !!entry && node.code !== undefined && node.code !== entry.code;
        $('code-title').textContent = node.label || this.catalog.getSpec(node).label;
        $('code-state').textContent = !entry ? 'only in this patch' : isChanged ? 'changed in this patch' : 'from the library';
        $('code-reset').hidden = !isChanged;
        $('code-save').hidden = !boot.user;
    }

    private apply() {
        clearTimeout(this.timer);
        const { node, editor } = this;
        if (!node || !editor) return;
        const code = editor.state.doc.toString();
        if (code === this.getCode(node)) return;
        const entry = this.catalog.nodes.get(node.type);
        if (entry?.status === 'published' && code === entry.code) delete node.code;
        else node.code = code;
        this.update(node);
    }

    private reset() {
        const { node } = this;
        const entry = node && this.catalog.nodes.get(node.type);
        if (!node || !entry) return;
        if (entry.status === 'published') delete node.code;
        else node.code = entry.code;
        this.update(node);
        void this.open(node);
    }

    private update(node: PatchNode) {
        this.store.commit(`${node.id}|code`);
        this.view.refresh(node.id);
        this.stage.update();
        this.showState();
        this.actions.onChange();
    }

    setProblems(errors: EngineError[]) {
        this.errors = errors;
        this.showErrors();
    }

    private showErrors() {
        const { editor, lint } = this;
        const errors = this.errors.filter(e => e.node === this.nodeId);
        $('code-errors').replaceChildren(...errors.map(({ line, message }) => h('p', {}, line ? `Line ${line}: ` : '', message)));
        if (!editor || !lint) return;
        const { doc } = editor.state;
        editor.dispatch(lint.setDiagnostics(editor.state, errors.map(({ line = 1, message }) => {
            const { from, to } = doc.line(Math.min(Math.max(1, line), doc.lines));
            return { from, to, message, severity: 'error' as const };
        })));
    }
}
