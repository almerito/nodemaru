/**
 * Runtime Helpers for Hydra Compiler
 * These functions are available globally during Hydra execution.
 */

import { DEFAULT_ASSETS } from './hydra_utils.js';
import Meyda from 'meyda';

// Expose Meyda globally so it's available for audio analysis
window.Meyda = Meyda;

// Global state containers
window._midiState = window._midiState || {};
window._midiClockState = window._midiClockState || { activePortId: null, bpm: 0 };
window._audioState = window._audioState || {};
window._audioAnalyzers = window._audioAnalyzers || {};

// ==================== Reading Data Nodes ====================

const beingRead = new Set(); // Guards against data nodes that depend on each other

/**
 * Current value of an array, stepping through it like Hydra does (see getValue in hydra-synth)
 */
function getArrayValue(arr, time, bpm) {
    if (arr.length === 0) return 0;
    const at = (i) => arr[((Math.floor(i) % arr.length) + arr.length) % arr.length];
    const smooth = arr._smooth || 0;
    const index = time * (arr._speed || 1) * (bpm / 60) + (arr._offset || 0);
    if (smooth === 0) return at(index);

    const start = index - smooth / 2;
    const progress = Math.min((((start % 1) + 1) % 1) / smooth, 1);
    const eased = arr._ease ? arr._ease(progress) : progress;
    return eased * (at(start + 1) - at(start)) + at(start);
}

/**
 * Read the variable of a data node: a number, or an array for multi-value sources (audio spectrum)
 */
window._readValue = function (name) {
    const source = window[name];
    if (Array.isArray(source)) return getArrayValue(source, window.time || 0, window.bpm || 30);
    if (typeof source !== 'function' || beingRead.has(name)) return 0;

    beingRead.add(name);
    try {
        const value = source();
        return Array.isArray(value) || Number.isFinite(value) ? value : 0;
    } finally {
        beingRead.delete(name);
    }
};

/** Read a data node as a single number (average of multi-value sources) */
window._readNumber = function (name) {
    const value = window._readValue(name);
    if (!Array.isArray(value)) return value;
    return value.length > 0 ? value.reduce((a, b) => a + b, 0) / value.length : 0;
};

/** Read a data node as an array */
window._readArray = function (name) {
    if (Array.isArray(window[name])) return window[name];
    const value = window._readValue(name);
    return Array.isArray(value) ? value : [value];
};

/**
 * Rolling average over the last `size` frames.
 * Advances once per frame, however many parameters read it.
 */
window._smoothValue = function (state, read, size) {
    const time = window.time;
    if (state.time === time && state.value !== undefined) return state.value;

    state.history = state.history || [];
    state.history.push(read());
    const max = Math.max(1, Math.round(size) || 1);
    while (state.history.length > max) state.history.shift();

    const last = state.history[state.history.length - 1];
    const average = (pick) => state.history.reduce((sum, entry) => sum + (pick(entry) || 0), 0) / state.history.length;

    state.time = time;
    state.value = Array.isArray(last)
        ? last.map((_, i) => average(entry => entry[i]))
        : average(entry => entry);
    return state.value;
};

// ==================== Audio Analysis ====================

const FFT_BUFFER_SIZE = 512;
const SPECTRUM_BANDS = 512;
const AUDIO_FEATURES = [
    'rms', 'energy', 'zcr', 'spectralCentroid', 'spectralFlatness', 'spectralSlope', 'spectralRolloff',
    'spectralSpread', 'spectralKurtosis', 'perceptualSpread', 'perceptualSharpness'
];
// Upper frequency (Hz) of each band
const BAND_LIMITS = { sub: 60, bass: 150, lowMid: 400, mid: 2500, high: 6000, air: Infinity };

// Analyzers being created: key -> token. Stopping an analyzer drops its token,
// so a setup still waiting for a permission or a file knows it must give up.
const pendingAnalyzers = new Map();

let logBins = null;

/** FFT bin (and interpolation factor) of each logarithmically-spaced band */
function getLogBins(length, sampleRate) {
    if (logBins?.length === length && logBins.sampleRate === sampleRate) return logBins;

    const nyquist = sampleRate / 2;
    const logMin = Math.log10(20); // Lowest audible frequency
    const logStep = (Math.log10(Math.min(nyquist, 20000)) - logMin) / SPECTRUM_BANDS;
    const low = new Uint16Array(SPECTRUM_BANDS);
    const mix = new Float32Array(SPECTRUM_BANDS);

    for (let i = 0; i < SPECTRUM_BANDS; i++) {
        const bin = Math.pow(10, logMin + (i + 0.5) * logStep) / (nyquist / length);
        low[i] = Math.min(length - 1, Math.floor(bin));
        mix[i] = bin - low[i];
    }

    logBins = { length, sampleRate, low, mix };
    return logBins;
}

