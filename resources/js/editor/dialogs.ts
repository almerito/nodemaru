/** Windows: patches, own nodes, settings, account, news and help */
import type { Patch, PatchNode } from '../engine';
import { api, boot } from './api';
import { FAMILIES, type Catalog, type Family, type LibraryNode, type Spec } from './catalog';
import { createTips, h, toast } from './dom';
import { icon } from './icons';
import { preferences, setPreferences, type PREFERENCES } from './preferences';
import { FORMATS } from './recorder';
import type { Stage } from './stage';

type Child = Parameters<typeof h>[2];

export function openDialog(title: string, content: Child[], size: '' | 'wide' = ''): { dialog: HTMLDialogElement; close: () => void } {
    const close = () => dialog.close();
    const dialog = h('dialog', { class: size, 'aria-label': title },
        h('header', {}, h('h2', {}, title), h('button', { type: 'button', class: 'icon-button', title: 'Close', 'aria-label': 'Close', onClick: close }, icon('close'))),
        h('div', { class: 'content' }, ...content));
    // The shortcuts of the canvas must not work under a window
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('pointerdown', event => { if (event.target === dialog) close(); });
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
    return { dialog, close };
}

/** Form which shows the errors of the server next to its button */
function createForm(fields: Child[], submit: string, onSubmit: (values: Record<string, string>) => Promise<void>) {
    const error = h('p', { class: 'form-error', role: 'alert' });
    const button = h('button', { type: 'submit', class: 'button primary' }, submit);
    return h('form', {
        onSubmit: async (event: SubmitEvent) => {
            event.preventDefault();
            const values = Object.fromEntries(new FormData(event.target as HTMLFormElement)) as Record<string, string>;
            error.textContent = '';
            button.disabled = true;
            try {
                await onSubmit(values);
            } catch (reason) {
                error.textContent = (reason as Error).message;
            } finally {
                button.disabled = false;
            }
        }
    }, ...fields, error, h('footer', {}, button));
}

const input = (label: string, name: string, props: Record<string, unknown> = {}) => h('label', { class: 'field' }, h('span', {}, label), h('input', { type: 'text', name, ...props }));
const check = (label: string, name: string, checked: boolean, hint = '') =>
    h('label', { class: 'field' }, h('span', {}, label, hint && h('small', {}, hint)), h('input', { type: 'checkbox', role: 'switch', name, value: '1', checked }));
const choice = (label: string, name: string, value: string, options: [string, string][], hint = '') => h('label', { class: 'field' }, h('span', {}, label, hint && h('small', {}, hint)),
    h('select', { name }, ...options.map(([id, text]) => h('option', { value: id, selected: id === value }, text))));

// =============================================================================================
// PATCHES
// =============================================================================================

interface PatchRow { id: number; label: string; description: string | null; user_id: number; user: { name: string } | null; updated_at: string; is_public: boolean; is_favorite: boolean }
interface Page<T> { data: T[]; current_page: number; last_page: number }

/** List which loads the next page on request */
function createPages<T>(getUrl: (page: number) => string, draw: (item: T) => HTMLElement, getEmpty: () => string) {
    const list = h('div', { class: 'list' });
    const more = h('button', { type: 'button', class: 'button', hidden: true, onClick: () => load(page + 1) }, 'More');
    let page = 0;
    let request = 0;
    const load = async (next = 1) => {
        const id = ++request;
        try {
            const result = await api<Page<T>>('GET', getUrl(next));
            if (id !== request) return;
            page = result.current_page;
            if (page === 1) list.replaceChildren();
            list.append(...result.data.map(draw));
            if (!list.firstChild) list.append(h('p', { class: 'empty' }, getEmpty()));
            more.hidden = page >= result.last_page;
        } catch (error) {
            if (id === request) list.replaceChildren(h('p', { class: 'form-error' }, (error as Error).message));
        }
    };
    void load();
    return { element: h('div', {}, list, more), reload: () => load() };
}

