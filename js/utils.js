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

    ctx.fillStyle = '#ece6da';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#a81420';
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
 * 生成柔和径向透明点贴图（用于细小雪花粒子）。
 */
export function createGlowTexture(size = 32) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const c = size / 2;

    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    return new THREE.CanvasTexture(canvas);
}

/**
 * 12 套多样化高审美冬日/圣诞插画拍立得（用于预置 22 张树上照片墙，零外链破图）。
 */
const BUNDLED_ART_CARDS = [
    { title: '平安夜的暖光', subtitle: 'Warm Cabin · Dec 24', skyTop: '#161b33', skyBottom: '#4a2419', accent: '#ffd479', motif: 'cabin' },
    { title: '极光下的雪松', subtitle: 'Arctic Aurora · Starlight', skyTop: '#061a30', skyBottom: '#144966', accent: '#8be8ff', motif: 'aurora' },
    { title: '冬夜星途漫游', subtitle: 'Midnight Drive · Tesla Mode', skyTop: '#0b1024', skyBottom: '#223154', accent: '#a8d8ff', motif: 'road' },
    { title: '金箔星火之夜', subtitle: 'Champagne Gold · Sparkle', skyTop: '#21100a', skyBottom: '#572d12', accent: '#ffe082', motif: 'sparkle' },
    { title: '热红酒与初雪', subtitle: 'Cozy Winter · Sweet Night', skyTop: '#2d0c16', skyBottom: '#691e2b', accent: '#ffcf7d', motif: 'moon' },
    { title: '城市霓虹初雪', subtitle: 'City Bokeh · Winter Eve', skyTop: '#11162b', skyBottom: '#2d3559', accent: '#ffd166', motif: 'city' },
    { title: '冰蓝星轨之约', subtitle: 'Silver Frost · Forever', skyTop: '#081b33', skyBottom: '#13406e', accent: '#c7ecff', motif: 'crystal' },
    { title: '阿尔卑斯木屋', subtitle: 'Alpine Chalet · Snowfall', skyTop: '#14192e', skyBottom: '#342c47', accent: '#ffca7a', motif: 'cabin' },
    { title: '圣诞集市灯火', subtitle: 'Holiday Market · Cheer', skyTop: '#261114', skyBottom: '#59231f', accent: '#ffd87a', motif: 'city' },
    { title: '雪原流星许愿', subtitle: 'Wish Upon A Star', skyTop: '#091426', skyBottom: '#1c3b57', accent: '#d6eaff', motif: 'aurora' },
    { title: '红丝带礼物屋', subtitle: 'Gift Workshop · Joy', skyTop: '#260b10', skyBottom: '#521a20', accent: '#ffe29a', motif: 'sparkle' },
    { title: '静谧圣诞铃声', subtitle: 'Silent Night · Peace', skyTop: '#0f1629', skyBottom: '#26334d', accent: '#ffd584', motif: 'moon' },
];

export function getBundledCardCount() {
    return BUNDLED_ART_CARDS.length;
}

export function createBundledPolaroidTexture(index, maxAnisotropy = 4) {
    const spec = BUNDLED_ART_CARDS[index % BUNDLED_ART_CARDS.length];
    const w = 640;
    const h = 770;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ddd6c7';
    ctx.fillRect(0, 0, w, h);

    const pad = 32;
    const artW = w - pad * 2;
    const artH = artW;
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

    ctx.fillStyle = '#1f1812';
    ctx.font = '700 34px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(spec.title, w / 2, 666);

    ctx.fillStyle = '#5c4d3c';
    ctx.font = '600 22px Georgia, "Times New Roman", serif';
    ctx.fillText(spec.subtitle, w / 2, 712);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = Math.min(8, maxAnisotropy || 4);
    return { texture, title: spec.title, subtitle: spec.subtitle };
}

export function createPolaroidFromImage(img, caption = '专属圣诞回忆', subtitle = 'Merry Christmas', maxAnisotropy = 4) {
    const w = 640;
    const h = 770;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // 柔暖奶油哑光相框，避免被高光 Bloom 过曝洗白文字与毛发细节
    ctx.fillStyle = '#c8c1b4';
    ctx.fillRect(0, 0, w, h);

    const pad = 32;
    const artW = w - pad * 2;
    const artH = artW;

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
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, pad, pad, artW, artH);

    // 照片内边缘细微阴影框，更有真实实体拍立得质感
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, artW, artH);

    ctx.fillStyle = '#1b1510';
    ctx.font = '700 32px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(caption || '').slice(0, 16), w / 2, 666);

    ctx.fillStyle = '#5a4d40';
    ctx.font = '600 21px Georgia, "Times New Roman", serif';
    ctx.fillText(String(subtitle || '').slice(0, 28), w / 2, 712);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = Math.min(8, maxAnisotropy || 4);
    return texture;
}

