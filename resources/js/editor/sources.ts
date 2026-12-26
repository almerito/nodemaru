/** What comes from outside: images, videos, camera, audio, MIDI and mouse. Shared by all the scenes. */
import { AUDIO_IMAGES, type Engine, type PatchNode } from '../engine';
import { boot } from './api';
import { loadFile } from './files';

type Report = (node: string, message: string | null) => void;

const text = (node: PatchNode, key: string, fallback = '') => String(node.params?.[key] ?? fallback);
const number = (node: PatchNode, key: string, fallback: number) => Number(node.params?.[key] ?? fallback);
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

/** Address of the content of a node: a file, a link, or the example */
async function getUrl(node: PatchNode, example: string): Promise<{ url: string; release?: () => void }> {
    const file = text(node, 'file');
    if (file) {
        const content = await loadFile(file);
        if (!content) throw new Error(`"${text(node, 'name', 'The file')}" is not in this browser: choose it again`);
        const url = URL.createObjectURL(content);
        return { url, release: () => URL.revokeObjectURL(url) };
    }
    return { url: text(node, 'url') || `${boot.assets}/${example}` };
}

const explain = (error: unknown) => {
    const { name, message } = error as Error;
    if (name === 'NotAllowedError') return 'Permission denied by the browser';
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Device not found';
    return message || 'Not available';
};

// =============================================================================================
// IMAGES AND VIDEOS
// =============================================================================================

interface MediaItem {
    element: HTMLImageElement | HTMLVideoElement | null;
    release: () => void;
    unusedSince: number;
}

const getMediaKey = (node: PatchNode) => {
    const source = text(node, 'source', 'image');
    if (source === 'camera') return `camera|${text(node, 'device')}`;
    if (source === 'screen') return `screen|${node.id}`;
    return `${source}|${text(node, 'file') || text(node, 'url')}`;
};

export class MediaSources {
    private items = new Map<string, MediaItem>();
    /** Windows chosen by the user, by node */
    private screens = new Map<string, MediaStream>();

    constructor(private report: Report) { }

    /** Must be called by a click */
    async chooseScreen(node: PatchNode) {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 60 } });
        this.screens.get(node.id)?.getTracks().forEach(track => track.stop());
        this.screens.set(node.id, stream);
        this.release(getMediaKey(node));
    }

    update(engines: Engine[]) {
        const used = new Set<string>();
        for (const engine of engines) {
            for (const node of engine.graph?.nodes.values() ?? []) {
                if (node.type !== 'media') continue;
                const key = getMediaKey(node);
                used.add(key);
                engine.setMedia(node.id, (this.items.get(key) ?? this.load(key, node)).element);
            }
        }
        // Not at once: the same video can come back with the next scene
        const now = performance.now();
        for (const [key, item] of this.items) {
            if (used.has(key)) item.unusedSince = 0;
            else if (!item.unusedSince) item.unusedSince = now;
            else if (now - item.unusedSince > 5000) this.release(key);
        }
    }

    /** Start the videos from the beginning, e.g. before a recording */
    restart() {
        for (const { element } of this.items.values()) if (element instanceof HTMLVideoElement && !element.srcObject) element.currentTime = 0;
    }

    private release(key: string) {
        this.items.get(key)?.release();
        this.items.delete(key);
    }

    private load(key: string, node: PatchNode): MediaItem {
        const item: MediaItem = { element: null, release: () => { }, unusedSince: 0 };
        this.items.set(key, item);
        this.report(node.id, null);
        this.create(node).then(({ element, release }) => {
            if (this.items.get(key) !== item) return release();
            Object.assign(item, { element, release });
        }).catch(error => this.report(node.id, explain(error)));
        return item;
    }

    private async create(node: PatchNode): Promise<Pick<MediaItem, 'release'> & { element: HTMLImageElement | HTMLVideoElement }> {
        const source = text(node, 'source', 'image');
        if (source === 'camera' || source === 'screen') {
            const device = text(node, 'device');
            const stream = source === 'screen' ? this.screens.get(node.id) : await navigator.mediaDevices.getUserMedia({
                video: { width: { ideal: 1920 }, height: { ideal: 1080 }, ...(device && { deviceId: { exact: device } }) }
            });
            if (!stream) throw new Error('Choose the window to show');
            const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: stream });
            await video.play();
            return { element: video, release: () => stream.getTracks().forEach(track => track.stop()) };
        }

        const { url, release = () => { } } = await getUrl(node, source === 'video' ? 'video.mp4' : 'image.png');
        const isVideo = source === 'video';
        const element = isVideo ? Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true }) : new Image();
        element.crossOrigin = 'anonymous'; // Otherwise WebGL cannot read it
        await new Promise<void>((resolve, reject) => {
            element.addEventListener(isVideo ? 'loadeddata' : 'load', () => resolve(), { once: true });
            element.addEventListener('error', () => reject(new Error(text(node, 'url') ? 'The link cannot be read: that website may not allow it' : 'The file cannot be read')), { once: true });
            element.src = url;
        });
        if (element instanceof HTMLVideoElement) await element.play();
        return {
            element,
            release: () => {
                if (element instanceof HTMLVideoElement) element.pause();
                element.removeAttribute('src');
                release();
            }
        };
    }
}

