type Child = Node | string | null | undefined | false;
type Props = Record<string, unknown>;

/** Element with properties, "on..." listeners, and children. Texts are never read as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value === undefined || value === false || value === null) continue;
        if (key.startsWith('on')) element.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
        else if (key === 'class') element.className = String(value);
        else if (key === 'dataset') Object.assign(element.dataset, value);
        else if (key === 'style') element.style.cssText = String(value);
        else if (key in element && key !== 'list') (element as unknown as Props)[key] = value;
        else element.setAttribute(key, String(value));
    }
    element.append(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false));
    return element;
}

/** Text with one tip for each line */
export const createTips = (text: string) => h('ul', { class: 'tips' }, ...text.split('\n').filter(line => line.trim()).map(line => h('li', {}, line.trim())));

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export const isEditingText = () => {
    const element = document.activeElement as HTMLElement | null;
    return !!element && (element.isContentEditable || /^(TEXTAREA|SELECT)$/.test(element.tagName)
        || (element.tagName === 'INPUT' && !/^(range|checkbox|radio|button|color)$/.test((element as HTMLInputElement).type)));
};

/** Short number for the interface */
export const round = (value: number, digits = 3) => Number(value.toFixed(digits));

/** Ids are also written in shaders and patches: crypto.randomUUID only exists on https */
export const newId = (prefix = 'n') => `${prefix}${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 7)}`;

export function toast(message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') {
    const element = h('div', { class: `toast toast-${type}`, role: type === 'error' ? 'alert' : 'status' }, message);
    $('toasts').append(element);
    setTimeout(() => element.classList.add('leaving'), type === 'error' ? 7000 : 3500);
    setTimeout(() => element.remove(), type === 'error' ? 7300 : 3800);
}

export interface MenuItem {
    label: string;
    hint?: string;
    color?: string;
    action: () => void;
}

/** Small list at the position of the mouse */
export function openMenu(x: number, y: number, title: string, items: MenuItem[]) {
    document.querySelector('.menu-popup')?.remove();
    if (items.length === 0) return;
    const menu = h('div', { class: 'menu-popup', role: 'menu' }, h('header', {}, title), ...items.map(({ label, hint, color, action }) => h('button', {
        type: 'button', role: 'menuitem', onClick: () => { close(); action(); }
    }, color && h('i', { style: `background:${color}` }), label, hint && h('small', {}, hint))));
    const close = () => {
        menu.remove();
        document.removeEventListener('pointerdown', onOutside, true);
        document.removeEventListener('keydown', onKey, true);
    };
    const onOutside = (e: Event) => { if (!menu.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => {
        const buttons = [...menu.querySelectorAll('button')];
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        if (e.key === 'Escape') close();
        else if (e.key === 'ArrowDown') buttons[(index + 1) % buttons.length].focus();
        else if (e.key === 'ArrowUp') buttons[(index - 1 + buttons.length) % buttons.length].focus();
        else return;
        e.preventDefault();
        e.stopPropagation();
    };
    document.body.append(menu);
    const { width, height } = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(4, Math.min(x, innerWidth - width - 8))}px`;
    menu.style.top = `${Math.max(4, Math.min(y, innerHeight - height - 8))}px`;
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('keydown', onKey, true);
    menu.querySelector('button')?.focus({ preventScroll: true });
}

export class Emitter<Events extends Record<string, unknown>> {
    private listeners = new Map<keyof Events, Set<(value: never) => void>>();

    on<K extends keyof Events>(event: K, listener: (value: Events[K]) => void) {
        if (!this.listeners.has(event)) this.listeners.set(event, new Set());
        this.listeners.get(event)!.add(listener as (value: never) => void);
    }

    emit<K extends keyof Events>(event: K, value: Events[K]) {
        this.listeners.get(event)?.forEach(listener => listener(value as never));
    }
}
