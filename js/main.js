/**
 * 主入口：初始化场景、粒子树、拍立得、礼盒交互、WebGL 射线点击与演示控制钩子。
 */
import * as THREE from 'three';
import { CONFIG, STATE, applyQuality, resolveInitialTheme } from './config.js';
import { initScene, composer, controls, mainGroup, camera, renderer, clock, updateSceneTheme } from './scene.js';
import { createTree, createDust, updateTreeVisuals, getGiftRaycastTarget } from './tree.js';
import { createSnow, updateSnow } from './snow.js';
import { initPhotos, loadInitialPhotos, getPhotoMeshes, photoCount } from './photos.js';
import { updateParticles, getGiftParticles, markGiftHoverDirty } from './particle.js';
import { loadGifts } from './gifts.js';
import { damp } from './utils.js';
import {
    initUI,
    hideLoader,
    setTheme,
    openGiftModal,
    zoomPhotoByIndex,
    closeAllModals,
    setUiHidden,
    syncModeButtons,
    exitPhotoFocus,
} from './ui.js';

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };
let introAnim = null;
let manualMode = false;

function boot() {
    resolveInitialTheme();
    const tier = applyQuality();
    console.info(
        `[tesla-tree] quality=${tier} ornaments=${CONFIG.particles.ornamentCount} starlight=${CONFIG.particles.starlightCount}`
    );

    const gifts = loadGifts();

    initScene();
    createTree();
    createDust();
    createSnow();
    initPhotos();
    initUI(gifts);
    bindCanvasInteractions();
    exposeDemoHook();

    animate();
    hideLoader();
    loadInitialPhotos();
}

function bindCanvasInteractions() {
    const dom = renderer.domElement;

    dom.addEventListener('pointerdown', (e) => {
        pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        if (document.querySelector('.modal-backdrop:not([hidden])')) return;
        const hit = raycastInteractive(e.clientX, e.clientY);
        const giftParticles = getGiftParticles();
        let hoverChanged = false;
        for (let i = 0; i < giftParticles.length; i++) {
            const p = giftParticles[i];
            const nextHovered = hit?.type === 'gift' && hit.instanceId === i;
            if (Boolean(p.mesh.userData.hovered) !== nextHovered) {
                p.mesh.userData.hovered = nextHovered;
                hoverChanged = true;
            }
        }
        if (hoverChanged) markGiftHoverDirty();
        dom.style.cursor = hit ? 'pointer' : 'grab';
    });

    dom.addEventListener('pointerup', (e) => {
        const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        if (moveDist > 8) return; // 拖拽旋转不触发点击

        const hit = raycastInteractive(e.clientX, e.clientY);
        if (!hit) return;

        if (hit.type === 'gift') {
            openGiftModal(hit.index);
        } else if (hit.type === 'photo') {
            zoomPhotoByIndex(hit.index);
        }
    });
}

function raycastInteractive(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointerNDC, camera);

    const giftInstanced = getGiftRaycastTarget();
    if (giftInstanced) {
        const giftHits = raycaster.intersectObject(giftInstanced, false);
        if (giftHits.length && typeof giftHits[0].instanceId === 'number') {
            const instanceId = giftHits[0].instanceId;
            return { type: 'gift', instanceId, index: instanceId % 6 };
        }
    }

    const photoHits = raycaster.intersectObjects(getPhotoMeshes(), true);
    if (photoHits.length) {
        let obj = photoHits[0].object;
        while (obj && obj.userData.photoIndex === undefined) obj = obj.parent;
        if (obj) return { type: 'photo', index: obj.userData.photoIndex };
    }

    return null;
}

function animate() {
    if (!manualMode) {
        requestAnimationFrame(animate);
    }

    const dt = Math.min(clock.getDelta(), 0.1);
    renderFrame(dt);
}

