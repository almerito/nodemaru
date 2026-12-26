import type { Patch, PatchScene } from '../engine';
import { api, boot } from './api';
import { Catalog, type LibraryNode } from './catalog';
import { CodePanel } from './code';
import { choosePatchFile, getUnreadCount, openAccount, openChangelog, openCredits, openGuide, openMessages, openMyNodes, openPatches, openResetPassword, openSave, openSaveNode, openSettings, type SaveValues } from './dialogs';
import { $, h, isEditingText, openMenu, round, toast } from './dom';
import { icon, showIcons, type IconName } from './icons';
import { Inspector } from './inspector';
import { Palette } from './palette';
import { download } from './recorder';
import { Stage } from './stage';
import { emptyPatch, Store } from './store';
import { View } from './view';

const store = new Store();
const catalog = new Catalog();
const view = new View($('graph'), store, catalog);
const stage = new Stage(store, catalog);
const palette = new Palette(catalog, view);
const inspector = new Inspector(store, catalog, view, stage, { openCode: node => { void code.open(node); } });
const code = new CodePanel(store, catalog, view, stage, { save: node => saveNode(node.id), onChange: () => inspector.draw() });

// =============================================================================================
// CHANGES
// =============================================================================================

view.on('edit', () => stage.update());
view.on('look', node => {
    stage.look(stage.lookedNode === node ? null : node);
    inspector.draw();
});
view.on('rename', node => {
    view.select([node.id]);
    rename();
});
view.on('added', node => { if (node.type === 'custom') void code.open(node); });
stage.on('problems', errors => {
    view.setProblems(errors);
    inspector.setProblems(errors);
    code.setProblems(errors);
    const nodes = [...new Set(errors.map(e => e.node?.split(':')[0]))];
    const [first] = nodes.map(id => id && store.getNode(id));
    $('stage-error').textContent = errors.length === 0 ? '' : nodes.length > 1 ? `${nodes.length} nodes have a problem` : (first ? `${first.label || catalog.getSpec(first).label}: ` : '') + errors[0].message;
});
store.on('graph', () => stage.update());
store.on('change', () => showTools());
store.on('patch', () => { showTools(); showScenes(); });

// =============================================================================================
// PATCH
// =============================================================================================

const canLeave = () => !store.isDirty || confirm('The changes of this patch have not been saved. Go on anyway?');

function openPatch(patch: Patch, info: Parameters<Store['open']>[1] = {}, isDirty = false) {
    code.close();
    stage.look(null);
    store.open(patch, info, isDirty);
    stage.restart();
    stage.show();
    stage.resize();
}

interface SavedPatch { id: number; label: string; description: string | null; is_public: boolean; is_owner: boolean; data: Patch }

async function loadPatch(id: number) {
    const { data, label, description, is_public: isPublic, is_owner: isOwner } = await api<SavedPatch>('GET', `/patches/${id}`);
    // PHP writes an empty object as an array
    if (Array.isArray(data.settings) || !data.settings) data.settings = {};
    for (const { graph } of data.scenes) for (const node of graph.nodes) if (Array.isArray(node.params)) node.params = {};
    openPatch(data, { id, label, description: description ?? '', isPublic, isOwner });
}

async function send(values: SaveValues, id: number | null) {
    const result = await api<{ patch_id: number }>(id ? 'PUT' : 'POST', id ? `/patches/${id}` : '/patches', {
        label: values.label, description: values.description, is_public: values.isPublic, data: store.patch
    });
    store.markSaved({ ...values, id: result.patch_id, isOwner: true });
    toast('Patch saved', 'success');
}

const saveAs = () => openSave(store.info, values => send(values, null));

async function save() {
    const { info } = store;
    if (!info.id || !info.isOwner || !boot.user) return saveAs();
    try {
        await send(info, info.id);
    } catch (error) {
        toast((error as Error).message, 'error');
    }
}

function exportPatch() {
    const { label, description } = store.info;
    download(new Blob([JSON.stringify({ label, description, data: store.patch }, null, 2)], { type: 'application/json' }), `${label.replace(/[^\w-]+/g, '_') || 'patch'}.json`);
    const usesFiles = store.patch.scenes.some(s => s.graph.nodes.some(n => n.params?.file));
    if (usesFiles) toast('Images, videos and sounds are not part of the file: only their names', 'warning');
}