// =============================================================================================
// AUDIO
// =============================================================================================

const BANDS = 128;
const FFT = 2048;
/** Story of the spectrum: records at a fixed rate, whatever the one of the screen, and rows of its image */
const STORY = { rate: 60, seconds: 4, rows: 256 };
const STORY_SIZE = STORY.rate * STORY.seconds + 2;
const WAVE = 512;
const RANGES = { bass: [30, 160], mid: [300, 2500], high: [4000, 14000] } as const;

interface Sound {
    analyser: AnalyserNode;
    source: AudioNode;
    element?: HTMLAudioElement;
    release: () => void;
}

interface AudioItem {
    sound: Sound | null;
    unusedSince: number;
    frequencies: Uint8Array<ArrayBuffer>;
    samples: Float32Array<ArrayBuffer>;
}

/** Analysis of a node: its settings change the values, not the sound */
interface Meter {
    values: Record<string, number>;
    peak: number;
    /** Average of the bass, to find the beats */
    average: number;
    bands: Float32Array;
    /** Last records of the bands, in a circle */
    story: Float32Array;
    last: number;
    /** Seconds since the last record */
    clock: number;
    wave: Float32Array;
    wavePeak: number;
    waveGain: number;
    images: Record<AudioImage, ImageData>;
    /** Images already drawn in this frame */
    drawn: Set<AudioImage>;
}

type AudioImage = typeof AUDIO_IMAGES[number];

const createMeter = (): Meter => ({
    values: {}, peak: 0.1, average: 0, bands: new Float32Array(BANDS), story: new Float32Array(BANDS * STORY_SIZE), last: 0, clock: 0,
    wave: new Float32Array(FFT), wavePeak: 0.05, waveGain: 1, drawn: new Set(),
    images: { spectrum: new ImageData(BANDS, 1), history: new ImageData(BANDS, STORY.rows), waveform: new ImageData(WAVE, 1) }
});

/** Images of the node, in gray. Only the ones which are connected. */
function drawAudio(meter: Meter, port: AudioImage): ImageData {
    const image = meter.images[port];
    if (meter.drawn.has(port)) return image;
    meter.drawn.add(port);
    const { bands, story, last, clock, wave } = meter;
    const pixels = new Uint32Array(image.data.buffer);
    const put = (index: number, value: number) => { pixels[index] = 0xFF000000 | Math.round(clamp(value) * 255) * 0x010101; };
    if (port === 'spectrum') bands.forEach((value, i) => put(i, value));
    else if (port === 'waveform') {
        // It starts where the wave goes up through zero, so that it does not run
        let start = 0;
        for (let i = 1; i < FFT / 2; i++) if (wave[i - 1] < 0 && wave[i] >= 0) { start = i; break; }
        for (let i = 0; i < WAVE; i++) put(i, 0.5 + (wave[start + i * 2] + wave[start + i * 2 + 1]) / 4 * meter.waveGain);
    } else {
        for (let row = 0; row < STORY.rows; row++) {
            // The present is at the bottom. Between two records, so that it flows also on faster screens.
            const age = (1 - row / (STORY.rows - 1)) * STORY.seconds;
            const position = Math.max(0, (age - clock) * STORY.rate);
            const newer = Math.floor(position);
            const isNow = age < clock;
            const mix = isNow ? age / clock : position - newer;
            const at = (steps: number) => ((last - steps) % STORY_SIZE + STORY_SIZE) % STORY_SIZE * BANDS;
            const [a, b] = [at(newer), at(isNow ? 0 : newer + 1)];
            for (let i = 0; i < BANDS; i++) {
                const from = isNow ? bands[i] : story[a + i];
                put(row * BANDS + i, from + (story[b + i] - from) * mix);
            }
        }
    }
    return image;
}

const getAudioKey = (node: PatchNode) => {
    const source = text(node, 'source', 'device');
    return `${source}|${source === 'file' ? text(node, 'file') || text(node, 'url') : text(node, 'device')}`;
};

