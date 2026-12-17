/**
 * 圣诞树主体构建：
 * 1. GPU 着色器星光粒子树冠（4000+ 闪烁星尘，支持树形↔星云形变、开场逐层点亮、双主题平滑渐变）
 * 2. 螺旋星轨光带（围绕树身盘旋的发光丝带）
 * 3. 双层地面光环（底部同心反旋星轨圆环）
 * 4. 树顶发光五角星与体积光晕
 * 5. InstancedMesh 立体装饰物（金属球、方块、拐杖糖）
 * 6. 6 个可点击拆开的 3D 立体礼盒（含十字丝带与蝴蝶结）
 */
import * as THREE from 'three';
import { CONFIG, STATE, THEMES } from './config.js';
import { mainGroup, camera, clock, scene } from './scene.js';
import { Particle, particleSystem, registerInstancedMesh } from './particle.js';
import { createCaneTexture, createGlowTexture, damp } from './utils.js';

let star = null;
let starHalo = null;
let starlightPoints = null;
let starlightMat = null;
let spiralRibbon = null;
let spiralMat = null;
let floorRingGroup = null;
let outerRing = null;
let innerRing = null;
let outerRingMat = null;
let innerRingMat = null;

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
    createStarlightFoliage();
    createSpiralRibbon();
    createFloorRings();
    createOrnaments();
    createStar();
    createGiftBoxes(giftsList);
}

/**
 * 1. GPU 星光粒子树冠（单次 draw call，兼容车机高帧率）。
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
        // 让底部更密、层层松枝波浪感
        const t = Math.pow(Math.random(), 0.78);
        const y = t * h - h * 0.5;
        const tierWave = 1.0 + 0.14 * Math.sin(t * Math.PI * 12.0);
        const coneR = Math.max(rBase * (1.0 - t) * tierWave, 0.25);

        const angle = Math.random() * Math.PI * 2;
        // 70% 集中在树冠外缘形成清晰轮廓，30% 填充内部体积感
        const radialBias = Math.random() < 0.7 ? 0.72 + Math.random() * 0.32 : Math.random() * 0.72;
        const r = coneR * radialBias;

        treePos[i * 3] = Math.cos(angle) * r;
        treePos[i * 3 + 1] = y;
        treePos[i * 3 + 2] = Math.sin(angle) * r;

        // 散开后的星云球壳分布
        const sr = 10 + Math.random() * 24;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        scatterPos[i * 3] = sr * Math.sin(phi) * Math.cos(theta);
        scatterPos[i * 3 + 1] = sr * Math.sin(phi) * Math.sin(theta) * 0.75;
        scatterPos[i * 3 + 2] = sr * Math.cos(phi);

        seed[i] = Math.random();
        heightNorm[i] = t;
        sizeAttr[i] = 0.65 + Math.random() * 1.65;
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

                // 开场由下而上逐层点亮
                float reveal = smoothstep(aHeightNorm - 0.14, aHeightNorm + 0.04, uLightUp * 1.18);
                vAlpha = reveal;

                vec3 pos = mix(position, aScatterPos, uMorph);

                // 微小呼吸漂浮
                float swirl = uTime * (1.1 + aSeed * 1.6) + aSeed * 6.2831;
                pos.x += sin(swirl) * (0.06 + uMorph * 0.35);
                pos.y += cos(swirl * 0.85) * (0.06 + uMorph * 0.25);

                vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
                gl_Position = projectionMatrix * mvPos;

                float twinkle = 0.72 + 0.38 * sin(uTime * (2.2 + aSeed * 4.5) + aSeed * 25.0);
                float distScale = 230.0 / max(-mvPos.z, 6.0);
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

                float core = smoothstep(0.5, 0.0, d);
                float glow = pow(core, 2.1);

                vec3 goldCol = mix(uGoldA, uGoldB, smoothstep(0.2, 0.85, vSeed));
                if (vSeed > 0.84) goldCol = mix(goldCol, uGoldC, 0.85);

                vec3 iceCol = mix(uIceA, uIceB, smoothstep(0.2, 0.85, vSeed));
                if (vSeed > 0.84) iceCol = mix(iceCol, uIceC, 0.88);

                vec3 col = mix(goldCol, iceCol, uThemeMix);
                float pulse = 0.82 + 0.28 * sin(uTime * 3.0 + vSeed * 40.0);

                gl_FragColor = vec4(col * (1.1 + glow * 0.6) * pulse, glow * vAlpha * 0.92);
            }
        `,
    });

    starlightPoints = new THREE.Points(geo, starlightMat);
    starlightPoints.frustumCulled = false;
    mainGroup.add(starlightPoints);
}

/**
 * 2. 围绕树身的螺旋发光星轨丝带。
 */