export function openPatches(onOpen: (id: number) => Promise<void>, onDelete: (id: number) => void) {
    const search = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search a patch' });
    const { user } = boot;
    let filter = 'all';
    const filters = h('div', { class: 'choices', role: 'group', 'aria-label': 'Which patches' }, ...[['all', 'All'], ['mine', 'Mine'], ['favorites', 'Favorites']].map(([id, label]) =>
        h('button', {
            type: 'button', 'aria-pressed': String(id === filter), onClick: (event: MouseEvent) => {
                if (!user) return openAccount('Sign in to have your patches and your favorites.');
                filter = id;
                for (const button of filters.children) button.setAttribute('aria-pressed', String(button === event.currentTarget));
                pages.reload();
            }
        }, id === 'favorites' && icon('heart'), label)));
    const order = h('select', { 'aria-label': 'Order', onChange: () => { setPreferences({ patchOrder: order.value }); pages.reload(); } },
        ...[['updated_at:desc', 'Newest first'], ['updated_at:asc', 'Oldest first'], ['label:asc', 'Name, A-Z'], ['label:desc', 'Name, Z-A']].map(([id, label]) =>
            h('option', { value: id, selected: id === preferences.patchOrder }, label)));

    const createHeart = (patch: PatchRow) => {
        const show = () => {
            heart.title = patch.is_favorite ? 'Remove from the favorites' : 'Add to the favorites';
            heart.setAttribute('aria-label', `Favorite: ${patch.label}`);
            heart.setAttribute('aria-pressed', String(patch.is_favorite));
        };
        const heart = h('button', {
            type: 'button', class: 'icon-button heart', onClick: async () => {
                if (!user) return openAccount('Sign in to have your favorites.');
                heart.disabled = true;
                try {
                    const { is_favorite: isFavorite } = await api<{ is_favorite: boolean }>(patch.is_favorite ? 'DELETE' : 'PUT', `/patches/${patch.id}/favorite`);
                    patch.is_favorite = isFavorite;
                    show();
                    if (filter === 'favorites') pages.reload();
                } catch (error) {
                    toast((error as Error).message, 'error');
                } finally {
                    heart.disabled = false;
                }
            }
        }, icon('heart'));
        show();
        return heart;
    };

    const getUrl = (page: number) => {
        const [sort, direction] = order.value.split(':');
        return `/patches?${new URLSearchParams({ page: String(page), search: search.value.trim(), filter, sort, direction })}`;
    };
    const pages = createPages<PatchRow>(getUrl, patch => {
        const isMine = patch.user_id === boot.user?.id;
        const row = h('div', { class: 'list-row' },
            h('button', { type: 'button', class: 'open', onClick: async () => { try { await onOpen(patch.id); close(); } catch (error) { toast((error as Error).message, 'error'); } } },
                h('b', {}, patch.label), patch.description && h('span', {}, patch.description),
                h('small', {}, `${isMine ? 'You' : patch.user?.name ?? 'Unknown'} · ${new Date(patch.updated_at).toLocaleDateString()}${patch.is_public ? '' : ' · private'}`)),
            createHeart(patch),
            isMine && h('button', {
                type: 'button', class: 'icon-button', title: 'Delete', 'aria-label': `Delete ${patch.label}`, onClick: async () => {
                    if (!confirm(`Delete "${patch.label}"? This cannot be undone.`)) return;
                    try {
                        await api('DELETE', `/patches/${patch.id}`);
                        row.remove();
                        onDelete(patch.id);
                        toast('Patch deleted', 'success');
                    } catch (error) { toast((error as Error).message, 'error'); }
                }
            }, icon('trash')));
        return row;
    }, () => (search.value.trim() ? 'No patch with this name' : filter === 'favorites' ? 'Press the heart of a patch to find it here' : filter === 'mine' ? 'You have not saved any patch yet' : 'No patches'));
    let timer = 0;
    search.addEventListener('input', () => { clearTimeout(timer); timer = window.setTimeout(pages.reload, 250); });
    const { close } = openDialog('Open a patch', [search, h('div', { class: 'list-tools' }, filters, order), pages.element], 'wide');
}

