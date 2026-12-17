/**
 * 圣诞树主体构建（V2 柔光电影级质感）：
 * 1. 蓬松松针粒子树冠底层（营造真实层次感与丰满轮廓，避免铁丝锥体空洞感）
 * 2. 4600+ 细腻柔光星尘灯粒（高斯羽化光斑，防夜视过曝）
 * 3. 轻盈渐变螺旋星轨丝带 + 沿轨闪烁微星粒
 * 4. 透视双环发光地面轨道（含放射刻度光轨与柔和地面反光晕）
 * 5. 树顶珊瑚金 / 淡紫银柔光五角星与双层大气光晕
 * 6. 精致珠宝感点缀挂件 + 6 个随主题协调配色的高级质感 3D 礼盒
 */
import * as THREE from 'three';
import { CONFIG, STATE, THEMES } from './config.js';
import { mainGroup, camera, clock, scene } from './scene.js';
import { Particle, particleSystem, registerInstancedMesh } from './particle.js';
import { createCaneTexture, createGlowTexture, damp } from './utils.js';

let star = null;
let starHaloCore = null;
let starHaloOuter = null;

let foliagePoints = null;
let foliageMat = null;
let starlightPoints = null;
let starlightMat = null;
let spiralRibbon = null;
let spiralMat = null;
let spiralParticles = null;
let spiralPartMat = null;

let floorRingGroup = null;
let outerRing = null;
let innerRing = null;
let outerRingMat = null;
let innerRingMat = null;
let trackTicksMat = null;
let trackRailOuterMat = null;
let trackRailInnerMat = null;
let groundGlowMat = null;

const giftMeshes = [];
let ornamentMatGold = null;
let ornamentMatAccent = null;
let ornamentMatEmerald = null;

const _cA = new THREE.Color();
const _cB = new THREE.Color();

export function getGiftMeshes() {
    return giftMeshes;
}

export function createTree(giftsList) {
    createFoliageBed();
    createStarlightFoliage();
    createSpiralRibbon();
    createFloorRings();
    createOrnaments();
    createStar();
    createGiftBoxes(giftsList);
}

/**
 * 1. 蓬松松针粒子底层：柔和羽化斑点叠出丰盈层叠枝叶质感。
 */
function createFoliageBed() {
    const count = CONFIG.particles.foliageCount;
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const heightNorm = new Float32Array(count);
    const sizeAttr = new Float32Array(count);

    const h = CONFIG.particles.treeHeight;
    const rBase = CONFIG.particles.treeRadius * 0.96;

    for (let i = 0; i < count; i++) {
        const t = Math.pow(Math.random(), 0.72);
        const y = t * h - h * 0.5;

        // 7 层自然松枝层叠波浪，外缘略蓬松下垂
        const branchWave = 1.0 + 0.18 * Math.sin(t * Math.PI * 14.0);
        const coneR = Math.max(rBase * (1.0 - t * 0.97) * branchWave, 0.3);
        const angle = Math.random() * Math.PI * 2;
        const radial = Math.pow(Math.random(), 0.55);
        const r = coneR * radial;

        pos[i * 3] = Math.cos(angle) * r;
        pos[i * 3 + 1] = y - radial * 0.35; // 外梢微垂
        pos[i * 3 + 2] = Math.sin(angle) * r;

        seed[i] = Math.random();
        heightNorm[i] = t;
        sizeAttr[i] = 2.6 + Math.random() * 2.8;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('aHeightNorm', new THREE.BufferAttribute(heightNorm, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizeAttr, 1));

    foliageMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        uniforms: {
            uMorph: { value: 0 },
            uLightUp: { value: 1 },
            uThemeMix: { value: STATE.themeMix },
            uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, CONFIG.render.pixelRatio) },
            uGoldA: { value: new THREE.Vector3(...THEMES.gold.foliageA) },
            uGoldB: { value: new THREE.Vector3(...THEMES.gold.foliageB) },
            uIceA: { value: new THREE.Vector3(...THEMES.ice.foliageA) },
            uIceB: { value: new THREE.Vector3(...THEMES.ice.foliageB) },
        },
        vertexShader: /* glsl */ `
            attribute float aSeed;
            attribute float aHeightNorm;
            attribute float aSize;

            uniform float uMorph;
            uniform float uLightUp;
            uniform float uPixelRatio;

            varying float vSeed;
            varying float vAlpha;

            void main() {
                vSeed = aSeed;
                float reveal = smoothstep(aHeightNorm - 0.18, aHeightNorm + 0.05, uLightUp * 1.18);
                float treeOnly = 1.0 - smoothstep(0.0, 0.5, uMorph);
                vAlpha = reveal * treeOnly;

                vec3 p = position * (1.0 + uMorph * 0.25);
                vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
                gl_Position = projectionMatrix * mvPos;

                float distScale = 215.0 / max(-mvPos.z, 8.0);
                gl_PointSize = aSize * reveal * distScale * uPixelRatio;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uThemeMix;
            uniform vec3 uGoldA;
            uniform vec3 uGoldB;
            uniform vec3 uIceA;
            uniform vec3 uIceB;

            varying float vSeed;
            varying float vAlpha;

            void main() {
                if (vAlpha <= 0.01) discard;
                vec2 uv = gl_PointCoord - 0.5;
                float d = length(uv);
                if (d > 0.5) discard;

                // 极柔和的棉絮羽化边缘，重叠形成丰盈体积感
                float soft = exp(-d * d * 10.5);
                vec3 goldCol = mix(uGoldA, uGoldB, vSeed);
                vec3 iceCol = mix(uIceA, uIceB, vSeed);
                vec3 col = mix(goldCol, iceCol, uThemeMix);

                gl_FragColor = vec4(col, soft * vAlpha * 0.34);
            }
        `,
    });

    foliagePoints = new THREE.Points(geo, foliageMat);
    foliagePoints.frustumCulled = false;
    foliagePoints.renderOrder = 1;
    mainGroup.add(foliagePoints);
}

