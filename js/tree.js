/**
 * V3 高密度真实 3D PBR 圣诞树主体：
 * - 480 簇 3D 几何松针（InstancedMesh）构建真实立体常绿枝叶深度
 * - 540 颗多尺寸金属漆面球挂件 + 120 颗多面体星钻点缀（InstancedMesh）
 * - 72 个物理 3D 立体礼盒（28 个树底堆叠主礼盒 + 44 个树冠内嵌礼盒，合体十字丝带+蝴蝶结，InstancedMesh 仅 2 次 draw call）
 * - 780 颗锐利微星点灯泡（HDR 自发光触发真实小半径 Bloom）+ 细金螺旋彩带
 * - 立体多面体 3D 顶星 + 真实树顶光源（零假贴片圆环光晕）
 * - 树底环形铁轨（双金属轨 + 64 根枕木）+ 动态环绕 3D 圣诞小火车（蒸汽机车+车头灯+两节礼物车厢）
 */
import * as THREE from 'three';
import { CONFIG, STATE, THEMES, isMobileDevice } from './config.js';
import { mainGroup, camera, clock } from './scene.js';
import { Particle, particleSystem, registerInstancedMesh } from './particle.js';
import { createCaneTexture, damp } from './utils.js';

let star = null;
let starLight = null;
let spiralRibbon = null;
let spiralMat = null;

// InstancedMeshes（按主题动态换色）
let needleMesh = null;
let baubleMesh = null;
let accentMesh = null;
let fairyMesh = null;
let giftBodyMesh = null;
let giftRibbonMesh = null;

// 颜色方案元数据（用于主题平滑插值）
const needleColorMeta = [];
const baubleColorMeta = [];
const giftColorMeta = [];
const fairyColorMeta = [];

// 小火车与环形铁轨
let railwayGroup = null;
let railOuterMat = null;
let railInnerMat = null;
let sleeperMat = null;
let trainUnits = [];
let trainAngle = 0.65;
let locoMatPrimary = null;
let locoMatSecondary = null;
let locoMatTrim = null;
let headlightBeam = null;
let steamPuffs = [];

const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _tmpMat = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _tmpEuler = new THREE.Euler();
const _starScaleVec = new THREE.Vector3();
let lastAppliedColorMix = -1;

export function getGiftRaycastTarget() {
    return giftBodyMesh;
}

export function createTree() {
    createNeedles();
    createOrnaments();
    createGiftBoxes();
    createFairyLights();
    createSpiralGarland();
    createStar();
    createRailwayAndTrain();
}

/**
 * 合并多个非索引/索引 BufferGeometry 为单个几何体（用于礼盒十字丝带+蝴蝶结一体实例化）。
 */
function mergeSimpleGeometries(geometries) {
    const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
    let totalVerts = 0;
    for (const g of nonIndexed) totalVerts += g.attributes.position.count;

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    let offset = 0;

    for (const g of nonIndexed) {
        g.computeVertexNormals();
        const pos = g.attributes.position.array;
        const norm = g.attributes.normal.array;
        positions.set(pos, offset * 3);
        normals.set(norm, offset * 3);
        offset += g.attributes.position.count;
        g.dispose();
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    return merged;
}

function makeInstanced(geo, mat, count) {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mainGroup.add(mesh);
    return registerInstancedMesh(mesh);
}

/**
 * 1. 480 簇 3D 几何松针（立体暗墨绿 / 冰雾银蓝枝叶深度）。
 */
function createNeedles() {
    const count = CONFIG.particles.needleCount;
    const geo = new THREE.ConeGeometry(0.48, 1.05, 5);
    geo.translate(0, 0.25, 0);

    const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.62,
        metalness: 0.12,
    });

    needleMesh = makeInstanced(geo, mat, count);
    const h = CONFIG.particles.treeHeight;
    const rBase = CONFIG.particles.treeRadius * 0.94;

    for (let i = 0; i < count; i++) {
        const t = Math.pow(Math.random(), 0.72);
        const y = t * h - h * 0.5;
        const tierWave = 1.0 + 0.16 * Math.sin(t * Math.PI * 13.0);
        const maxR = Math.max(rBase * (1.0 - t * 0.96) * tierWave, 0.35);
        const angle = Math.random() * Math.PI * 2;
        const radial = 0.25 + Math.random() * 0.75;
        const r = maxR * radial;

        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.75 + (1 - t) * 0.65 + Math.random() * 0.35);

        const p = new Particle(holder, 'NEEDLE', false, { mesh: needleMesh, index: i });
        p.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        // 枝叶尖端朝外下垂
        p.rotTree.set(0.78 + Math.random() * 0.35, -angle + Math.PI * 0.5, (Math.random() - 0.5) * 0.3);
        holder.position.copy(p.posTree);
        holder.rotation.copy(p.rotTree);

        particleSystem.push(p);

        const cIdx = i % THEMES.gold.foliageColors.length;
        needleColorMeta.push({
            gold: new THREE.Color(THEMES.gold.foliageColors[cIdx]),
            ice: new THREE.Color(THEMES.ice.foliageColors[cIdx % THEMES.ice.foliageColors.length]),
        });
        needleMesh.setColorAt(i, needleColorMeta[i].gold);
    }
    needleMesh.instanceColor.needsUpdate = true;
}