export interface SaveValues { label: string; description: string; isPublic: boolean }

export function openSave(values: SaveValues, onSave: (values: SaveValues) => Promise<void>) {
    if (!boot.user) return openAccount('Sign in to save your patches on the server. You can always export them in a file.');
    const { close } = openDialog('Save the patch', [createForm([
        input('Name', 'label', { value: values.label, required: true, maxLength: 150 }),
        h('label', { class: 'field' }, h('span', {}, 'Description'), h('textarea', { name: 'description', rows: 3, value: values.description })),
        check('Public', 'isPublic', values.isPublic, 'Everybody can open it and save a copy')
    ], 'Save', async form => {
        await onSave({ label: form.label.trim(), description: form.description.trim(), isPublic: 'isPublic' in form });
        close();
    })]);
}

/** Reads and checks a file */
export function choosePatchFile(onOpen: (patch: Patch, label: string) => void) {
    const file = h('input', {
        type: 'file', accept: '.json,application/json', onChange: async () => {
            const [chosen] = file.files ?? [];
            if (!chosen) return;
            try {
                const content = JSON.parse(await chosen.text());
                const patch = (content.data ?? content) as Patch;
                const isValid = patch?.format === 3 && Array.isArray(patch.scenes) && patch.scenes.length > 0
                    && patch.scenes.every(s => typeof s.id === 'string' && Array.isArray(s.graph?.nodes) && Array.isArray(s.graph.cables));
                if (!isValid) throw new Error(patch?.format === 3 ? 'The file is damaged' : 'This is not a patch of version 3. Older patches cannot be opened.');
                patch.settings ??= {};
                onOpen(patch, content.label ?? chosen.name.replace(/\.json$/i, ''));
            } catch (error) {
                toast(error instanceof SyntaxError ? 'This is not a patch' : (error as Error).message, 'error');
            }
        }
    });
    file.click();
}

// =============================================================================================
// OWN NODES
// =============================================================================================

export function openSaveNode(node: PatchNode, catalog: Catalog, onSaved: (saved: LibraryNode, isNew: boolean) => void) {
    const entry = catalog.nodes.get(node.type);
    const isAdmin = !!boot.user?.isAdmin;
    const canUpdate = !!entry && (isAdmin || (entry.is_mine && entry.status !== 'published'));
    const spec = catalog.getSpec(node);
    if (spec.error) return toast(`The shader has an error: ${spec.error.message}`, 'error');
    const isSource = spec.family === 'source';
    const statuses: [string, string][] = [['private', 'Only for me'], isAdmin ? ['published', 'Public'] : ['pending', 'Ask to publish it']];
    if (isAdmin && entry?.status === 'pending') statuses.push(['pending', 'Waiting']);

    const { close } = openDialog('Save in the library', [createForm([
        canUpdate ? choice('Save as', 'mode', 'update', [['update', `Update "${entry.label}"`], ['new', 'A new node']]) : null,
        input('Name', 'label', { value: canUpdate ? entry.label : node.label ?? '', required: true, maxLength: 100 }),
        input('Description', 'description', { value: canUpdate ? entry.description ?? '' : '', maxLength: 255 }),
        h('label', { class: 'field' }, h('span', {}, 'How to use', h('small', {}, 'One tip for each line')), h('textarea', { name: 'help', rows: 3, maxLength: 2000, value: canUpdate ? entry.help ?? '' : '' })),
        choice('Category', 'category', (canUpdate && entry.category) || (isSource ? 'patterns' : 'stylize'), catalog.categories.map(c => [c.name, c.label])),
        choice('Who can use it', 'status', canUpdate ? entry.status : 'private', statuses, isAdmin ? '' : 'An administrator checks the public nodes'),
        h('p', { class: 'about' }, 'Patches with private nodes work for everybody: they contain a copy of the shader.')
    ], 'Save', async ({ mode, ...values }) => {
        const isNew = mode !== 'update';
        const { node: saved } = await api<{ node: LibraryNode }>(isNew ? 'POST' : 'PUT', isNew ? '/nodes' : `/nodes/${entry!.slug}`, { ...values, code: spec.code });
        onSaved(saved, isNew);
        close();
        toast(saved.status === 'pending' ? 'Saved. An administrator will check it.' : 'Saved in the library', 'success');
    })]);
}