/**
 * 2. 细腻柔光星尘灯粒（高密度微光 + 少量柔和氛围光斑，防死白刺眼）。
 */
function createStarlightFoliage() {
    const count = CONFIG.particles.starlightCount;
    const treePos = new Float32Array(count * 3);
    const scatterPos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const heightNorm = new Float32Array(count);
    const sizeAttr = new Float32Array(count);

    const h = CONFIG.particles.treeHeight;
    const rBase = CONFIG.particles.treeRadius;

    for (let i = 0; i < count; i++) {
        const t = Math.pow(Math.random(), 0.78);
        const y = t * h - h * 0.5;
        const tierWave = 1.0 + 0.16 * Math.sin(t * Math.PI * 14.0);
        const coneR = Math.max(rBase * (1.0 - t) * tierWave, 0.25);

        const angle = Math.random() * Math.PI * 2;
        const radialBias = Math.random() < 0.78 ? 0.68 + Math.random() * 0.34 : Math.random() * 0.68;
        const r = coneR * radialBias;

        treePos[i * 3] = Math.cos(angle) * r;
        treePos[i * 3 + 1] = y;
        treePos[i * 3 + 2] = Math.sin(angle) * r;

        const sr = 10 + Math.random() * 24;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        scatterPos[i * 3] = sr * Math.sin(phi) * Math.cos(theta);
        scatterPos[i * 3 + 1] = sr * Math.sin(phi) * Math.sin(theta) * 0.75;
        scatterPos[i * 3 + 2] = sr * Math.cos(phi);

        seed[i] = Math.random();
        heightNorm[i] = t;
        // 大部分为细腻小星点，12% 为柔和大气散景微光
        sizeAttr[i] = Math.random() < 0.88
            ? 0.42 + Math.random() * 0.78
            : 1.25 + Math.random() * 0.95;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(treePos, 3));
    geo.setAttribute('aScatterPos', new THREE.BufferAttribute(scatterPos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('aHeightNorm', new THREE.BufferAttribute(heightNorm, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizeAttr, 1));

    starlightMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uTime: { value: 0 },
            uMorph: { value: 0 },
            uLightUp: { value: 1 },
            uThemeMix: { value: STATE.themeMix },
            uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, CONFIG.render.pixelRatio) },
            uGoldA: { value: new THREE.Vector3(...THEMES.gold.particleA) },
            uGoldB: { value: new THREE.Vector3(...THEMES.gold.particleB) },
            uGoldC: { value: new THREE.Vector3(...THEMES.gold.particleC) },
            uIceA: { value: new THREE.Vector3(...THEMES.ice.particleA) },
            uIceB: { value: new THREE.Vector3(...THEMES.ice.particleB) },
            uIceC: { value: new THREE.Vector3(...THEMES.ice.particleC) },
        },
        vertexShader: /* glsl */ `
            attribute vec3 aScatterPos;
            attribute float aSeed;
            attribute float aHeightNorm;
            attribute float aSize;

            uniform float uTime;
            uniform float uMorph;
            uniform float uLightUp;
            uniform float uPixelRatio;

            varying float vSeed;
            varying float vAlpha;

            void main() {
                vSeed = aSeed;
                float reveal = smoothstep(aHeightNorm - 0.14, aHeightNorm + 0.04, uLightUp * 1.18);
                vAlpha = reveal;

                vec3 pos = mix(position, aScatterPos, uMorph);

                float swirl = uTime * (1.0 + aSeed * 1.4) + aSeed * 6.2831;
                pos.x += sin(swirl) * (0.05 + uMorph * 0.32);
                pos.y += cos(swirl * 0.85) * (0.05 + uMorph * 0.22);

                vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
                gl_Position = projectionMatrix * mvPos;

                float twinkle = 0.65 + 0.35 * sin(uTime * (1.8 + aSeed * 3.8) + aSeed * 28.0);
                float distScale = 215.0 / max(-mvPos.z, 7.0);
                gl_PointSize = aSize * twinkle * reveal * distScale * uPixelRatio;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uThemeMix;
            uniform float uTime;
            uniform vec3 uGoldA;
            uniform vec3 uGoldB;
            uniform vec3 uGoldC;
            uniform vec3 uIceA;
            uniform vec3 uIceB;
            uniform vec3 uIceC;

            varying float vSeed;
            varying float vAlpha;

            void main() {
                if (vAlpha <= 0.01) discard;

                vec2 uv = gl_PointCoord - 0.5;
                float d = length(uv);
                if (d > 0.5) discard;

                // 高斯羽化柔光核，消除硬边缘颗粒感
                float glow = exp(-d * d * 14.5) * smoothstep(0.5, 0.28, d);

                vec3 goldCol = mix(uGoldA, uGoldB, smoothstep(0.18, 0.85, vSeed));
                if (vSeed > 0.86) goldCol = mix(goldCol, uGoldC, 0.72);

                vec3 iceCol = mix(uIceA, uIceB, smoothstep(0.18, 0.85, vSeed));
                if (vSeed > 0.86) iceCol = mix(iceCol, uIceC, 0.78);

                vec3 col = mix(goldCol, iceCol, uThemeMix);
                float pulse = 0.85 + 0.28 * sin(uTime * 2.4 + vSeed * 40.0);

                gl_FragColor = vec4(col * pulse, glow * vAlpha * 0.92);
            }
        `,
    });

    starlightPoints = new THREE.Points(geo, starlightMat);
    starlightPoints.frustumCulled = false;
    starlightPoints.renderOrder = 2;
    mainGroup.add(starlightPoints);
}