/**
 * Convert linear FFT bins to logarithmically-spaced bands, normalized 0-1.
 * This gives more visual space to bass frequencies (perceptually balanced).
 */
function calculateLogSpectrum(spectrum, sampleRate) {
    const { low, mix } = getLogBins(spectrum.length, sampleRate);
    const result = new Array(SPECTRUM_BANDS);
    let max = 0;

    for (let i = 0; i < SPECTRUM_BANDS; i++) {
        const a = spectrum[low[i]] || 0;
        const b = spectrum[Math.min(spectrum.length - 1, low[i] + 1)] || 0;
        result[i] = a * (1 - mix[i]) + b * mix[i];
        if (result[i] > max) max = result[i];
    }

    if (max > 0) {
        for (let i = 0; i < SPECTRUM_BANDS; i++) result[i] /= max;
    }
    return result;
}

function createAudioState() {
    const state = {
        time: 0, spectralFlux: 0, loudness: 0, dynamic: 0, rhythm: 0,
        bands: { sub: 0, bass: 0, lowMid: 0, mid: 0, high: 0, air: 0 },
        transients: { kick: 0, snare: 0 }
    };
    AUDIO_FEATURES.forEach(name => state[name] = 0);

    // The spectrum is costly: compute it only when read, once per analysis
    let raw = null, sampleRate = 0, cached = new Array(SPECTRUM_BANDS).fill(0);
    state.setSpectrum = (spectrum, rate) => { raw = spectrum; sampleRate = rate; };
    Object.defineProperty(state, 'spectrum', {
        get() {
            if (raw) {
                cached = calculateLogSpectrum(raw, sampleRate);
                raw = null;
            }
            return cached;
        }
    });
    return state;
}

/** Create the Meyda analyzer that feeds window._audioState[key] */
function startAnalyzer(key, audioContext, source) {
    const state = window._audioState[key] = createAudioState();
    let averageRms = 0;

    const analyzer = Meyda.createMeydaAnalyzer({
        audioContext,
        source,
        bufferSize: FFT_BUFFER_SIZE,
        featureExtractors: [...AUDIO_FEATURES, 'loudness', 'amplitudeSpectrum'],
        callback: (features) => {
            const previousRms = state.rms;
            state.time = audioContext.currentTime;
            AUDIO_FEATURES.forEach(name => state[name] = features[name] || 0);
            state.loudness = features.loudness?.total || 0;

            // Derived: level against its recent average, and sudden increases (onsets)
            averageRms += (state.rms - averageRms) * 0.02;
            state.dynamic = state.rms - averageRms;
            state.rhythm = Math.max(0, state.rms - previousRms);

            const spectrum = features.amplitudeSpectrum;
            if (!spectrum) return;

            const binSize = audioContext.sampleRate / FFT_BUFFER_SIZE;
            let bin = 0;
            for (const band in BAND_LIMITS) {
                // At least one bin each: low bands are narrower than a bin
                const end = Math.min(spectrum.length, Math.max(bin + 1, Math.ceil(BAND_LIMITS[band] / binSize)));
                let sum = 0;
                for (; bin < end; bin++) sum += spectrum[bin];
                state.bands[band] = sum;
            }
            state.transients.kick = state.bands.sub + state.bands.bass;
            state.transients.snare = state.bands.mid + state.bands.high;
            state.setSpectrum(spectrum, audioContext.sampleRate);
        }
    });

    analyzer.start();
    return analyzer;
}

/** Release everything held by an analyzer entry */
function releaseAnalyzer({ analyzer, audio, stream, audioContext }) {
    analyzer?.stop();
    if (audio) {
        audio.onerror = null;
        audio.pause();
        audio.currentTime = 0;
    }
    stream?.getTracks().forEach(track => track.stop());
    if (audioContext && audioContext.state !== 'closed') {
        audioContext.close().catch(() => { });
    }
}

/**
 * Stop all audio analyzers (called when playback stops)
 */
window._stopAllAudioAnalyzers = function () {
    pendingAnalyzers.clear();
    Object.keys(window._audioAnalyzers).forEach(window._stopAudioAnalyzer);
};