export function openMyNodes(catalog: Catalog, onDeleted: (slug: string) => void) {
    const mine = [...catalog.nodes.values()].filter(n => n.is_mine);
    openDialog('My nodes', [mine.length === 0 ? h('p', { class: 'empty' }, 'Open the code of a node, then "Save in the library".') : h('div', { class: 'list' }, ...mine.map(node => {
        const row = h('div', { class: 'list-row' }, h('div', { class: 'open' }, h('b', {}, node.label), node.description && h('span', {}, node.description),
            h('small', {}, { private: 'only for you', pending: 'waiting for an administrator', published: 'public' }[node.status])),
            (node.status !== 'published' || boot.user?.isAdmin) && h('button', {
                type: 'button', class: 'icon-button', title: 'Delete', 'aria-label': `Delete ${node.label}`, onClick: async () => {
                    if (!confirm(`Delete "${node.label}" from the library?`)) return;
                    try {
                        await api('DELETE', `/nodes/${node.slug}`);
                        row.remove();
                        onDeleted(node.slug);
                    } catch (error) { toast((error as Error).message, 'error'); }
                }
            }, icon('trash')));
        return row;
    }))]);
}

// =============================================================================================
// SETTINGS
// =============================================================================================

export async function openSettings(stage: Stage) {
    const save = (event: Event) => {
        const { name, value, type } = event.target as HTMLInputElement;
        if (!name) return;
        const number = type === 'number' || name === 'fps' || name === 'quality';
        if (number && !(Number(value) > 0) && name !== 'audioGain') return;
        setPreferences({ [name]: number ? Number(value) : value } as Partial<typeof PREFERENCES>);
    };
    const defaultMode = boot.config.fixed === 'all' ? 'everything' : 'choices';
    const clock = h('select', { name: 'midiClock' }, h('option', { value: '' }, 'No: use the BPM of the patch'));
    const device = h('select', { name: 'audioDevice' }, h('option', { value: '' }, 'Default'));
    const wrap = (label: string, element: HTMLElement) => h('label', { class: 'field' }, h('span', {}, label), element);

    openDialog('Settings', [h('div', { class: 'settings', onChange: save },
        h('p', { class: 'about' }, 'These are kept in this browser. BPM, speed, background and size belong to the patch: click an empty part of the canvas to see them.'),
        h('h3', {}, 'Shaders'),
        choice('Write in the shaders', 'fixed', preferences.fixed, [['default', `Default (${defaultMode})`], ['choices', 'Only the choices'], ['all', 'Everything']],
            'Everything: a little faster with some patches, but a slider is compiled at each change'),
        h('h3', {}, 'MIDI'), wrap('Tempo from a device', clock),
        h('h3', {}, 'Recording'),
        choice('Format', 'format', preferences.format, Object.entries(FORMATS).map(([id, f]) => [id, f.label + (MediaRecorder.isTypeSupported(f.mime) ? '' : ' (not available here)')])),
        choice('Frames per second', 'fps', String(preferences.fps), [['30', '30'], ['60', '60']]),
        choice('Quality', 'quality', String(preferences.quality), [['10', 'Low (10 Mbit/s)'], ['25', 'Medium (25 Mbit/s)'], ['50', 'High (50 Mbit/s)'], ['100', 'Very high (100 Mbit/s)']]),
        choice('Sound', 'audio', preferences.audio, [['none', 'No sound'], ['internal', 'Files played by the patch'], ['external', 'A device'], ['both', 'Both']]),
        wrap('Sound device', device), input('Volume %', 'audioGain', { type: 'number', min: 0, max: 400, value: preferences.audioGain })
    )]);

    const fill = (element: HTMLSelectElement, list: { id: string; name: string }[], current: string) => {
        element.append(...list.map(({ id, name }) => h('option', { value: id }, name)));
        if (current && !list.some(d => d.id === current)) element.append(h('option', { value: current }, 'Not connected'));
        element.value = current;
    };
    navigator.mediaDevices?.enumerateDevices().then(devices => fill(device, devices.filter(d => d.kind === 'audioinput' && d.deviceId).map(d => ({ id: d.deviceId, name: d.label || 'Device' })), preferences.audioDevice));
    // The permission is asked only if the user wants to choose
    const loadInputs = () => stage.midi.open().then(inputs => fill(clock, inputs.map(i => ({ id: i.id, name: i.name ?? 'MIDI device' })), preferences.midiClock))
        .catch(() => toast('MIDI is not available', 'warning'));
    if (preferences.midiClock) void loadInputs();
    else clock.addEventListener('pointerdown', () => void loadInputs(), { once: true });
}