export class AudioSources {
    private context: AudioContext | null = null;
    private items = new Map<string, AudioItem>();
    private meters = new Map<string, Meter>();
    /** Every sound played by the patch: also for the recordings */
    private output: GainNode | null = null;

    constructor(private report: Report) {
        // Browsers do not start the audio before a click
        const resume = () => { if (this.context?.state === 'suspended') void this.context.resume(); };
        window.addEventListener('pointerdown', resume, true);
        window.addEventListener('keydown', resume, true);
    }

    private getContext(): { context: AudioContext; output: GainNode } {
        if (!this.context || !this.output) {
            this.context = new AudioContext({ latencyHint: 'interactive' });
            this.output = this.context.createGain();
            this.output.connect(this.context.destination);
        }
        return { context: this.context, output: this.output };
    }

    /** Sound of the patch, with a device if requested */
    async capture({ isInternal, device, gain }: { isInternal: boolean; device: string | null; gain: number }) {
        const { context, output } = this.getContext();
        await context.resume();
        const destination = context.createMediaStreamDestination();
        const level = context.createGain();
        level.gain.value = gain;
        level.connect(destination);
        if (isInternal) output.connect(level);
        const stream = device === null ? null : await navigator.mediaDevices.getUserMedia({
            audio: { ...(device && { deviceId: { exact: device } }), autoGainControl: false, noiseSuppression: false, echoCancellation: false }
        });
        const external = stream && context.createMediaStreamSource(stream);
        external?.connect(level);
        return {
            track: destination.stream.getAudioTracks()[0],
            release: () => {
                if (isInternal) output.disconnect(level);
                external?.disconnect();
                level.disconnect();
                stream?.getTracks().forEach(track => track.stop());
            }
        };
    }

    restart() {
        for (const { sound } of this.items.values()) if (sound?.element) sound.element.currentTime = 0;
    }

    update(engines: Engine[], delta: number, isRunning: boolean) {
        const used = new Set<string>();
        const done = new Set<PatchNode>();
        for (const engine of engines) {
            for (const node of engine.graph?.nodes.values() ?? []) {
                if (node.type !== 'audio') continue;
                const key = getAudioKey(node);
                used.add(key);
                const item = this.items.get(key) ?? this.load(key, node);
                const { element } = item.sound ?? {};
                if (element) {
                    element.volume = clamp(number(node, 'volume', 1));
                    if (isRunning && element.paused) element.play().catch(() => { /* Waits for a click */ });
                    else if (!isRunning && !element.paused) element.pause();
                }
                let meter = this.meters.get(node.id);
                if (!meter) this.meters.set(node.id, meter = createMeter());
                if (!done.has(node)) this.measure(item, meter, node, delta);
                done.add(node);
                for (const [port, value] of Object.entries(meter.values)) engine.data.setExternal(node.id, port, value);
                for (const port of AUDIO_IMAGES) if (engine.graph!.images.has(`${node.id}:${port}`)) engine.setMedia(`${node.id}:${port}`, drawAudio(meter, port));
            }
        }
        const now = performance.now();
        for (const [key, item] of this.items) {
            if (used.has(key)) item.unusedSince = 0;
            else {
                item.sound?.element?.pause();
                if (!item.unusedSince) item.unusedSince = now;
                else if (now - item.unusedSince > 5000) {
                    item.sound?.release();
                    this.items.delete(key);
                }
            }
        }
    }

