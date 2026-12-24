/** Choices of this browser, not of the patch */
import { boot } from './api';

export const PREFERENCES = {
    /** "default": the one of config/nodemaru.php */
    fixed: 'default' as 'default' | 'choices' | 'all',
    fps: 60,
    format: 'webm',
    quality: 50,
    audio: 'internal' as 'none' | 'internal' | 'external' | 'both',
    audioDevice: '',
    audioGain: 100,
    midiClock: '',
    /** Order of the list of patches */
    patchOrder: 'updated_at:desc'
};

const KEY = 'nodemaru.v3.preferences';

export const preferences = { ...PREFERENCES };
try { Object.assign(preferences, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* Defaults */ }

export function setPreferences(values: Partial<typeof PREFERENCES>) {
    Object.assign(preferences, values);
    localStorage.setItem(KEY, JSON.stringify(preferences));
}

export const getFixed = () => (preferences.fixed === 'default' ? boot.config.fixed : preferences.fixed);
