/** Icons drawn with lines on a 24 x 24 grid */
const PATHS = {
    play: 'M7 4.5v15l12-7.5z',
    pause: 'M8 5v14M16 5v14',
    restart: 'M4 4v6h6M4.5 10a8 8 0 1 1-.6 5',
    scenes: 'M3 6h11M3 12h11M3 18h7M16 13.5v7l5.5-3.5z',
    stop: 'M6 6h12v12H6z',
    full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    record: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14z',
    undo: 'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-2',
    redo: 'm15 5 5 5-5 5M20 10H10a6 6 0 0 0 0 12h2',
    left: 'M3 5h18v14H3zM9 5v14',
    right: 'M3 5h18v14H3zM15 5v14',
    plus: 'M12 5v14M5 12h14',
    close: 'm6 6 12 12M18 6 6 18',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
    copy: 'M8 8h12v12H8zM16 8V4H4v12h4',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    hidden: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM4 20 20 4',
    heart: 'M12 20.5C5 15.5 2.5 12 2.5 8.5A5 5 0 0 1 12 6.6a5 5 0 0 1 9.5 1.9c0 3.5-2.5 7-9.5 12z',
    code: 'm8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
    unlink: 'M9 15 5 19M4 12l3-3 3 3M20 12l-3 3-3-3M15 9l4-4M9 9l6 6',
    grip: 'M9 5v.01M9 12v.01M9 19v.01M15 5v.01M15 12v.01M15 19v.01',
    more: 'M5 12v.01M12 12v.01M19 12v.01',
    bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4',
    user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 4-6 8-6s8 2 8 6',
    help: 'M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18v.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
    settings: 'M4 7h9M17 7h3M15 4.5v5M4 17h3M11 17h9M9 14.5v5',
    arrange: 'M3 4h6v5H3zM15 4h6v5h-6zM15 15h6v5h-6zM9 6.5h6M12 6.5v11h3',
    fit: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 9h6v6H9z',
    mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4'
};
export type IconName = keyof typeof PATHS;

export function icon(name: IconName): SVGSVGElement {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', `icon icon-${name}`);
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', PATHS[name]);
    svg.append(path);
    return svg;
}

/** Icons of the buttons written in the page: <button data-icon="play"> */
export function showIcons() {
    for (const button of document.querySelectorAll<HTMLElement>('[data-icon]')) button.prepend(icon(button.dataset.icon as IconName));
}