// =============================================================================================
// ACCOUNT
// =============================================================================================

/** The page starts again with the new session: the work is kept in the browser */
const reload = () => location.reload();

export function openAccount(message = '') {
    const { user, config } = boot;
    if (user) {
        openDialog('Your profile', [
            createForm([
                input('Name', 'name', { value: user.name, required: true, autocomplete: 'name' }), input('Email', 'email', { type: 'email', value: user.email, required: true, autocomplete: 'email' }),
                input('New password', 'password', { type: 'password', minLength: 8, autocomplete: 'new-password', placeholder: 'Leave it empty to keep the current one' }),
                input('Repeat it', 'password_confirmation', { type: 'password', autocomplete: 'new-password' })
            ], 'Save', async values => { await api('POST', '/profile/update', values); reload(); }),
            h('div', { class: 'buttons' }, h('button', { type: 'button', class: 'button', onClick: async () => { await api('POST', '/logout'); reload(); } }, 'Sign out'),
                user.isAdmin && h('a', { class: 'button', href: '/admin' }, 'Administration'))
        ]);
        return;
    }
    const google = () => (config.google ? h('a', { class: 'button google', href: '/auth/google' }, 'Continue with Google') : null);
    const login = createForm([
        input('Email', 'email', { type: 'email', required: true, autocomplete: 'email' }), input('Password', 'password', { type: 'password', required: true, autocomplete: 'current-password' })
    ], 'Sign in', async values => { await api('POST', '/login', values); reload(); });
    const register = createForm([
        input('Name', 'name', { required: true, autocomplete: 'name' }), input('Email', 'email', { type: 'email', required: true, autocomplete: 'email' }),
        input('Password', 'password', { type: 'password', required: true, minLength: 6, autocomplete: 'new-password' }),
        input('Repeat it', 'password_confirmation', { type: 'password', required: true, autocomplete: 'new-password' })
    ], 'Create the account', async values => { await api('POST', '/register', values); reload(); });
    const forgot = h('button', {
        type: 'button', class: 'link', onClick: () => {
            const { value } = login.elements.namedItem('email') as HTMLInputElement;
            close();
            openForgotPassword(value);
        }
    }, 'Forgot your password?');
    login.querySelector('footer')!.prepend(forgot);
    const { close } = openDialog('Your account', [message && h('p', {}, message), createTabs([['Sign in', [login, google()]], ['New account', [register, google()]]])]);
}