/**
 * 2. 540 颗高光金属装饰球 + 120 颗多面体星钻点缀。
 */
function createOrnaments() {
    const baubleCount = CONFIG.particles.ornamentCount;
    const mobile = isMobileDevice();
    const sphereGeo = new THREE.SphereGeometry(0.32, mobile ? 10 : 12, mobile ? 8 : 10);
    const baubleMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0.82,
        roughness: 0.16,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.35,
    });

    baubleMesh = makeInstanced(sphereGeo, baubleMat, baubleCount);
    const h = CONFIG.particles.treeHeight;
    const rBase = CONFIG.particles.treeRadius;

    for (let i = 0; i < baubleCount; i++) {
        const t = Math.pow(Math.random(), 0.78);
        const y = t * h - h * 0.5;
        const tierWave = 1.0 + 0.14 * Math.sin(t * Math.PI * 13.0);
        const coneR = Math.max(rBase * (1.0 - t * 0.96) * tierWave, 0.32);
        const angle = Math.random() * Math.PI * 2;
        const r = coneR * (0.68 + Math.random() * 0.36);

        const holder = new THREE.Object3D();
        // 底部装饰球略大，越接近树顶越小巧精致
        holder.scale.setScalar((0.58 + Math.random() * 0.68) * (1.05 - t * 0.38));

        const p = new Particle(holder, 'ORNAMENT', false, { mesh: baubleMesh, index: i });
        p.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        p.rotTree.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        holder.position.copy(p.posTree);

        particleSystem.push(p);

        const cIdx = i % THEMES.gold.baubleColors.length;
        baubleColorMeta.push({
            gold: new THREE.Color(THEMES.gold.baubleColors[cIdx]),
            ice: new THREE.Color(THEMES.ice.baubleColors[cIdx % THEMES.ice.baubleColors.length]),
        });
        baubleMesh.setColorAt(i, baubleColorMeta[i].gold);
    }
    baubleMesh.instanceColor.needsUpdate = true;

    // 120 颗多面体星钻 / 拐杖糖小挂件
    const accentCount = CONFIG.particles.accentCount;
    const diamondGeo = new THREE.OctahedronGeometry(0.24, 0);
    const accentMat = new THREE.MeshStandardMaterial({
        color: THEMES.gold.accentColor,
        metalness: 0.92,
        roughness: 0.12,
        emissive: 0x332200,
        emissiveIntensity: 0.25,
    });
    accentMesh = makeInstanced(diamondGeo, accentMat, accentCount);

    for (let i = 0; i < accentCount; i++) {
        const t = Math.pow(Math.random(), 0.8);
        const y = t * h - h * 0.5;
        const coneR = Math.max(rBase * (1.0 - t * 0.96), 0.35);
        const angle = Math.random() * Math.PI * 2;
        const r = coneR * (0.78 + Math.random() * 0.26);

        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.75 + Math.random() * 0.6);

        const p = new Particle(holder, 'ACCENT', false, { mesh: accentMesh, index: i });
        p.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        p.rotTree.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        holder.position.copy(p.posTree);
        particleSystem.push(p);
    }
}

/**
 * 3. 72 个物理 3D 礼盒（28 个树底堆叠 + 44 个嵌入树冠，合体丝带+蝴蝶结，散开全员爆散）。
 */
