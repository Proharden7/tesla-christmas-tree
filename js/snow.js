/**
 * V3.1 三层"碎碎星光飘雪"夜空氛围系统：
 * - Layer A：远景闪烁微星幕（~750 颗，全画幅铺满 16:9 与 9:16 角落，独立相位微闪烁）
 * - Layer B：中景飘落雪花与细碎星芒（~560 颗，轻柔飘落+微风摆动+景深衰减）
 * - Layer C：树周与铁轨旁缓缓升腾的精灵金尘/冰晶微粒（~320 颗，向上浮升点亮夜空仪式感）
 */
import * as THREE from 'three';
import { CONFIG, STATE, THEMES } from './config.js';
import { scene, clock } from './scene.js';

const SNOW_AREA = { x: 110, y: 72, z: 75 };
const SNOW_MIN_Y = -36;
const SNOW_MAX_Y = 36;

const MOTE_MIN_Y = -14;
const MOTE_MAX_Y = 18;

let farStars = null;
let farStarMat = null;

let snowSystem = null;
let snowMaterial = null;
let fallSpeeds = null;
let swayAmounts = null;

let risingMotes = null;
let risingMat = null;
let riseSpeeds = null;
let moteRadii = null;
let moteAngles = null;

export function createSnow() {
    createFarStarfield();
    createMidSnow();
    createRisingMotes();
}

/**
 * Layer A：远景闪烁微星幕。
 */
function createFarStarfield() {
    const count = CONFIG.particles.farStarCount || 650;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
        positions[i * 3] = THREE.MathUtils.randFloatSpread(190);
        positions[i * 3 + 1] = THREE.MathUtils.randFloatSpread(145);
        positions[i * 3 + 2] = -52 + Math.random() * 40; // 背景深处，不遮挡树体
        seeds[i] = Math.random();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    farStarMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uTime: { value: 0 },
            uThemeMix: { value: STATE.themeMix },
            uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, CONFIG.render.pixelRatio) },
            uGoldCol: { value: new THREE.Color(0xffe9c4) },
            uIceCol: { value: new THREE.Color(0xdbeaff) },
        },
        vertexShader: /* glsl */ `
            attribute float aSeed;
            uniform float uTime;
            uniform float uPixelRatio;
            varying float vAlpha;

            void main() {
                vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mvPos;

                float twinkle = 0.42 + 0.58 * (0.5 + 0.5 * sin(uTime * (1.2 + aSeed * 3.0) + aSeed * 42.0));
                vAlpha = twinkle * (0.45 + 0.45 * aSeed);

                float distScale = 210.0 / max(-mvPos.z, 18.0);
                gl_PointSize = (0.42 + aSeed * 0.72) * distScale * uPixelRatio;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uThemeMix;
            uniform vec3 uGoldCol;
            uniform vec3 uIceCol;
            varying float vAlpha;

            void main() {
                vec2 uv = gl_PointCoord - 0.5;
                float d = length(uv);
                if (d > 0.5) discard;
                float core = exp(-d * d * 18.0);
                vec3 col = mix(uGoldCol, uIceCol, uThemeMix);
                gl_FragColor = vec4(col, core * vAlpha * 0.85);
            }
        `,
    });

    farStars = new THREE.Points(geo, farStarMat);
    farStars.frustumCulled = false;
    scene.add(farStars);
}

/**
 * Layer B：中景飘落碎雪与柔和散景雪花。
 */
function createMidSnow() {
    const count = CONFIG.particles.snowCount;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    fallSpeeds = new Float32Array(count);
    swayAmounts = new Float32Array(count);

    for (let i = 0; i < count; i++) {
        positions[i * 3] = THREE.MathUtils.randFloatSpread(SNOW_AREA.x);
        positions[i * 3 + 1] = THREE.MathUtils.randFloatSpread(SNOW_AREA.y);
        positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(SNOW_AREA.z);
        seeds[i] = Math.random();

        fallSpeeds[i] = 3.0 + Math.random() * 5.8;
        swayAmounts[i] = 0.16 + Math.random() * 0.5;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    snowMaterial = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uThemeMix: { value: STATE.themeMix },
            uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, CONFIG.render.pixelRatio) },
            uGoldSnow: { value: new THREE.Color(THEMES.gold.snowColor) },
            uIceSnow: { value: new THREE.Color(THEMES.ice.snowColor) },
        },
        vertexShader: /* glsl */ `
            attribute float aSeed;
            uniform float uPixelRatio;
            varying float vDepthAlpha;

            void main() {
                vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mvPos;

                float depth = -mvPos.z;
                float farFade = smoothstep(95.0, 20.0, depth);
                float nearFade = smoothstep(6.0, 16.0, depth);
                vDepthAlpha = farFade * nearFade * (0.48 + 0.52 * aSeed);

                float distScale = 185.0 / max(depth, 10.0);
                float baseSize = aSeed > 0.85 ? (0.95 + aSeed * 0.6) : (0.42 + aSeed * 0.68);
                gl_PointSize = baseSize * distScale * uPixelRatio;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uThemeMix;
            uniform vec3 uGoldSnow;
            uniform vec3 uIceSnow;
            varying float vDepthAlpha;

            void main() {
                if (vDepthAlpha <= 0.01) discard;
                vec2 uv = gl_PointCoord - 0.5;
                float d = length(uv);
                if (d > 0.5) discard;
                float soft = exp(-d * d * 12.5) * smoothstep(0.5, 0.2, d);
                vec3 col = mix(uGoldSnow, uIceSnow, uThemeMix);
                gl_FragColor = vec4(col, soft * vDepthAlpha * 0.72);
            }
        `,
    });

    snowSystem = new THREE.Points(geometry, snowMaterial);
    snowSystem.frustumCulled = false;
    scene.add(snowSystem);
}