/**
 * Stop a specific audio analyzer
 */
window._stopAudioAnalyzer = function (key) {
    pendingAnalyzers.delete(key);
    const entry = window._audioAnalyzers[key];
    if (entry) {
        delete window._audioAnalyzers[key];
        releaseAnalyzer(entry);
    }
};

/**
 * Toggle audio playback (for player UI)
 */
window._toggleAudioPlayback = function (nodeId, action) {
    const entry = window._audioAnalyzers[nodeId];
    if (!entry || !entry.audio) return false;

    switch (action) {
        case 'play':
            entry.audio.play();
            return true;
        case 'pause':
            entry.audio.pause();
            return true;
        case 'stop':
            entry.audio.pause();
            entry.audio.currentTime = 0;
            return true;
    }
    return false;
};

/**
 * Check if audio is currently playing
 */
window._isAudioPlaying = function (nodeId) {
    const entry = window._audioAnalyzers[nodeId];
    return entry && entry.audio && !entry.audio.paused;
};

// ==================== MIDI ====================

const createMidiChannelState = () => ({
    noteNumber: 0,
    velocity: 0,
    aftertouch: 0,
    pitchBend: 8192,
    cc: new Array(128).fill(0),
    program: 0
});

const CLOCKS_PER_BEAT = 24;
const clockTimes = new Map(); // port id -> timestamps of the last clock messages

/** Estimate the tempo from MIDI clock messages (24 per beat) */
function handleMidiClock(portId, status, timestamp) {
    const clock = window._midiClockState;
    if (clock.activePortId !== portId) return;

    let times = clockTimes.get(portId) || [];
    if (status === 0xFA || status === 0xFB) { // Start / Continue
        times = [];
    } else if (status === 0xF8) {
        // Restart the measure after a pause
        if (times.length > 0 && timestamp - times[times.length - 1] > 500) times = [];
        times.push(timestamp);
        if (times.length > CLOCKS_PER_BEAT + 1) times.shift();
        const elapsed = times[times.length - 1] - times[0];
        if (times.length > CLOCKS_PER_BEAT / 4 && elapsed > 0) {
            clock.bpm = Math.round(60000 * (times.length - 1) / (elapsed * CLOCKS_PER_BEAT) * 10) / 10;
        }
    }
    clockTimes.set(portId, times);
}

function listenToMidiInput(input) {
    const portId = input.id;

    // Keep the state when the port is set up again (e.g. on scene change)
    const port = window._midiState[portId] ??= { all: createMidiChannelState() };
    for (let ch = 0; ch < 16; ch++) port[ch] ??= createMidiChannelState();

    input.onmidimessage = (e) => {
        const [status, data1, data2] = e.data;
        if (status >= 0xF8) {
            handleMidiClock(portId, status, e.timeStamp);
            return;
        }
        if (status >= 0xF0) return; // Other system messages

        [port[status & 0x0F], port.all].forEach(state => {
            switch (status >> 4) {
                case 0x9: // Note On (velocity 0 = Note Off)
                    if (data2 > 0) {
                        state.noteNumber = data1;
                        state.velocity = data2;
                    } else if (state.noteNumber === data1) {
                        state.velocity = 0;
                    }
                    break;
                case 0x8: // Note Off (ignored if another note was pressed meanwhile)
                    if (state.noteNumber === data1) state.velocity = 0;
                    break;
                case 0xA: // Polyphonic Aftertouch
                    state.aftertouch = data2;
                    break;
                case 0xB: // Control Change
                    state.cc[data1] = data2;
                    break;
                case 0xC: // Program Change
                    state.program = data1;
                    break;
                case 0xD: // Channel Aftertouch
                    state.aftertouch = data1;
                    break;
                case 0xE: // Pitch Bend
                    state.pitchBend = (data2 << 7) | data1;
                    break;
            }
        });
    };
}

/**
 * Setup MIDI listeners for specified ports
 * @param {string[]} portIds
 * @param {object} options - { syncClock: take the BPM from the MIDI clock of the port }
 */
