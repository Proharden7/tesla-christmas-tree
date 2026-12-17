/**
 * V3.3 统一双态状态机（零每帧 GC + 稳态 InstancedMesh 跳过重算）：
 * 所有物理 3D 对象（松针、金属挂球、礼盒+丝带、拍立得照片、星点灯珠）统一由
 * treePos/treeRot/baseScale ↔ scatterPos/spinSpeed 状态机驱动平滑飞散与聚合。
 * 在 TREE 稳态下跳过静态实例矩阵重算与 GPU 缓冲重传，仅旋转父容器并维持星灯闪烁。
 */
import * as THREE from 'three';
import { CONFIG, STATE } from './config.js';
import { camera, clock } from './scene.js';
import { damp } from './utils.js';

const _tmpScale = new THREE.Vector3();

export const particleSystem = [];
export const instancedMeshes = [];

let cachedGiftParticles = [];
let cachedPhotoParticles = [];
let cachedCount = -1;

let treeMatricesSettled = false;
let giftHoverDirty = false;
let fairyInstancedMesh = null;
let giftBodyInstanced = null;
let giftRibbonInstanced = null;

export function registerInstancedMesh(mesh) {
    instancedMeshes.push(mesh);
    return mesh;
}

export function invalidateTreeSettlement() {
    treeMatricesSettled = false;
}

export function markGiftHoverDirty() {
    giftHoverDirty = true;
}

function ensureParticleCaches() {
    if (cachedCount === particleSystem.length) return;
    cachedCount = particleSystem.length;
    cachedGiftParticles = [];
    cachedPhotoParticles = [];
    for (let i = 0; i < particleSystem.length; i++) {
        const p = particleSystem[i];
        if (p.type === 'GIFT') {
            cachedGiftParticles.push(p);
            if (!giftBodyInstanced && p.instances.length >= 2) {
                giftBodyInstanced = p.instances[0].mesh;
                giftRibbonInstanced = p.instances[1].mesh;
            }
        } else if (p.type === 'PHOTO') {
            cachedPhotoParticles.push(p);
        } else if (p.type === 'FAIRY' && !fairyInstancedMesh && p.instances.length) {
            fairyInstancedMesh = p.instances[0].mesh;
        }
    }
}

export function getGiftParticles() {
    ensureParticleCaches();
    return cachedGiftParticles;
}

export function getPhotoParticles() {
    ensureParticleCaches();
    return cachedPhotoParticles;
}

export class Particle {
    /**
     * @param {THREE.Object3D} mesh
     * @param {'NEEDLE'|'ORNAMENT'|'ACCENT'|'GIFT'|'FAIRY'|'PHOTO'|'DUST'} type
     * @param {boolean} isDust
     * @param {Array<{mesh: THREE.InstancedMesh, index: number}> | {mesh: THREE.InstancedMesh, index: number} | null} instanced
     */
    constructor(mesh, type, isDust = false, instanced = null) {
        this.mesh = mesh;
        this.type = type;
        this.isDust = isDust;
        this.instances = Array.isArray(instanced) ? instanced : instanced ? [instanced] : [];

        this.posTree = new THREE.Vector3();
        this.rotTree = new THREE.Euler();
        this.posScatter = new THREE.Vector3();
        this.baseScale = mesh.scale.x;

        const speedMult = type === 'PHOTO' ? 0.28 : type === 'GIFT' ? 0.95 : 1.75;
        this.spinSpeed = new THREE.Vector3(
            (Math.random() - 0.5) * speedMult,
            (Math.random() - 0.5) * speedMult,
            (Math.random() - 0.5) * speedMult
        );
        this.twinklePhase = Math.random() * Math.PI * 2;
        this.twinkleSpeed = 2.0 + Math.random() * 3.5;

        this.randomizeScatterPosition();
    }

    randomizeScatterPosition() {
        const isHero = this.type === 'GIFT' || this.type === 'PHOTO';
        const minR = this.isDust ? 11 : isHero ? 8.5 : 9.5;
        const spread = this.isDust ? 22 : isHero ? 14 : 16;
        const r = minR + Math.random() * spread;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        this.posScatter.set(
            r * Math.sin(phi) * Math.cos(theta),
            r * Math.sin(phi) * Math.sin(theta) * 0.72,
            r * Math.cos(phi)
        );
    }

