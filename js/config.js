/**
 * 全局配置、双主题配色与运行时状态（V2 柔光电影质感调优版）。
 */

export const THEMES = {
    gold: {
        id: 'gold',
        label: '黑金星空',
        bg: 0x070609,
        fog: 0x070609,
        bodyBg: 'radial-gradient(circle at 50% 42%, #190f11 0%, #09080d 55%, #040407 100%)',
        skyCenter: [0.056, 0.028, 0.030], // 深邃暖夜空微光（高对比度且不刺眼）
        skyEdge: [0.009, 0.008, 0.012],
        primary: 0xe6be6a,
        secondary: 0xd98648,
        accent: 0xa62632,
        emerald: 0x1d3d29,
        starColor: 0xffc694,
        starEmissive: 0xff6b45,          // 暖珊瑚金光晕，防白斑过曝
        haloCore: 0xff8d5c,
        haloOuter: 0xd96b43,
        ribbonColor: 0xf2c97d,
        ringOuter: 0xe0aa5e,
        ringInner: 0xc94848,
        snowColor: 0xf7e7ce,
        foliageA: [0.11, 0.22, 0.14],    // 暗松针墨绿
        foliageB: [0.22, 0.18, 0.10],    // 暖古铜暗金枝叶
        particleA: [0.96, 0.80, 0.44],   // 柔香槟金
        particleB: [0.92, 0.56, 0.30],   // 暖琥珀珊瑚
        particleC: [0.98, 0.91, 0.78],   // 柔象牙星光
        bloomStrength: 0.42,
        bloomRadius: 0.85,
        bloomThreshold: 0.48,
    },
    ice: {
        id: 'ice',
        label: '冰蓝星轨',
        bg: 0x050812,
        fog: 0x050812,
        bodyBg: 'radial-gradient(circle at 50% 42%, #0e182e 0%, #060b18 55%, #02040a 100%)',
        skyCenter: [0.034, 0.048, 0.092], // 深邃午夜靛蓝雾夜空
        skyEdge: [0.007, 0.010, 0.022],
        primary: 0xb5d6f5,
        secondary: 0xd8c8f2,             // 淡丁香紫银
        accent: 0xc792a8,                // 柔玫瑰香槟点缀
        emerald: 0x2c4a66,
        starColor: 0xede6ff,
        starEmissive: 0xb79eff,          // 梦幻淡紫银白光晕
        haloCore: 0xcab6ff,
        haloOuter: 0x8bb6e8,
        ribbonColor: 0xd4dcff,
        ringOuter: 0xaac8f0,
        ringInner: 0xd6b8de,
        snowColor: 0xe6efff,
        foliageA: [0.16, 0.25, 0.36],    // 雾凇银蓝枝叶
        foliageB: [0.28, 0.30, 0.42],    // 淡灰紫霜雪枝叶
        particleA: [0.76, 0.88, 0.99],   // 冰晶柔蓝
        particleB: [0.85, 0.76, 0.96],   // 淡薰衣草紫
        particleC: [0.97, 0.93, 0.96],   // 霜银玫瑰白
        bloomStrength: 0.46,
        bloomRadius: 0.88,
        bloomThreshold: 0.46,
    },
};

export const DEFAULT_GIFTS = [
    {
        id: 'gift-1',
        title: '圣诞夜的第一份惊喜',
        message: '愿所有星光与好运都如约而至，愿你今夜快乐，不止今夜。',
        boxColor: 0x8b1a24,     // 丝绒酒红
        ribbonColor: 0xe2c078,  // 香槟金丝带
        iceBoxColor: 0xb88b98,  // 冰蓝主题下柔玫瑰银
        iceRibbonColor: 0xf2ece4,
    },
    {
        id: 'gift-2',
        title: '给副驾的专属浪漫',
        message: '车窗外是冬夜寒风，车内是为你点亮的整片星空与圣诞树。',
        boxColor: 0xc49a4c,     // 暖香槟金
        ribbonColor: 0x991b26,
        iceBoxColor: 0x9cb3cc,  // 雾霜银蓝
        iceRibbonColor: 0xe6dcf5,
    },
    {
        id: 'gift-3',
        title: 'Bug 清零祈福盒',
        message: '愿新的一年代码一次编译通过，线上零告警，需求不改稿，薪资节节高！',
        boxColor: 0xd8cebc,     // 暖象牙奶油白
        ribbonColor: 0x991b26,
        iceBoxColor: 0xd8d5df,  // 珍珠霜白
        iceRibbonColor: 0x8ea7c9,
    },
    {
        id: 'gift-4',
        title: '平安喜乐盲盒',
        message: '把烦恼都散成宇宙星尘，把所有温柔与平安都留给身边最爱的人。',
        boxColor: 0x223d2c,     // 柔和松林深绿
        ribbonColor: 0xe2c078,
        iceBoxColor: 0x4b6282,  // 静谧莫兰迪蓝灰
        iceRibbonColor: 0xe8e2ef,
    },
    {
        id: 'gift-5',
        title: '冬日热红酒约定',
        message: '下一站去哪里都可以，只要有音乐、暖气和身边的你。Merry Christmas!',
        boxColor: 0x6e1824,     // 勃艮第深红
        ribbonColor: 0xe8cd8c,
        iceBoxColor: 0x9b8aa8,  // 淡烟紫灰
        iceRibbonColor: 0xf2eae0,
    },
    {
        id: 'gift-6',
        title: '隐藏款：万事顺遂',
        message: '你拆开了一颗圣诞彩蛋！2027 年所有的愿望都会像星轨一样发光。',
        boxColor: 0x9d7540,     // 古铜暖金
        ribbonColor: 0xf0dfba,
        iceBoxColor: 0xc2b8cc,  // 柔丁香珍珠银
        iceRibbonColor: 0xfff3e6,
    },
];

export const CONFIG = {
    quality: {
        high: {
            ornamentCount: 240,
            foliageCount: 3800,
            starlightCount: 4600,
            spiralParticleCount: 680,
            dustCount: 1400,
            snowCount: 720,
            pixelRatio: 2,
        },
        medium: {
            ornamentCount: 160,
            foliageCount: 2200,
            starlightCount: 2600,
            spiralParticleCount: 420,
            dustCount: 800,
            snowCount: 460,
            pixelRatio: 1.5,
        },
        low: {
            ornamentCount: 100,
            foliageCount: 1200,
            starlightCount: 1400,
            spiralParticleCount: 260,
            dustCount: 450,
            snowCount: 280,
            pixelRatio: 1.15,
        },
    },

    particles: {
        treeHeight: 24,
        treeRadius: 8.8,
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
    themeMix: 0,                // 0 = gold, 1 = ice
    mode: 'TREE',               // 'TREE' | 'SCATTER' | 'FOCUS'
    morph: 0,                   // 0 = TREE, 1 = SCATTER
    lightUp: 1,                 // 0..1 开场点亮进度
    focusTarget: null,
    focusIndex: -1,
    hand: { detected: false, x: 0, y: 0 },
    rotation: { x: 0, y: 0 },
    rotationSpeed: 0.24,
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
    Object.assign(CONFIG.particles, {
        ornamentCount: preset.ornamentCount,
        foliageCount: preset.foliageCount,
        starlightCount: preset.starlightCount,
        spiralParticleCount: preset.spiralParticleCount,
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