window._setupMidiListeners = function (portIds, options = {}) {
    if (!navigator.requestMIDIAccess) {
        console.warn('[RuntimeHelpers] Web MIDI not available');
        return;
    }

    const clock = window._midiClockState;
    portIds.forEach(portId => {
        if (options.syncClock) {
            if (clock.activePortId !== portId) clock.bpm = 0;
            clock.activePortId = portId;
        } else if (clock.activePortId === portId) {
            clock.activePortId = null;
        }
    });

    navigator.requestMIDIAccess().then(access => {
        portIds.forEach(portId => {
            const input = access.inputs.get(portId);
            if (input) listenToMidiInput(input);
            else console.warn(`[RuntimeHelpers] MIDI input not found: ${portId}`);
        });
    }).catch(err => {
        console.error('[RuntimeHelpers] MIDI access failed:', err);
    });
};

// ==================== Audio Sources ====================

/**
 * Setup microphone audio analyzer
 * @param {string} deviceId - '' or 'default' = system default input
 */
window._setupMicrophoneAnalyzer = async function (deviceId) {
    const key = deviceId || 'default';
    // Already listening (e.g. the previous scene uses the same input)
    if (window._audioAnalyzers[key] || pendingAnalyzers.has(key)) return;

    const token = {};
    pendingAnalyzers.set(key, token);

    try {
        const stream = await navigator.mediaDevices
            .getUserMedia({ audio: key === 'default' ? true : { deviceId: { exact: key } } })
            .catch(err => {
                // Device saved on another computer or browser, or not connected
                if (key === 'default' || !['OverconstrainedError', 'NotFoundError'].includes(err.name)) throw err;
                window.toastr?.warning('Saved audio device not found: using the default one', '', { preventDuplicates: true });
                return navigator.mediaDevices.getUserMedia({ audio: true });
            });

        if (pendingAnalyzers.get(key) !== token) { // Stopped while waiting for the permission
            releaseAnalyzer({ stream });
            return;
        }

        const audioContext = new AudioContext();
        const source = audioContext.createMediaStreamSource(stream);
        const analyzer = startAnalyzer(key, audioContext, source);
        window._audioAnalyzers[key] = { analyzer, audioContext, stream };
    } catch (err) {
        console.error('[RuntimeHelpers] Microphone setup failed:', err);
        window.toastr?.warning('Audio input not available', 'Audio Input Error', { preventDuplicates: true });
    } finally {
        if (pendingAnalyzers.get(key) === token) pendingAnalyzers.delete(key);
    }
};

/** Human-readable name of a node, for messages */
function getNodeName(id) {
    const node = window.graph?.nodes?.get(id);
    return node
        ? `#${node.data?.nodeIndex ?? id.slice(0, 8)} - ${node.data?.shaderData?.label || 'Audio'}`
        : id.slice(0, 8) + '...';
}

function loadAudio(audio, url) {
    return new Promise((resolve, reject) => {
        audio.oncanplaythrough = resolve;
        audio.onerror = () => reject(new Error(`Cannot load ${url}`));
        audio.src = url;
        audio.load();
    });
}

/**
 * Setup file audio analyzer
 */
window._setupFileAnalyzer = async function (nodeId, blobUrl) {
    const url = blobUrl && blobUrl.trim() !== '' ? blobUrl : DEFAULT_ASSETS.audio;

    // Same file already playing: keep it going
    if (window._audioAnalyzers[nodeId]?.url === url || pendingAnalyzers.get(nodeId)?.url === url) return;
    window._stopAudioAnalyzer(nodeId);

    const token = { url };
    pendingAnalyzers.set(nodeId, token);
    const isStopped = () => pendingAnalyzers.get(nodeId) !== token;

    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.loop = true;
    const entry = { audio, url };

    try {
        try {
            await loadAudio(audio, url);
        } catch (err) {
            if (url === DEFAULT_ASSETS.audio || isStopped()) throw err;
            console.warn(`[RuntimeHelpers] Failed to load audio for "${getNodeName(nodeId)}". Using default.`);
            window.toastr?.warning(`Audio file not found for "${getNodeName(nodeId)}": using the default one. Please re-select the file.`, 'Audio Load Error', { timeOut: 5000, preventDuplicates: true });
            await loadAudio(audio, DEFAULT_ASSETS.audio);
        }
        if (isStopped()) return releaseAnalyzer(entry);

        entry.audioContext = new AudioContext();
        entry.source = entry.audioContext.createMediaElementSource(audio);
        entry.source.connect(entry.audioContext.destination);
        entry.analyzer = startAnalyzer(nodeId, entry.audioContext, entry.source);
        window._audioAnalyzers[nodeId] = entry;
        window.dispatchEvent(new CustomEvent('audio-source-added', { detail: entry })); // For recordings

        // Silent start (recording pre-roll)
        if (window._muteAudioOnStart) audio.volume = 0;
        await audio.play();
    } catch (err) {
        if (isStopped()) return releaseAnalyzer(entry);
        console.warn(`[RuntimeHelpers] Audio playback failed for "${getNodeName(nodeId)}":`, err);
        window.toastr?.warning(`Audio playback failed for "${getNodeName(nodeId)}". The file may be missing or invalid.`, 'Audio Playback Error', { timeOut: 5000, preventDuplicates: true });
    } finally {
        if (!isStopped()) pendingAnalyzers.delete(nodeId);
    }
};