function createGiftBoxes() {
    const baseCount = CONFIG.particles.baseGiftCount;
    const canopyCount = CONFIG.particles.canopyGiftCount;
    const total = baseCount + canopyCount;

    const bodyGeo = new THREE.BoxGeometry(1.0, 0.86, 1.0);
    const bodyMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.16,
        roughness: 0.42,
    });

    // 合并十字丝带与双环蝴蝶结
    const ribA = new THREE.BoxGeometry(1.05, 0.90, 0.17);
    const ribB = new THREE.BoxGeometry(0.17, 0.90, 1.05);
    const lidRim = new THREE.BoxGeometry(1.06, 0.14, 1.06);
    lidRim.translate(0, 0.36, 0);
    const bowL = new THREE.TorusGeometry(0.15, 0.045, 6, 10);
    bowL.rotateZ(0.5);
    bowL.translate(-0.13, 0.50, 0);
    const bowR = new THREE.TorusGeometry(0.15, 0.045, 6, 10);
    bowR.rotateZ(-0.5);
    bowR.translate(0.13, 0.50, 0);

    const ribbonGeo = mergeSimpleGeometries([ribA, ribB, lidRim, bowL, bowR]);
    const ribbonMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.78,
        roughness: 0.22,
        envMapIntensity: 1.25,
    });

    giftBodyMesh = makeInstanced(bodyGeo, bodyMat, total);
    giftRibbonMesh = makeInstanced(ribbonGeo, ribbonMat, total);
    giftBodyMesh.userData.isGiftInstanced = true;

    const h = CONFIG.particles.treeHeight;
    const rBase = CONFIG.particles.treeRadius;
    const floorY = -h * 0.5;

    for (let i = 0; i < total; i++) {
        const holder = new THREE.Object3D();
        const isBase = i < baseCount;
        let scale = 1.0;

        const p = new Particle(holder, 'GIFT', false, [
            { mesh: giftBodyMesh, index: i },
            { mesh: giftRibbonMesh, index: i },
        ]);

        if (isBase) {
            // 树底三圈错落堆叠，正前方重点摆出大号丝绒红/香槟金主礼盒
            const ringTier = i < 10 ? 0 : i < 20 ? 1 : 2;
            const angle = (i / baseCount) * Math.PI * 2 + ringTier * 0.45 + (Math.random() - 0.5) * 0.22;
            const radius = ringTier === 0 ? 3.2 + Math.random() * 2.1 : ringTier === 1 ? 5.2 + Math.random() * 2.0 : 7.0 + Math.random() * 1.4;
            scale = ringTier === 0 ? 1.55 + Math.random() * 0.65 : ringTier === 1 ? 1.15 + Math.random() * 0.45 : 0.88 + Math.random() * 0.35;
            const yOffset = ringTier === 0 ? 0.55 + Math.random() * 0.4 : 0.38;

            p.posTree.set(Math.cos(angle) * radius, floorY + yOffset, Math.sin(angle) * radius);
            p.rotTree.set((Math.random() - 0.5) * 0.08, -angle + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.08);
        } else {
            // 44 个礼盒紧密嵌在树冠枝叶之间，散开时同步爆散成密集礼盒星云
            const k = i - baseCount;
            const t = 0.08 + (k / canopyCount) * 0.74;
            const y = t * h - h * 0.5;
            const coneR = Math.max(rBase * (1.0 - t * 0.94), 0.75);
            const angle = k * 2.39996 + (Math.random() - 0.5) * 0.35;
            const r = coneR * (0.72 + Math.random() * 0.28);
            scale = (0.56 + Math.random() * 0.42) * (1.05 - t * 0.35);

            p.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
            p.rotTree.set((Math.random() - 0.5) * 0.35, -angle + Math.PI * 0.5, (Math.random() - 0.5) * 0.35);
        }

        holder.scale.setScalar(scale);
        p.baseScale = scale;
        holder.position.copy(p.posTree);
        holder.rotation.copy(p.rotTree);

        particleSystem.push(p);

        const palIdx = i % THEMES.gold.giftPalette.length;
        const gPal = THEMES.gold.giftPalette[palIdx];
        const iPal = THEMES.ice.giftPalette[palIdx % THEMES.ice.giftPalette.length];
        giftColorMeta.push({
            goldBox: new THREE.Color(gPal.box),
            goldRib: new THREE.Color(gPal.ribbon),
            iceBox: new THREE.Color(iPal.box),
            iceRib: new THREE.Color(iPal.ribbon),
        });

        giftBodyMesh.setColorAt(i, giftColorMeta[i].goldBox);
        giftRibbonMesh.setColorAt(i, giftColorMeta[i].goldRib);
    }

    giftBodyMesh.instanceColor.needsUpdate = true;
    giftRibbonMesh.instanceColor.needsUpdate = true;
}

