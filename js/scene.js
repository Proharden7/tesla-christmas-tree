/**
 * Three.js V3 物理 PBR 场景搭建：
 * - 纯正深邃夜空黑背景（#050609 / #05070e，无泥泞渐变）
 * - 程序化 Light-Dome PMREM 环境反射贴图（零外部 HDR，金属球/丝带/五角星自然高光）
 * - 真实树内/星顶光源 + 节制高阈值 UnrealBloomPass（只点亮真正发光体）
 * - 自适应桌面横屏 & 手机竖屏相机距
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { CONFIG, STATE, THEMES } from './config.js';

export let scene;
export let camera;
export let renderer;
export let composer;
export let controls;
export let mainGroup;
export let bloomPass;

export const clock = new THREE.Clock();

let hemiLight = null;
let keyLight = null;
let innerLightUpper = null;
let innerLightLower = null;
let rimLight = null;

const _bgGold = new THREE.Color(THEMES.gold.bg);
const _bgIce = new THREE.Color(THEMES.ice.bg);
const _tmpColor = new THREE.Color();

export function initScene() {
    const container = document.getElementById('canvas-container');
    const theme = THEMES[STATE.theme] || THEMES.gold;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(theme.bg);
    scene.fog = new THREE.FogExp2(theme.fog, 0.0075);

    camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 2.0, computeResponsiveCameraZ());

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
    renderer.toneMappingExposure = 1.42;
    container.appendChild(renderer.domElement);

    mainGroup = new THREE.Group();
    mainGroup.position.y = 1.4;
    scene.add(mainGroup);

    setupEnvironment();
    setupLights();
    setupControls();
    setupPostProcessing();

    window.addEventListener('resize', onResize);
}

function computeResponsiveCameraZ() {
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    if (aspect >= 1.0) return CONFIG.camera.z;
    // 竖屏手机端自动拉远相机，保证整棵树与环形小火车完整居中不裁边
    return THREE.MathUtils.clamp(CONFIG.camera.z / Math.max(aspect * 1.18, 0.62), 54, 82);
}

/**
 * 程序化 Light-Dome 环境贴图，让金属球、金星和缎带呈现真实环境高光。
 */
function setupEnvironment() {
    const domeScene = new THREE.Scene();
    domeScene.background = new THREE.Color(0x090b10);

    const makePanel = (color, intensity, pos, size) => {
        const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(size[0], size[1]),
            new THREE.MeshBasicMaterial({
                color: new THREE.Color(color).multiplyScalar(intensity),
                side: THREE.DoubleSide,
            })
        );
        mesh.position.set(...pos);
        mesh.lookAt(0, 0, 0);
        domeScene.add(mesh);
    };

    makePanel(0xfff2dc, 5.6, [10, 14, 14], [14, 10]);   // 暖金主反光灯箱
    makePanel(0xffd696, 4.2, [0, 18, 0], [18, 18]);     // 顶棚柔光漫反射
    makePanel(0x9ec4ff, 3.0, [-16, 6, -12], [14, 12]);  // 冷月光侧轮廓反射
    makePanel(0xd44852, 2.0, [0, -14, 10], [16, 8]);    // 底部暖红微弱反光

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(domeScene, 0.04).texture;
    scene.environmentIntensity = 1.45;
    pmrem.dispose();
}

function setupLights() {
    hemiLight = new THREE.HemisphereLight(0xfff6e5, 0x1e2536, 0.88);
    scene.add(hemiLight);

    keyLight = new THREE.DirectionalLight(0xfff3de, 1.68);
    keyLight.position.set(18, 28, 26);
    scene.add(keyLight);

    innerLightUpper = new THREE.PointLight(0xffad58, 4.4, 24, 1.35);
    innerLightUpper.position.set(0, 5.0, 0);
    mainGroup.add(innerLightUpper);

    innerLightLower = new THREE.PointLight(0xff9642, 3.8, 22, 1.35);
    innerLightLower.position.set(0, -4.5, 2.0);
    mainGroup.add(innerLightLower);

    rimLight = new THREE.SpotLight(0x8cb8ff, 460);
    rimLight.position.set(-28, 22, -28);
    rimLight.angle = 0.65;
    rimLight.penumbra = 0.8;
    scene.add(rimLight);
}

function setupControls() {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = CONFIG.camera.minDistance;
    controls.maxDistance = CONFIG.camera.maxDistance;
    controls.target.set(0, 0.7, 0);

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

    if (innerLightUpper) {
        innerLightUpper.color.setHex(0xffad58).lerp(new THREE.Color(0xc4b8ff), mix);
    }
    if (innerLightLower) {
        innerLightLower.color.setHex(0xff9642).lerp(new THREE.Color(0xa6d2ff), mix);
    }
    if (keyLight) {
        keyLight.color.setHex(0xfff3de).lerp(new THREE.Color(0xf0f6ff), mix);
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

    // 若用户未主动缩放拖拽，根据新长宽比自动微调相机视距
    if (!STATE.userControllingCamera && controls) {
        const targetZ = computeResponsiveCameraZ();
        const dir = camera.position.clone().sub(controls.target).normalize();
        camera.position.copy(controls.target).addScaledVector(dir, targetZ);
        controls.update();
    }

    renderer.setSize(w, h);
    composer.setSize(w, h);
    if (bloomPass) bloomPass.setSize(w, h);
}