/**
 * Apply data math transformation
 * (only used by the compiled code stored in patches saved by older versions)
 */
window._applyDataMath = function (val, type, params, state) {
    switch (type) {
        case 'abs':
            return Math.abs(val);
        case 'negative':
            return -val;
        case 'multiply':
            return val * (params.amount || 1);
        case 'exp':
            return Math.pow(val, params.amount || 1);
        case 'root':
            return Math.pow(val, 1 / (params.amount || 1));
        case 'round':
            const factor = Math.pow(10, params.decimals || 0);
            return Math.round(val * factor) / factor;
        case 'smooth':
            if (!state) return val;
            state.history = state.history || [];
            state.history.push(val);
            const size = params.size || 5;
            if (state.history.length > size) state.history.shift();
            return state.history.reduce((a, b) => a + b, 0) / state.history.length;
        case 'if_then_else':
            const threshold = params.threshold ?? 0;
            const op = params.operator || '>';
            let condition = false;
            if (op === '>') condition = val > threshold;
            else if (op === '<') condition = val < threshold;
            else if (op === '>=') condition = val >= threshold;
            else if (op === '<=') condition = val <= threshold;
            else if (op === '==') condition = val === threshold;
            else if (op === '!=') condition = val !== threshold;
            return condition ? (params.if_true ?? 1) : (params.if_false ?? 0);
        default:
            return val;
    }
};

/**
 * Create audio data getter with optional adaptive range
 */
window._createAudioDataGetter = function (config) {
    const { sourceId, track, subtrack, outMin, outMax, defaultMin, defaultMax, useAdaptive, numBands } = config;

    // Adaptive range state
    let currentMin = defaultMin;
    let currentMax = defaultMax;

    return function () {
        const state = window._audioState[sourceId];
        if (!state) return track === 'spectrum' ? [] : outMin;

        // SPECTRUM TRACK: Return array with adaptive range and transpose support
        if (track === 'spectrum') {
            const spectrum = state.spectrum || [];
            const requestedBands = numBands || 64;

            // Get the spectrum values (reduce if needed)
            let values;
            if (requestedBands < spectrum.length) {
                values = [];
                const binsPerBand = spectrum.length / requestedBands;
                for (let i = 0; i < requestedBands; i++) {
                    const start = Math.floor(i * binsPerBand);
                    const end = Math.max(start + 1, Math.floor((i + 1) * binsPerBand));
                    let sum = 0;
                    for (let j = start; j < end; j++) sum += spectrum[j];
                    values.push(sum / (end - start));
                }
            } else {
                values = [...spectrum]; // Copy array
            }

            // ADAPTIVE RANGE: Track min/max across all values over time
            if (useAdaptive) {
                for (let i = 0; i < values.length; i++) {
                    if (values[i] < currentMin) currentMin = values[i];
                    if (values[i] > currentMax) currentMax = values[i];
                }
            }

            // Normalize and transpose all values
            const range = currentMax - currentMin;
            if (range <= 0) {
                // No range yet, return zeros or outMin
                return values.map(() => outMin);
            }

            return values.map(v => {
                const normalized = (v - currentMin) / range;
                return outMin + normalized * (outMax - outMin);
            });
        }

        let raw;
        if (track === 'bands') {
            raw = state.bands?.[subtrack] || 0;
        } else if (track === 'transients') {
            raw = state.transients?.[subtrack] || 0;
        } else {
            raw = state[track] || 0;
        }

        // Adaptive range adjustment
        if (useAdaptive) {
            if (raw < currentMin) currentMin = raw;
            if (raw > currentMax) currentMax = raw;
        }

        // Normalize and map to output range
        const range = currentMax - currentMin;
        if (range <= 0) return outMin;

        const normalized = (raw - currentMin) / range;
        return outMin + normalized * (outMax - outMin);
    };
};