/**
 * 4. 780 颗锐利微星点灯泡（高 HDR 亮度触发自然小半径 Bloom，无大块模糊光斑）。
 */
function createFairyLights() {
    const count = CONFIG.particles.fairyLightCount;
    const geo = new THREE.SphereGeometry(0.082, 6, 5);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    fairyMesh = makeInstanced(geo, mat, count);
    const h = CONFIG.particles.treeHeight;
    const rBase = CONFIG.particles.treeRadius;

    for (let i = 0; i < count; i++) {
        const t = Math.pow(Math.random(), 0.78);
        const y = t * h - h * 0.5;
        const tierWave = 1.0 + 0.15 * Math.sin(t * Math.PI * 13.0);
        const coneR = Math.max(rBase * (1.0 - t * 0.96) * tierWave, 0.25);
        const angle = Math.random() * Math.PI * 2;
        const r = coneR * (0.76 + Math.random() * 0.28);

        const holder = new THREE.Object3D();
        const s = 0.78 + Math.random() * 0.95;
        holder.scale.setScalar(s);

        const p = new Particle(holder, 'FAIRY', false, { mesh: fairyMesh, index: i });
        p.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        holder.position.copy(p.posTree);
        particleSystem.push(p);

        const cIdx = i % THEMES.gold.fairyColors.length;
        fairyColorMeta.push({
            gold: new THREE.Color(THEMES.gold.fairyColors[cIdx]).multiplyScalar(2.85),
            ice: new THREE.Color(THEMES.ice.fairyColors[cIdx % THEMES.ice.fairyColors.length]).multiplyScalar(2.85),
        });
        fairyMesh.setColorAt(i, fairyColorMeta[i].gold);
    }
    fairyMesh.instanceColor.needsUpdate = true;
}

/**
 * 5. 贴合树身挂件的细金螺旋金属丝带。
 */
function createSpiralGarland() {
    const pts = [];
    const turns = 5.4;
    const steps = 160;
    const h = CONFIG.particles.treeHeight;
    const rBase = CONFIG.particles.treeRadius + 0.45;

    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = -h * 0.5 + t * (h + 0.2);
        const r = Math.max(rBase * (1.0 - t * 0.96), 0.35);
        const angle = t * Math.PI * 2 * turns;
        pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 110, 0.036, 6, false);
    spiralMat = new THREE.MeshStandardMaterial({
        color: THEMES.gold.ribbonColor,
        metalness: 0.88,
        roughness: 0.18,
        emissive: THEMES.gold.ribbonColor,
        emissiveIntensity: 1.25,
        transparent: true,
        opacity: 0.92,
    });
    spiralRibbon = new THREE.Mesh(geo, spiralMat);
    mainGroup.add(spiralRibbon);
}

/**
 * 6. 锐利多面体 3D 金属发光五角星 + 真实顶星点光源（零假圆环贴图光晕）。
 */
function createStar() {
    const shape = new THREE.Shape();
    const points = 5;
    const outerRadius = 1.45;
    const innerRadius = 0.64;

    for (let i = 0; i < points * 2; i++) {
        const angle = (i * Math.PI) / points + Math.PI / 2;
        const r = i % 2 === 0 ? outerRadius : innerRadius;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    shape.closePath();

    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.34,
        bevelEnabled: true,
        bevelThickness: 0.14,
        bevelSize: 0.12,
        bevelSegments: 2,
    });
    geometry.center();

    const material = new THREE.MeshStandardMaterial({
        color: THEMES.gold.starColor,
        emissive: THEMES.gold.starEmissive,
        emissiveIntensity: 2.2,
        metalness: 0.86,
        roughness: 0.12,
    });

    star = new THREE.Mesh(geometry, material);
    star.position.set(0, CONFIG.particles.treeHeight / 2 + 1.3, 0);

    starLight = new THREE.PointLight(0xffb85c, 5.4, 26, 1.4);
    starLight.position.set(0, 0, 0.8);
    star.add(starLight);

    mainGroup.add(star);
}

/**
 * 7. 环形木质/金属双轨铁道 + 动态环绕 3D 圣诞小火车（蒸汽机车 + 2 节礼物车厢）。
 */