function openForgotPassword(email = '') {
    const form = createForm([
        h('p', {}, 'Write the email of your account: you will receive a link to choose a new password.'),
        input('Email', 'email', { type: 'email', required: true, autocomplete: 'email', value: email })
    ], 'Send the link', async values => {
        await api('POST', '/password/email', values);
        form.replaceWith(h('p', { role: 'status' }, `If ${values.email} has an account, the link is on its way and works for one hour. Look in the spam too. You can ask for another one after a minute.`));
    });
    openDialog('Forgot your password?', [form]);
}

/** Window opened by the link in the email */
export function openResetPassword({ token, email }: { token: string; email: string }) {
    const { close } = openDialog('Choose a new password', [
        createForm([
            input('Email', 'email', { type: 'email', required: true, readOnly: true, autocomplete: 'username', value: email }),
            input('New password', 'password', { type: 'password', required: true, minLength: 8, autocomplete: 'new-password' }),
            input('Repeat it', 'password_confirmation', { type: 'password', required: true, autocomplete: 'new-password' })
        ], 'Save and sign in', async values => { await api('POST', '/password/reset', { ...values, token }); reload(); }),
        h('button', { type: 'button', class: 'link', onClick: () => { close(); openForgotPassword(email); } }, 'Ask for a new link')
    ]);
}

function createTabs(tabs: [string, Child[]][]) {
    const panels = tabs.map(([, content], i) => h('div', { role: 'tabpanel', hidden: i > 0 }, ...content));
    const buttons = tabs.map(([title], i) => h('button', {
        type: 'button', role: 'tab', 'aria-selected': String(i === 0), onClick: () => {
            panels.forEach((p, j) => { p.hidden = i !== j; });
            buttons.forEach((b, j) => b.setAttribute('aria-selected', String(i === j)));
        }
    }, title));
    return h('div', { class: 'tabs' }, h('nav', { role: 'tablist' }, ...buttons), ...panels);
}

// =============================================================================================
// NEWS AND HELP
// =============================================================================================

interface Message { id: number; title: string; message: string; link: string | null; created_at: string; is_read: boolean }

export async function getUnreadCount(): Promise<number> {
    if (!boot.user) return 0;
    try { return (await api<{ count: number }>('GET', '/notifications/unread')).count; } catch { return 0; }
}

export async function openMessages(onRead: () => void) {
    const list = h('div', { class: 'list' }, h('p', { class: 'empty' }, 'Loading...'));
    openDialog('Messages', [list]);
    try {
        const { messages, count } = await api<{ messages: Message[]; count: number }>('GET', '/notifications/unread');
        list.replaceChildren(...(messages.length ? messages.map(m => h('article', { class: m.is_read ? '' : 'is-new' }, h('b', {}, m.title), h('p', {}, m.message),
            // Written by the administrators, but only web links are accepted
            m.link && /^(https?:\/\/|\/)/i.test(m.link) && h('a', { href: m.link, target: '_blank', rel: 'noopener' }, 'Open'), h('small', {}, new Date(m.created_at).toLocaleDateString()))) : [h('p', { class: 'empty' }, 'No messages')]));
        if (count > 0) {
            await api('POST', '/notifications/read-all');
            onRead();
        }
    } catch (error) {
        list.replaceChildren(h('p', { class: 'form-error' }, (error as Error).message));
    }
}

export function openChangelog() {
    const pages = createPages<{ version: string; content: string; created_at: string }>(page => `/changelogs?page=${page}`, release => {
        const article = h('article', { class: 'release' }, h('h3', {}, release.version));
        // Release notes are written by the administrators, in HTML
        const content = h('div');
        content.innerHTML = release.content;
        article.append(content);
        return article;
    }, () => 'Nothing yet');
    openDialog('Changelog', [pages.element], 'wide');
}

