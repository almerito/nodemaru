import { recordingManager } from './recording_manager.js';

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Setup the Hydra Canvas Layer (overlay, preview, play, record)
 */
export function setupHydraLayer() {
    // DOM Elements
    const hydraLayer = document.getElementById('hydra-layer');
    const hydraCanvas = document.getElementById('hydra-canvas');
    const recordingIndicator = document.getElementById('hydra-recording-indicator');
    const recTimer = document.getElementById('hydra-rec-timer');

    // State
    let currentMode = null; // 'preview' | 'play' | 'record'
    let recordingInterval = null;
    let countdownOverlay = null;
    let session = 0; // Changes on open and close: tells pending async steps to give up

    async function openHydraLayer(mode) {
        if (currentMode) closeHydraLayer();

        const id = ++session;
        const isClosed = () => id !== session;
        const manager = window.hydraManager;
        currentMode = mode;

        // Reset position and size left by dragging and resizing the preview
        ['top', 'left', 'right', 'bottom', 'width', 'height'].forEach(prop => hydraLayer.style.removeProperty(prop));
        hydraLayer.classList.toggle('hydra-preview', mode === 'preview');
        hydraLayer.classList.toggle('hydra-fullscreen', mode !== 'preview');
        hydraLayer.style.display = 'block';

        const [width, height] = mode === 'preview' ? [400, 300] : [window.innerWidth, window.innerHeight];
        hydraCanvas.width = width;
        hydraCanvas.height = height;

        await manager.initExecution(hydraCanvas);
        if (isClosed()) return;

        manager.resize(width, height);
        manager.resetTime();
        manager.startLoop();

        if (mode === 'record') {
            await record(isClosed);
        } else {
            window.sceneManager.startPlayback();
        }
    }

    /**
     * Play muted behind a countdown, then restart everything from 0 together with the recording
     */
    async function record(isClosed) {
        window._muteAudioOnStart = true;
        window.sceneManager.startPlayback({ hold: true }); // Scene timers start with the recording

        countdownOverlay = document.createElement('div');
        countdownOverlay.style.cssText = `position: fixed; inset: 0; background: black; color: white; display: flex;
            justify-content: center; align-items: center; font: 15rem monospace; z-index: 99999; pointer-events: none;`;
        document.body.appendChild(countdownOverlay);

        countdownOverlay.textContent = '3';
        await wait(1000);
        if (isClosed()) return;

        // Get the recorder ready during the countdown
        countdownOverlay.textContent = '2';
        const [isReady] = await Promise.all([recordingManager.prepare(hydraCanvas), wait(1000)]);
        if (isClosed()) return recordingManager.cancel();

        countdownOverlay.textContent = '1';
        await wait(1000);
        if (isClosed()) return recordingManager.cancel();

        // Sync point
        window._muteAudioOnStart = false;
        Object.values(window._audioAnalyzers).forEach(({ audio }) => {
            if (!audio) return;
            audio.currentTime = 0;
            audio.volume = 1;
        });
        window.hydraManager.resetTime();
        window.sceneManager.releaseHold();
        removeCountdown();

        if (!isReady) return; // The reason was already shown
        recordingManager.start();

        recTimer.textContent = '00:00';
        recordingIndicator.style.display = 'flex';
        recordingInterval = setInterval(() => {
            const seconds = Math.floor(recordingManager.elapsedMs / 1000);
            const pad = (n) => String(n).padStart(2, '0');
            recTimer.textContent = `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
        }, 250);
    }

    function removeCountdown() {
        countdownOverlay?.remove();
        countdownOverlay = null;
    }

    function closeHydraLayer() {
        if (!currentMode) return;
        session++;
        currentMode = null;

        // Stop recording first (saves the file)
        recordingManager.stop();
        clearInterval(recordingInterval);
        recordingInterval = null;
        recordingIndicator.style.display = 'none';
        removeCountdown();
        window._muteAudioOnStart = false;

        hydraLayer.style.display = 'none';
        window.sceneManager.stopPlayback();
        window._stopAllAudioAnalyzers();
        window.hydraManager.stop();
    }
    window.closeHydraLayer = closeHydraLayer; // Used by the load modal

    // Buttons: open, or close if already open in the same mode
    const toggle = (mode) => {
        if (currentMode === mode) return closeHydraLayer();
        openHydraLayer(mode).catch(err => {
            console.error('[HydraLayer] Failed to open:', err);
            window.toastr?.error('Cannot start the output: ' + err.message);
            closeHydraLayer();
        });
    };
    document.getElementById('btn-preview')?.addEventListener('click', () => toggle('preview'));
    document.getElementById('btn-play')?.addEventListener('click', () => toggle('play'));
    document.getElementById('btn-record')?.addEventListener('click', () => toggle('record'));
    document.getElementById('btn-close-hydra')?.addEventListener('click', closeHydraLayer);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeHydraLayer();
    });

    // Resize handler for fullscreen modes
    window.addEventListener('resize', () => {
        if (currentMode && currentMode !== 'preview') {
            window.hydraManager.resize(window.innerWidth, window.innerHeight);
        }
    });

    // Drag functionality for preview mode
    let dragOffset = null;

    hydraLayer.addEventListener('mousedown', (e) => {
        if (currentMode !== 'preview' || e.target.closest('.hydra-close-btn')) return;
        const rect = hydraLayer.getBoundingClientRect();
        if (e.clientX > rect.right - 30 && e.clientY > rect.bottom - 30) return; // Resize corner
        dragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
        if (!dragOffset) return;
        hydraLayer.style.right = 'auto';
        hydraLayer.style.bottom = 'auto';
        hydraLayer.style.left = (e.clientX - dragOffset.x) + 'px';
        hydraLayer.style.top = (e.clientY - dragOffset.y) + 'px';
    });

    document.addEventListener('mouseup', () => {
        dragOffset = null;
    });
}