function createRailwayAndTrain() {
    railwayGroup = new THREE.Group();
    const trackY = -CONFIG.particles.treeHeight * 0.5 - 0.15;
    const trackRadius = 10.6;
    railwayGroup.position.set(0, trackY, 0);

    railOuterMat = new THREE.MeshStandardMaterial({
        color: THEMES.gold.railColor,
        metalness: 0.85,
        roughness: 0.25,
    });
    railInnerMat = new THREE.MeshStandardMaterial({
        color: THEMES.gold.railColor,
        metalness: 0.85,
        roughness: 0.25,
    });

    const railOuter = new THREE.Mesh(new THREE.TorusGeometry(trackRadius + 0.36, 0.045, 6, 72), railOuterMat);
    railOuter.rotation.x = Math.PI / 2;
    const railInner = new THREE.Mesh(new THREE.TorusGeometry(trackRadius - 0.36, 0.045, 6, 72), railInnerMat);
    railInner.rotation.x = Math.PI / 2;
    railwayGroup.add(railOuter, railInner);

    // 64 根枕木
    const sleeperCount = 64;
    const sleeperGeo = new THREE.BoxGeometry(1.08, 0.06, 0.18);
    sleeperMat = new THREE.MeshStandardMaterial({
        color: THEMES.gold.sleeperColor,
        roughness: 0.72,
        metalness: 0.12,
    });
    const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
    for (let i = 0; i < sleeperCount; i++) {
        const a = (i / sleeperCount) * Math.PI * 2;
        _tmpPos.set(Math.cos(a) * trackRadius, -0.04, Math.sin(a) * trackRadius);
        _tmpEuler.set(0, -a, 0);
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpScale.set(1, 1, 1);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        sleepers.setMatrixAt(i, _tmpMat);
    }
    sleepers.instanceMatrix.needsUpdate = true;
    railwayGroup.add(sleepers);

    // 共享小火车材质（随主题联动切换）
    locoMatPrimary = new THREE.MeshStandardMaterial({
        color: THEMES.gold.trainPrimary,
        metalness: 0.32,
        roughness: 0.32,
    });
    locoMatSecondary = new THREE.MeshStandardMaterial({
        color: THEMES.gold.trainSecondary,
        metalness: 0.28,
        roughness: 0.36,
    });
    locoMatTrim = new THREE.MeshStandardMaterial({
        color: THEMES.gold.trainTrim,
        metalness: 0.85,
        roughness: 0.2,
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e1e22, metalness: 0.7, roughness: 0.35 });
    const glowWinMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe194).multiplyScalar(2.6) });

    // --- 车头（蒸汽机车） ---
    const loco = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, 1.85), wheelMat);
    chassis.position.y = 0.22;
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 16), locoMatPrimary);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 0.62, 0.32);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.82, 0.72), locoMatPrimary);
    cabin.position.set(0, 0.74, -0.48);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.1, 0.84), locoMatTrim);
    roof.position.set(0, 1.18, -0.48);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.42, 12), wheelMat);
    chimney.position.set(0, 1.05, 0.58);
    const chimneyRim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 16), locoMatTrim);
    chimneyRim.rotation.x = Math.PI / 2;
    chimneyRim.position.set(0, 1.25, 0.58);
    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), glowWinMat);
    headlight.position.set(0, 0.68, 0.88);
    headlightBeam = new THREE.PointLight(0xffcf77, 2.8, 8.5, 1.6);
    headlightBeam.position.set(0, 0.68, 1.05);

    const win = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.28, 0.36), glowWinMat);
    win.position.set(0, 0.85, -0.48);

    // 4 枚车轮
    const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.96, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    [-0.55, 0.05, 0.58].forEach((wz) => {
        const w = new THREE.Mesh(wheelGeo, locoMatTrim);
        w.position.set(0, 0.18, wz);
        loco.add(w);
    });

    // 3 朵轻微飘起的蒸汽小圆云
    const puffMat = new THREE.MeshBasicMaterial({ color: 0xf2ece1, transparent: true, opacity: 0.45 });
    for (let s = 0; s < 3; s++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.12 + s * 0.04, 7, 6), puffMat);
        puff.position.set(0, 1.45 + s * 0.28, 0.52 - s * 0.22);
        steamPuffs.push({ mesh: puff, phase: s * 2.1 });
        loco.add(puff);
    }

    loco.add(chassis, boiler, cabin, roof, chimney, chimneyRim, headlight, headlightBeam, win);
    railwayGroup.add(loco);
    trainUnits.push({ group: loco, offset: 0 });

    // --- 2 节礼物车厢 ---
    [0.21, 0.40].forEach((offset, idx) => {
        const car = new THREE.Group();
        const bodyMat = idx === 0 ? locoMatSecondary : locoMatPrimary;
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.24, 1.42), bodyMat);
        base.position.y = 0.26;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 1.44), locoMatTrim);
        wall.position.y = 0.42;

        // 车厢里载着 2 个小礼物盒
        const miniGiftA = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.46), idx === 0 ? locoMatPrimary : locoMatTrim);
        miniGiftA.position.set(0, 0.65, 0.26);
        const miniGiftB = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.36, 0.40), idx === 0 ? locoMatTrim : locoMatSecondary);
        miniGiftB.position.set(0, 0.62, -0.32);

        [-0.4, 0.4].forEach((wz) => {
            const w = new THREE.Mesh(wheelGeo, wheelMat);
            w.position.set(0, 0.16, wz);
            car.add(w);
        });

        car.add(base, wall, miniGiftA, miniGiftB);
        railwayGroup.add(car);
        trainUnits.push({ group: car, offset });
    });

    mainGroup.add(railwayGroup);
}

