import * as THREE from 'three';

/**
 * 帧率无关的阻尼插值因子。
 */
export function damp(k, dt) {
    return 1 - Math.exp(-k * dt);
}

/**
 * 生成拐杖糖红白斜条纹贴图。
 */
export function createCaneTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#a80000';
    ctx.beginPath();
    for (let i = -128; i < 256; i += 32) {
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 32, 128);
        ctx.lineTo(i + 16, 128);
        ctx.lineTo(i - 16, 0);
    }
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

/**
 * 生成柔和径向发光贴图（雪花 / 光晕共享）。
 */
export function createGlowTexture(size = 64, softEdge = true) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const c = size / 2;

    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    if (softEdge) {
        grad.addColorStop(0, 'rgba(255,255,255,0.92)');
        grad.addColorStop(0.18, 'rgba(255,255,255,0.52)');
        grad.addColorStop(0.45, 'rgba(255,255,255,0.14)');
        grad.addColorStop(0.75, 'rgba(255,255,255,0.02)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
    } else {
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.55, 'rgba(255,255,255,0.65)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    return new THREE.CanvasTexture(canvas);
}

/**
 * 高审美内置拍立得示例卡片（零外链依赖，车载离线 / 国内网络 100% 秒开）。
 */
const BUNDLED_ART_CARDS = [
    {
        title: '平安夜的暖光',
        subtitle: 'Warm Cabin · Dec 24',
        skyTop: '#0d1b36',
        skyBottom: '#35221a',
        accent: '#ffd479',
        motif: 'cabin',
    },
    {
        title: '极光下的雪松',
        subtitle: 'Arctic Aurora · Starlight',
        skyTop: '#041428',
        skyBottom: '#123e5c',
        accent: '#7fe3ff',
        motif: 'aurora',
    },
    {
        title: '冬夜星途漫游',
        subtitle: 'Midnight Drive · Tesla Mode',
        skyTop: '#090d1f',
        skyBottom: '#1b2848',
        accent: '#9fd8ff',
        motif: 'road',
    },
    {
        title: '金箔星火之夜',
        subtitle: 'Champagne Gold · Sparkle',
        skyTop: '#160d06',
        skyBottom: '#42250e',
        accent: '#ffe082',
        motif: 'sparkle',
    },
    {
        title: '热红酒与初雪',
        subtitle: 'Cozy Winter · Sweet Night',
        skyTop: '#240b12',
        skyBottom: '#571923',
        accent: '#ffcf7d',
        motif: 'moon',
    },
    {
        title: '城市霓虹初雪',
        subtitle: 'City Bokeh · Winter Eve',
        skyTop: '#0c1020',
        skyBottom: '#232946',
        accent: '#ffd166',
        motif: 'city',
    },
    {
        title: '冰蓝星轨之约',
        subtitle: 'Silver Frost · Forever',
        skyTop: '#061529',
        skyBottom: '#0e3358',
        accent: '#b6ebff',
        motif: 'crystal',
    },
];

export function getBundledCardCount() {
    return BUNDLED_ART_CARDS.length;
}

export function createBundledPolaroidTexture(index) {
    const spec = BUNDLED_ART_CARDS[index % BUNDLED_ART_CARDS.length];
    const w = 512;
    const h = 600;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // 拍立得纸质暖白框（适度降低纯白亮度防止 Bloom 过曝，保持字幕清晰）
    ctx.fillStyle = '#d6cfc0';
    ctx.fillRect(0, 0, w, h);

    // 画面区域
    const pad = 28;
    const artW = w - pad * 2;
    const artH = 438;
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, pad, artW, artH);
    ctx.clip();

    const grad = ctx.createLinearGradient(0, pad, 0, pad + artH);
    grad.addColorStop(0, spec.skyTop);
    grad.addColorStop(1, spec.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(pad, pad, artW, artH);

    drawMotifArt(ctx, spec, pad, pad, artW, artH, index);
    ctx.restore();

    // 拍立得底部文字
    ctx.fillStyle = '#1f1812';
    ctx.font = '700 28px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(spec.title, w / 2, 520);

    ctx.fillStyle = '#5c4d3c';
    ctx.font = '600 18px Georgia, "Times New Roman", serif';
    ctx.fillText(spec.subtitle, w / 2, 558);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { texture, title: spec.title, subtitle: spec.subtitle };
}

/**
 * 将用户上传的图片包装成一致比例的拍立得画布贴图。
 */
export function createPolaroidFromImage(img, caption = '专属圣诞回忆') {
    const w = 512;
    const h = 600;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#d6cfc0';
    ctx.fillRect(0, 0, w, h);

    const pad = 28;
    const artW = w - pad * 2;
    const artH = 446;

    // 居中裁剪填充（cover）
    const imgRatio = img.width / img.height;
    const boxRatio = artW / artH;
    let sx = 0, sy = 0, sw = img.width, sh = img.height;
    if (imgRatio > boxRatio) {
        sw = img.height * boxRatio;
        sx = (img.width - sw) / 2;
    } else {
        sh = img.width / boxRatio;
        sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, pad, pad, artW, artH);

    ctx.fillStyle = '#2d241c';
    ctx.font = '600 24px "PingFang SC", "Hiragino Sans GB", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(caption.slice(0, 16), w / 2, 535);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

function drawMotifArt(ctx, spec, x, y, w, h, seed) {
    // 星空点点
    let s = (seed + 1) * 9301;
    const rand = () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };

    for (let i = 0; i < 65; i++) {
        const sx = x + rand() * w;
        const sy = y + rand() * h * 0.72;
        const r = 0.8 + rand() * 2.4;
        ctx.fillStyle = `rgba(255, 250, 235, ${0.25 + rand() * 0.75})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
    }

    // 中心柔光光晕
    const glow = ctx.createRadialGradient(x + w * 0.5, y + h * 0.45, 10, x + w * 0.5, y + h * 0.45, w * 0.55);
    glow.addColorStop(0, `${spec.accent}44`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, w, h);

    if (spec.motif === 'aurora') {
        const aur = ctx.createLinearGradient(x, y + 60, x + w, y + 220);
        aur.addColorStop(0, 'rgba(72, 235, 200, 0.0)');
        aur.addColorStop(0.5, 'rgba(110, 231, 255, 0.48)');
        aur.addColorStop(1, 'rgba(59, 130, 246, 0.0)');
        ctx.fillStyle = aur;
        ctx.beginPath();
        ctx.moveTo(x, y + 180);
        ctx.bezierCurveTo(x + w * 0.3, y + 40, x + w * 0.7, y + 220, x + w, y + 80);
        ctx.lineTo(x + w, y + 230);
        ctx.lineTo(x, y + 260);
        ctx.closePath();
        ctx.fill();
    }

    if (spec.motif === 'road') {
        // 公路透视 + 尾灯星轨
        ctx.fillStyle = 'rgba(12, 16, 30, 0.85)';
        ctx.beginPath();
        ctx.moveTo(x + w * 0.44, y + h * 0.55);
        ctx.lineTo(x + w * 0.56, y + h * 0.55);
        ctx.lineTo(x + w * 0.92, y + h);
        ctx.lineTo(x + w * 0.08, y + h);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(159, 216, 255, 0.7)';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 14]);
        ctx.beginPath();
        ctx.moveTo(x + w * 0.5, y + h * 0.56);
        ctx.lineTo(x + w * 0.5, y + h);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    // 远山与雪地剪影
    ctx.fillStyle = 'rgba(8, 13, 24, 0.72)';
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + h * 0.72);
    ctx.lineTo(x + w * 0.28, y + h * 0.56);
    ctx.lineTo(x + w * 0.55, y + h * 0.7);
    ctx.lineTo(x + w * 0.82, y + h * 0.53);
    ctx.lineTo(x + w, y + h * 0.68);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();

    // 精致金色/冰蓝圣诞树剪影居中点缀
    const cx = x + w * 0.5;
    const baseY = y + h * 0.84;
    for (let layer = 0; layer < 4; layer++) {
        const ly = baseY - layer * 42;
        const lw = 82 - layer * 16;
        ctx.fillStyle = layer % 2 === 0 ? 'rgba(20, 32, 46, 0.92)' : 'rgba(28, 44, 62, 0.92)';
        ctx.beginPath();
        ctx.moveTo(cx, ly - 58);
        ctx.lineTo(cx - lw, ly);
        ctx.lineTo(cx + lw, ly);
        ctx.closePath();
        ctx.fill();
    }

    // 树顶星光 + 暖色小木屋窗口或彩灯
    ctx.fillStyle = spec.accent;
    ctx.beginPath();
    ctx.arc(cx, baseY - 190, 8, 0, Math.PI * 2);
    ctx.fill();

    for (let k = 0; k < 18; k++) {
        const t = k / 18;
        const py = baseY - 12 - t * 165;
        const px = cx + Math.sin(k * 2.1 + seed) * (1 - t) * 58;
        ctx.fillStyle = k % 3 === 0 ? '#ff6b6b' : spec.accent;
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
    }

    if (spec.motif === 'cabin') {
        ctx.fillStyle = '#2d1c12';
        ctx.fillRect(x + w * 0.14, y + h * 0.72, 68, 46);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(x + w * 0.18, y + h * 0.75, 18, 18);
        ctx.fillRect(x + w * 0.25, y + h * 0.75, 14, 18);
    }

    // 散景圆斑
    for (let b = 0; b < 14; b++) {
        const bx = x + rand() * w;
        const by = y + rand() * h;
        const br = 8 + rand() * 20;
        ctx.fillStyle = `rgba(255, 240, 210, ${0.04 + rand() * 0.08})`;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
    }
}