    update(dt, mode, lightUp = 1) {
        const target = mode === 'SCATTER' ? this.posScatter : this.posTree;
        const moveK = this.type === 'PHOTO' || this.type === 'GIFT' ? 2.8 : 2.4;
        const prevX = this.mesh.position.x;
        const prevY = this.mesh.position.y;
        const prevZ = this.mesh.position.z;

        this.mesh.position.lerp(target, damp(moveK, dt));

        if (mode === 'SCATTER') {
            if (this.type === 'PHOTO') {
                this.mesh.lookAt(camera.position);
            } else {
                this.mesh.rotation.x += this.spinSpeed.x * dt;
                this.mesh.rotation.y += this.spinSpeed.y * dt;
                this.mesh.rotation.z += this.spinSpeed.z * dt;
            }
        } else {
            if (this.type === 'PHOTO') {
                // 紧密贴合树冠表面朝外
                this.mesh.lookAt(0, this.mesh.position.y, 0);
                this.mesh.rotateY(Math.PI);
                this.mesh.rotateX(this.rotTree.x);
                this.mesh.rotateZ(this.rotTree.z);
            } else if (this.type === 'GIFT' || this.type === 'NEEDLE') {
                const k = damp(3.5, dt);
                this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, this.rotTree.x, k);
                this.mesh.rotation.y = THREE.MathUtils.lerp(this.mesh.rotation.y, this.rotTree.y, k);
                this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, this.rotTree.z, k);
            } else {
                const k = damp(1.4, dt);
                this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, this.rotTree.x, k);
                this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, this.rotTree.z, k);
                this.mesh.rotation.y += 0.4 * dt;
            }
        }

        const scaleGoal = this.targetScale(mode, lightUp);
        const prevScale = this.mesh.scale.x;
        this.mesh.scale.lerp(_tmpScale.setScalar(scaleGoal), damp(5.2, dt));

        if (this.instances.length) {
            this.mesh.updateMatrix();
            for (let i = 0; i < this.instances.length; i++) {
                const ref = this.instances[i];
                ref.mesh.setMatrixAt(ref.index, this.mesh.matrix);
            }
        }

        // 返回该静态粒子是否仍在明显收敛中
        return (
            Math.abs(this.mesh.position.x - prevX) +
            Math.abs(this.mesh.position.y - prevY) +
            Math.abs(this.mesh.position.z - prevZ) +
            Math.abs(this.mesh.scale.x - prevScale)
        );
    }

    snapToTree() {
        this.mesh.position.copy(this.posTree);
        if (this.type === 'PHOTO') {
            this.mesh.lookAt(0, this.mesh.position.y, 0);
            this.mesh.rotateY(Math.PI);
            this.mesh.rotateX(this.rotTree.x);
            this.mesh.rotateZ(this.rotTree.z);
        } else {
            this.mesh.rotation.copy(this.rotTree);
        }
        const s = this.isDust ? 0.0001 : this.baseScale;
        this.mesh.scale.setScalar(s);
        if (this.instances.length) {
            this.mesh.updateMatrix();
            for (let i = 0; i < this.instances.length; i++) {
                const ref = this.instances[i];
                ref.mesh.setMatrixAt(ref.index, this.mesh.matrix);
            }
        }
    }

    targetScale(mode, lightUp) {
        if (lightUp < 0.05 && this.type !== 'PHOTO') return 0.0001;

        const hNorm = THREE.MathUtils.clamp((this.posTree.y + CONFIG.particles.treeHeight * 0.5) / CONFIG.particles.treeHeight, 0, 1);
        const reveal = THREE.MathUtils.smoothstep(lightUp * 1.18, hNorm - 0.14, hNorm + 0.06);

        if (this.isDust) {
            if (mode === 'TREE') return 0.0001;
            return this.baseScale * (0.75 + 0.4 * Math.sin(clock.elapsedTime * 3.2 + this.twinklePhase)) * reveal;
        }
        if (this.type === 'FAIRY') {
            const twinkle = 0.72 + 0.55 * Math.max(0, Math.sin(clock.elapsedTime * this.twinkleSpeed + this.twinklePhase));
            return this.baseScale * twinkle * reveal;
        }
        if (this.type === 'PHOTO') {
            if (mode === 'SCATTER') return this.baseScale * 1.65;
            return this.baseScale * reveal;
        }
        if (this.type === 'NEEDLE' && mode === 'SCATTER') {
            return this.baseScale * 0.45;
        }
        if (this.type === 'GIFT') {
            const hoverMul = this.mesh.userData.hovered ? 1.15 : 1.0;
            if (mode === 'SCATTER') return this.baseScale * 1.12 * hoverMul;
            return this.baseScale * hoverMul * reveal;
        }
        return this.baseScale * reveal;
    }
}

export function updateParticles(dt, mode, _focusTarget, lightUp) {
    ensureParticleCaches();

    const isTreeSettling = mode === 'TREE' && STATE.morph < 0.002 && lightUp >= 0.999;

    if (!isTreeSettling) {
        treeMatricesSettled = false;
        giftHoverDirty = false;
        for (let i = 0; i < particleSystem.length; i++) {
            particleSystem[i].update(dt, mode, lightUp);
        }
        for (let i = 0; i < instancedMeshes.length; i++) {
            instancedMeshes[i].instanceMatrix.needsUpdate = true;
        }
        return;
    }

    // TREE 稳态快速路径：仅刷新星灯闪烁与发生悬停变化的礼盒，静态树体 ~1200+ 实例零矩阵重算
    if (treeMatricesSettled) {
        for (let i = 0; i < particleSystem.length; i++) {
            const p = particleSystem[i];
            if (p.type === 'FAIRY') {
                p.update(dt, mode, lightUp);
            } else if (giftHoverDirty && p.type === 'GIFT') {
                p.update(dt, mode, lightUp);
            }
        }
        if (fairyInstancedMesh) {
            fairyInstancedMesh.instanceMatrix.needsUpdate = true;
        }
        if (giftHoverDirty) {
            if (giftBodyInstanced) giftBodyInstanced.instanceMatrix.needsUpdate = true;
            if (giftRibbonInstanced) giftRibbonInstanced.instanceMatrix.needsUpdate = true;
            giftHoverDirty = false;
        }
        return;
    }

    // 收敛过渡尾声：检查静态粒子是否已到位
    let maxDelta = 0;
    for (let i = 0; i < particleSystem.length; i++) {
        const p = particleSystem[i];
        const delta = p.update(dt, mode, lightUp);
        if (p.type !== 'FAIRY' && delta > maxDelta) {
            maxDelta = delta;
        }
    }

    if (maxDelta < 0.003) {
        for (let i = 0; i < particleSystem.length; i++) {
            const p = particleSystem[i];
            if (p.type !== 'FAIRY') {
                p.snapToTree();
            }
        }
        treeMatricesSettled = true;
    }

    for (let i = 0; i < instancedMeshes.length; i++) {
        instancedMeshes[i].instanceMatrix.needsUpdate = true;
    }
}