export function createDust() {
    const count = CONFIG.particles.dustCount;
    if (!count) return;

    const geometry = new THREE.TetrahedronGeometry(0.06, 0);
    const material = new THREE.MeshBasicMaterial({
        color: 0xf7e3be,
        transparent: true,
        opacity: 0.6,
    });
    const instanced = makeInstanced(geometry, material, count);
    instanced.userData.isDustMesh = true;

    for (let i = 0; i < count; i++) {
        const holder = new THREE.Object3D();
        holder.scale.setScalar(0.35 + Math.random() * 0.75);
        particleSystem.push(new Particle(holder, 'DUST', true, { mesh: instanced, index: i }));
    }
}

export function updateTreeVisuals(dt) {
    const t = clock.elapsedTime;
    const mix = STATE.themeMix;
    const morph = STATE.morph;
    const lightUp = STATE.lightUp;

    // 1. 仅当主题渐变发生改变时才重刷 InstancedMesh 与轨道/列车颜色表，稳态零开销
    if (Math.abs(mix - lastAppliedColorMix) > 0.0005) {
        lastAppliedColorMix = mix;

        if (needleMesh && needleColorMeta.length) {
            for (let i = 0; i < needleColorMeta.length; i++) {
                _cA.copy(needleColorMeta[i].gold).lerp(needleColorMeta[i].ice, mix);
                needleMesh.setColorAt(i, _cA);
            }
            needleMesh.instanceColor.needsUpdate = true;
        }

        if (baubleMesh && baubleColorMeta.length) {
            for (let i = 0; i < baubleColorMeta.length; i++) {
                _cA.copy(baubleColorMeta[i].gold).lerp(baubleColorMeta[i].ice, mix);
                baubleMesh.setColorAt(i, _cA);
            }
            baubleMesh.instanceColor.needsUpdate = true;
        }

        if (accentMesh) {
            _cA.setHex(THEMES.gold.accentColor);
            _cB.setHex(THEMES.ice.accentColor);
            accentMesh.material.color.copy(_cA).lerp(_cB, mix);
        }

        if (giftBodyMesh && giftRibbonMesh && giftColorMeta.length) {
            for (let i = 0; i < giftColorMeta.length; i++) {
                const meta = giftColorMeta[i];
                _cA.copy(meta.goldBox).lerp(meta.iceBox, mix);
                giftBodyMesh.setColorAt(i, _cA);
                _cB.copy(meta.goldRib).lerp(meta.iceRib, mix);
                giftRibbonMesh.setColorAt(i, _cB);
            }
            giftBodyMesh.instanceColor.needsUpdate = true;
            giftRibbonMesh.instanceColor.needsUpdate = true;
        }

        if (fairyMesh && fairyColorMeta.length) {
            for (let i = 0; i < fairyColorMeta.length; i++) {
                _cA.copy(fairyColorMeta[i].gold).lerp(fairyColorMeta[i].ice, mix);
                fairyMesh.setColorAt(i, _cA);
            }
            fairyMesh.instanceColor.needsUpdate = true;
        }

        if (spiralMat) {
            _cA.setHex(THEMES.gold.ribbonColor);
            _cB.setHex(THEMES.ice.ribbonColor);
            spiralMat.color.copy(_cA).lerp(_cB, mix);
            spiralMat.emissive.copy(spiralMat.color);
        }

        if (star) {
            _cA.setHex(THEMES.gold.starColor);
            _cB.setHex(THEMES.ice.starColor);
            star.material.color.copy(_cA).lerp(_cB, mix);

            _cA.setHex(THEMES.gold.starEmissive);
            _cB.setHex(THEMES.ice.starEmissive);
            star.material.emissive.copy(_cA).lerp(_cB, mix);
            if (starLight) starLight.color.copy(star.material.emissive);
        }

        if (railOuterMat && railInnerMat && sleeperMat && locoMatPrimary && locoMatSecondary && locoMatTrim) {
            _cA.setHex(THEMES.gold.railColor);
            _cB.setHex(THEMES.ice.railColor);
            railOuterMat.color.copy(_cA).lerp(_cB, mix);
            railInnerMat.color.copy(railOuterMat.color);

            _cA.setHex(THEMES.gold.sleeperColor);
            _cB.setHex(THEMES.ice.sleeperColor);
            sleeperMat.color.copy(_cA).lerp(_cB, mix);

            _cA.setHex(THEMES.gold.trainPrimary);
            _cB.setHex(THEMES.ice.trainPrimary);
            locoMatPrimary.color.copy(_cA).lerp(_cB, mix);

            _cA.setHex(THEMES.gold.trainSecondary);
            _cB.setHex(THEMES.ice.trainSecondary);
            locoMatSecondary.color.copy(_cA).lerp(_cB, mix);

            _cA.setHex(THEMES.gold.trainTrim);
            _cB.setHex(THEMES.ice.trainTrim);
            locoMatTrim.color.copy(_cA).lerp(_cB, mix);
        }
    }

    // 2. 螺旋金属彩带
    const treeVisible = (1.0 - THREE.MathUtils.smoothstep(morph, 0.04, 0.55)) * THREE.MathUtils.smoothstep(lightUp, 0.15, 0.95);
    if (spiralMat && spiralRibbon) {
        spiralMat.opacity = 0.88 * treeVisible;
        spiralRibbon.visible = spiralMat.opacity > 0.02;
    }

    // 3. 树顶 3D 金属五角星 + 实光照明
    if (star) {
        star.lookAt(camera.position);

        const sReveal = THREE.MathUtils.smoothstep(lightUp, 0.7, 1.0);
        const starScale = THREE.MathUtils.lerp(1.0, 0.001, THREE.MathUtils.smoothstep(morph, 0.1, 0.65)) * Math.max(sReveal, 0.001);
        star.scale.lerp(_starScaleVec.setScalar(starScale), damp(6, dt));
        star.material.emissiveIntensity = 2.15 + 0.35 * Math.sin(t * 2.1);

        if (starLight) {
            starLight.intensity = 5.4 * Math.max(1 - morph, 0) * sReveal;
        }
    }

    // 4. 环形铁轨与圣诞小火车动画
    if (railwayGroup) {
        const railReveal = (1.0 - THREE.MathUtils.smoothstep(morph, 0.05, 0.55)) * THREE.MathUtils.smoothstep(lightUp, 0.1, 0.75);
        railwayGroup.scale.setScalar(Math.max(railReveal, 0.0001));
        railwayGroup.visible = railReveal > 0.02;

        if (railwayGroup.visible) {
            // 小火车沿逆时针/顺时针平滑绕树行进
            trainAngle += 0.36 * dt;
            const trackR = 10.6;
            for (const unit of trainUnits) {
                const a = trainAngle - unit.offset;
                const x = Math.cos(a) * trackR;
                const z = Math.sin(a) * trackR;
                unit.group.position.set(x, 0, z);
                // 切线前向方向
                const tx = -Math.sin(a);
                const tz = Math.cos(a);
                unit.group.lookAt(x + tx, 0, z + tz);
            }

            for (const puff of steamPuffs) {
                const cycle = ((t * 1.4 + puff.phase) % 2.0) / 2.0;
                puff.mesh.position.y = 1.32 + cycle * 0.75;
                puff.mesh.position.z = 0.56 - cycle * 0.45;
                puff.mesh.scale.setScalar(0.65 + cycle * 0.9);
            }
        }
    }
}
