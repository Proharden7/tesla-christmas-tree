/**
 * 拍立得照片墙：预置高审美插画拍立得、支持本地选图挂树、清除照片与点击放大。
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { mainGroup } from './scene.js';
import { Particle, particleSystem } from './particle.js';
import {
    createBundledPolaroidTexture,
    createPolaroidFromImage,
    getBundledCardCount,
} from './utils.js';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const photoMeshGroup = new THREE.Group();
const textureLoader = new THREE.TextureLoader();

const BACKING_GEO = new THREE.BoxGeometry(1.48, 1.72, 0.05);
const BACKING_MAT = new THREE.MeshStandardMaterial({
    color: 0xd6cfc0,
    metalness: 0.08,
    roughness: 0.78,
});

let layoutQueued = false;

export function initPhotos() {
    mainGroup.add(photoMeshGroup);
}

export function photoCount() {
    return photoMeshGroup.children.length;
}

export function getPhotoMeshes() {
    return photoMeshGroup.children;
}

export function getPhotoParticleByIndex(index) {
    const photos = particleSystem.filter((p) => p.type === 'PHOTO');
    if (!photos.length) return null;
    const safeIdx = ((index % photos.length) + photos.length) % photos.length;
    return photos[safeIdx];
}

export async function loadInitialPhotos() {
    const local = await readManifest();
    if (local.length) {
        await Promise.all(local.map((name) => loadPhoto(`./images/${name}`, name)));
    }

    if (photoCount() === 0) {
        const total = getBundledCardCount();
        for (let i = 0; i < total; i++) {
            const { texture, title } = createBundledPolaroidTexture(i);
            addPhotoToScene(texture, { title, isBundled: true });
        }
    }
}

async function readManifest() {
    try {
        const res = await fetch('./images/manifest.json', { cache: 'no-cache' });
        if (!res.ok) return [];
        const list = await res.json();
        return Array.isArray(list) ? list.filter((n) => typeof n === 'string') : [];
    } catch {
        return [];
    }
}

function loadPhoto(url, title = '圣诞回忆') {
    return new Promise((resolve) => {
        textureLoader.load(
            url,
            (texture) => {
                texture.colorSpace = THREE.SRGBColorSpace;
                addPhotoToScene(texture, { title, isBundled: false });
                resolve(true);
            },
            undefined,
            () => resolve(false)
        );
    });
}

export function addPhotoToScene(texture, meta = {}) {
    if (photoCount() >= CONFIG.photos.maxCount) {
        texture.dispose();
        return false;
    }

    const width = 1.4;
    const height = 1.64;

    const backing = new THREE.Mesh(BACKING_GEO, BACKING_MAT);
    const photoMat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
    const photoPlane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), photoMat);
    photoPlane.position.z = 0.032;

    const group = new THREE.Group();
    group.add(backing, photoPlane);
    group.scale.setScalar(0.86);
    group.userData = {
        photoIndex: photoCount(),
        title: meta.title || '圣诞记忆',
        isBundled: Boolean(meta.isBundled),
    };

    photoMeshGroup.add(group);
    particleSystem.push(new Particle(group, 'PHOTO'));

    queueLayout();
    return true;
}

function queueLayout() {
    if (layoutQueued) return;
    layoutQueued = true;
    queueMicrotask(() => {
        layoutQueued = false;
        updatePhotoLayout();
    });
}

export function updatePhotoLayout() {
    const photos = particleSystem.filter((p) => p.type === 'PHOTO');
    if (!photos.length) return;

    const fullH = CONFIG.particles.treeHeight;
    const h = fullH * 0.84;
    const stepY = h / photos.length;

    photos.forEach((p, i) => {
        const y = -h / 2 + stepY * i + stepY * 0.5;
        const normalizedH = (y + fullH / 2) / fullH;

        const r = Math.max(CONFIG.particles.treeRadius * (1.0 - normalizedH), 1.2) + 2.35;
        const angle = normalizedH * Math.PI * 2 * CONFIG.photos.loops + i * GOLDEN_ANGLE;

        p.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        p.mesh.userData.photoIndex = i;

        // 散开模式下也摆在清晰可见的弧形星云区
        const sAngle = (i / photos.length) * Math.PI * 2;
        const sr = 11 + (i % 3) * 3.5;
        p.posScatter.set(
            Math.cos(sAngle) * sr,
            ((i % 5) - 2) * 2.6,
            Math.sin(sAngle) * sr * 0.75 + 2.0
        );
    });
}

export function handleImageUpload(event, onUploaded) {
    const files = Array.from(event.target.files || []).filter((f) => f.type.startsWith('image/'));
    event.target.value = '';
    if (!files.length) return 0;

    // 首次用户上传照片时，若当前全是内置占位卡，先自动清掉占位卡让树上展示用户自己的照片
    const hasOnlyBundled = photoMeshGroup.children.length > 0 &&
        photoMeshGroup.children.every((g) => g.userData.isBundled);
    if (hasOnlyBundled) {
        clearAllPhotos();
    }

    const room = CONFIG.photos.maxCount - photoCount();
    if (room <= 0) return 0;

    let loaded = 0;
    const slice = files.slice(0, room);
    slice.forEach((file) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            const label = file.name.replace(/\.[^.]+$/, '');
            const tex = createPolaroidFromImage(img, label);
            addPhotoToScene(tex, { title: label, isBundled: false });
            URL.revokeObjectURL(url);
            loaded += 1;
            if (loaded === slice.length && onUploaded) onUploaded(loaded);
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            loaded += 1;
            if (loaded === slice.length && onUploaded) onUploaded(loaded);
        };
        img.src = url;
    });

    return slice.length;
}

export function clearAllPhotos() {
    while (photoMeshGroup.children.length > 0) {
        const group = photoMeshGroup.children[0];
        photoMeshGroup.remove(group);
        const plane = group.children[1];
        if (plane?.material?.map) plane.material.map.dispose();
        if (plane?.material) plane.material.dispose();
        if (plane?.geometry) plane.geometry.dispose();
    }

    for (let i = particleSystem.length - 1; i >= 0; i--) {
        if (particleSystem[i].type === 'PHOTO') {
            particleSystem.splice(i, 1);
        }
    }
}
