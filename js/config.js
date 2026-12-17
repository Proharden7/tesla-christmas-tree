/**
 * 全局配置、双主题配色与运行时状态。
 */

export const THEMES = {
    gold: {
        id: 'gold',
        label: '黑金星空',
        bg: 0x05070d,
        fog: 0x05070d,
        bodyBg: 'radial-gradient(circle at 50% 42%, #18130a 0%, #090b12 52%, #040508 100%)',
        primary: 0xffd966,
        secondary: 0xff9e44,
        accent: 0xc41e3a,
        emerald: 0x0c4a2a,
        starColor: 0xffe484,
        starEmissive: 0xffaa22,
        ribbonColor: 0xffd275,
        ringOuter: 0xffd56b,
        ringInner: 0xd9383a,
        snowColor: 0xfff5dc,
        particleA: [1.0, 0.86, 0.42],   // 香槟金
        particleB: [1.0, 0.62, 0.24],   // 暖琥珀
        particleC: [1.0, 0.96, 0.84],   // 星光白金
        bloomStrength: 0.56,
        bloomThreshold: 0.68,
    },
    ice: {
        id: 'ice',
        label: '冰蓝星轨',
        bg: 0x030916,
        fog: 0x030916,
        bodyBg: 'radial-gradient(circle at 50% 42%, #0c2342 0%, #061124 52%, #02060e 100%)',
        primary: 0x7fd4ff,
        secondary: 0xc8eeff,
        accent: 0x3b82f6,
        emerald: 0x164e63,
        starColor: 0xe2f5ff,
        starEmissive: 0x56b9ff,
        ribbonColor: 0x8fe0ff,
        ringOuter: 0x7ed4ff,
        ringInner: 0xcceeff,
        snowColor: 0xdff5ff,
        particleA: [0.46, 0.82, 1.0],   // 冰晶蓝
        particleB: [0.24, 0.54, 0.98],  // 深空星轨蓝
        particleC: [0.92, 0.97, 1.0],   // 极光银白
        bloomStrength: 0.62,
        bloomThreshold: 0.64,
    },
};

export const DEFAULT_GIFTS = [
    {
        id: 'gift-1',
        title: '圣诞夜的第一份惊喜',
        message: '愿所有星光与好运都如约而至，愿你今夜快乐，不止今夜。',
        boxColor: 0xb91c1c,
        ribbonColor: 0xffd76a,
    },
    {
        id: 'gift-2',
        title: '给副驾的专属浪漫',
        message: '车窗外是冬夜寒风，车内是为你点亮的整片星空与圣诞树。',
        boxColor: 0x0f5132,
        ribbonColor: 0xffd76a,
    },
    {
        id: 'gift-3',
        title: 'Bug 清零祈福盒',
        message: '愿新的一年代码一次编译通过，线上零告警，需求不改稿，薪资节节高！',
        boxColor: 0xd4af37,
        ribbonColor: 0xb91c1c,
    },
    {
        id: 'gift-4',
        title: '平安喜乐盲盒',
        message: '把烦恼都散成宇宙星尘，把所有温柔与平安都留给身边最爱的人。',
        boxColor: 0x1d4ed8,
        ribbonColor: 0xe2f1ff,
    },
    {
        id: 'gift-5',
        title: '冬日热红酒约定',
        message: '下一站去哪里都可以，只要有音乐、暖气和身边的你。Merry Christmas!',
        boxColor: 0x7f1d1d,
        ribbonColor: 0xfde68a,
    },
    {
        id: 'gift-6',
        title: '隐藏款：万事顺遂',
        message: '你拆开了一颗圣诞彩蛋！2027 年所有的愿望都会像星轨一样发光。',
        boxColor: 0x334155,
        ribbonColor: 0x7dd3fc,
    },
];

export const CONFIG = {
    quality: {
        high: {
            ornamentCount: 680,
            starlightCount: 4200,
            dustCount: 1600,
            snowCount: 900,
            pixelRatio: 2,
        },
        medium: {
            ornamentCount: 420,
            starlightCount: 2400,
            dustCount: 900,
            snowCount: 550,
            pixelRatio: 1.5,
        },
        low: {
            ornamentCount: 240,
            starlightCount: 1300,
            dustCount: 500,
            snowCount: 320,
            pixelRatio: 1.15,
        },
    },

    particles: {
        treeHeight: 24,
        treeRadius: 8.6,
    },

    render: {
        pixelRatio: 2,
    },

    camera: {
        z: 52,
        minDistance: 16,
        maxDistance: 115,
    },

    photos: {
        maxCount: 60,
        loops: 3.2,
    },

    gestures: {
        fistExtensionRatio: 1.5,
        openExtensionRatio: 1.7,
        pinchRatio: 0.35,
        minHandSize: 0.02,
    },
};

export const STATE = {
    theme: 'gold',              // 'gold' | 'ice'
    themeMix: 0,                // 0 = gold, 1 = ice (用于平滑插值)
    mode: 'TREE',               // 'TREE' | 'SCATTER' | 'FOCUS'
    morph: 0,                   // 0 = TREE, 1 = SCATTER
    lightUp: 1,                 // 0..1 开场点亮进度
    focusTarget: null,
    focusIndex: -1,
    hand: { detected: false, x: 0, y: 0 },
    rotation: { x: 0, y: 0 },
    rotationSpeed: 0.28,
    userControllingCamera: false,
    cameraActive: false,
    musicPlaying: false,
    uiHidden: false,
};

/**
 * 解析初始主题（支持 ?style=gold|ice）。
 */
export function resolveInitialTheme() {
    const param = new URLSearchParams(location.search).get('style');
    if (param === 'ice' || param === 'gold') {
        STATE.theme = param;
        STATE.themeMix = param === 'ice' ? 1 : 0;
    }
    return STATE.theme;
}

/**
 * 检测设备档位：支持 ?quality=high|medium|low 强制覆盖，
 * 并自动识别 Intel 车机 / 低核数 / 软件渲染 / 移动端进行平滑降档。
 */
export function applyQuality() {
    const forced = new URLSearchParams(location.search).get('quality');
    const valid = forced !== null && Object.prototype.hasOwnProperty.call(CONFIG.quality, forced);
    const tier = valid ? forced : detectTier();

    const preset = CONFIG.quality[tier];
    Object.assign(CONFIG.particles, {
        ornamentCount: preset.ornamentCount,
        starlightCount: preset.starlightCount,
        dustCount: preset.dustCount,
        snowCount: preset.snowCount,
    });
    CONFIG.render.pixelRatio = preset.pixelRatio;
    CONFIG.activeQuality = tier;

    return tier;
}

function detectTier() {
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    const cores = navigator.hardwareConcurrency || 4;
    const narrow = Math.min(window.innerWidth, window.innerHeight) < 520;
    const ua = navigator.userAgent || '';
    const isIntelMacOrTeslaAtom = /Intel|Atom/i.test(ua);

    if ((isTouch && (narrow || cores <= 4)) || cores <= 2) return 'low';
    if (isTouch || cores <= 4 || isIntelMacOrTeslaAtom) return 'medium';
    return 'high';
}