/**
 * 3. 轻盈渐变螺旋星轨丝带 + 沿轨闪烁微星粒。
 */
function createSpiralRibbon() {
    const pts = [];
    const turns = 5.4;
    const steps = 180;
    const h = CONFIG.particles.treeHeight;
    const rBase = CONFIG.particles.treeRadius + 0.65;

    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = -h * 0.5 + t * (h + 0.4);
        const r = Math.max(rBase * (1.0 - t * 0.96), 0.35);
        const angle = t * Math.PI * 2 * turns;
        pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
    }

    const curve = new THREE.CatmullRomCurve3(pts);

    // 柔和半透明细光丝（不刺眼、不生硬）
    const tubeGeo = new THREE.TubeGeometry(curve, 180, 0.042, 8, false);
    spiralMat = new THREE.MeshBasicMaterial({
        color: THEMES.gold.ribbonColor,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    spiralRibbon = new THREE.Mesh(tubeGeo, spiralMat);
    mainGroup.add(spiralRibbon);

    // 沿螺旋轨迹撒布细腻微星点，呈现原版“星轨”流动感
    const pCount = CONFIG.particles.spiralParticleCount;
    const pPos = new Float32Array(pCount * 3);
    const pSeed = new Float32Array(pCount);
    const pT = new Float32Array(pCount);

    for (let i = 0; i < pCount; i++) {
        const t = i / pCount;
        const pt = curve.getPointAt(t);
        pPos[i * 3] = pt.x + (Math.random() - 0.5) * 0.36;
        pPos[i * 3 + 1] = pt.y + (Math.random() - 0.5) * 0.32;
        pPos[i * 3 + 2] = pt.z + (Math.random() - 0.5) * 0.36;
        pSeed[i] = Math.random();
        pT[i] = t;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
    pGeo.setAttribute('aT', new THREE.BufferAttribute(pT, 1));

    spiralPartMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uTime: { value: 0 },
            uAlpha: { value: 1 },
            uThemeMix: { value: STATE.themeMix },
            uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, CONFIG.render.pixelRatio) },
            uGoldCol: { value: new THREE.Color(THEMES.gold.ribbonColor) },
            uIceCol: { value: new THREE.Color(THEMES.ice.ribbonColor) },
        },
        vertexShader: /* glsl */ `
            attribute float aSeed;
            attribute float aT;
            uniform float uTime;
            uniform float uAlpha;
            uniform float uPixelRatio;
            varying float vAlpha;

            void main() {
                // 两端渐隐 + 沿轨流光波
                float edgeFade = smoothstep(0.0, 0.08, aT) * smoothstep(1.0, 0.9, aT);
                float flow = 0.58 + 0.42 * sin(aT * 32.0 - uTime * 3.2 + aSeed * 6.0);
                vAlpha = edgeFade * flow * uAlpha;

                vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mvPos;
                float distScale = 200.0 / max(-mvPos.z, 8.0);
                gl_PointSize = (0.55 + aSeed * 0.85) * distScale * uPixelRatio;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uThemeMix;
            uniform vec3 uGoldCol;
            uniform vec3 uIceCol;
            varying float vAlpha;

            void main() {
                if (vAlpha <= 0.01) discard;
                vec2 uv = gl_PointCoord - 0.5;
                float d = length(uv);
                if (d > 0.5) discard;
                float glow = exp(-d * d * 14.0);
                vec3 col = mix(uGoldCol, uIceCol, uThemeMix);
                gl_FragColor = vec4(col, glow * vAlpha * 0.72);
            }
        `,
    });

    spiralParticles = new THREE.Points(pGeo, spiralPartMat);
    spiralParticles.frustumCulled = false;
    mainGroup.add(spiralParticles);
}