const actions = {
    'new': () => { if (canLeave()) openPatch(emptyPatch()); },
    'open': () => openPatches(async id => { if (canLeave()) await loadPatch(id); }, id => { if (store.info.id === id) { store.info.id = null; store.touch(); } }),
    'save': () => void save(),
    'save-as': () => { saveAs(); },
    'import': () => { if (canLeave()) choosePatchFile((patch, label) => openPatch(patch, { label }, true)); },
    'export': exportPatch,
    'link': async () => {
        const { id, isPublic } = store.info;
        if (!id) return toast('Save the patch first', 'warning');
        const url = `${location.origin}/?patch=${id}`;
        try { await navigator.clipboard.writeText(url); } catch { prompt('Link to this patch', url); }
        toast(isPublic ? 'Link copied' : 'Link copied. The patch is private: only you can open it.', isPublic ? 'success' : 'warning');
    },
    'file-menu': (event: MouseEvent) => {
        const { left, bottom } = (event.currentTarget as HTMLElement).getBoundingClientRect();
        openMenu(left, bottom + 4, 'Patch', [
            { label: 'New', action: actions.new }, { label: 'Open...', hint: 'Ctrl+O', action: actions.open },
            { label: 'Save', hint: 'Ctrl+S', action: actions.save }, { label: 'Save a copy...', action: actions['save-as'] },
            { label: 'Import a file...', action: actions.import }, { label: 'Export in a file', action: actions.export },
            { label: 'Copy the link', action: () => void actions.link() },
            ...(boot.user ? [{ label: 'My nodes...', action: () => openMyNodes(catalog, () => void loadLibrary()) }] : [])
        ]);
    },
    'help-menu': (event: MouseEvent) => {
        const { right, bottom } = (event.currentTarget as HTMLElement).getBoundingClientRect();
        openMenu(right - 200, bottom + 4, 'Help', [
            { label: 'Guide', hint: 'F1', action: () => openGuide(catalog) }, { label: 'All the nodes', action: () => openGuide(catalog, 'Nodes') }, { label: 'Shortcuts', action: () => openGuide(catalog, 'Shortcuts') },
            { label: 'Write a shader', action: () => openGuide(catalog, 'Shaders') }, { label: 'Changelog', action: openChangelog },
            { label: 'Credits and licence', action: () => openCredits(catalog) }
        ]);
    },
    'settings': () => void openSettings(stage),
    'account': () => openAccount(),
    'messages': () => void openMessages(() => { $('messages-count').hidden = true; }),
    'undo': () => store.undo(),
    'redo': () => store.redo(),
    'arrange': () => view.arrange(),
    'fit': () => view.fit(),
    'add': () => view.askNode(),
    'toggle': () => stage.toggle(),
    'restart': () => stage.restart(),
    'scenes': () => { if (stage.player.isPlaying) stage.stop(); else stage.play(); },
    'full': () => void stage.setFull(!stage.isFull),
    'record': () => void stage.record(),
    'toggle-left': () => setColumn('left'),
    'toggle-right': () => setColumn('right'),
    'look-stop': () => { stage.look(null); inspector.draw(); },
    'add-scene': () => store.addScene()
};
for (const button of document.querySelectorAll<HTMLElement>('[data-action]')) {
    button.addEventListener('click', event => actions[button.dataset.action as keyof typeof actions](event as MouseEvent));
}

type Side = 'left' | 'right';
const COLUMNS = 'nodemaru.v3.columns';
// On a small screen the list of nodes covers the canvas
const columns: Record<Side, boolean> = { left: innerWidth > 760, right: true };
try { Object.assign(columns, JSON.parse(localStorage.getItem(COLUMNS) ?? '{}')); } catch { /* Default */ }

/** Close or open a column */
function setColumn(side: Side, isOpen = !columns[side]) {
    columns[side] = isOpen;
    localStorage.setItem(COLUMNS, JSON.stringify(columns));
    view.keepPlace(showColumns);
}

function showColumns() {
    for (const [side, key, name] of [['left', '[', 'list of nodes'], ['right', ']', 'preview and properties']] as const) {
        document.body.classList.toggle(`no-${side}`, !columns[side]);
        const button = document.querySelector<HTMLElement>(`[data-action=toggle-${side}]`)!;
        button.title = `${columns[side] ? 'Close' : 'Open'} the ${name} (${key})`;
        button.setAttribute('aria-label', button.title);
        button.setAttribute('aria-expanded', String(columns[side]));
    }
}