function drawMotifArt(ctx, spec, x, y, w, h, seed) {
    let s = (seed + 1) * 9301;
    const rand = () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };

    for (let i = 0; i < 60; i++) {
        const sx = x + rand() * w;
        const sy = y + rand() * h * 0.72;
        const r = 0.8 + rand() * 2.2;
        ctx.fillStyle = `rgba(255, 250, 235, ${0.28 + rand() * 0.7})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
    }

    const glow = ctx.createRadialGradient(x + w * 0.5, y + h * 0.45, 10, x + w * 0.5, y + h * 0.45, w * 0.55);
    glow.addColorStop(0, `${spec.accent}48`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, w, h);

    if (spec.motif === 'aurora') {
        const aur = ctx.createLinearGradient(x, y + 60, x + w, y + 220);
        aur.addColorStop(0, 'rgba(72, 235, 200, 0.0)');
        aur.addColorStop(0.5, 'rgba(110, 231, 255, 0.52)');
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
        ctx.fillStyle = 'rgba(12, 16, 30, 0.85)';
        ctx.beginPath();
        ctx.moveTo(x + w * 0.44, y + h * 0.55);
        ctx.lineTo(x + w * 0.56, y + h * 0.55);
        ctx.lineTo(x + w * 0.92, y + h);
        ctx.lineTo(x + w * 0.08, y + h);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(159, 216, 255, 0.75)';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 14]);
        ctx.beginPath();
        ctx.moveTo(x + w * 0.5, y + h * 0.56);
        ctx.lineTo(x + w * 0.5, y + h);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    if (spec.motif === 'city') {
        ctx.fillStyle = 'rgba(14, 18, 34, 0.86)';
        for (let b = 0; b < 7; b++) {
            const bw = 42 + rand() * 34;
            const bh = 90 + rand() * 140;
            const bx = x + b * 64;
            ctx.fillRect(bx, y + h - bh, bw, bh);
            ctx.fillStyle = spec.accent;
            for (let wy = y + h - bh + 16; wy < y + h - 20; wy += 24) {
                for (let wx = bx + 10; wx < bx + bw - 14; wx += 16) {
                    if (rand() > 0.35) ctx.fillRect(wx, wy, 7, 10);
                }
            }
            ctx.fillStyle = 'rgba(14, 18, 34, 0.86)';
        }
    }

    ctx.fillStyle = 'rgba(8, 13, 24, 0.74)';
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

    const cx = x + w * 0.5;
    const baseY = y + h * 0.84;
    for (let layer = 0; layer < 4; layer++) {
        const ly = baseY - layer * 42;
        const lw = 82 - layer * 16;
        ctx.fillStyle = layer % 2 === 0 ? 'rgba(20, 34, 42, 0.94)' : 'rgba(26, 46, 56, 0.94)';
        ctx.beginPath();
        ctx.moveTo(cx, ly - 58);
        ctx.lineTo(cx - lw, ly);
        ctx.lineTo(cx + lw, ly);
        ctx.closePath();
        ctx.fill();
    }

    ctx.fillStyle = spec.accent;
    ctx.beginPath();
    ctx.arc(cx, baseY - 190, 8, 0, Math.PI * 2);
    ctx.fill();

    for (let k = 0; k < 20; k++) {
        const t = k / 20;
        const py = baseY - 12 - t * 165;
        const px = cx + Math.sin(k * 2.1 + seed) * (1 - t) * 58;
        ctx.fillStyle = k % 3 === 0 ? '#ef4444' : spec.accent;
        ctx.beginPath();
        ctx.arc(px, py, 3.4, 0, Math.PI * 2);
        ctx.fill();
    }

    if (spec.motif === 'cabin') {
        ctx.fillStyle = '#331d12';
        ctx.fillRect(x + w * 0.14, y + h * 0.72, 70, 48);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(x + w * 0.18, y + h * 0.75, 18, 18);
        ctx.fillRect(x + w * 0.25, y + h * 0.75, 14, 18);
    }

    for (let b = 0; b < 12; b++) {
        const bx = x + rand() * w;
        const by = y + rand() * h;
        const br = 8 + rand() * 18;
        ctx.fillStyle = `rgba(255, 240, 210, ${0.04 + rand() * 0.08})`;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
    }
}
