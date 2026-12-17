/**
 * 飘雪系统：随主题平滑切换暖金微雪 / 极地冰蓝雪花。
 */
import * as THREE from 'three';
import { CONFIG, STATE, THEMES } from './config.js';
import { scene, clock } from './scene.js';
import { createGlowTexture } from './utils.js';

const AREA = { x: 100, y: 60, z: 60 };
const RESET_BELOW = -30;
const RESET_TO = 30;

let snowSystem = null;
let snowMaterial = null;
let fallSpeeds = null;
let swayAmounts = null;

const _goldSnow = new THREE.Color(THEMES.gold.snowColor);
const _iceSnow = new THREE.Color(THEMES.ice.snowColor);

export function createSnow() {
    const count = CONFIG.particles.snowCount;
    const positions = new Float32Array(count * 3);
    fallSpeeds = new Float32Array(count);
    swayAmounts = new Float32Array(count);

    for (let i = 0; i < count; i++) {
        positions[i * 3] = THREE.MathUtils.randFloatSpread(AREA.x);
        positions[i * 3 + 1] = THREE.MathUtils.randFloatSpread(AREA.y);
        positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(AREA.z);

        fallSpeeds[i] = 4.5 + Math.random() * 9.5;
        swayAmounts[i] = 0.15 + Math.random() * 0.55;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    snowMaterial = new THREE.PointsMaterial({
        color: THEMES.gold.snowColor,
        size: 0.48,
        map: createGlowTexture(32, false),
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });

    snowSystem = new THREE.Points(geometry, snowMaterial);
    snowSystem.frustumCulled = false;
    scene.add(snowSystem);
}

export function updateSnow(dt) {
    if (!snowSystem) return;

    if (snowMaterial) {
        snowMaterial.color.copy(_goldSnow).lerp(_iceSnow, STATE.themeMix);
    }

    const positions = snowSystem.geometry.attributes.position.array;
    const t = clock.elapsedTime;
    const count = CONFIG.particles.snowCount;

    for (let i = 0; i < count; i++) {
        positions[i * 3 + 1] -= fallSpeeds[i] * dt;
        positions[i * 3] += Math.sin(t * 1.8 + i) * swayAmounts[i] * dt;

        if (positions[i * 3 + 1] < RESET_BELOW) {
            positions[i * 3] = THREE.MathUtils.randFloatSpread(AREA.x);
            positions[i * 3 + 1] = RESET_TO;
            positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(AREA.z);
        }
    }

    snowSystem.geometry.attributes.position.needsUpdate = true;
}
