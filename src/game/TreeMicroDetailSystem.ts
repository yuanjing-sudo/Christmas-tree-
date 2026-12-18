import * as THREE from 'three';
import { TreeData } from '../types';
import { TreeMaterialFactory } from './TreeMaterialFactory';

type NeedleCluster = {
  group: THREE.Group;
  phase: number;
  sway: number;
  speed: number;
};

type TreeDetailConfig = {
  lowPower?: boolean;
  seed?: number;
  detailMultiplier?: number;
};

const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function seeded(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function makeMaterial(color: number, roughness = 0.88, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

/**
 * Close-up tree surface pass. The primary tree builder establishes silhouette;
 * this pass adds fine bark relief, branch tips, buds, attached cones and
 * needle clusters that read well during close camera inspection.
 */
export class TreeMicroDetailSystem {
  private readonly target: THREE.Group;
  private readonly config: Required<TreeDetailConfig>;
  private readonly random: () => number;
  private readonly details = new THREE.Group();
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly clusters: NeedleCluster[] = [];
  private readonly animated: THREE.Object3D[] = [];
  private stageIndex = -1;
  private elapsed = 0;
  private wind = 0.2;
  private disposed = false;

  constructor(target: THREE.Group, config: TreeDetailConfig = {}) {
    this.target = target;
    this.config = {
      lowPower: config.lowPower ?? false,
      seed: config.seed ?? 18273,
      detailMultiplier: clamp(config.detailMultiplier ?? 1, 0.2, 1.5),
    };
    this.random = seeded(this.config.seed);
    this.details.name = 'tree-micro-detail-layer';
    this.target.add(this.details);
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material, parent = this.details) {
    const mesh = new THREE.Mesh(this.remember(geometry), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private get countScale() {
    return this.config.detailMultiplier * (this.config.lowPower ? 0.4 : 1);
  }

  public rebuild(tree: TreeData) {
    if (this.disposed) return;
    const stage = tree.stageIndex ?? this.stageFromLegacy(tree.stage);
    if (stage === this.stageIndex && this.details.children.length) return;
    this.stageIndex = stage;
    this.clearDetails();
    const progress = clamp(stage / 30, 0, 1);
    const height = Math.max(0.35, tree.height || 0.8 + progress * 5.5);
    const radius = 0.08 + progress * 0.15;
    this.buildBarkRelief(height, radius, stage);
    this.buildTrunkFluting(height, radius, stage);
    this.buildBranchCollars(height, radius, stage);
    this.buildNeedleSprigs(height, stage);
    this.buildBudScales(height, stage);
    this.buildMatureCones(height, stage);
    this.buildCanopyHighlights(height, stage);
    this.buildRootHairlines(radius, stage);
  }

  private stageFromLegacy(stage: string) {
    if (stage === 'germination') return 1;
    if (stage === 'seedling') return 5;
    if (stage === 'young_tree') return 14;
    if (stage === 'mature_tree') return 24;
    return 0;
  }

  private clearDetails() {
    while (this.details.children.length) this.details.remove(this.details.children[0]);
    this.clusters.length = 0;
    this.animated.length = 0;
    this.geometries.forEach((geo) => geo.dispose());
    this.materials.forEach((mat) => mat.dispose());
    this.geometries.clear();
    this.materials.clear();
  }

  private buildBarkRelief(height: number, trunkRadius: number, stage: number) {
    const barkDark = this.remember(TreeMaterialFactory.createBarkMaterial(0x493321));
    const barkMid = this.remember(TreeMaterialFactory.createBarkMaterial(0x765137));
    const barkLight = this.remember(TreeMaterialFactory.createBarkMaterial(0x9a704c));
    const count = Math.floor((18 + stage * 2.8) * this.countScale);
    const ringCount = Math.max(3, Math.floor(height * 3.5));
    for (let ring = 0; ring < ringCount; ring++) {
      const y = 0.08 + (ring / ringCount) * Math.max(0.15, height * 0.92);
      const segments = Math.max(6, Math.floor(count / ringCount));
      for (let i = 0; i < segments; i++) {
        const angle = (i / segments) * TAU + ring * 0.37 + (this.random() - 0.5) * 0.12;
        const length = 0.035 + this.random() * (0.07 + stage * 0.0015);
        const width = 0.006 + this.random() * 0.012;
        const plate = this.mesh(new THREE.SphereGeometry(1, 6, 5), this.random() > 0.65 ? barkLight : barkMid);
        plate.position.set(Math.cos(angle) * (trunkRadius + 0.012), y, Math.sin(angle) * (trunkRadius + 0.012));
        plate.scale.set(width, length, width * 0.7);
        plate.rotation.y = -angle;
        plate.rotation.z = (this.random() - 0.5) * 0.25;
      }
    }
    for (let i = 0; i < Math.floor((8 + stage) * this.countScale); i++) {
      const angle = this.random() * TAU;
      const y = 0.1 + this.random() * height * 0.85;
      const points = [
        new THREE.Vector3(Math.cos(angle) * trunkRadius, y, Math.sin(angle) * trunkRadius),
        new THREE.Vector3(Math.cos(angle + 0.03) * (trunkRadius + 0.018), y + 0.08 + this.random() * 0.18, Math.sin(angle + 0.03) * (trunkRadius + 0.018)),
        new THREE.Vector3(Math.cos(angle - 0.02) * (trunkRadius + 0.01), y + 0.2 + this.random() * 0.22, Math.sin(angle - 0.02) * (trunkRadius + 0.01)),
      ];
      this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 8, 0.004 + this.random() * 0.004, 4, false), barkDark);
    }
  }

  private buildTrunkFluting(height: number, radius: number, stage: number) {
    if (stage < 7) return;
    const material = this.remember(TreeMaterialFactory.createBarkMaterial(0x5d3c27));
    const flutes = Math.floor((5 + stage * 0.55) * this.countScale);
    for (let i = 0; i < flutes; i++) {
      const angle = (i / flutes) * TAU + this.random() * 0.12;
      const points: THREE.Vector3[] = [];
      const steps = 7;
      for (let step = 0; step < steps; step++) {
        const t = step / (steps - 1);
        const a = angle + Math.sin(t * Math.PI * 2 + i) * 0.025;
        const r = radius * (1.03 + Math.sin(t * 7 + i) * 0.025);
        points.push(new THREE.Vector3(Math.cos(a) * r, t * height * 0.94 + 0.05, Math.sin(a) * r));
      }
      this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, 0.006 + radius * 0.018, 4, false), material);
    }
  }

  private buildBranchCollars(height: number, trunkRadius: number, stage: number) {
    if (stage < 8) return;
    const collarMat = this.remember(TreeMaterialFactory.createBranchMaterial(0x67462e));
    const tiers = Math.min(18, 3 + Math.floor(stage * 0.42));
    for (let tier = 0; tier < tiers; tier++) {
      const t = (tier + 0.5) / tiers;
      const y = 0.28 + t * (height - 0.48);
      const radius = (0.28 + (stage / 30) * 1.8) * (1 - t * 0.84);
      const branchCount = 4 + Math.floor(this.random() * 4);
      for (let branch = 0; branch < branchCount; branch++) {
        const angle = (branch / branchCount) * TAU + tier * 0.61;
        const collar = this.mesh(new THREE.TorusGeometry(0.032 + this.random() * 0.018, 0.006, 4, 8), collarMat);
        collar.position.set(Math.cos(angle) * trunkRadius, y, Math.sin(angle) * trunkRadius);
        collar.rotation.x = Math.PI / 2;
        const base = new THREE.Vector3(Math.cos(angle) * trunkRadius, y, Math.sin(angle) * trunkRadius);
        const tip = new THREE.Vector3(Math.cos(angle) * radius * 0.32, y - radius * 0.12, Math.sin(angle) * radius * 0.32);
        const branchGeo = new THREE.CylinderGeometry(0.012, 0.024, base.distanceTo(tip), 5);
        const branchMesh = this.mesh(branchGeo, collarMat);
        branchMesh.position.copy(base).add(tip).multiplyScalar(0.5);
        branchMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().sub(base).normalize());
      }
    }
  }

  private buildNeedleSprigs(height: number, stage: number) {
    if (stage < 3) return;
    const greens = [
      this.remember(makeMaterial(0x143f28)),
      this.remember(makeMaterial(0x205a35)),
      this.remember(makeMaterial(0x347347)),
      this.remember(makeMaterial(0x527f4d)),
    ];
    const tierCount = Math.min(22, 3 + Math.floor(stage * 0.62));
    const sprigsPerTier = Math.floor((4 + stage * 0.8) * this.countScale);
    for (let tier = 0; tier < tierCount; tier++) {
      const t = (tier + 0.35) / tierCount;
      const y = 0.3 + t * (height - 0.38);
      const canopyRadius = (0.35 + stage / 30 * 1.8) * (1 - t * 0.86);
      for (let i = 0; i < sprigsPerTier; i++) {
        const angle = (i / sprigsPerTier) * TAU + tier * 0.73 + (this.random() - 0.5) * 0.22;
        const radial = canopyRadius * (0.68 + this.random() * 0.34);
        const origin = new THREE.Vector3(Math.cos(angle) * radial, y + (this.random() - 0.5) * 0.13, Math.sin(angle) * radial);
        const sprig = new THREE.Group();
        sprig.position.copy(origin);
        sprig.rotation.y = angle + Math.PI * 0.5;
        const material = greens[Math.floor(this.random() * greens.length)];
        const mainLength = 0.12 + this.random() * 0.18 + stage * 0.0018;
        const stemPoints = [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0.025, mainLength * 0.45),
          new THREE.Vector3((this.random() - 0.5) * 0.025, 0.04, mainLength),
        ];
        this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stemPoints), 6, 0.006, 4, false), this.remember(makeMaterial(0x60482d)), sprig);
        const needles = 7 + Math.floor(this.random() * 7);
        for (let n = 0; n < needles; n++) {
          const along = (n + 1) / (needles + 1);
          const side = n % 2 === 0 ? -1 : 1;
          const length = 0.07 + this.random() * 0.075;
          const needle = this.mesh(this.createNeedleGeometry(length, 0.009 + this.random() * 0.005), material, sprig);
          needle.position.set(side * (0.025 + along * 0.025), 0.012 + Math.sin(along * Math.PI) * 0.018, mainLength * along);
          needle.rotation.y = side * (0.55 + this.random() * 0.65);
          needle.rotation.x = side * (0.12 + this.random() * 0.24);
        }
        this.details.add(sprig);
        this.clusters.push({
          group: sprig,
          phase: this.random() * TAU,
          sway: 0.025 + this.random() * 0.035,
          speed: 0.7 + this.random() * 0.8,
        });
      }
    }
  }

  private createNeedleGeometry(length: number, width: number) {
    const vertices = new Float32Array([
      -width, 0, 0,
      width, 0, 0,
      0, 0.006, length * 0.46,
      -width * 0.55, 0.002, length * 0.82,
      width * 0.55, 0.002, length * 0.82,
      0, -0.001, length,
    ]);
    const indices = [0, 1, 2, 0, 2, 3, 1, 4, 2, 3, 2, 5, 2, 4, 5];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return this.remember(geo);
  }

  private buildBudScales(height: number, stage: number) {
    if (stage < 5) return;
    const budMat = this.remember(makeMaterial(0x7f8c45));
    const count = Math.floor((14 + stage * 2.2) * this.countScale);
    for (let i = 0; i < count; i++) {
      const t = this.random();
      const y = 0.25 + t * (height - 0.35);
      const r = (0.25 + stage / 30 * 1.75) * (1 - t * 0.84);
      const a = this.random() * TAU;
      const bud = this.mesh(new THREE.SphereGeometry(0.026 + this.random() * 0.018, 6, 5), budMat);
      bud.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      bud.scale.set(0.8, 1.5, 0.8);
      bud.rotation.z = (this.random() - 0.5) * 0.4;
    }
  }

  private buildMatureCones(height: number, stage: number) {
    if (stage < 24) return;
    const coneMat = this.remember(makeMaterial(0x80502e));
    const scale = Math.min(1, (stage - 23) / 7);
    const count = Math.floor((5 + (stage - 24) * 2.3) * this.countScale);
    for (let i = 0; i < count; i++) {
      const t = 0.18 + this.random() * 0.72;
      const y = 0.35 + t * (height - 0.5);
      const r = (0.32 + stage / 30 * 1.75) * (1 - t * 0.83);
      const angle = this.random() * TAU;
      const cone = this.mesh(new THREE.ConeGeometry(0.055 * scale, 0.17 * scale, 7), coneMat);
      cone.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      cone.rotation.z = Math.PI + (this.random() - 0.5) * 0.3;
      cone.rotation.x = (this.random() - 0.5) * 0.5;
      this.animated.push(cone);
    }
  }

  private buildCanopyHighlights(height: number, stage: number) {
    if (stage < 18) return;
    const highlightMat = this.remember(new THREE.MeshBasicMaterial({
      color: 0xc8e9a7,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    const count = Math.floor((8 + stage * 1.4) * this.countScale);
    const geometry = this.remember(new THREE.SphereGeometry(0.018, 5, 4));
    const points = new THREE.InstancedMesh(geometry, highlightMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const t = this.random();
      const y = 0.35 + t * (height - 0.45);
      const radius = (0.3 + stage / 30 * 1.8) * (1 - t * 0.84);
      const a = this.random() * TAU;
      dummy.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
      dummy.scale.setScalar(0.4 + this.random() * 1.4);
      dummy.updateMatrix();
      points.setMatrixAt(i, dummy.matrix);
    }
    points.instanceMatrix.needsUpdate = true;
    this.details.add(points);
  }

  private buildRootHairlines(radius: number, stage: number) {
    if (stage < 9) return;
    const rootMat = this.remember(TreeMaterialFactory.createBarkMaterial(0x6b492f));
    const count = Math.floor((5 + stage * 0.3) * this.countScale);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + this.random() * 0.2;
      const length = radius * (2.4 + this.random() * 3.8);
      const points = [
        new THREE.Vector3(Math.cos(angle) * radius * 0.5, 0.13, Math.sin(angle) * radius * 0.5),
        new THREE.Vector3(Math.cos(angle) * length * 0.4, 0.09, Math.sin(angle) * length * 0.4),
        new THREE.Vector3(Math.cos(angle + 0.04) * length * 0.75, 0.045, Math.sin(angle + 0.04) * length * 0.75),
      ];
      this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.012 + this.random() * 0.012, 4, false), rootMat);
    }
  }

  public setWind(value: number) {
    this.wind = clamp(value, 0, 1.5);
  }

  public animate(delta: number) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    const t = this.elapsed;
    for (const cluster of this.clusters) {
      const sway = Math.sin(t * cluster.speed + cluster.phase) * cluster.sway * (0.25 + this.wind);
      cluster.group.rotation.x = sway;
      cluster.group.rotation.z = Math.cos(t * cluster.speed * 0.72 + cluster.phase) * sway * 0.6;
    }
    for (let i = 0; i < this.animated.length; i++) {
      const object = this.animated[i];
      object.rotation.y += dt * (0.12 + i * 0.002) * this.wind;
      object.rotation.z = Math.sin(t * 0.6 + i) * 0.025 * this.wind;
    }
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.target.remove(this.details);
    this.clearDetails();
  }
}
