import * as THREE from 'three';
import { TreeData, WeatherType } from '../types';

export interface TreePhenologyOptions {
  lowPower?: boolean;
  seed?: number;
  detailScale?: number;
}

type Shoot = {
  group: THREE.Group;
  phase: number;
  length: number;
  sway: number;
  age: number;
  kind: 'terminal-bud' | 'new-shoot' | 'needle-cluster' | 'conelet' | 'frost-tip';
};

type BranchTip = {
  position: THREE.Vector3;
  direction: THREE.Vector3;
  tier: number;
};

const TAU = Math.PI * 2;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function randomFor(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 22695477 + 1) >>> 0;
    return state / 4294967296;
  };
}

function mat(color: number, roughness = 0.8, emissive = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    emissive,
    emissiveIntensity: emissive ? 0.35 : 0,
  });
}

/**
 * Adds a second botanical pass over the procedural tree: terminal buds,
 * expanding spring shoots, fine needle rosettes, branchlet collars and
 * weather-sensitive frost tips. The pass is rebuilt only when stage or
 * phenology changes, never every animation frame.
 */
export class TreePhenologySystem {
  public readonly root = new THREE.Group();
  private readonly anchor: THREE.Object3D;
  private readonly random: () => number;
  private readonly lowPower: boolean;
  private readonly detailScale: number;
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly shoots: Shoot[] = [];
  private readonly tips: BranchTip[] = [];
  private readonly shared = new Map<string, THREE.BufferGeometry>();
  private tree?: TreeData;
  private weather: WeatherType = 'snow';
  private elapsed = 0;
  private stage = -1;
  private disposed = false;

  constructor(anchor: THREE.Object3D, options: TreePhenologyOptions = {}) {
    this.anchor = anchor;
    this.lowPower = options.lowPower ?? false;
    this.detailScale = clamp(options.detailScale ?? 1, 0.2, 1.5) * (this.lowPower ? 0.45 : 1);
    this.random = randomFor(options.seed ?? 141421);
    this.root.name = 'tree-phenology-detail';
    this.anchor.add(this.root);
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private geometry(key: string, create: () => THREE.BufferGeometry) {
    const found = this.shared.get(key);
    if (found) return found;
    const value = this.remember(create());
    this.shared.set(key, value);
    return value;
  }

  private add(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position?: THREE.Vector3,
  ) {
    const mesh = new THREE.Mesh(geometry, material);
    if (position) mesh.position.copy(position);
    mesh.castShadow = !this.lowPower;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private makeShoot(
    kind: Shoot['kind'],
    position: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    color: number,
  ) {
    const group = new THREE.Group();
    group.position.copy(position);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
    const green = this.remember(mat(color, 0.7));
    const dark = this.remember(mat(0x24452c, 0.88));
    const tip = this.remember(mat(kind === 'terminal-bud' ? 0x8da96a : 0x5f9c54, 0.55));
    const stem = this.add(
      group,
      this.geometry('shoot-stem-' + Math.round(length * 100), () => new THREE.CylinderGeometry(0.008, 0.014, length, 5)),
      green,
    );
    stem.position.y = length * 0.5;
    const leaves: THREE.Object3D[] = [];
    const needleGeo = this.geometry('needle-' + Math.round(length * 100), () => new THREE.ConeGeometry(0.018, length * 0.28, 5));
    const needleCount = kind === 'needle-cluster' ? 8 : 4;
    for (let i = 0; i < needleCount; i++) {
      const angle = (i / needleCount) * TAU;
      const needle = this.add(group, needleGeo, i % 2 ? dark : green);
      needle.position.set(Math.cos(angle) * 0.026, length * (0.25 + (i % 3) * 0.1), Math.sin(angle) * 0.026);
      needle.rotation.z = -0.72 - this.random() * 0.28;
      needle.rotation.y = angle;
      leaves.push(needle);
    }
    const bud = this.add(
      group,
      this.geometry('terminal-bud', () => new THREE.SphereGeometry(0.026, 7, 6)),
      tip,
    );
    bud.position.y = length;
    this.root.add(group);
    this.shoots.push({
      group,
      phase: this.random() * TAU,
      length,
      sway: 0.12 + this.random() * 0.2,
      age: this.random(),
      kind,
    });
    return group;
  }

  private deriveBranchTips(tree: TreeData): BranchTip[] {
    const tips: BranchTip[] = [];
    const stage = tree.stageIndex ?? (tree.stage === 'mature_tree' ? 25 : tree.stage === 'young_tree' ? 14 : tree.stage === 'seedling' ? 6 : 1);
    if (stage < 2) return tips;
    const height = Math.max(0.42, tree.height || 0.42);
    const tiers = Math.max(2, Math.min(22, Math.round(stage * 0.72)));
    const radial = Math.max(0.08, 0.25 + (stage / 30) * 1.75);
    for (let tier = 0; tier < tiers; tier++) {
      const t = (tier + 1) / (tiers + 1);
      const y = 0.35 + t * Math.max(0.2, height - 0.5);
      const envelope = Math.pow(1 - t, 0.72) * radial;
      const branches = Math.max(3, Math.round(4 + stage * 0.6));
      for (let branch = 0; branch < branches; branch++) {
        const angle = (branch / branches) * TAU + tier * 0.47;
        const radius = envelope * (0.72 + this.random() * 0.32);
        const position = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
        const direction = new THREE.Vector3(Math.cos(angle) * 0.72, 0.28 + this.random() * 0.2, Math.sin(angle) * 0.72).normalize();
        tips.push({ position, direction, tier });
      }
    }
    return tips;
  }

  rebuild(tree: TreeData, weather = this.weather) {
    if (this.disposed) return;
    this.clearObjects();
    this.tree = tree;
    this.weather = weather;
    const stage = tree.stageIndex ?? (tree.stage === 'mature_tree' ? 25 : tree.stage === 'young_tree' ? 14 : tree.stage === 'seedling' ? 6 : 1);
    this.stage = stage;
    this.tips.push(...this.deriveBranchTips(tree));
    const moisture = clamp(tree.moisture / 100, 0, 1);
    const health = clamp(tree.health / 100, 0, 1);
    const count = Math.floor(this.tips.length * this.detailScale);
    for (let i = 0; i < count; i++) {
      const tip = this.tips[i];
      const isTop = tip.tier > Math.max(0, Math.floor(stage * 0.72) - 3);
      const color = health < 0.35 ? 0x806f43 : moisture < 0.25 ? 0x6c7844 : 0x5c9a55;
      const length = 0.08 + (stage / 30) * 0.16 + this.random() * 0.055;
      if (stage < 7) {
        this.makeShoot('terminal-bud', tip.position, tip.direction, length * 0.8, 0x8eae68);
      } else if (stage < 18) {
        this.makeShoot('new-shoot', tip.position, tip.direction, length, 0x79aa5e);
      } else {
        this.makeShoot('needle-cluster', tip.position, tip.direction, length, color);
      }
      if (isTop && stage > 18 && i % 2 === 0) {
        this.makeShoot('terminal-bud', tip.position.clone().add(tip.direction.clone().multiplyScalar(0.04)), tip.direction, length * 0.55, 0x8eae68);
      }
      if (weather === 'frost' && stage > 10 && i % 3 === 0) {
        this.makeShoot('frost-tip', tip.position.clone().add(tip.direction.clone().multiplyScalar(0.05)), tip.direction, length * 0.42, 0xcde5ed);
      }
    }
    if (stage >= 24) this.buildConelets(tree);
    this.buildHealthCues(tree);
  }

  private buildConelets(tree: TreeData) {
    const count = Math.floor((tree.health / 100) * (this.lowPower ? 5 : 12));
    const coneMat = this.remember(mat(0x7a5235, 0.92));
    const scaleMat = this.remember(mat(0xa27a4d, 0.95));
    for (let i = 0; i < count; i++) {
      const tip = this.tips[(i * 13 + 7) % Math.max(1, this.tips.length)];
      if (!tip) continue;
      const cone = new THREE.Group();
      const body = this.add(cone, this.geometry('phenology-cone-body', () => new THREE.ConeGeometry(0.055, 0.16, 8)), coneMat);
      body.rotation.x = Math.PI;
      for (let row = 0; row < 3; row++) {
        for (let scale = 0; scale < 5; scale++) {
          const angle = (scale / 5) * TAU + row * 0.35;
          const bract = this.add(cone, this.geometry('cone-bract', () => new THREE.SphereGeometry(0.018, 5, 4)), scaleMat);
          bract.position.set(Math.cos(angle) * (0.038 - row * 0.006), -0.035 + row * 0.04, Math.sin(angle) * (0.038 - row * 0.006));
          bract.scale.set(0.8, 1.2, 0.65);
        }
      }
      cone.position.copy(tip.position);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), tip.direction.clone().multiplyScalar(-0.25).add(new THREE.Vector3(0, -1, 0)).normalize());
      this.root.add(cone);
      this.shoots.push({ group: cone, phase: this.random() * TAU, length: 0.16, sway: 0.08, age: 0.5, kind: 'conelet' });
    }
  }

