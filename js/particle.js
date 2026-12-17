/**
 * 粒子状态插值引擎：管理装饰物、拍立得照片与 3D 礼盒在「树形 / 星云 / 放大聚焦」间的平滑过渡。
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { camera, mainGroup, clock } from './scene.js';
import { damp } from './utils.js';

const _tmpScale = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _invMatrix = new THREE.Matrix4();
const _focusWorld = new THREE.Vector3();

export const particleSystem = [];
export const instancedMeshes = [];

export function registerInstancedMesh(mesh) {
    instancedMeshes.push(mesh);
    return mesh;
}

export class Particle {
    /**
     * @param {THREE.Object3D} mesh
     * @param {'BOX'|'GOLD_BOX'|'GOLD_SPHERE'|'RED'|'CANE'|'PHOTO'|'GIFT'|'DUST'} type
     * @param {boolean} isDust
     * @param {{mesh: THREE.InstancedMesh, index: number} | null} instanced
     */
    constructor(mesh, type, isDust = false, instanced = null) {
        this.mesh = mesh;
        this.type = type;
        this.isDust = isDust;
        this.instanced = instanced;

        this.posTree = new THREE.Vector3();
        this.posScatter = new THREE.Vector3();
        this.baseScale = mesh.scale.x;

        const speedMult = type === 'PHOTO' || type === 'GIFT' ? 0.28 : 1.8;
        this.spinSpeed = new THREE.Vector3(
            (Math.random() - 0.5) * speedMult,
            (Math.random() - 0.5) * speedMult,
            (Math.random() - 0.5) * speedMult
        );
        this.bobPhase = Math.random() * Math.PI * 2;

        this.calculatePositions();
    }

    calculatePositions() {
        this.randomizeScatterPosition(this.isDust ? 11 : 9, this.isDust ? 22 : 14);

        if (this.type === 'PHOTO' || this.type === 'GIFT') {
            this.posTree.set(0, 0, 0);
            return;
        }

        const h = CONFIG.particles.treeHeight;
        const t = Math.pow(Math.random(), 0.85);
        const y = t * h - h / 2;

        const rMax = Math.max(CONFIG.particles.treeRadius * (1.0 - t), 0.45);
        const angle = t * 44 * Math.PI + Math.random() * Math.PI * 2;
        const r = rMax * (0.68 + Math.random() * 0.38);

        this.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    }

    randomizeScatterPosition(minR, spread) {
        const r = minR + Math.random() * spread;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        this.posScatter.set(
            r * Math.sin(phi) * Math.cos(theta),
            r * Math.sin(phi) * Math.sin(theta) * 0.72,
            r * Math.cos(phi)
        );
    }

    update(dt, mode, focusTargetMesh, lightUp = 1) {
        const isFocused = mode === 'FOCUS' && this.mesh === focusTargetMesh;

        let target;
        if (isFocused) {
            // 始终飞到相机正前方中心，保证无论视角如何旋转都稳稳居中放大且不遮挡底部浮条
            _focusWorld.set(0, 0.75, -17.5).applyMatrix4(camera.matrixWorld);
            _invMatrix.copy(mainGroup.matrixWorld).invert();
            target = _tmpTarget.copy(_focusWorld).applyMatrix4(_invMatrix);
        } else if (mode === 'SCATTER' || mode === 'FOCUS') {
            target = this.posScatter;
        } else {
            target = this.posTree;
        }

        const moveK = isFocused ? 5.5 : this.type === 'PHOTO' || this.type === 'GIFT' ? 2.6 : 2.2;
        this.mesh.position.lerp(target, damp(moveK, dt));

        if (this.type === 'GIFT' && !isFocused) {
            // 礼盒轻微悬浮呼吸
            const bob = Math.sin(clock.elapsedTime * 1.8 + this.bobPhase) * 0.015;
            this.mesh.position.y += bob;
        }

        if (mode === 'SCATTER' || (mode === 'FOCUS' && !isFocused)) {
            if (this.type === 'PHOTO') {
                // 散开模式下让拍立得略微朝向镜头，方便用户点击阅读
                this.mesh.lookAt(camera.position);
            } else {
                this.mesh.rotation.x += this.spinSpeed.x * dt;
                this.mesh.rotation.y += this.spinSpeed.y * dt;
                this.mesh.rotation.z += this.spinSpeed.z * dt;
            }
        } else if (mode === 'TREE') {
            if (this.type === 'PHOTO') {
                this.mesh.lookAt(0, this.mesh.position.y, 0);
                this.mesh.rotateY(Math.PI);
            } else if (this.type === 'GIFT') {
                const k = damp(3.0, dt);
                this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, 0, k);
                this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, 0, k);
            } else {
                const k = damp(1.2, dt);
                this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, 0, k);
                this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, 0, k);
                this.mesh.rotation.y += 0.45 * dt;
            }
        }

        if (isFocused) {
            this.mesh.lookAt(camera.position);
        }

        const scaleGoal = this.targetScale(mode, isFocused, lightUp);
        this.mesh.scale.lerp(_tmpScale.setScalar(scaleGoal), damp(5.2, dt));

        if (this.instanced) {
            this.mesh.updateMatrix();
            this.instanced.mesh.setMatrixAt(this.instanced.index, this.mesh.matrix);
        }
    }

    targetScale(mode, isFocused, lightUp) {
        if (lightUp < 0.08 && this.type !== 'PHOTO') return 0.0001;

        const reveal = this.type === 'PHOTO' || this.type === 'GIFT'
            ? THREE.MathUtils.smoothstep(lightUp, 0.25, 0.95)
            : THREE.MathUtils.smoothstep(lightUp, 0.1, 0.85);

        if (this.isDust) {
            if (mode === 'TREE') return 0.0001;
            return this.baseScale * (0.8 + 0.4 * Math.sin(clock.elapsedTime * 3.6 + this.bobPhase)) * reveal;
        }
        if (this.type === 'PHOTO') {
            if (mode === 'FOCUS') return isFocused ? 3.35 : this.baseScale * 0.7;
            if (mode === 'SCATTER') return this.baseScale * 2.15;
            return this.baseScale * reveal;
        }
        if (this.type === 'GIFT') {
            const hoverMul = this.mesh.userData.hovered ? 1.18 : 1.0;
            if (mode === 'SCATTER') return this.baseScale * 1.18 * hoverMul;
            if (mode === 'FOCUS') return this.baseScale * 0.75;
            return this.baseScale * hoverMul * reveal;
        }
        if (mode === 'FOCUS') return this.baseScale * 0.75;
        return this.baseScale * reveal;
    }
}

export function updateParticles(dt, mode, focusTarget, lightUp) {
    for (const p of particleSystem) {
        p.update(dt, mode, focusTarget, lightUp);
    }
    for (const m of instancedMeshes) {
        m.instanceMatrix.needsUpdate = true;
    }
}