/**
 * Layer C：树周与铁轨旁缓缓升腾的细碎金色/冰晶尘粒。
 */
function createRisingMotes() {
    const count = CONFIG.particles.risingMoteCount || 280;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    riseSpeeds = new Float32Array(count);
    moteRadii = new Float32Array(count);
    moteAngles = new Float32Array(count);

    for (let i = 0; i < count; i++) {
        const r = 4.5 + Math.random() * 12.5;
        const a = Math.random() * Math.PI * 2;
        const y = MOTE_MIN_Y + Math.random() * (MOTE_MAX_Y - MOTE_MIN_Y);

        moteRadii[i] = r;
        moteAngles[i] = a;
        riseSpeeds[i] = 0.75 + Math.random() * 1.45;
        seeds[i] = Math.random();

        positions[i * 3] = Math.cos(a) * r;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = Math.sin(a) * r;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    risingMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uTime: { value: 0 },
            uThemeMix: { value: STATE.themeMix },
            uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, CONFIG.render.pixelRatio) },
            uGoldMote: { value: new THREE.Color(0xffd27a) },
            uIceMote: { value: new THREE.Color(0xcce4ff) },
        },
        vertexShader: /* glsl */ `
            attribute float aSeed;
            uniform float uTime;
            uniform float uPixelRatio;
            varying float vAlpha;

            void main() {
                vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mvPos;

                float yFade = smoothstep(-14.0, -9.0, position.y) * smoothstep(18.0, 12.0, position.y);
                float twinkle = 0.5 + 0.5 * sin(uTime * (2.2 + aSeed * 3.2) + aSeed * 30.0);
                vAlpha = yFade * twinkle * (0.55 + 0.45 * aSeed);

                float distScale = 195.0 / max(-mvPos.z, 10.0);
                gl_PointSize = (0.48 + aSeed * 0.78) * distScale * uPixelRatio;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uThemeMix;
            uniform vec3 uGoldMote;
            uniform vec3 uIceMote;
            varying float vAlpha;

            void main() {
                if (vAlpha <= 0.01) discard;
                vec2 uv = gl_PointCoord - 0.5;
                float d = length(uv);
                if (d > 0.5) discard;
                float glow = exp(-d * d * 15.0);
                vec3 col = mix(uGoldMote, uIceMote, uThemeMix);
                gl_FragColor = vec4(col * 1.25, glow * vAlpha * 0.85);
            }
        `,
    });

    risingMotes = new THREE.Points(geo, risingMat);
    risingMotes.frustumCulled = false;
    scene.add(risingMotes);
}

export function updateSnow(dt) {
    const t = clock.elapsedTime;
    const mix = STATE.themeMix;

    if (farStarMat) {
        farStarMat.uniforms.uTime.value = t;
        farStarMat.uniforms.uThemeMix.value = mix;
    }

    if (snowSystem && snowMaterial) {
        snowMaterial.uniforms.uThemeMix.value = mix;
        const positions = snowSystem.geometry.attributes.position.array;
        const count = CONFIG.particles.snowCount;

        for (let i = 0; i < count; i++) {
            positions[i * 3 + 1] -= fallSpeeds[i] * dt;
            positions[i * 3] += Math.sin(t * 1.5 + i) * swayAmounts[i] * dt;

            if (positions[i * 3 + 1] < SNOW_MIN_Y) {
                positions[i * 3] = THREE.MathUtils.randFloatSpread(SNOW_AREA.x);
                positions[i * 3 + 1] = SNOW_MAX_Y;
                positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(SNOW_AREA.z);
            }
        }
        snowSystem.geometry.attributes.position.needsUpdate = true;
    }

    if (risingMotes && risingMat) {
        risingMat.uniforms.uTime.value = t;
        risingMat.uniforms.uThemeMix.value = mix;

        const pos = risingMotes.geometry.attributes.position.array;
        const count = CONFIG.particles.risingMoteCount || 280;
        for (let i = 0; i < count; i++) {
            pos[i * 3 + 1] += riseSpeeds[i] * dt;
            moteAngles[i] += 0.12 * dt;
            pos[i * 3] = Math.cos(moteAngles[i]) * moteRadii[i];
            pos[i * 3 + 2] = Math.sin(moteAngles[i]) * moteRadii[i];

            if (pos[i * 3 + 1] > MOTE_MAX_Y) {
                pos[i * 3 + 1] = MOTE_MIN_Y;
            }
        }
        risingMotes.geometry.attributes.position.needsUpdate = true;
    }
}
