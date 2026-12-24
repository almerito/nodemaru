/** Records the stage in a video file */
import fixWebmDuration from 'fix-webm-duration';
import type { AudioSources } from './sources';
import { toast } from './dom';
import { preferences } from './preferences';

export const FORMATS: Record<string, { label: string; mime: string; extension: string }> = {
    'webm': { label: 'WebM (VP9), recommended', mime: 'video/webm;codecs=vp9', extension: 'webm' },
    'webm-vp8': { label: 'WebM (VP8), old browsers', mime: 'video/webm;codecs=vp8', extension: 'webm' },
    'mp4-h264': { label: 'MP4 (H.264), most compatible', mime: 'video/mp4;codecs=avc1.640033', extension: 'mp4' },
    'mp4-h265': { label: 'MP4 (H.265), smaller files', mime: 'video/mp4;codecs=hvc1', extension: 'mp4' }
};

export class Recorder {
    private recorder: MediaRecorder | null = null;
    private started = 0;
    private isStarting = false;

    constructor(private canvas: HTMLCanvasElement, private audio: AudioSources) { }

    get isRecording() { return this.recorder !== null; }
    get seconds() { return this.recorder ? (performance.now() - this.started) / 1000 : 0; }

    /** @param onStart - Everything is ready: go to the first frame */
    async start(name: string, onStart: () => void): Promise<boolean> {
        if (this.recorder || this.isStarting) return false;
        this.isStarting = true;
        let release = () => { };
        try {
            const isSupported = (id: string) => FORMATS[id] && MediaRecorder.isTypeSupported(FORMATS[id].mime);
            const id = [preferences.format, ...Object.keys(FORMATS)].find(isSupported);
            if (!id) throw new Error('This browser cannot record videos');
            if (id !== preferences.format) toast(`Format not available here: ${FORMATS[id].label} is used`, 'warning');
            const { mime, extension } = FORMATS[id];

            const stream = this.canvas.captureStream(preferences.fps);
            if (preferences.audio !== 'none') {
                try {
                    const sound = await this.audio.capture({
                        isInternal: preferences.audio !== 'external', gain: preferences.audioGain / 100,
                        device: preferences.audio === 'internal' ? null : preferences.audioDevice
                    });
                    stream.addTrack(sound.track);
                    release = sound.release;
                } catch {
                    toast('Audio device not available: the video has no sound', 'warning');
                }
            }

            const chunks: Blob[] = [];
            const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: preferences.quality * 1e6, audioBitsPerSecond: 256000 });
            recorder.ondataavailable = ({ data }) => { if (data.size > 0) chunks.push(data); };
            recorder.onerror = () => { toast('The recording has been stopped by an error', 'error'); this.stop(); };
            recorder.onstop = () => {
                const duration = performance.now() - this.started;
                this.recorder = null;
                stream.getTracks().forEach(track => track.stop());
                release();
                void this.save(new Blob(chunks, { type: mime.split(';')[0] }), extension, duration, name);
            };
            onStart();
            recorder.start(1000);
            this.recorder = recorder;
            this.started = performance.now();
            return true;
        } catch (error) {
            release();
            toast(`Recording not possible: ${(error as Error).message}`, 'error');
            return false;
        } finally {
            this.isStarting = false;
        }
    }

    stop() {
        if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
    }

    private async save(blob: Blob, extension: string, duration: number, name: string) {
        if (blob.size === 0) return toast('Nothing has been recorded', 'warning');
        // Browsers write WebM files without their duration
        const file = extension === 'webm' ? await fixWebmDuration(blob, duration, { logger: false }) : blob;
        const date = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
        download(file, `${name.replace(/[^\w-]+/g, '_') || 'nodemaru'}_${date}.${extension}`);
        toast(`Video saved (${(file.size / 1048576).toFixed(1)} MB)`, 'success');
    }
}

export function download(content: Blob, name: string) {
    const url = URL.createObjectURL(content);
    const link = Object.assign(document.createElement('a'), { href: url, download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}