function rename() {
    setColumn('right', true);
    $<HTMLInputElement>('node-name')?.select();
}

function saveNode(id: string) {
    const node = store.getNode(id);
    if (!node) return;
    openSaveNode(node, catalog, async (saved, isNew) => {
        await loadLibrary();
        const current = store.getNode(id);
        if (!current) return;
        if (isNew) {
            current.type = saved.slug;
            delete current.label;
        }
        // The patches of the others cannot read a private node
        if (saved.status === 'published') delete current.code;
        else current.code = saved.code;
        store.commit();
        view.refresh(id);
        stage.update();
        inspector.draw();
        if (code.node?.id === id) void code.open(current);
    });
}

async function loadLibrary() {
    const { shaders, categories } = await api<{ shaders: LibraryNode[]; categories: { name: string; label: string }[] }>('GET', '/nodes');
    catalog.set(shaders, categories);
    stage.player.setLibrary(catalog.library);
    palette.draw();
}

// =============================================================================================
// WHAT IS ON THE SCREEN
// =============================================================================================

const setIcon = (action: string, name: IconName, title: string) => {
    const button = document.querySelector<HTMLElement>(`[data-action=${action}]`)!;
    if (button.title === title) return;
    button.querySelector('svg')?.replaceWith(icon(name));
    button.title = title;
    button.setAttribute('aria-label', title);
};
const setEnabled = (action: string, isEnabled: boolean) => { document.querySelector<HTMLButtonElement>(`[data-action=${action}]`)!.disabled = !isEnabled; };

function showTools() {
    const { info, isDirty } = store;
    setEnabled('undo', store.canUndo);
    setEnabled('redo', store.canRedo);
    $('patch-name').textContent = info.label || 'New patch';
    $('patch-state').textContent = isDirty ? 'not saved' : info.id ? (info.isOwner ? '' : 'by another author') : '';
    document.title = `${isDirty ? '• ' : ''}${info.label || 'New patch'} - Nodemaru`;
    $('graph-hint').hidden = store.graph.nodes.length > 0;
}

function showStage() {
    const { player, isRunning, recorder, lookedNode } = stage;
    setIcon('toggle', isRunning ? 'pause' : 'play', isRunning ? 'Pause (P)' : 'Play (P)');
    setIcon('scenes', player.isPlaying ? 'stop' : 'scenes', player.isPlaying ? 'Stop the scenes' : 'Play all the scenes (Shift+P)');
    setIcon('record', 'record', recorder.isRecording ? 'Stop recording' : 'Record a video');
    document.body.classList.toggle('is-recording', recorder.isRecording);
    $('stage-look').hidden = !lookedNode;
    view.setLooked(lookedNode?.id);
    $('stage-look-name').textContent = lookedNode ? lookedNode.label || catalog.getSpec(lookedNode).label : '';
    showCurrentScene(player.isPlaying ? player.scene : null);
}
stage.on('state', showStage);
stage.on('scene', scene => showCurrentScene(scene));

function showCurrentScene(scene: PatchScene | null) {
    for (const element of $('scenes').children) element.classList.toggle('is-playing', (element as HTMLElement).dataset.id === scene?.id);
}

/** Patches are written by other people too */
const isColor = (text?: string) => /^#[\da-f]{6}$/i.test(text ?? '');

function showScenes() {
    const { scenes } = store.patch;
    const units = { seconds: 's', minutes: 'min', beats: ' beats' };
    $('scenes').replaceChildren(...scenes.map((scene, index) => {
        const { duration, repeat = 1 } = scene;
        const element = h('button', {
            type: 'button', class: `scene${scene === store.scene ? ' is-current' : ''}`, draggable: true, dataset: { id: scene.id }, style: `--scene:${isColor(scene.color) ? scene.color : '#2fb8a6'}`,
            title: 'Double click: go to this scene while playing. Right click: more', 'aria-pressed': scene === store.scene,
            onClick: () => {
                store.selectScene(scene.id);
                if (view.selected.length > 0) view.select([]);
            },
            onDblclick: () => { if (stage.player.isPlaying) stage.player.next(scene); },
            onContextmenu: (event: MouseEvent) => { event.preventDefault(); inspector.openSceneMenu(scene.id, event.clientX, event.clientY); },
            onDragstart: (event: DragEvent) => event.dataTransfer?.setData('nodemaru/scene', scene.id),
            onDragover: (event: DragEvent) => { if (event.dataTransfer?.types.includes('nodemaru/scene')) event.preventDefault(); },
            onDrop: (event: DragEvent) => { event.preventDefault(); const id = event.dataTransfer?.getData('nodemaru/scene'); if (id) store.moveScene(id, index); }
        }, h('i'), h('span', {}, scene.name), h('small', {}, duration && duration.value > 0 ? `${duration.value}${units[duration.unit]}${repeat > 1 ? ` × ${repeat}` : ''}` : '∞'));
        return element;
    }));
    showCurrentScene(stage.player.isPlaying ? stage.player.scene : null);
}