    private measure({ sound, frequencies, samples }: AudioItem, meter: Meter, node: PatchNode, delta: number) {
        const { values, bands } = meter;
        meter.drawn.clear();
        if (sound) {
            sound.analyser.getByteFrequencyData(frequencies);
            sound.analyser.getFloatTimeDomainData(samples);
        }
        const rate = (this.context?.sampleRate ?? 48000) / FFT;
        const read = (from: number, to: number) => {
            const [a, b] = [Math.max(1, Math.floor(from / rate)), Math.max(2, Math.ceil(to / rate))];
            let sum = 0;
            for (let i = a; i < b; i++) sum += frequencies[i];
            return sum / (b - a) / 255;
        };

        // Automatic level: the loudest recent sound is 1
        let top = 0;
        for (const value of frequencies) top = Math.max(top, value / 255);
        meter.peak = Math.max(top, meter.peak * Math.exp(-delta / 8), 0.15);
        const gain = number(node, 'gain', 1) / (node.params?.auto === false ? 1 : meter.peak);
        // The same smoothing at any frame rate
        const keep = Math.pow(clamp(number(node, 'smoothing', 0.6), 0, 0.98), delta * 60);
        const follow = (name: string, target: number) => { values[name] = target + ((values[name] ?? 0) - target) * keep; };

        let energy = 0;
        for (const value of samples) energy += value * value;
        follow('level', clamp(Math.sqrt(energy / samples.length) * 3 * gain));
        const levels = { bass: 0, mid: 0, high: 0 };
        for (const name of ['bass', 'mid', 'high'] as const) follow(name, levels[name] = clamp(read(RANGES[name][0], RANGES[name][1]) * gain));

        const punch = read(30, 120) * gain;
        const isBeat = punch > 0.25 && punch > meter.average * 1.25;
        meter.average += (punch - meter.average) * (1 - Math.exp(-delta / 0.4));
        values.kick = isBeat ? 1 : (values.kick ?? 0) * Math.exp(-delta / 0.12);

        let [sum, weight] = [0, 0];
        for (let i = 1; i < frequencies.length; i++) {
            const amount = frequencies[i] ** 2;
            sum += amount * Math.log2(i * rate / 40);
            weight += amount;
        }
        follow('brightness', weight > 0 ? clamp(sum / weight / Math.log2(16000 / 40)) : 0);

        // Same space for each octave, 30 Hz - 16 kHz
        for (let i = 0; i < BANDS; i++) {
            const edge = (b: number) => 30 * (16000 / 30) ** (b / BANDS);
            bands[i] += (clamp(read(edge(i), edge(i + 1)) * gain) - bands[i]) * (1 - keep);
        }
        for (meter.clock = Math.min(meter.clock + delta, STORY.seconds); meter.clock >= 1 / STORY.rate; meter.clock -= 1 / STORY.rate) {
            meter.last = (meter.last + 1) % STORY_SIZE;
            meter.story.set(bands, meter.last * BANDS);
        }

        let loudest = 0;
        for (const value of samples) loudest = Math.max(loudest, Math.abs(value));
        meter.wave.set(samples);
        meter.wavePeak = Math.max(loudest, meter.wavePeak * Math.exp(-delta / 4), 0.02);
        meter.waveGain = number(node, 'gain', 1) / (node.params?.auto === false ? 1 : meter.wavePeak);
    }

    private load(key: string, node: PatchNode): AudioItem {
        const item: AudioItem = { sound: null, unusedSince: 0, frequencies: new Uint8Array(FFT / 2), samples: new Float32Array(FFT) };
        this.items.set(key, item);
        this.report(node.id, null);
        this.create(node).then(sound => {
            if (this.items.get(key) === item) item.sound = sound;
            else sound.release();
        }).catch(error => this.report(node.id, explain(error)));
        return item;
    }

    private async create(node: PatchNode): Promise<Sound> {
        const { context, output } = this.getContext();
        const analyser = new AnalyserNode(context, { fftSize: FFT, smoothingTimeConstant: 0, minDecibels: -85, maxDecibels: -15 });
        if (text(node, 'source', 'device') === 'file') {
            const { url, release } = await getUrl(node, 'audio.mp3');
            const element = Object.assign(new Audio(), { crossOrigin: 'anonymous', loop: true, src: url });
            await new Promise<void>((resolve, reject) => {
                element.addEventListener('canplay', () => resolve(), { once: true });
                element.addEventListener('error', () => reject(new Error('The audio cannot be read')), { once: true });
            });
            const source = context.createMediaElementSource(element);
            source.connect(analyser);
            source.connect(output);
            return { analyser, source, element, release: () => { element.pause(); source.disconnect(); element.removeAttribute('src'); release?.(); } };
        }
        const device = text(node, 'device');
        const stream = await navigator.mediaDevices.getUserMedia({
            audio: { ...(device && { deviceId: { exact: device } }), autoGainControl: false, noiseSuppression: false, echoCancellation: false }
        });
        const source = context.createMediaStreamSource(stream);
        source.connect(analyser);
        return { analyser, source, release: () => { source.disconnect(); stream.getTracks().forEach(track => track.stop()); } };
    }
}

// =============================================================================================
// MIDI
// =============================================================================================

interface Channel {
    note: number;
    velocity: number;
    pressed: Set<number>;
    pitch: number;
    pressure: number;
    program: number;
    controls: Map<number, number>;
}

const CLOCKS_PER_BEAT = 24;

export class MidiSource {
    private access: MIDIAccess | null = null;
    private request: Promise<void> | null = null;
    private channels = new Map<string, Channel>();
    private clocks: number[] = [];
    /** Tempo of the device chosen in the settings */
    clockInput = '';
    bpm = 0;
    /** Waits for the next control moved by the user */
    onLearn: ((message: { device: string; channel: number; control: number }) => void) | null = null;

