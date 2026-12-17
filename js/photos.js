/**
 * 拍立得照片墙：默认将 7 张主角「十九」萌宠实拍图循环挂满树身 22 张拍立得位，
 * 支持 sRGB 精准色彩呈现、本地上传照片替换与清除恢复。
 */
import * as THREE from 'three';
import { CONFIG, SHIJIU_GALLERY } from './config.js';
import { mainGroup, getMaxAnisotropy } from './scene.js';
import { Particle, particleSystem, getPhotoParticles, invalidateTreeSettlement } from './particle.js';
import {
    createBundledPolaroidTexture,
    createPolaroidFromImage,
} from './utils.js';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const photoMeshGroup = new THREE.Group();
const textureLoader = new THREE.TextureLoader();
const uploadedObjectUrls = [];

const BACKING_GEO = new THREE.BoxGeometry(1.36, 1.62, 0.05);
const BACKING_MAT = new THREE.MeshStandardMaterial({
    color: 0xc8c1b4,
    metalness: 0.06,
    roughness: 0.82,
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

export function hasCustomPhotos() {
    return photoMeshGroup.children.some((g) => !g.userData.isBundled);
}

export function getPhotoParticleByIndex(index) {
    const photos = getPhotoParticles();
    if (!photos.length) return null;
    const safeIdx = ((index % photos.length) + photos.length) % photos.length;
    return photos[safeIdx];
}

export async function loadInitialPhotos() {
    const local = await readManifest();
    if (local.length) {
        await Promise.all(local.map((name) => loadPhoto(`./images/${name}`, name, 'Local Photo')));
    }

    if (photoCount() === 0) {
        await loadShijiuGallery();
    }
}

export async function loadShijiuGallery() {
    const maxAniso = getMaxAnisotropy();
    const loadedItems = await Promise.all(
        SHIJIU_GALLERY.map(async (item, idx) => {
            try {
                const img = await loadImageElement(item.url);
                const texture = createPolaroidFromImage(img, item.title, item.subtitle, maxAniso);
                return { texture, url: item.url, title: item.title, subtitle: item.subtitle };
            } catch {
                const fallback = createBundledPolaroidTexture(idx, maxAniso);
                return { ...fallback, url: item.url };
            }
        })
    );

    const targetCount = CONFIG.photos.initialCount;
    for (let i = 0; i < targetCount; i++) {
        const item = loadedItems[i % loadedItems.length];
        addPhotoToScene(item.texture, {
            rawUrl: item.url,
            title: item.title,
            subtitle: item.subtitle,
            isBundled: true,
        });
    }
}

function loadImageElement(url) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Failed to load ${url}`));
        img.src = url;
    });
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

function loadPhoto(url, title = '圣诞回忆', subtitle = 'Merry Christmas') {
    const maxAniso = getMaxAnisotropy();
    return new Promise((resolve) => {
        textureLoader.load(
            url,
            (texture) => {
                texture.colorSpace = THREE.SRGBColorSpace;
                texture.generateMipmaps = true;
                texture.minFilter = THREE.LinearMipmapLinearFilter;
                texture.magFilter = THREE.LinearFilter;
                texture.anisotropy = Math.min(8, maxAniso);
                addPhotoToScene(texture, { rawUrl: url, title, subtitle, isBundled: false });
                resolve(true);
            },
            undefined,
            () => resolve(false)
        );
    });
}

export function addPhotoToScene(texture, meta = {}) {
    if (photoCount() >= CONFIG.photos.maxCount) {
        return false;
    }

    const width = 1.28;
    const height = 1.54;

    const backing = new THREE.Mesh(BACKING_GEO, BACKING_MAT);
    // toneMapped: false 保留 sRGB 真实色泽与十九雪白毛发层次，避免高曝光过亮或偏暗
    const photoMat = new THREE.MeshBasicMaterial({
        map: texture,
        color: 0xc8c8c8,
        side: THREE.DoubleSide,
        toneMapped: false,
    });
    const photoPlane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), photoMat);
    photoPlane.position.z = 0.032;

    const group = new THREE.Group();
    group.add(backing, photoPlane);
    group.scale.setScalar(0.84);
    group.userData = {
        photoIndex: photoCount(),
        rawUrl: meta.rawUrl || '',
        title: meta.title || '圣诞记忆',
        subtitle: meta.subtitle || 'Merry Christmas',
        isBundled: Boolean(meta.isBundled),
    };

    photoMeshGroup.add(group);
    particleSystem.push(new Particle(group, 'PHOTO'));
    invalidateTreeSettlement();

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
    const photos = getPhotoParticles();
    if (!photos.length) return;

    const fullH = CONFIG.particles.treeHeight;
    const h = fullH * 0.80;
    const stepY = h / photos.length;

    photos.forEach((p, i) => {
        const y = -h * 0.5 + stepY * i + stepY * 0.45;
        const normalizedH = THREE.MathUtils.clamp((y + fullH / 2) / fullH, 0, 1);

        const tierWave = 1.0 + 0.12 * Math.sin(normalizedH * Math.PI * 13.0);
        const r = Math.max(CONFIG.particles.treeRadius * (1.0 - normalizedH * 0.94) * tierWave, 0.9) + 0.54;
        const angle = normalizedH * Math.PI * 2 * CONFIG.photos.loops + i * GOLDEN_ANGLE;

        p.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        p.rotTree.set(-0.18, 0, ((i % 3) - 1) * 0.12);
        p.mesh.userData.photoIndex = i;

        const sAngle = (i / photos.length) * Math.PI * 2 + (i % 2) * 0.3;
        const sr = 9.5 + (i % 4) * 3.2;
        p.posScatter.set(
            Math.cos(sAngle) * sr,
            ((i % 5) - 2) * 2.5 + Math.sin(i) * 0.8,
            Math.sin(sAngle) * sr * 0.82 + 1.5
        );
    });
    invalidateTreeSettlement();
}

export function handleImageUpload(event, onUploaded) {
    const files = Array.from(event.target.files || []).filter((f) => f.type.startsWith('image/'));
    event.target.value = '';
    if (!files.length) return 0;

    const hasOnlyBundled = photoMeshGroup.children.length > 0 &&
        photoMeshGroup.children.every((g) => g.userData.isBundled);
    if (hasOnlyBundled) {
        clearAllPhotos();
    }

    const room = CONFIG.photos.maxCount - photoCount();
    if (room <= 0) return 0;

    let loaded = 0;
    const maxAniso = getMaxAnisotropy();
    const slice = files.slice(0, room);
    slice.forEach((file) => {
        const url = URL.createObjectURL(file);
        uploadedObjectUrls.push(url);
        const img = new Image();
        img.onload = () => {
            const label = file.name.replace(/\.[^.]+$/, '');
            const tex = createPolaroidFromImage(img, label, 'Uploaded Memory', maxAniso);
            addPhotoToScene(tex, { rawUrl: url, title: label, subtitle: 'Uploaded Memory', isBundled: false });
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
    while (uploadedObjectUrls.length > 0) {
        URL.revokeObjectURL(uploadedObjectUrls.pop());
    }
    const disposedTex = new Set();
    while (photoMeshGroup.children.length > 0) {
        const group = photoMeshGroup.children[0];
        photoMeshGroup.remove(group);
        const plane = group.children[1];
        if (plane?.material?.map && !disposedTex.has(plane.material.map)) {
            disposedTex.add(plane.material.map);
            plane.material.map.dispose();
        }
        if (plane?.material) plane.material.dispose();
        if (plane?.geometry) plane.geometry.dispose();
    }

    for (let i = particleSystem.length - 1; i >= 0; i--) {
        if (particleSystem[i].type === 'PHOTO') {
            particleSystem.splice(i, 1);
        }
    }
    invalidateTreeSettlement();
}