  private buildHealthCues(tree: TreeData) {
    const health = clamp(tree.health / 100, 0, 1);
    if (health > 0.7) return;
    const cueMaterial = this.remember(new THREE.MeshBasicMaterial({
      color: health < 0.35 ? 0x9a7a39 : 0xb2a45b,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }));
    const count = Math.floor((1 - health) * (this.lowPower ? 8 : 18));
    for (let i = 0; i < count; i++) {
      const tip = this.tips[(i * 11 + 3) % Math.max(1, this.tips.length)];
      if (!tip) continue;
      const mark = this.add(
        this.root,
        this.geometry('health-mark', () => new THREE.SphereGeometry(0.022, 5, 4)),
        cueMaterial,
        tip.position,
      );
      mark.scale.set(1, 0.55, 1);
    }
  }

  setWeather(weather: WeatherType) {
    if (weather === this.weather) return;
    this.weather = weather;
    if (this.tree) this.rebuild(this.tree, weather);
  }

  animate(delta: number, wind = 0.2) {
    if (this.disposed) return;
    this.elapsed += Math.min(0.05, Math.max(0, delta));
    for (const shoot of this.shoots) {
      const sway = Math.sin(this.elapsed * (0.65 + shoot.age * 0.4) + shoot.phase) * shoot.sway * (0.2 + wind);
      shoot.group.rotation.z = sway;
      shoot.group.rotation.x = Math.cos(this.elapsed * 0.58 + shoot.phase) * sway * 0.35;
      if (shoot.kind === 'terminal-bud') {
        const pulse = 1 + Math.sin(this.elapsed * 1.6 + shoot.phase) * 0.035;
        shoot.group.scale.setScalar(pulse);
      }
    }
  }

  private clearObjects() {
    this.root.clear();
    this.shoots.length = 0;
    this.tips.length = 0;
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.shared.clear();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.clearObjects();
    this.root.removeFromParent();
  }
}