function renderFrame(dt) {
    // 主题色彩平滑插值
    const targetMix = STATE.theme === 'ice' ? 1 : 0;
    STATE.themeMix = THREE.MathUtils.lerp(STATE.themeMix, targetMix, damp(4.5, dt));
    updateSceneTheme(STATE.themeMix);

    // 树形 ↔ 星云形变平滑插值
    const targetMorph = STATE.mode === 'TREE' ? 0 : 1;
    STATE.morph = THREE.MathUtils.lerp(STATE.morph, targetMorph, damp(2.8, dt));
    if (targetMorph === 0 && STATE.morph < 0.0008) STATE.morph = 0;
    else if (targetMorph === 1 && STATE.morph > 0.9992) STATE.morph = 1;

    // 开场点亮动画推进
    if (introAnim) {
        introAnim.elapsed += dt;
        const p = Math.min(introAnim.elapsed / introAnim.duration, 1);
        // easeOutCubic
        STATE.lightUp = 1 - Math.pow(1 - p, 3);
        if (p >= 1) introAnim = null;
    }

    updateRotation(dt);

    updateParticles(dt, STATE.mode, STATE.focusTarget, STATE.lightUp);
    updateTreeVisuals(dt);
    updateSnow(dt);

    controls.update();
    composer.render();
}

function updateRotation(dt) {
    if (STATE.mode === 'SCATTER' && STATE.hand.detected) {
        const targetY = STATE.hand.x * Math.PI * 0.9;
        const targetX = STATE.hand.y * Math.PI * 0.25;
        STATE.rotation.y += (targetY - STATE.rotation.y) * 3.0 * dt;
        STATE.rotation.x += (targetX - STATE.rotation.x) * 3.0 * dt;
    } else if (!STATE.userControllingCamera) {
        const baseSpeed = STATE.rotationSpeed;
        const spin = STATE.photoLightboxOpen
            ? baseSpeed * 0.25
            : STATE.mode === 'TREE'
                ? baseSpeed
                : baseSpeed * 0.45;
        STATE.rotation.y += spin * dt;
        if (STATE.mode === 'TREE') {
            STATE.rotation.x += (0 - STATE.rotation.x) * 2.5 * dt;
        }
    }

    mainGroup.rotation.y = STATE.rotation.y;
    mainGroup.rotation.x = STATE.rotation.x;
}

/**
 * 确定性视频录制 & 自动化测试钩子。
 */
function exposeDemoHook() {
    window.__XMAS_DEMO__ = {
        setTheme(name, instant = false) {
            setTheme(name, instant);
        },
        scatter() {
            exitPhotoFocus();
            STATE.mode = 'SCATTER';
            STATE.focusTarget = null;
            syncModeButtons();
        },
        gather() {
            exitPhotoFocus();
            STATE.mode = 'TREE';
            STATE.focusTarget = null;
            syncModeButtons();
        },
        zoomPhoto(index = 0) {
            return zoomPhotoByIndex(index);
        },
        openGift(index = 0) {
            openGiftModal(index);
        },
        closeModals() {
            closeAllModals();
        },
        setUiHidden(hidden, opts = { showRestorePill: true }) {
            setUiHidden(hidden, opts);
        },
        playIntroLightUp(durationSec = 2.6) {
            STATE.lightUp = 0;
            introAnim = { elapsed: 0, duration: Math.max(durationSec, 0.2) };
        },
        setRotationSpeed(n) {
            STATE.rotationSpeed = Number(n) || 0;
        },
        setRotation(y = 0, x = 0) {
            STATE.rotation.y = y;
            STATE.rotation.x = x;
        },
        setManualStep(enabled) {
            manualMode = Boolean(enabled);
            if (manualMode) {
                clock.stop();
            } else {
                clock.start();
                animate();
            }
        },
        step(dt = 1 / 30) {
            clock.elapsedTime += dt;
            renderFrame(dt);
        },
        getState() {
            return {
                theme: STATE.theme,
                mode: STATE.mode,
                morph: STATE.morph,
                lightUp: STATE.lightUp,
                uiHidden: STATE.uiHidden,
                photoLightboxOpen: STATE.photoLightboxOpen,
                focusIndex: STATE.focusIndex,
                quality: CONFIG.activeQuality,
                photoCount: photoCount(),
            };
        },
    };
}

boot();