/**
 * 4. 透视双层发光地面轨道（内/外发光环轨 + 放射刻度线 + 柔和地面反光晕）。
 */
function createFloorRings() {
    floorRingGroup = new THREE.Group();
    floorRingGroup.position.set(0, -CONFIG.particles.treeHeight / 2 + 0.55, 0);

    // 地面柔和暖光/冰蓝光晕漫反射圆盘
    groundGlowMat = new THREE.MeshBasicMaterial({
        map: createGlowTexture(128, true),
        color: THEMES.gold.ringInner,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    const groundGlow = new THREE.Mesh(new THREE.PlaneGeometry(25, 25), groundGlowMat);
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.position.y = -0.06;

    // 透视内外细光环
    trackRailOuterMat = new THREE.MeshBasicMaterial({
        color: THEMES.gold.ringOuter,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    const railOuter = new THREE.Mesh(new THREE.RingGeometry(11.35, 11.46, 128), trackRailOuterMat);
    railOuter.rotation.x = Math.PI / 2;

    trackRailInnerMat = new THREE.MeshBasicMaterial({
        color: THEMES.gold.ringInner,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    const railInner = new THREE.Mesh(new THREE.RingGeometry(8.92, 9.03, 128), trackRailInnerMat);
    railInner.rotation.x = Math.PI / 2;

    // 轨道放射刻度辐条（连接内外双环，复刻原图“星轨圆盘”透视感）
    const tickCount = 48;
    const tickVerts = new Float32Array(tickCount * 6);
    for (let i = 0; i < tickCount; i++) {
        const a = (i / tickCount) * Math.PI * 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        tickVerts[i * 6] = c * 9.02;
        tickVerts[i * 6 + 1] = 0;
        tickVerts[i * 6 + 2] = s * 9.02;
        tickVerts[i * 6 + 3] = c * 11.36;
        tickVerts[i * 6 + 4] = 0;
        tickVerts[i * 6 + 5] = s * 11.36;
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute('position', new THREE.BufferAttribute(tickVerts, 3));
    trackTicksMat = new THREE.LineBasicMaterial({
        color: THEMES.gold.ringOuter,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    const trackTicks = new THREE.LineSegments(tickGeo, trackTicksMat);

    // 细腻外围星点环
    const makeRingPoints = (radius, count, jitter) => {
        const pos = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.04;
            const r = radius + (Math.random() - 0.5) * jitter;
            pos[i * 3] = Math.cos(a) * r;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 0.08;
            pos[i * 3 + 2] = Math.sin(a) * r;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        return g;
    };

    const dotTex = createGlowTexture(32, true);
    outerRingMat = new THREE.PointsMaterial({
        color: THEMES.gold.ringOuter,
        size: 0.30,
        map: dotTex,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    innerRingMat = new THREE.PointsMaterial({
        color: THEMES.gold.ringInner,
        size: 0.26,
        map: dotTex,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });

    outerRing = new THREE.Points(makeRingPoints(11.4, 180, 0.22), outerRingMat);
    innerRing = new THREE.Points(makeRingPoints(8.98, 140, 0.20), innerRingMat);

    floorRingGroup.add(groundGlow, railOuter, railInner, trackTicks, outerRing, innerRing);
    floorRingGroup.userData.trackTicks = trackTicks;
    scene.add(floorRingGroup);
}

/**
 * 5. 精致珠宝感点缀挂件（收小尺寸，避免过大圆球抢走星光松针质感）。
 */
function createOrnaments() {
    const caneCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.45, 0),
        new THREE.Vector3(0, 0.25, 0),
        new THREE.Vector3(0.08, 0.42, 0),
        new THREE.Vector3(0.24, 0.34, 0),
    ]);

    const geo = {
        sphere: new THREE.SphereGeometry(0.25, 20, 20),
        box: new THREE.BoxGeometry(0.28, 0.28, 0.28),
        cane: new THREE.TubeGeometry(caneCurve, 12, 0.055, 8, false),
    };

    ornamentMatGold = new THREE.MeshStandardMaterial({
        color: THEMES.gold.primary,
        metalness: 0.85,
        roughness: 0.2,
        emissive: 0x52340a,
        emissiveIntensity: 0.28,
    });
    ornamentMatEmerald = new THREE.MeshStandardMaterial({
        color: THEMES.gold.emerald,
        metalness: 0.3,
        roughness: 0.5,
        emissive: 0x092416,
        emissiveIntensity: 0.22,
    });
    ornamentMatAccent = new THREE.MeshPhysicalMaterial({
        color: THEMES.gold.accent,
        metalness: 0.25,
        roughness: 0.26,
        clearcoat: 0.8,
        emissive: 0x3b080d,
        emissiveIntensity: 0.28,
    });
    const caneMat = new THREE.MeshStandardMaterial({ map: createCaneTexture(), roughness: 0.45 });

    const kinds = [
        { type: 'GOLD_SPHERE', geo: geo.sphere, mat: ornamentMatGold, weight: 0.42 },
        { type: 'GOLD_BOX',    geo: geo.box,    mat: ornamentMatGold, weight: 0.16 },
        { type: 'BOX',         geo: geo.box,    mat: ornamentMatEmerald, weight: 0.16 },
        { type: 'RED',         geo: geo.sphere, mat: ornamentMatAccent, weight: 0.21 },
        { type: 'CANE',        geo: geo.cane,   mat: caneMat, weight: 0.05 },
    ];

    const counts = rollKinds(kinds, CONFIG.particles.ornamentCount);
    kinds.forEach((kind, k) => {
        const total = counts[k];
        if (!total) return;
        const instanced = makeInstancedMesh(kind.geo, kind.mat, total);
        for (let i = 0; i < total; i++) {
            const holder = new THREE.Object3D();
            holder.scale.setScalar(0.55 + Math.random() * 0.45);
            holder.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
            particleSystem.push(new Particle(holder, kind.type, false, { mesh: instanced, index: i }));
        }
    });
}

function rollKinds(kinds, total) {
    const counts = new Array(kinds.length).fill(0);
    for (let i = 0; i < total; i++) {
        let r = Math.random();
        let k = 0;
        while (k < kinds.length - 1 && (r -= kinds[k].weight) >= 0) k++;
        counts[k]++;
    }
    return counts;
}

function makeInstancedMesh(geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mainGroup.add(mesh);
    return registerInstancedMesh(mesh);
}

/**
 * 6. 树顶柔光五角星与双层柔和光晕（消除硬切死白五角星）。
 */
function createStar() {
    const shape = new THREE.Shape();
    const points = 5;
    const outerRadius = 1.25;
    const innerRadius = 0.56;

    for (let i = 0; i < points * 2; i++) {
        const angle = (i * Math.PI) / points + Math.PI / 2;
        const r = i % 2 === 0 ? outerRadius : innerRadius;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.28,
        bevelEnabled: true,
        bevelThickness: 0.1,
        bevelSize: 0.08,
        bevelSegments: 2,
    });
    geometry.center();

    const material = new THREE.MeshStandardMaterial({
        color: THEMES.gold.starColor,
        emissive: THEMES.gold.starEmissive,
        emissiveIntensity: 0.72,
        metalness: 0.65,
        roughness: 0.24,
    });

    star = new THREE.Mesh(geometry, material);
    star.position.set(0, CONFIG.particles.treeHeight / 2 + 1.25, 0);

    // 内层暖珊瑚金 / 淡紫银核光晕
    starHaloCore = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: createGlowTexture(128, true),
            color: THEMES.gold.haloCore,
            transparent: true,
            opacity: 0.68,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        })
    );
    starHaloCore.scale.set(13.5, 13.5, 1);

    // 外层宽幅电影级大气雾光晕
    starHaloOuter = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: createGlowTexture(128, true),
            color: THEMES.gold.haloOuter,
            transparent: true,
            opacity: 0.34,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        })
    );
    starHaloOuter.scale.set(24.0, 24.0, 1);

    star.add(starHaloOuter, starHaloCore);
    mainGroup.add(star);
}

/**
 * 7. 6 个高级节日配色 3D 礼盒（支持随主题从暖金丝绒切换到雾霜银蓝）。
 */
function createGiftBoxes(giftsList) {
    const count = giftsList.length;
    const baseY = -CONFIG.particles.treeHeight / 2 - 0.15;

    giftsList.forEach((gift, idx) => {
        const group = new THREE.Group();
        const boxW = 1.55 + (idx % 2) * 0.22;
        const boxH = 1.22 + ((idx + 1) % 2) * 0.2;
        const boxD = 1.55 + (idx % 3 === 0 ? 0.18 : 0);

        const bodyMat = new THREE.MeshStandardMaterial({
            color: gift.boxColor,
            metalness: 0.18,
            roughness: 0.48,
            emissive: gift.boxColor,
            emissiveIntensity: 0.12,
        });
        const ribbonMat = new THREE.MeshStandardMaterial({
            color: gift.ribbonColor,
            metalness: 0.62,
            roughness: 0.26,
            emissive: gift.ribbonColor,
            emissiveIntensity: 0.18,
        });

        const body = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), bodyMat);
        const lid = new THREE.Mesh(new THREE.BoxGeometry(boxW + 0.1, 0.22, boxD + 0.1), bodyMat);
        lid.position.y = boxH / 2 + 0.07;

        const ribA = new THREE.Mesh(new THREE.BoxGeometry(boxW + 0.14, boxH + 0.24, 0.2), ribbonMat);
        ribA.position.y = 0.04;
        const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.2, boxH + 0.24, boxD + 0.14), ribbonMat);
        ribB.position.y = 0.04;

        const bowGeo = new THREE.TorusGeometry(0.23, 0.065, 10, 20);
        const bowL = new THREE.Mesh(bowGeo, ribbonMat);
        bowL.position.set(-0.2, boxH / 2 + 0.28, 0);
        bowL.rotation.set(0.3, 0.2, 0.55);
        const bowR = new THREE.Mesh(bowGeo, ribbonMat);
        bowR.position.set(0.2, boxH / 2 + 0.28, 0);
        bowR.rotation.set(0.3, -0.2, -0.55);

        group.add(body, lid, ribA, ribB, bowL, bowR);
        group.userData = {
            giftIndex: idx,
            hovered: false,
            bodyMat,
            ribbonMat,
            goldBox: new THREE.Color(gift.boxColor),
            goldRibbon: new THREE.Color(gift.ribbonColor),
            iceBox: new THREE.Color(gift.iceBoxColor || gift.boxColor),
            iceRibbon: new THREE.Color(gift.iceRibbonColor || gift.ribbonColor),
        };

        const angle = -Math.PI * 0.85 + (idx / Math.max(count - 1, 1)) * Math.PI * 1.7;
        const radius = 7.4 + (idx % 2) * 1.45;
        const p = new Particle(group, 'GIFT');
        p.posTree.set(Math.cos(angle) * radius, baseY + boxH * 0.35, Math.sin(angle) * radius);

        const scatterAngle = (idx / count) * Math.PI * 2;
        p.posScatter.set(
            Math.cos(scatterAngle) * 11.5,
            ((idx % 3) - 1) * 4.2,
            Math.sin(scatterAngle) * 9.2 + 3.5
        );
        group.position.copy(p.posTree);
        group.rotation.y = -angle + Math.PI / 2;

        mainGroup.add(group);
        particleSystem.push(p);
        giftMeshes.push(group);
    });
}

