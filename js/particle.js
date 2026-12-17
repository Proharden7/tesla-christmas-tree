/**
 * V3 统一双态状态机：
 * 所有物理 3D 对象（松针、金属挂球、礼盒+丝带、拍立得照片、星点灯珠）统一由
 * treePos/treeRot/baseScale ↔ scatterPos/spinSpeed 状态机驱动平滑飞散与聚合。
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { camera, mainGroup, clock } from './scene.js';
import { damp } from './utils.js';

const _tmpScale = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _invMatrix = new THREE.Matrix4();
const _focusWorld = new THREE.Vector3();
const _euler = new THREE.Euler();

export const particleSystem = [];
export const instancedMeshes = [];

export function registerInstancedMesh(mesh) {
    instancedMeshes.push(mesh);
    return mesh;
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

    update(dt, mode, focusTargetMesh, lightUp = 1) {
        const isFocused = mode === 'FOCUS' && this.mesh === focusTargetMesh;

        let target;
        if (isFocused) {
            const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
            const focusDist = aspect < 1.0 ? -21.0 : -17.5;
            _focusWorld.set(0, 0.75, focusDist).applyMatrix4(camera.matrixWorld);
            _invMatrix.copy(mainGroup.matrixWorld).invert();
            target = _tmpTarget.copy(_focusWorld).applyMatrix4(_invMatrix);
        } else if (mode === 'SCATTER' || mode === 'FOCUS') {
            target = this.posScatter;
        } else {
            target = this.posTree;
        }

        const moveK = isFocused ? 5.8 : this.type === 'PHOTO' || this.type === 'GIFT' ? 2.8 : 2.4;
        this.mesh.position.lerp(target, damp(moveK, dt));

        if (mode === 'SCATTER' || (mode === 'FOCUS' && !isFocused)) {
            if (this.type === 'PHOTO') {
                this.mesh.lookAt(camera.position);
            } else {
                this.mesh.rotation.x += this.spinSpeed.x * dt;
                this.mesh.rotation.y += this.spinSpeed.y * dt;
                this.mesh.rotation.z += this.spinSpeed.z * dt;
            }
        } else if (mode === 'TREE') {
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

        if (isFocused) {
            this.mesh.lookAt(camera.position);
        }

        const scaleGoal = this.targetScale(mode, isFocused, lightUp);
        this.mesh.scale.lerp(_tmpScale.setScalar(scaleGoal), damp(5.2, dt));

        if (this.instances.length) {
            this.mesh.updateMatrix();
            for (const ref of this.instances) {
                ref.mesh.setMatrixAt(ref.index, this.mesh.matrix);
            }
        }
    }

    targetScale(mode, isFocused, lightUp) {
        if (lightUp < 0.05 && this.type !== 'PHOTO') return 0.0001;

        const hNorm = THREE.MathUtils.clamp((this.posTree.y + CONFIG.particles.treeHeight * 0.5) / CONFIG.particles.treeHeight, 0, 1);
        const reveal = THREE.MathUtils.smoothstep(lightUp * 1.18, hNorm - 0.14, hNorm + 0.06);

        if (this.isDust) {
            if (mode === 'TREE') return 0.0001;
            return this.baseScale * (0.75 + 0.4 * Math.sin(clock.elapsedTime * 3.2 + this.twinklePhase)) * reveal;
        }
        if (this.type === 'FAIRY') {
            const twinkle = 0.55 + 0.65 * Math.max(0, Math.sin(clock.elapsedTime * this.twinkleSpeed + this.twinklePhase));
            return this.baseScale * twinkle * reveal;
        }
        if (this.type === 'PHOTO') {
            if (mode === 'FOCUS') return isFocused ? 3.25 : this.baseScale * 0.65;
            if (mode === 'SCATTER') return this.baseScale * 1.65;
            return this.baseScale * reveal;
        }
        if (this.type === 'NEEDLE' && (mode === 'SCATTER' || mode === 'FOCUS')) {
            return this.baseScale * 0.45;
        }
        if (this.type === 'GIFT') {
            const hoverMul = this.mesh.userData.hovered ? 1.15 : 1.0;
            if (mode === 'SCATTER') return this.baseScale * 1.12 * hoverMul;
            if (mode === 'FOCUS') return this.baseScale * 0.7;
            return this.baseScale * hoverMul * reveal;
        }
        if (mode === 'FOCUS') return this.baseScale * 0.72;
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