/** All the nodes, with the same texts of their properties */
function createNodeList(catalog: Catalog): Child[] {
    const nodes = catalog.palette.map(spec => ({
        spec, text: [spec.label, spec.description, spec.help, spec.category, FAMILIES[spec.family].label].join(' ').toLowerCase()
    }));
    const drawNode = (spec: Spec) => {
        const author = catalog.nodes.get(spec.type)?.author;
        const hints = spec.controls.filter(c => c.hint);
        const title = [h('b', {}, spec.label), h('span', {}, spec.description)];
        if (!spec.help && hints.length === 0) return h('div', { class: 'node-entry' }, ...title);
        return h('details', { class: 'node-entry' }, h('summary', {}, ...title),
            spec.help && createTips(spec.help),
            hints.length > 0 && h('dl', {}, ...hints.flatMap(c => [h('dt', {}, c.label), h('dd', {}, c.hint)])),
            author && h('small', {}, `by ${author.name}`));
    };
    const drawFamily = (family: Family, members: Spec[]) => {
        const groups = [{ label: '', nodes: members.filter(s => !s.category) }, ...catalog.categories.map(c => ({ label: c.label, nodes: members.filter(s => s.category === c.name) }))];
        return h('section', { style: `--family:${FAMILIES[family].color}` }, h('h3', {}, FAMILIES[family].label, h('small', {}, FAMILIES[family].hint)),
            ...groups.filter(g => g.nodes.length > 0).flatMap(g => [g.label && h('h4', {}, g.label), ...g.nodes.map(drawNode)]));
    };

    const list = h('div', { class: 'node-list' });
    const search = h('input', { type: 'search', placeholder: 'Search a node', 'aria-label': 'Search a node', autocomplete: 'off', onInput: () => draw() });
    const draw = () => {
        const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
        const found = nodes.filter(({ text }) => words.every(word => text.includes(word))).map(n => n.spec);
        const families = (Object.keys(FAMILIES) as Family[]).map(family => [family, found.filter(s => s.family === family)] as const).filter(([, members]) => members.length > 0);
        list.replaceChildren(...(families.length > 0 ? families.map(([family, members]) => drawFamily(family, members)) : [h('p', { class: 'empty' }, 'No node with these words')]));
    };
    draw();
    return [h('p', {}, 'What each node does. Where there is an arrow, click to read how to use it. The same text is in the properties of the node, on the right.'), search, list];
}

export function openGuide(catalog: Catalog, section?: string) {
    const template = document.getElementById('guide') as HTMLTemplateElement;
    const content = template.content.cloneNode(true) as DocumentFragment;
    const tabs = [...content.querySelectorAll('section')].map(s => [s.title, [...s.childNodes]] as [string, Child[]]);
    tabs.splice(2, 0, ['Nodes', createNodeList(catalog)]);
    const { dialog } = openDialog('Guide', [createTabs(tabs)], 'wide');
    if (section) [...dialog.querySelectorAll<HTMLElement>('[role=tab]')].find(b => b.textContent === section)?.click();
}

export function openCredits(catalog: Catalog) {
    const authors = new Map<string, { url: string | null; count: number }>();
    for (const { author } of catalog.nodes.values()) {
        if (!author) continue;
        const { count } = authors.get(author.name) ?? { count: 0 };
        authors.set(author.name, { url: author.url, count: count + 1 });
    }
    const template = document.getElementById('credits') as HTMLTemplateElement;
    openDialog('Credits and licence', [
        h('p', {}, 'Many nodes come from the work of these artists and coders, or are inspired by it:'),
        h('ul', { class: 'authors' }, ...[...authors].sort(([a], [b]) => a.localeCompare(b)).map(([name, { url, count }]) =>
            h('li', {}, url ? h('a', { href: url, target: '_blank', rel: 'noopener' }, name) : name, h('small', {}, ` ${count}`)))),
        template.content.cloneNode(true)
    ], 'wide');
}
