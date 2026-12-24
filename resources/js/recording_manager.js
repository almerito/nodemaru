/**
 * RecordingManager.js
 * Handles video recording of the Hydra canvas with audio mixing
 */

import fixWebmDuration from 'fix-webm-duration';

const FORMATS = {
    'webm': { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    'webm-vp8': { mime: 'video/webm;codecs=vp8', ext: 'webm' },
    'mp4-h264': { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    'mp4-h265': { mime: 'video/mp4;codecs=hvc1', ext: 'mp4' }
};
const FALLBACK_FORMATS = [FORMATS['webm'], FORMATS['webm-vp8'], { mime: 'video/webm', ext: 'webm' }];

export class RecordingManager {
    constructor() {
        this.reset();
    }

    reset() {
        this.recorder = null;
        this.stream = null;
        this.format = null;
        this.startTime = null; // null until start()
        this.audioContext = null;
        this.audioCleanup = []; // Functions undoing the audio connections
        this.preparing = null; // Token of the preparation in progress
    }

    get isRecording() {
        return this.startTime !== null;
    }

    /** Recorded time so far */
    get elapsedMs() {
        return this.isRecording ? Date.now() - this.startTime : 0;
    }

    /** Requested format, or the first one supported by the browser */
    getFormat(name) {
        const isSupported = (format) => MediaRecorder.isTypeSupported(format.mime);
        const requested = FORMATS[name] || FORMATS.webm;
        if (isSupported(requested)) return requested;

        const fallback = FALLBACK_FORMATS.find(isSupported);
        if (!fallback) throw new Error('Recording not supported in this browser');
        this.showToast(`Format not supported, using ${fallback.ext.toUpperCase()}`, 'warning');
        return fallback;
    }

    /**
     * Get everything ready (permissions, audio, encoder), so that start() is immediate
     * @returns {boolean} false if recording is not possible
     */
    async prepare(canvas) {
        this.cancel();
        const token = this.preparing = {};

        try {
            const settings = window.graph.recordingSettings;
            this.format = this.getFormat(settings.format);
            this.stream = canvas.captureStream(settings.fps || 60);

            if (settings.audioEnabled) {
                const track = await this.captureAudio(settings, () => this.preparing !== token);
                if (this.preparing !== token) return false; // Cancelled meanwhile
                if (track) this.stream.addTrack(track);
            }

            const options = { mimeType: this.format.mime };
            const quality = settings.qualityMbps || 50;
            if (quality < 100) options.videoBitsPerSecond = quality * 1000000; // 100 = lossless

            this.recorder = new MediaRecorder(this.stream, options);
            return true;
        } catch (err) {
            console.error('[RecordingManager] Error:', err);
            if (this.preparing === token) {
                this.showToast('Failed to start recording: ' + err.message, 'error');
                this.cancel();
            }
            return false;
        }
    }

    start() {
        const chunks = [];
        const { recorder, format } = this;
        if (!recorder) return;

        recorder.ondataavailable = ({ data }) => {
            if (data.size > 0) chunks.push(data);
        };
        recorder.onerror = ({ error }) => {
            this.showToast('Recording error: ' + (error?.message || 'unknown'), 'error');
        };
        recorder.start(1000); // 1 second chunks
        this.startTime = Date.now();
        recorder.onstop = () => this.save(chunks, format, this._lastDuration);
    }

    /** Stop and save the recording */
    stop() {
        if (this.isRecording) {
            this._lastDuration = this.elapsedMs;
            if (this.recorder.state !== 'inactive') this.recorder.stop();
        }
        this.cancel();
    }

    /** Release everything without saving */
    cancel() {
        this.audioCleanup.forEach(cleanup => cleanup());
        this.audioContext?.close().catch(() => { });
        this.stream?.getTracks().forEach(track => track.stop());
        this.reset();
    }

    /**
     * Mix the selected audio sources into a single track (only one track gets recorded)
     * @returns {MediaStreamTrack|null}
     */
    async captureAudio(settings, isCancelled) {
        const audioSource = settings.audioSource || 'internal';
        const useInternal = audioSource !== 'external';
        const useExternal = audioSource !== 'internal';

        const context = this.audioContext = new AudioContext();
        const destination = context.createMediaStreamDestination();
        const gain = context.createGain();
        gain.gain.value = (settings.audioGain ?? 100) / 100;
        gain.connect(destination);

        if (useInternal) {
            const connect = (entry) => this.connectInternal(entry, context, gain);
            Object.values(window._audioAnalyzers).forEach(connect);

            // Files started later, by the next scenes
            const onAdded = (e) => connect(e.detail);
            window.addEventListener('audio-source-added', onAdded);
            this.audioCleanup.push(() => window.removeEventListener('audio-source-added', onAdded));
        }

        if (useExternal) {
            if (!settings.audioDeviceId) {
                this.showToast('No external audio device selected in settings', 'warning');
            } else {
                try {
                    const mic = await navigator.mediaDevices.getUserMedia({
                        audio: {
                            deviceId: { exact: settings.audioDeviceId },
                            autoGainControl: false,
                            noiseSuppression: false,
                            echoCancellation: false
                        }
                    });
                    const release = () => mic.getTracks().forEach(track => track.stop());
                    if (isCancelled()) {
                        release();
                        return null;
                    }
                    this.audioCleanup.push(release);
                    context.createMediaStreamSource(mic).connect(gain);
                } catch (err) {
                    console.warn('[RecordingManager] External audio not available:', err);
                    this.showToast('Recording without external audio (device not available)', 'warning');
                    if (!useInternal) return null;
                }
            }
        }

        return destination.stream.getAudioTracks()[0];
    }

    /** Bring the audio of a playing file (which has its own context) into the mix */
    connectInternal(entry, context, gain) {
        if (!entry.audio || !entry.source || !entry.audioContext) return;
        try {
            const bridge = entry.audioContext.createMediaStreamDestination();
            entry.source.connect(bridge);
            context.createMediaStreamSource(bridge.stream).connect(gain);
            this.audioCleanup.push(() => {
                try { entry.source.disconnect(bridge); } catch (e) { /* already closed */ }
            });
        } catch (err) {
            console.warn('[RecordingManager] Could not connect internal audio:', err);
        }
    }

    async save(chunks, { mime, ext }, duration) {
        if (chunks.length === 0) {
            this.showToast('No recording data captured', 'warning');
            return;
        }

        let blob = new Blob(chunks, { type: mime.split(';')[0] });
        if (ext === 'webm') {
            // Browsers write WebM files without duration
            blob = await fixWebmDuration(blob, duration, { logger: false });
        }

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `nodemaru_recording_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000); // Let the download start

        this.showToast(`Recording complete (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`, 'success');
    }

    showToast(message, type = 'info') {
        window.toastr?.[type](message);
    }
}

// Export singleton
export const recordingManager = new RecordingManager();
