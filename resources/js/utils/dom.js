const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escape a value so it can be interpolated in an HTML string (text or attribute) */
export function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => HTML_ENTITIES[c]);
}

const NON_TEXT_INPUTS = ['checkbox', 'radio', 'range', 'color', 'file', 'button', 'submit', 'reset'];

/** True while the user is typing in a text field (global shortcuts must not fire) */
export function isTypingText() {
    const el = document.activeElement;
    if (!el) return false;
    if (el.tagName === 'INPUT') return !NON_TEXT_INPUTS.includes(el.type);
    return el.tagName === 'TEXTAREA' || el.isContentEditable;
}
