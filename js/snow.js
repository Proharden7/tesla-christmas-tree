/**
 * V3 细雪系统：纯黑夜空下的柔和景深细雪点缀，不遮挡树冠，夜间不刺眼。
 */
import * as THREE from 'three';
import { CONFIG, STATE, THEMES } from './config.js';
import { scene, clock } from './scene.js';

const AREA = { x: 100, y: 60, z: 60 };
const RESET_BELOW = -30;
const RESET_TO = 30;

let snowSystem = null;
let snowMaterial = null;
let fallSpeeds = null;
let swayAmounts = null;

export function createSnow() {
    const count = CONFIG.particles.snowCount;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    fallSpeeds = new Float32Array(count);
    swayAmounts = new Float32Array(count);

    for (let i = 0; i < count; i++) {
        positions[i * 3] = THREE.MathUtils.randFloatSpread(AREA.x);
        positions[i * 3 + 1] = THREE.MathUtils.randFloatSpread(AREA.y);
        positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(AREA.z);
        seeds[i] = Math.random();

        fallSpeeds[i] = 3.2 + Math.random() * 6.2;
        swayAmounts[i] = 0.14 + Math.random() * 0.45;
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
                float farFade = smoothstep(88.0, 22.0, depth);
                float nearFade = smoothstep(6.0, 18.0, depth);
                vDepthAlpha = farFade * nearFade * (0.35 + 0.55 * aSeed);

                float distScale = 165.0 / max(depth, 10.0);
                gl_PointSize = (0.38 + aSeed * 0.62) * distScale * uPixelRatio;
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
                float soft = exp(-d * d * 14.0) * smoothstep(0.5, 0.25, d);
                vec3 col = mix(uGoldSnow, uIceSnow, uThemeMix);
                gl_FragColor = vec4(col, soft * vDepthAlpha * 0.44);
            }
        `,
    });

    snowSystem = new THREE.Points(geometry, snowMaterial);
    snowSystem.frustumCulled = false;
    scene.add(snowSystem);
}

export function updateSnow(dt) {
    if (!snowSystem) return;

    if (snowMaterial) {
        snowMaterial.uniforms.uThemeMix.value = STATE.themeMix;
    }

    const positions = snowSystem.geometry.attributes.position.array;
    const t = clock.elapsedTime;
    const count = CONFIG.particles.snowCount;

    for (let i = 0; i < count; i++) {
        positions[i * 3 + 1] -= fallSpeeds[i] * dt;
        positions[i * 3] += Math.sin(t * 1.5 + i) * swayAmounts[i] * dt;

        if (positions[i * 3 + 1] < RESET_BELOW) {
            positions[i * 3] = THREE.MathUtils.randFloatSpread(AREA.x);
            positions[i * 3 + 1] = RESET_TO;
            positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(AREA.z);
        }
    }

    snowSystem.geometry.attributes.position.needsUpdate = true;
}