export function createDust() {
    const count = CONFIG.particles.dustCount;
    if (!count) return;

    const geometry = new THREE.TetrahedronGeometry(0.075, 0);
    const material = new THREE.MeshBasicMaterial({
        color: 0xf7e3be,
        transparent: true,
        opacity: 0.65,
    });
    const instanced = makeInstancedMesh(geometry, material, count);
    instanced.userData.isDustMesh = true;

    for (let i = 0; i < count; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.4 + Math.random() * 0.8);
        particleSystem.push(new Particle(holder, 'DUST', true, { mesh: instanced, index: i }));
    }
}

export function updateTreeVisuals(dt) {
    const t = clock.elapsedTime;
    const mix = STATE.themeMix;
    const morph = STATE.morph;
    const lightUp = STATE.lightUp;

    if (foliageMat) {
        foliageMat.uniforms.uMorph.value = morph;
        foliageMat.uniforms.uLightUp.value = lightUp;
        foliageMat.uniforms.uThemeMix.value = mix;
    }

    if (starlightMat) {
        starlightMat.uniforms.uTime.value = t;
        starlightMat.uniforms.uMorph.value = morph;
        starlightMat.uniforms.uLightUp.value = lightUp;
        starlightMat.uniforms.uThemeMix.value = mix;
    }

    const treeVisible = (1.0 - THREE.MathUtils.smoothstep(morph, 0.04, 0.6)) * THREE.MathUtils.smoothstep(lightUp, 0.15, 0.95);
    if (spiralMat && spiralRibbon) {
        _cA.setHex(THEMES.gold.ribbonColor);
        _cB.setHex(THEMES.ice.ribbonColor);
        spiralMat.color.copy(_cA).lerp(_cB, mix);
        spiralMat.opacity = 0.26 * treeVisible;
        spiralRibbon.visible = spiralMat.opacity > 0.01;
    }
    if (spiralPartMat && spiralParticles) {
        spiralPartMat.uniforms.uTime.value = t;
        spiralPartMat.uniforms.uAlpha.value = treeVisible;
        spiralPartMat.uniforms.uThemeMix.value = mix;
        spiralParticles.visible = treeVisible > 0.01;
    }

    if (floorRingGroup) {
        outerRing.rotation.y += 0.14 * dt;
        innerRing.rotation.y -= 0.18 * dt;
        floorRingGroup.userData.trackTicks.rotation.y += 0.06 * dt;

        _cA.setHex(THEMES.gold.ringOuter);
        _cB.setHex(THEMES.ice.ringOuter);
        const outerCol = _cA.clone().lerp(_cB, mix);

        _cA.setHex(THEMES.gold.ringInner);
        _cB.setHex(THEMES.ice.ringInner);
        const innerCol = _cA.clone().lerp(_cB, mix);

        outerRingMat.color.copy(outerCol);
        trackRailOuterMat.color.copy(outerCol);
        trackTicksMat.color.copy(outerCol);

        innerRingMat.color.copy(innerCol);
        trackRailInnerMat.color.copy(innerCol);
        groundGlowMat.color.copy(innerCol);

        const ringAlpha = (1.0 - THREE.MathUtils.smoothstep(morph, 0.1, 0.78)) * THREE.MathUtils.smoothstep(lightUp, 0.05, 0.7);
        outerRingMat.opacity = 0.56 * ringAlpha;
        innerRingMat.opacity = 0.54 * ringAlpha;
        trackRailOuterMat.opacity = 0.34 * ringAlpha;
        trackRailInnerMat.opacity = 0.38 * ringAlpha;
        trackTicksMat.opacity = 0.24 * ringAlpha;
        groundGlowMat.opacity = 0.22 * ringAlpha;
    }

    if (ornamentMatGold && ornamentMatAccent && ornamentMatEmerald) {
        _cA.setHex(THEMES.gold.primary);
        _cB.setHex(THEMES.ice.primary);
        ornamentMatGold.color.copy(_cA).lerp(_cB, mix);
        ornamentMatGold.emissive.setHex(0x52340a).lerp(new THREE.Color(0x4b426b), mix);

        _cA.setHex(THEMES.gold.accent);
        _cB.setHex(THEMES.ice.accent);
        ornamentMatAccent.color.copy(_cA).lerp(_cB, mix);
        ornamentMatAccent.emissive.setHex(0x3b080d).lerp(new THREE.Color(0x4a2f40), mix);

        _cA.setHex(THEMES.gold.emerald);
        _cB.setHex(THEMES.ice.emerald);
        ornamentMatEmerald.color.copy(_cA).lerp(_cB, mix);
    }

    // 礼盒随主题实时协调着色
    for (const g of giftMeshes) {
        const { bodyMat, ribbonMat, goldBox, iceBox, goldRibbon, iceRibbon } = g.userData;
        bodyMat.color.copy(goldBox).lerp(iceBox, mix);
        bodyMat.emissive.copy(bodyMat.color);
        ribbonMat.color.copy(goldRibbon).lerp(iceRibbon, mix);
        ribbonMat.emissive.copy(ribbonMat.color);
    }

    if (star) {
        star.lookAt(camera.position);
        const sReveal = THREE.MathUtils.smoothstep(lightUp, 0.7, 1.0);
        const starScale = THREE.MathUtils.lerp(1.0, 0.001, THREE.MathUtils.smoothstep(morph, 0.1, 0.7)) * Math.max(sReveal, 0.001);
        star.scale.lerp(new THREE.Vector3(starScale, starScale, starScale), damp(6, dt));

        _cA.setHex(THEMES.gold.starColor);
        _cB.setHex(THEMES.ice.starColor);
        star.material.color.copy(_cA).lerp(_cB, mix);

        _cA.setHex(THEMES.gold.starEmissive);
        _cB.setHex(THEMES.ice.starEmissive);
        star.material.emissive.copy(_cA).lerp(_cB, mix);
        star.material.emissiveIntensity = 0.68 + 0.18 * Math.sin(t * 1.9);

        _cA.setHex(THEMES.gold.haloCore);
        _cB.setHex(THEMES.ice.haloCore);
        starHaloCore.material.color.copy(_cA).lerp(_cB, mix);

        _cA.setHex(THEMES.gold.haloOuter);
        _cB.setHex(THEMES.ice.haloOuter);
        starHaloOuter.material.color.copy(_cA).lerp(_cB, mix);

        const breath = 0.88 + 0.12 * Math.sin(t * 1.9);
        starHaloCore.material.opacity = 0.68 * breath * Math.max(1 - morph, 0);
        starHaloOuter.material.opacity = 0.34 * breath * Math.max(1 - morph, 0);
    }
}
