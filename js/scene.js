/**
 * Three.js 场景搭建：夜空大气渐晕背景、柔和 Bloom 后期、灯光、环境贴图与轨道控制。
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { CONFIG, STATE, THEMES } from './config.js';

export let scene;
export let camera;
export let renderer;
export let composer;
export let controls;
export let mainGroup;
export let bloomPass;

export const clock = new THREE.Clock();

let innerLight = null;
let spotWarm = null;
let spotCool = null;
let fillLight = null;
let skyMat = null;

const _bgGold = new THREE.Color(THEMES.gold.bg);
const _bgIce = new THREE.Color(THEMES.ice.bg);
const _tmpColor = new THREE.Color();

export function initScene() {
    const container = document.getElementById('canvas-container');
    const theme = THEMES[STATE.theme] || THEMES.gold;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(theme.bg);
    scene.fog = new THREE.FogExp2(theme.fog, 0.0095);

    camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 1.4, CONFIG.camera.z);

    renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
    });
    renderer.setSize(window.innerWidth, window.innerHeight);

    const gl = renderer.getContext();
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    const gpuStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isLowGpu = /SwiftShader|Intel|llvmpipe/i.test(gpuStr);
    const maxPR = isLowGpu ? Math.min(CONFIG.render.pixelRatio, 1.25) : CONFIG.render.pixelRatio;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    setupSkyBackdrop();

    mainGroup = new THREE.Group();
    mainGroup.position.y = 1.65;
    scene.add(mainGroup);

    setupEnvironment();
    setupLights();
    setupControls();
    setupPostProcessing();

    window.addEventListener('resize', onResize);
}

/**
 * 全屏径向夜空大气渐晕（替代生硬死黑，暗环境车机不刺眼）。
 */
function setupSkyBackdrop() {
    skyMat = new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: {
            uThemeMix: { value: STATE.themeMix },
            uGoldCenter: { value: new THREE.Vector3(...THEMES.gold.skyCenter) },
            uGoldEdge: { value: new THREE.Vector3(...THEMES.gold.skyEdge) },
            uIceCenter: { value: new THREE.Vector3(...THEMES.ice.skyCenter) },
            uIceEdge: { value: new THREE.Vector3(...THEMES.ice.skyEdge) },
        },
        vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = vec4(position.xy, 0.9999, 1.0);
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uThemeMix;
            uniform vec3 uGoldCenter;
            uniform vec3 uGoldEdge;
            uniform vec3 uIceCenter;
            uniform vec3 uIceEdge;
            varying vec2 vUv;

            void main() {
                vec2 p = (vUv - vec2(0.5, 0.48)) * vec2(1.45, 1.15);
                float d = clamp(length(p), 0.0, 1.2);
                float falloff = smoothstep(0.0, 1.05, d);

                vec3 goldCol = mix(uGoldCenter, uGoldEdge, falloff);
                vec3 iceCol = mix(uIceCenter, uIceEdge, falloff);
                vec3 col = mix(goldCol, iceCol, uThemeMix);

                gl_FragColor = vec4(col, 1.0);
            }
        `,
    });

    const skyQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat);
    skyQuad.frustumCulled = false;
    skyQuad.renderOrder = -100;
    scene.add(skyQuad);
}

function setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.65;
    pmrem.dispose();
}

function setupLights() {
    scene.add(new THREE.AmbientLight(0xfff6ea, 0.68));

    innerLight = new THREE.PointLight(0xffaa66, 2.1, 24);
    innerLight.position.set(0, 3.5, 0);
    mainGroup.add(innerLight);

    spotWarm = new THREE.SpotLight(0xffcf8b, 520);
    spotWarm.position.set(26, 38, 36);
    spotWarm.angle = 0.58;
    spotWarm.penumbra = 0.75;
    scene.add(spotWarm);

    spotCool = new THREE.SpotLight(0x88b4ff, 380);
    spotCool.position.set(-28, 20, -30);
    scene.add(spotCool);

    fillLight = new THREE.DirectionalLight(0xffe9cf, 0.65);
    fillLight.position.set(0, 5, 44);
    scene.add(fillLight);
}

function setupControls() {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = CONFIG.camera.minDistance;
    controls.maxDistance = CONFIG.camera.maxDistance;
    controls.target.set(0, 0.9, 0);

    controls.addEventListener('start', () => {
        STATE.userControllingCamera = true;
    });
    controls.addEventListener('end', () => {
        STATE.userControllingCamera = false;
    });

    controls.update();
}

function setupPostProcessing() {
    const theme = THEMES[STATE.theme] || THEMES.gold;
    bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        theme.bloomStrength,
        theme.bloomRadius,
        theme.bloomThreshold
    );

    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloomPass);
}

export function updateSceneTheme(mix) {
    if (!scene || !bloomPass) return;

    _tmpColor.copy(_bgGold).lerp(_bgIce, mix);
    scene.background.copy(_tmpColor);
    scene.fog.color.copy(_tmpColor);

    if (skyMat) {
        skyMat.uniforms.uThemeMix.value = mix;
    }

    if (innerLight) {
        innerLight.color.setHex(0xffaa66).lerp(new THREE.Color(0xb49cff), mix);
    }
    if (spotWarm) {
        spotWarm.color.setHex(0xffcf8b).lerp(new THREE.Color(0xd2d8ff), mix);
    }
    if (fillLight) {
        fillLight.color.setHex(0xffe9cf).lerp(new THREE.Color(0xe6ecff), mix);
    }

    bloomPass.strength = THREE.MathUtils.lerp(THEMES.gold.bloomStrength, THEMES.ice.bloomStrength, mix);
    bloomPass.radius = THREE.MathUtils.lerp(THEMES.gold.bloomRadius, THEMES.ice.bloomRadius, mix);
    bloomPass.threshold = THREE.MathUtils.lerp(THEMES.gold.bloomThreshold, THEMES.ice.bloomThreshold, mix);
}

export function onResize() {
    if (!camera || !renderer || !composer) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    if (bloomPass) bloomPass.setSize(w, h);
}