function createSpiralRibbon() {
    const pts = [];
    const turns = 5.4;
    const steps = 160;
    const h = CONFIG.particles.treeHeight;
    const rBase = CONFIG.particles.treeRadius + 0.65;

    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = -h * 0.5 + t * (h + 0.5);
        const r = Math.max(rBase * (1.0 - t * 0.96), 0.35);
        const angle = t * Math.PI * 2 * turns;
        pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 180, 0.085, 8, false);
    spiralMat = new THREE.MeshBasicMaterial({
        color: THEMES.gold.ribbonColor,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });

    spiralRibbon = new THREE.Mesh(geo, spiralMat);
    mainGroup.add(spiralRibbon);
}

/**
 * 3. 树底双层发光同心圆环。
 */
function createFloorRings() {
    floorRingGroup = new THREE.Group();
    floorRingGroup.position.set(0, -CONFIG.particles.treeHeight / 2 + 0.55, 0);

    const makeRingPoints = (radius, count, jitter = 0.25) => {
        const pos = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.04;
            const r = radius + (Math.random() - 0.5) * jitter;
            pos[i * 3] = Math.cos(a) * r;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 0.12;
            pos[i * 3 + 2] = Math.sin(a) * r;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        return g;
    };

    const dotTex = createGlowTexture(32, false);
    outerRingMat = new THREE.PointsMaterial({
        color: THEMES.gold.ringOuter,
        size: 0.42,
        map: dotTex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    innerRingMat = new THREE.PointsMaterial({
        color: THEMES.gold.ringInner,
        size: 0.36,
        map: dotTex,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });

    outerRing = new THREE.Points(makeRingPoints(11.4, 240, 0.35), outerRingMat);
    innerRing = new THREE.Points(makeRingPoints(8.8, 180, 0.28), innerRingMat);

    // 额外一层细微线框光圈增强仪式感
    const subtleCircle = new THREE.Mesh(
        new THREE.RingGeometry(10.0, 10.12, 96),
        new THREE.MeshBasicMaterial({
            color: THEMES.gold.ringOuter,
            transparent: true,
            opacity: 0.25,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        })
    );
    subtleCircle.rotation.x = Math.PI / 2;

    floorRingGroup.add(outerRing, innerRing, subtleCircle);
    floorRingGroup.userData.subtleCircle = subtleCircle;
    scene.add(floorRingGroup);
}

/**
 * 4. 立体装饰物（InstancedMesh）。
 */
function createOrnaments() {
    const caneCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.5, 0),
        new THREE.Vector3(0, 0.3, 0),
        new THREE.Vector3(0.1, 0.5, 0),
        new THREE.Vector3(0.3, 0.4, 0),
    ]);

    const geo = {
        sphere: new THREE.SphereGeometry(0.42, 24, 24),
        box: new THREE.BoxGeometry(0.48, 0.48, 0.48),
        cane: new THREE.TubeGeometry(caneCurve, 14, 0.075, 8, false),
    };

    ornamentMatGold = new THREE.MeshStandardMaterial({
        color: THEMES.gold.primary,
        metalness: 0.92,
        roughness: 0.14,
        emissive: 0x664400,
        emissiveIntensity: 0.45,
    });
    ornamentMatEmerald = new THREE.MeshStandardMaterial({
        color: THEMES.gold.emerald,
        metalness: 0.35,
        roughness: 0.45,
        emissive: 0x052815,
        emissiveIntensity: 0.3,
    });
    ornamentMatAccent = new THREE.MeshPhysicalMaterial({
        color: THEMES.gold.accent,
        metalness: 0.3,
        roughness: 0.2,
        clearcoat: 1.0,
        emissive: 0x440505,
        emissiveIntensity: 0.35,
    });
    const caneMat = new THREE.MeshStandardMaterial({ map: createCaneTexture(), roughness: 0.38 });

    const kinds = [
        { type: 'GOLD_SPHERE', geo: geo.sphere, mat: ornamentMatGold, weight: 0.38 },
        { type: 'GOLD_BOX',    geo: geo.box,    mat: ornamentMatGold, weight: 0.22 },
        { type: 'BOX',         geo: geo.box,    mat: ornamentMatEmerald, weight: 0.20 },
        { type: 'RED',         geo: geo.sphere, mat: ornamentMatAccent, weight: 0.15 },
        { type: 'CANE',        geo: geo.cane,   mat: caneMat, weight: 0.05 },
    ];

    const counts = rollKinds(kinds, CONFIG.particles.ornamentCount);
    kinds.forEach((kind, k) => {
        const total = counts[k];
        if (!total) return;
        const instanced = makeInstancedMesh(kind.geo, kind.mat, total);
        for (let i = 0; i < total; i++) {
            const holder = new THREE.Object3D();
            holder.scale.setScalar(0.42 + Math.random() * 0.48);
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
 * 5. 树顶发光五角星与体积光晕。
 */
function createStar() {
    const shape = new THREE.Shape();
    const points = 5;
    const outerRadius = 1.65;
    const innerRadius = 0.72;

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
        depth: 0.36,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.1,
        bevelSegments: 2,
    });
    geometry.center();

    const material = new THREE.MeshStandardMaterial({
        color: THEMES.gold.starColor,
        emissive: THEMES.gold.starEmissive,
        emissiveIntensity: 1.5,
        metalness: 0.9,
        roughness: 0.08,
    });

    star = new THREE.Mesh(geometry, material);
    star.position.set(0, CONFIG.particles.treeHeight / 2 + 1.35, 0);

    const haloMat = new THREE.SpriteMaterial({
        map: createGlowTexture(128, true),
        color: THEMES.gold.starColor,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    starHalo = new THREE.Sprite(haloMat);
    starHalo.scale.set(11.0, 11.0, 1);
    star.add(starHalo);

    mainGroup.add(star);
}

/**
 * 6. 树下及散开空间里的 6 个可点击 3D 礼盒（盒身 + 十字丝带 + 蝴蝶结）。
 */
function createGiftBoxes(giftsList) {
    const count = giftsList.length;
    const baseY = -CONFIG.particles.treeHeight / 2 - 0.15;

    giftsList.forEach((gift, idx) => {
        const group = new THREE.Group();
        const boxW = 1.65 + (idx % 2) * 0.25;
        const boxH = 1.35 + ((idx + 1) % 2) * 0.22;
        const boxD = 1.65 + (idx % 3 === 0 ? 0.2 : 0);

        const bodyMat = new THREE.MeshStandardMaterial({
            color: gift.boxColor,
            metalness: 0.25,
            roughness: 0.35,
            emissive: gift.boxColor,
            emissiveIntensity: 0.18,
        });
        const ribbonMat = new THREE.MeshStandardMaterial({
            color: gift.ribbonColor,
            metalness: 0.85,
            roughness: 0.18,
            emissive: gift.ribbonColor,
            emissiveIntensity: 0.28,
        });

        const body = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), bodyMat);
        // 盒盖略宽
        const lid = new THREE.Mesh(new THREE.BoxGeometry(boxW + 0.12, 0.24, boxD + 0.12), bodyMat);
        lid.position.y = boxH / 2 + 0.08;

        // 十字丝带
        const ribA = new THREE.Mesh(new THREE.BoxGeometry(boxW + 0.16, boxH + 0.26, 0.22), ribbonMat);
        ribA.position.y = 0.04;
        const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.22, boxH + 0.26, boxD + 0.16), ribbonMat);
        ribB.position.y = 0.04;

        // 顶部蝴蝶结双环
        const bowGeo = new THREE.TorusGeometry(0.26, 0.075, 10, 20);
        const bowL = new THREE.Mesh(bowGeo, ribbonMat);
        bowL.position.set(-0.22, boxH / 2 + 0.3, 0);
        bowL.rotation.set(0.3, 0.2, 0.55);
        const bowR = new THREE.Mesh(bowGeo, ribbonMat);
        bowR.position.set(0.22, boxH / 2 + 0.3, 0);
        bowR.rotation.set(0.3, -0.2, -0.55);

        group.add(body, lid, ribA, ribB, bowL, bowR);
        group.userData = { giftIndex: idx, hovered: false };

        // 在树底呈半圆错落环绕（偏向前侧便于第一眼可见与点击）
        const angle = -Math.PI * 0.85 + (idx / Math.max(count - 1, 1)) * Math.PI * 1.7;
        const radius = 7.4 + (idx % 2) * 1.55;
        const p = new Particle(group, 'GIFT');
        p.posTree.set(Math.cos(angle) * radius, baseY + boxH * 0.35, Math.sin(angle) * radius);
        // 散开模式时落在前景容易点击的区域
        const scatterAngle = (idx / count) * Math.PI * 2;
        p.posScatter.set(
            Math.cos(scatterAngle) * 11.5,
            ((idx % 3) - 1) * 4.5,
            Math.sin(scatterAngle) * 9.5 + 3.5
        );
        group.position.copy(p.posTree);
        group.rotation.y = -angle + Math.PI / 2;

        mainGroup.add(group);
        particleSystem.push(p);
        giftMeshes.push(group);
    });
}

