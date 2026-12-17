/**
 * 纯前端 Web Audio API 圣诞八音盒合成器（零外部 MP3 依赖，遵循浏览器点击解锁策略）。
 * 演奏经典圣诞公共领域旋律：《We Wish You a Merry Christmas》+《Jingle Bells》。
 */

const NOTE_FREQ = {
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00,
    G3: 196.00, A3: 220.00, B3: 246.94,
};

// [旋律音, 伴奏低音, 拍数]
const MELODY = [
    // We Wish You a Merry Christmas
    ['D4', 'G3', 1], ['G4', 'G3', 1], ['G4', 'B3', 0.5], ['A4', 'C4', 0.5], ['G4', 'B3', 0.5], ['Fs5', null, 0.5],
    ['E4', 'C4', 1], ['E4', 'C4', 1], ['E4', 'A3', 1],
    ['A4', 'D4', 1], ['A4', 'D4', 0.5], ['B4', 'D4', 0.5], ['A4', 'C4', 0.5], ['G4', 'B3', 0.5],
    ['Fs5', 'D4', 1], ['D4', 'D4', 1], ['D4', 'G3', 1],
    ['B4', 'G3', 1], ['B4', 'G3', 0.5], ['C5', 'C4', 0.5], ['B4', 'G3', 0.5], ['A4', 'D4', 0.5],
    ['G4', 'G3', 1], ['E4', 'C4', 1], ['D4', 'D4', 0.5], ['D4', 'D4', 0.5],
    ['E4', 'C4', 1], ['A4', 'D4', 1], ['Fs5', 'D4', 1],
    ['G4', 'G3', 2.5], [null, null, 0.5],

    // Jingle Bells (Chorus)
    ['E5', 'C4', 1], ['E5', 'C4', 1], ['E5', 'G3', 2],
    ['E5', 'C4', 1], ['E5', 'C4', 1], ['E5', 'G3', 2],
    ['E5', 'C4', 1], ['G5', 'G3', 1], ['C5', 'C4', 1.5], ['D5', 'G3', 0.5],
    ['E5', 'C4', 3.5], [null, null, 0.5],
    ['F5', 'F4', 1], ['F5', 'F4', 1], ['F5', 'F4', 1.5], ['F5', 'F4', 0.5],
    ['F5', 'C4', 1], ['E5', 'C4', 1], ['E5', 'G3', 1], ['E5', 'G3', 0.5], ['E5', 'G3', 0.5],
    ['E5', 'D4', 1], ['D5', 'D4', 1], ['D5', 'G3', 1], ['E5', 'G3', 1],
    ['D5', 'D4', 2], ['G5', 'G3', 2],
];

const BEAT_SEC = 0.36;

let ctx = null;
let masterGain = null;
let delayNode = null;
let timerId = null;
let stepIndex = 0;
let playing = false;

function ensureAudioGraph() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.24;

    // 温和立体声延时模拟八音盒共鸣腔
    delayNode = ctx.createDelay(1.0);
    delayNode.delayTime.value = 0.26;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.32;

    delayNode.connect(feedback);
    feedback.connect(delayNode);
    delayNode.connect(wetGain);
    wetGain.connect(masterGain);

    masterGain.connect(ctx.destination);
}

function playCelestaNote(freq, startTime, duration, volume = 0.22) {
    if (!ctx || !freq) return;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const env = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);

    // 轻微二倍泛音营造清脆钢片琴质感
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.14;

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.exponentialRampToValueAtTime(volume, startTime + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + Math.max(duration * 1.4, 0.45));

    osc1.connect(env);
    osc2.connect(harmGain);
    harmGain.connect(env);

    env.connect(masterGain);
    env.connect(delayNode);

    osc1.start(startTime);
    osc2.start(startTime);
    const stopAt = startTime + Math.max(duration * 1.5, 0.5);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
}

function scheduleNext() {
    if (!playing || !ctx) return;

    const [melodyNote, bassNote, beats] = MELODY[stepIndex];
    const duration = beats * BEAT_SEC;
    const now = ctx.currentTime + 0.03;

    if (melodyNote && NOTE_FREQ[melodyNote]) {
        playCelestaNote(NOTE_FREQ[melodyNote], now, duration, 0.24);
    }
    if (bassNote && NOTE_FREQ[bassNote]) {
        playCelestaNote(NOTE_FREQ[bassNote], now, duration * 1.2, 0.11);
    }

    stepIndex = (stepIndex + 1) % MELODY.length;
    timerId = setTimeout(scheduleNext, duration * 1000);
}

export async function toggleMusic() {
    ensureAudioGraph();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
        await ctx.resume();
    }

    if (playing) {
        stopMusic();
        return false;
    }

    playing = true;
    scheduleNext();
    return true;
}

export function stopMusic() {
    playing = false;
    if (timerId) {
        clearTimeout(timerId);
        timerId = null;
    }
}

export function isMusicPlaying() {
    return playing;
}