let tick = 0;
stage.on('frame', () => {
    const { data } = stage.player.engine;
    if (stage.player.scene?.id === store.scene.id) {
        view.showValues(node => {
            const value = data.peek(node.id, node.type === 'midi' ? 'value' : 'out');
            return [value].flat().slice(0, 3).map(v => String(round(v, 2))).join('  ');
        });
    }
    if (tick++ % 5 > 0) return;
    const { passes, bytes } = stage.player.stats;
    const { width, height } = stage.canvas;
    $('stage-info').textContent = `${stage.fps} fps · ${width} × ${height} · ${passes} pass${passes === 1 ? '' : 'es'} · ${Math.round(bytes / 1048576)} MB`;
    const { seconds } = stage.recorder;
    $('record-time').textContent = stage.recorder.isRecording ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}` : '';
});

// =============================================================================================
// KEYBOARD AND WINDOW
// =============================================================================================

document.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
        const action = { s: event.shiftKey ? 'save-as' : 'save', o: 'open', z: event.shiftKey ? 'redo' : 'undo', y: 'redo' }[key] as 'save' | undefined;
        if (!action || (isEditingText() && (key === 'z' || key === 'y'))) return;
        event.preventDefault();
        actions[action]();
        return;
    }
    if (key === 'f1') { event.preventDefault(); openGuide(catalog); return; }
    if (event.altKey || isEditingText()) return;
    const run = ({
        a: actions.add, p: event.shiftKey ? actions.scenes : actions.toggle, r: actions.restart, f: actions.full, home: actions.fit, '/': () => { setColumn('left', true); $('palette-search').focus(); },
        '[': actions['toggle-left'], ']': actions['toggle-right'],
        f2: () => { if (view.selected.length === 1) rename(); }, l: () => { const [node] = view.selected; if (node) view.emit('look', node); },
        e: () => { const [node] = view.selected; if (node && catalog.getSpec(node).code !== undefined) void code.open(node); }
    } as Record<string, () => void>)[key];
    // Scenes: 1-9
    const scene = /^[1-9]$/.test(key) ? store.patch.scenes[Number(key) - 1] : undefined;
    if (scene) {
        if (stage.player.isPlaying) stage.player.next(scene);
        else store.selectScene(scene.id);
    } else if (run) run();
    else return;
    event.preventDefault();
});

window.addEventListener('error', event => { if (event.error) toast(`Something went wrong: ${event.message}`, 'error'); });

async function start() {
    showIcons();
    showColumns();
    if (boot.user) $('account-name').textContent = boot.user.name;
    try {
        await loadLibrary();
    } catch (error) {
        toast(`The nodes cannot be loaded: ${(error as Error).message}`, 'error');
    }
    const requested = Number(new URLSearchParams(location.search).get('patch'));
    store.restore();
    if (requested) {
        history.replaceState(null, '', '/');
        try {
            if (canLeave()) await loadPatch(requested);
        } catch (error) {
            toast((error as Error).message, 'error');
        }
    }
    view.draw();
    stage.show();
    stage.resize();
    showTools();
    showScenes();
    showStage();
    document.body.classList.add('is-ready');
    if (boot.reset) {
        // The token must not stay in the address
        history.replaceState(null, '', '/');
        openResetPassword(boot.reset);
    }
    if (!boot.user) return;
    const count = await getUnreadCount();
    $('messages-count').textContent = String(count);
    $('messages-count').hidden = count === 0;
}

void start();

// Console and tests
Object.assign(window, { nodemaru: { store, stage, view, catalog, code, inspector, actions } });
