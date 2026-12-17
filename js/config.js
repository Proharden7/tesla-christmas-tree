/**
 * 全局配置、V3 真实物理 PBR 双主题配色与自适应档位。
 */

export const THEMES = {
    gold: {
        id: 'gold',
        label: '黑金星空',
        bg: 0x050609,
        fog: 0x050609,
        bodyBg: '#050609',
        foliageColors: [0x0b2916, 0x103820, 0x082011, 0x174427],
        baubleColors: [0xa6121f, 0xd4a448, 0xc41a29, 0xe8c772, 0xb87b38, 0xe5dccb],
        accentColor: 0xf2ca6b,
        giftPalette: [
            { box: 0x9e1522, ribbon: 0xe6c36e }, // 丝绒正红 + 香槟金
            { box: 0xc99c42, ribbon: 0x9e1522 }, // 香槟金 + 丝绒红
            { box: 0xdfd6c5, ribbon: 0xa61826 }, // 象牙白 + 节日红
            { box: 0x173b26, ribbon: 0xe6c36e }, // 墨松绿 + 香槟金
            { box: 0x7a121c, ribbon: 0xf0d998 }, // 勃艮第酒红 + 暖金
            { box: 0xb38246, ribbon: 0xf4ead5 }, // 暖古铜金 + 奶油白
        ],
        starColor: 0xffd269,
        starEmissive: 0xff9d2e,
        fairyColors: [0xffe094, 0xffbe6b, 0xfff3d6],
        ribbonColor: 0xd9ad57,
        railColor: 0xb89352,
        sleeperColor: 0x3b2618,
        trainPrimary: 0x9e1522,
        trainSecondary: 0x193c28,
        trainTrim: 0xe2be6c,
        snowColor: 0xfaf3e6,
        bloomStrength: 0.48,
        bloomRadius: 0.38,
        bloomThreshold: 0.82,
    },
    ice: {
        id: 'ice',
        label: '冰蓝星轨',
        bg: 0x05070e,
        fog: 0x05070e,
        bodyBg: '#05070e',
        foliageColors: [0x466687, 0x5c7fa3, 0x7396bd, 0x527096],
        baubleColors: [0xe6eef8, 0x99c2eb, 0xf2eef7, 0xcab8de, 0xe0b6c8, 0xb2d1f2],
        accentColor: 0xe4dcff,
        giftPalette: [
            { box: 0xcbd7e8, ribbon: 0x7a9cc4 }, // 霜银灰蓝 + 深冰蓝
            { box: 0x6c8db5, ribbon: 0xf0ecf5 }, // 雾蓝 + 珍珠白
            { box: 0xe6e2ec, ribbon: 0xb58ea6 }, // 珍珠白 + 柔玫瑰金
            { box: 0xb695a8, ribbon: 0xf4efe8 }, // 烟熏玫瑰 + 奶油银
            { box: 0x3f5878, ribbon: 0xdce4f2 }, // 午夜 slate 蓝 + 银白
            { box: 0xc2b8d6, ribbon: 0xf7f2ea }, // 淡丁香紫 + 香槟银
        ],
        starColor: 0xf4f0ff,
        starEmissive: 0xcabaff,
        fairyColors: [0xe6eeff, 0xbfd9ff, 0xf2dcf7],
        ribbonColor: 0xc7d6f2,
        railColor: 0xa6bad9,
        sleeperColor: 0x263142,
        trainPrimary: 0x5c7ea6,
        trainSecondary: 0xcbd5e6,
        trainTrim: 0xe8dff5,
        snowColor: 0xe8f1ff,
        bloomStrength: 0.50,
        bloomRadius: 0.40,
        bloomThreshold: 0.80,
    },
};

export const DEFAULT_GIFTS = [
    {
        id: 'gift-1',
        title: '圣诞夜的第一份惊喜',
        message: '愿所有星光与好运都如约而至，愿你今夜快乐，不止今夜。',
    },
    {
        id: 'gift-2',
        title: '给副驾的专属浪漫',
        message: '车窗外是冬夜寒风，车内是为你点亮的整片星空与圣诞树。',
    },
    {
        id: 'gift-3',
        title: 'Bug 清零祈福盒',
        message: '愿新的一年代码一次编译通过，线上零告警，需求不改稿，薪资节节高！',
    },
    {
        id: 'gift-4',
        title: '平安喜乐盲盒',
        message: '把烦恼都散成宇宙星尘，把所有温柔与平安都留给身边最爱的人。',
    },
    {
        id: 'gift-5',
        title: '冬日热红酒约定',
        message: '下一站去哪里都可以，只要有音乐、暖气和身边的你。Merry Christmas!',
    },
    {
        id: 'gift-6',
        title: '隐藏款：万事顺遂',
        message: '你拆开了一颗圣诞彩蛋！2027 年所有的愿望都会像星轨一样发光。',
    },
];

export const CONFIG = {
    quality: {
        high: {
            ornamentCount: 540,
            needleCount: 480,
            accentCount: 120,
            baseGiftCount: 28,
            canopyGiftCount: 44,
            fairyLightCount: 780,
            dustCount: 900,
            snowCount: 560,
            pixelRatio: 2,
        },
        medium: {
            ornamentCount: 380,
            needleCount: 340,
            accentCount: 85,
            baseGiftCount: 22,
            canopyGiftCount: 32,
            fairyLightCount: 520,
            dustCount: 550,
            snowCount: 360,
            pixelRatio: 1.5,
        },
        low: {
            ornamentCount: 240,
            needleCount: 220,
            accentCount: 60,
            baseGiftCount: 16,
            canopyGiftCount: 24,
            fairyLightCount: 340,
            dustCount: 350,
            snowCount: 220,
            pixelRatio: 1.15,
        },
    },

    particles: {
        treeHeight: 24,
        treeRadius: 8.4,
    },

    render: {
        pixelRatio: 2,
    },

    camera: {
        z: 50,
        minDistance: 16,
        maxDistance: 118,
    },

    photos: {
        initialCount: 22,
        maxCount: 60,
        loops: 3.6,
    },

    gestures: {
        fistExtensionRatio: 1.5,
        openExtensionRatio: 1.7,
        pinchRatio: 0.35,
        minHandSize: 0.02,
    },
};

export const STATE = {
    theme: 'gold',
    themeMix: 0,
    mode: 'TREE',               // 'TREE' | 'SCATTER' | 'FOCUS'
    morph: 0,                   // 0 = TREE, 1 = SCATTER
    lightUp: 1,                 // 0..1
    focusTarget: null,
    focusIndex: -1,
    hand: { detected: false, x: 0, y: 0 },
    rotation: { x: 0, y: 0 },
    rotationSpeed: 0.22,
    userControllingCamera: false,
    cameraActive: false,
    musicPlaying: false,
    uiHidden: false,
};

export function resolveInitialTheme() {
    const param = new URLSearchParams(location.search).get('style');
    if (param === 'ice' || param === 'gold') {
        STATE.theme = param;
        STATE.themeMix = param === 'ice' ? 1 : 0;
    }
    return STATE.theme;
}

export function applyQuality() {
    const forced = new URLSearchParams(location.search).get('quality');
    const valid = forced !== null && Object.prototype.hasOwnProperty.call(CONFIG.quality, forced);
    const tier = valid ? forced : detectTier();

    const preset = CONFIG.quality[tier];
    Object.assign(CONFIG.particles, preset);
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