/**
 * 悬浮金尘（散开星云时点亮）。
 */
export function createDust() {
    const count = CONFIG.particles.dustCount;
    if (!count) return;

    const geometry = new THREE.TetrahedronGeometry(0.085, 0);
    const material = new THREE.MeshBasicMaterial({
        color: 0xffeebb,
        transparent: true,
        opacity: 0.78,
    });
    const instanced = makeInstancedMesh(geometry, material, count);
    instanced.userData.isDustMesh = true;

    for (let i = 0; i < count; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.45 + Math.random() * 0.95);
        particleSystem.push(new Particle(holder, 'DUST', true, { mesh: instanced, index: i }));
    }
}

/**
 * 每帧更新树冠着彩、螺旋光带、双地面光环和顶端星星。
 */
export function updateTreeVisuals(dt) {
    const t = clock.elapsedTime;
    const mix = STATE.themeMix;
    const morph = STATE.morph;
    const lightUp = STATE.lightUp;

    if (starlightMat) {
        starlightMat.uniforms.uTime.value = t;
        starlightMat.uniforms.uMorph.value = morph;
        starlightMat.uniforms.uLightUp.value = lightUp;
        starlightMat.uniforms.uThemeMix.value = mix;
    }

    if (spiralMat && spiralRibbon) {
        _cA.setHex(THEMES.gold.ribbonColor);
        _cB.setHex(THEMES.ice.ribbonColor);
        spiralMat.color.copy(_cA).lerp(_cB, mix);
        const treeVisible = (1.0 - THREE.MathUtils.smoothstep(morph, 0.05, 0.65)) * THREE.MathUtils.smoothstep(lightUp, 0.15, 0.95);
        spiralMat.opacity = 0.76 * treeVisible;
        spiralRibbon.visible = spiralMat.opacity > 0.01;
    }

    if (floorRingGroup) {
        outerRing.rotation.y += 0.18 * dt;
        innerRing.rotation.y -= 0.25 * dt;

        _cA.setHex(THEMES.gold.ringOuter);
        _cB.setHex(THEMES.ice.ringOuter);
        outerRingMat.color.copy(_cA).lerp(_cB, mix);
        floorRingGroup.userData.subtleCircle.material.color.copy(outerRingMat.color);

        _cA.setHex(THEMES.gold.ringInner);
        _cB.setHex(THEMES.ice.ringInner);
        innerRingMat.color.copy(_cA).lerp(_cB, mix);

        const ringAlpha = (1.0 - THREE.MathUtils.smoothstep(morph, 0.1, 0.8)) * THREE.MathUtils.smoothstep(lightUp, 0.05, 0.7);
        outerRingMat.opacity = 0.85 * ringAlpha;
        innerRingMat.opacity = 0.78 * ringAlpha;
        floorRingGroup.userData.subtleCircle.material.opacity = 0.26 * ringAlpha;
    }

    if (ornamentMatGold && ornamentMatAccent && ornamentMatEmerald) {
        _cA.setHex(THEMES.gold.primary);
        _cB.setHex(THEMES.ice.primary);
        ornamentMatGold.color.copy(_cA).lerp(_cB, mix);
        ornamentMatGold.emissive.setHex(0x664400).lerp(new THREE.Color(0x1e5c8a), mix);

        _cA.setHex(THEMES.gold.accent);
        _cB.setHex(THEMES.ice.accent);
        ornamentMatAccent.color.copy(_cA).lerp(_cB, mix);
        ornamentMatAccent.emissive.setHex(0x440505).lerp(new THREE.Color(0x0d2d66), mix);

        _cA.setHex(THEMES.gold.emerald);
        _cB.setHex(THEMES.ice.emerald);
        ornamentMatEmerald.color.copy(_cA).lerp(_cB, mix);
    }

    if (star) {
        star.lookAt(camera.position);
        const sReveal = THREE.MathUtils.smoothstep(lightUp, 0.7, 1.0);
        const starScale = THREE.MathUtils.lerp(1.0, 0.001, THREE.MathUtils.smoothstep(morph, 0.1, 0.7)) * Math.max(sReveal, 0.001);
        star.scale.lerp(new THREE.Vector3(starScale, starScale, starScale), damp(6, dt));

        _cA.setHex(THEMES.gold.starColor);
        _cB.setHex(THEMES.ice.starColor);
        star.material.color.copy(_cA).lerp(_cB, mix);
        starHalo.material.color.copy(star.material.color);

        _cA.setHex(THEMES.gold.starEmissive);
        _cB.setHex(THEMES.ice.starEmissive);
        star.material.emissive.copy(_cA).lerp(_cB, mix);
        star.material.emissiveIntensity = 1.35 + 0.38 * Math.sin(t * 2.1);
        starHalo.material.opacity = (0.72 + 0.18 * Math.sin(t * 2.1)) * Math.max(1 - morph, 0);
    }
}
