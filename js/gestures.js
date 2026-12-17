/**
 * 懒加载 MediaPipe 手势识别：仅在用户点击「开启摄像头手势」时才按需加载，
 * 避免国内网络 / 车载浏览器冷启动阻塞；加载失败或无摄像头时自动保持触控/鼠标模式。
 */
import { CONFIG, STATE } from './config.js';

const MODULE_URLS = [
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/+esm',
    'https://fastly.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/+esm',
    'https://unpkg.com/@mediapipe/tasks-vision@0.10.3/+esm',
];

const WASM_BASES = [
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm',
    'https://fastly.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm',
];

const MODEL_PATH =
    'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const MODE_LABEL = {
    TREE: '握拳 · 聚成树',
    SCATTER: '张开 · 星云',
    FOCUS: '捏合 · 放大照片',
};

let handLandmarker = null;
let videoEl = null;
let mediaStream = null;
let rafId = 0;
let lastVideoTime = -1;
let consecutiveErrors = 0;

function withTimeout(promise, ms, label) {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timeout`)), ms)),
    ]);
}

async function loadVisionModule() {
    let lastErr = null;
    for (const url of MODULE_URLS) {
        try {
            return await withTimeout(import(url), 6500, 'MediaPipe JS');
        } catch (err) {
            lastErr = err;
        }
    }
    throw lastErr || new Error('MediaPipe load failed');
}

async function createHandLandmarker(visionMod) {
    const { FilesetResolver, HandLandmarker } = visionMod;
    let lastErr = null;

    for (const wasmBase of WASM_BASES) {
        try {
            const vision = await withTimeout(FilesetResolver.forVisionTasks(wasmBase), 7000, 'MediaPipe WASM');
            return await withTimeout(
                HandLandmarker.createFromOptions(vision, {
                    baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' },
                    runningMode: 'VIDEO',
                    numHands: 1,
                }),
                9000,
                'HandLandmarker model'
            );
        } catch (err) {
            lastErr = err;
        }
    }
    throw lastErr || new Error('HandLandmarker init failed');
}

/**
 * 启动摄像头与手势识别。
 * @param {{onStatus?: (msg: string)=>void, onToast?: (msg: string)=>void, onPinchPhoto?: ()=>void, onModeGesture?: (mode: 'TREE'|'SCATTER')=>void}} callbacks
 */
export async function startGestures(callbacks = {}) {
    const { onStatus = () => {}, onToast = () => {}, onPinchPhoto = null, onModeGesture = null } = callbacks;
    const wrapper = document.getElementById('webcam-wrapper');
    videoEl = document.getElementById('webcam');

    if (!navigator.mediaDevices?.getUserMedia) {
        onToast('当前浏览器不支持摄像头，已保持触控/鼠标模式');
        return false;
    }

    onStatus('正在请求摄像头权限…');

    try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
        });
    } catch {
        onToast('未获取到摄像头权限，可继续使用触控或鼠标操作');
        return false;
    }

    if (wrapper) wrapper.hidden = false;
    videoEl.srcObject = mediaStream;
    STATE.cameraActive = true;
    onStatus('正在加载手势识别模型…');

    try {
        if (!handLandmarker) {
            const mod = await loadVisionModule();
            handLandmarker = await createHandLandmarker(mod);
        }
    } catch {
        stopGestures();
        onToast('手势识别模型加载超时（网络受限），已切换回触控/鼠标模式');
        return false;
    }

    const startLoop = () => {
        if (!STATE.cameraActive) return;
        onStatus('摄像头就绪 · 伸出手掌试试');
        predictLoop(onStatus, onPinchPhoto, onModeGesture);
    };

    if (videoEl.readyState >= 2) {
        startLoop();
    } else {
        videoEl.addEventListener('loadeddata', startLoop, { once: true });
    }
    return true;
}

export function stopGestures() {
    STATE.cameraActive = false;
    STATE.hand.detected = false;
    if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
    }
    if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
        mediaStream = null;
    }
    if (videoEl) videoEl.srcObject = null;
    const wrapper = document.getElementById('webcam-wrapper');
    if (wrapper) wrapper.hidden = true;
}

function predictLoop(onStatus, onPinchPhoto, onModeGesture) {
    if (!STATE.cameraActive) return;
    rafId = requestAnimationFrame(() => predictLoop(onStatus, onPinchPhoto, onModeGesture));

    if (!handLandmarker || !videoEl || videoEl.currentTime === lastVideoTime) return;
    lastVideoTime = videoEl.currentTime;

    try {
        const result = handLandmarker.detectForVideo(videoEl, performance.now());
        processGestures(result, onStatus, onPinchPhoto, onModeGesture);
        consecutiveErrors = 0;
    } catch {
        if (++consecutiveErrors === 30) {
            onStatus('手势识别异常 · 鼠标仍可操作');
        }
    }
}

function processGestures(result, onStatus, onPinchPhoto, onModeGesture) {
    if (!result.landmarks?.length) {
        STATE.hand.detected = false;
        onStatus('未检测到手势 · 请将手置于画面中');
        return;
    }

    const lm = result.landmarks[0];
    const wrist = lm[0];
    const middleMCP = lm[9];

    const handSize = Math.hypot(middleMCP.x - wrist.x, middleMCP.y - wrist.y);
    if (handSize < CONFIG.gestures.minHandSize) {
        STATE.hand.detected = false;
        return;
    }

    STATE.hand.detected = true;
    STATE.hand.x = -(middleMCP.x - 0.5) * 2;
    STATE.hand.y = (middleMCP.y - 0.5) * 2;

    const tips = [lm[8], lm[12], lm[16], lm[20]];
    const avgTipDist =
        tips.reduce((sum, t) => sum + Math.hypot(t.x - wrist.x, t.y - wrist.y), 0) / tips.length;

    const extensionRatio = avgTipDist / handSize;
    const pinchRatio = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / handSize;

    const g = CONFIG.gestures;
    if (extensionRatio < g.fistExtensionRatio) {
        if (onModeGesture) onModeGesture('TREE');
        else STATE.mode = 'TREE';
        onStatus(MODE_LABEL.TREE);
        return;
    } else if (pinchRatio < g.pinchRatio) {
        if (!STATE.photoLightboxOpen) {
            onPinchPhoto?.();
        }
        onStatus(MODE_LABEL.FOCUS);
        return;
    } else if (extensionRatio > g.openExtensionRatio) {
        if (onModeGesture) onModeGesture('SCATTER');
        else STATE.mode = 'SCATTER';
        onStatus(MODE_LABEL.SCATTER);
        return;
    }

    onStatus(STATE.photoLightboxOpen ? MODE_LABEL.FOCUS : (MODE_LABEL[STATE.mode] || STATE.mode));
}
