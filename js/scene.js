/**
 * Three.js 场景搭建：渲染器、相机、灯光、环境贴图、Bloom 后期、轨道控制与主题切换。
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

const _bgGold = new THREE.Color(THEMES.gold.bg);
const _bgIce = new THREE.Color(THEMES.ice.bg);
const _tmpColor = new THREE.Color();

export function initScene() {
    const container = document.getElementById('canvas-container');
    const theme = THEMES[STATE.theme] || THEMES.gold;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(theme.bg);
    scene.fog = new THREE.FogExp2(theme.fog, 0.012);

    camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 1.4, CONFIG.camera.z);

    renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
    });
    renderer.setSize(window.innerWidth, window.innerHeight);

    // 检测软渲染或 Intel 集成显卡，适当限制像素比保证车机流畅
    const gl = renderer.getContext();
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    const gpuStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isLowGpu = /SwiftShader|Intel|llvmpipe/i.test(gpuStr);
    const maxPR = isLowGpu ? Math.min(CONFIG.render.pixelRatio, 1.25) : CONFIG.render.pixelRatio;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;
    container.appendChild(renderer.domElement);

    mainGroup = new THREE.Group();
    mainGroup.position.y = 1.65;
    scene.add(mainGroup);

    setupEnvironment();
    setupLights();
    setupControls();
    setupPostProcessing();

    window.addEventListener('resize', onResize);
}

function setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
}

function setupLights() {
    scene.add(new THREE.AmbientLight(0xffffff, 0.72));

    innerLight = new THREE.PointLight(0xffbb44, 3.2, 26);
    innerLight.position.set(0, 4, 0);
    mainGroup.add(innerLight);

    spotWarm = new THREE.SpotLight(0xffd077, 900);
    spotWarm.position.set(28, 42, 38);
    spotWarm.angle = 0.55;
    spotWarm.penumbra = 0.6;
    scene.add(spotWarm);

    spotCool = new THREE.SpotLight(0x66aaff, 650);
    spotCool.position.set(-28, 22, -32);
    scene.add(spotCool);

    fillLight = new THREE.DirectionalLight(0xfff0d4, 0.9);
    fillLight.position.set(0, 6, 48);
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
        0.55,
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

    if (innerLight) {
        innerLight.color.setHex(0xffbb44).lerp(new THREE.Color(0x6ecbff), mix);
    }
    if (spotWarm) {
        spotWarm.color.setHex(0xffd077).lerp(new THREE.Color(0xa6e1ff), mix);
    }
    if (fillLight) {
        fillLight.color.setHex(0xfff0d4).lerp(new THREE.Color(0xdbeeff), mix);
    }

    bloomPass.strength = THREE.MathUtils.lerp(THEMES.gold.bloomStrength, THEMES.ice.bloomStrength, mix);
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