    constructor(private report: Report) { }

    /** Asks for the permission the first time */
    async open(): Promise<MIDIInput[]> {
        this.request ??= (async () => {
            if (!navigator.requestMIDIAccess) throw new Error('MIDI is not available in this browser');
            this.access = await navigator.requestMIDIAccess();
            const listen = () => this.access!.inputs.forEach(input => { input.onmidimessage = e => this.read(input.id, e); });
            this.access.onstatechange = listen;
            listen();
        })();
        await this.request;
        return [...this.access!.inputs.values()];
    }

    private getChannel(key: string): Channel {
        let channel = this.channels.get(key);
        if (!channel) this.channels.set(key, channel = { note: 0, velocity: 0, pressed: new Set(), pitch: 0.5, pressure: 0, program: 0, controls: new Map() });
        return channel;
    }

    private read(input: string, { data, timeStamp }: MIDIMessageEvent) {
        if (!data?.length) return;
        const [status, a = 0, b = 0] = data;
        if (status >= 0xF8) {
            if (input === this.clockInput) this.readClock(status, timeStamp);
            return;
        }
        if (status < 0x80 || status >= 0xF0) return;
        const [type, number] = [status & 0xF0, (status & 0x0F) + 1];
        if (type === 0xB0 && this.onLearn) {
            this.onLearn({ device: input, channel: number, control: a });
            this.onLearn = null;
        }
        for (const key of [`${input}|${number}`, `${input}|0`, `|${number}`, '|0']) {
            const channel = this.getChannel(key);
            if (type === 0x90 && b > 0) {
                channel.pressed.add(a);
                Object.assign(channel, { note: a / 127, velocity: b / 127 });
            } else if (type === 0x80 || type === 0x90) channel.pressed.delete(a);
            else if (type === 0xB0) channel.controls.set(a, b / 127);
            else if (type === 0xE0) channel.pitch = (a + b * 128) / 16383;
            else if (type === 0xD0) channel.pressure = a / 127;
            else if (type === 0xA0) channel.pressure = b / 127;
            else if (type === 0xC0) channel.program = a / 127;
        }
    }

    private readClock(status: number, time: number) {
        if (status === 0xFA || status === 0xFB) this.clocks = [];
        if (status !== 0xF8) return;
        if (this.clocks.length && time - this.clocks.at(-1)! > 500) this.clocks = [];
        this.clocks.push(time);
        if (this.clocks.length > CLOCKS_PER_BEAT * 2 + 1) this.clocks.shift();
        const beats = (this.clocks.length - 1) / CLOCKS_PER_BEAT;
        if (beats >= 0.5) this.bpm = Math.round(60000 * beats / (time - this.clocks[0]) * 10) / 10;
    }

    update(engines: Engine[]) {
        for (const engine of engines) {
            for (const node of engine.graph?.nodes.values() ?? []) {
                if (node.type !== 'midi') continue;
                if (!this.request) this.open().catch(error => this.report(node.id, explain(error)));
                const channel = this.getChannel(`${text(node, 'device')}|${number(node, 'channel', 0)}`);
                const message = text(node, 'message', 'control');
                const value = message === 'control' ? channel.controls.get(number(node, 'number', 1)) ?? 0
                    : channel[message as 'note' | 'velocity' | 'pitch' | 'pressure' | 'program'] ?? 0;
                const [min, max] = [number(node, 'min', 0), number(node, 'max', 1)];
                engine.data.setExternal(node.id, 'value', min + (max - min) * value);
                engine.data.setExternal(node.id, 'gate', channel.pressed.size > 0 ? 1 : 0);
            }
        }
    }
}

// =============================================================================================
// MOUSE
// =============================================================================================

export class MouseSource {
    private values = { x: 0.5, y: 0.5, pressed: 0 };

    constructor(element: HTMLElement) {
        const read = (event: PointerEvent) => {
            const box = element.getBoundingClientRect();
            this.values.x = clamp((event.clientX - box.left) / box.width);
            this.values.y = clamp((event.clientY - box.top) / box.height);
        };
        element.addEventListener('pointermove', read);
        element.addEventListener('pointerdown', event => { read(event); this.values.pressed = 1; });
        window.addEventListener('pointerup', () => { this.values.pressed = 0; });
    }

    update(engines: Engine[]) {
        for (const engine of engines) {
            for (const node of engine.graph?.nodes.values() ?? []) {
                if (node.type === 'mouse') for (const [port, value] of Object.entries(this.values)) engine.data.setExternal(node.id, port, value);
            }
        }
    }
}
