import * as THREE from 'three';
import { TreeData } from '../types';

type HealthParticle = {
  mesh: THREE.Mesh;
  phase: number;
  baseY: number;
  speed: number;
};

export interface TreeHealthVisualOptions {
  lowPower?: boolean;
  seed?: number;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const TAU = Math.PI * 2;

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Converts care statistics into quiet visual cues rather than intrusive UI:
 * dry foliage gains warm flecks, pest pressure produces tiny leaf marks,
 * healthy hydrated branches catch occasional dew glints.
 */
export class TreeHealthVisualSystem {
  public readonly root = new THREE.Group();
  private readonly target: THREE.Group;
  private readonly lowPower: boolean;
  private readonly random: () => number;
  private readonly dryMarks: THREE.InstancedMesh;
  private readonly pestMarks: THREE.InstancedMesh;
  private readonly dewMarks: THREE.InstancedMesh;
  private readonly healthGlow: THREE.PointLight;
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly dewParticles: HealthParticle[] = [];
  private readonly dummy = new THREE.Object3D();
  private elapsed = 0;
  private health = 100;
  private moisture = 55;
  private pests = 0;
  private nutrientBalance = 70;
  private stageIndex = 0;
  private disposed = false;

  constructor(target: THREE.Group, options: TreeHealthVisualOptions = {}) {
    this.target = target;
    this.lowPower = options.lowPower ?? false;
    this.random = seededRandom(options.seed ?? 88217);
    this.root.name = 'tree-health-visual-feedback';
    this.target.add(this.root);
    const count = this.lowPower ? 90 : 210;
    const dryGeometry = this.remember(new THREE.ConeGeometry(0.018, 0.11, 4));
    const pestGeometry = this.remember(new THREE.SphereGeometry(0.014, 5, 4));
    const dewGeometry = this.remember(new THREE.SphereGeometry(0.018, 6, 5));
    const dryMaterial = this.remember(new THREE.MeshStandardMaterial({ color: 0xa8894f, roughness: 0.9, transparent: true, opacity: 0.82 }));
    const pestMaterial = this.remember(new THREE.MeshStandardMaterial({ color: 0x493b2c, roughness: 0.95 }));
    const dewMaterial = this.remember(new THREE.MeshBasicMaterial({ color: 0xc7efff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending }));
    this.dryMarks = new THREE.InstancedMesh(dryGeometry, dryMaterial, count);
    this.pestMarks = new THREE.InstancedMesh(pestGeometry, pestMaterial, Math.floor(count * 0.6));
    this.dewMarks = new THREE.InstancedMesh(dewGeometry, dewMaterial, Math.floor(count * 0.5));
    this.dryMarks.count = 0;
    this.pestMarks.count = 0;
    this.dewMarks.count = 0;
    this.root.add(this.dryMarks, this.pestMarks, this.dewMarks);
    this.healthGlow = new THREE.PointLight(0x8de6a2, 0, 3.5, 2);
    this.healthGlow.position.set(0, 1.2, 0);
    this.root.add(this.healthGlow);
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private canopyPosition(index: number, height: number) {
    const t = this.random();
    const y = 0.35 + t * Math.max(0.4, height - 0.45);
    const radius = (0.28 + this.stageIndex / 30 * 1.8) * (1 - t * 0.84);
    const angle = index * 2.399 + this.random() * 0.4;
    return new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
  }

  public update(tree: TreeData) {
    if (this.disposed) return;
    this.health = clamp(tree.health, 0, 100);
    this.moisture = clamp(tree.moisture, 0, 100);
    this.pests = clamp(tree.pests, 0, 100);
    this.nutrientBalance = clamp(
      (tree.nutrients.nitrogen + tree.nutrients.phosphorus + tree.nutrients.potassium) / 3,
      0, 100,
    );
    this.stageIndex = tree.stageIndex ?? (tree.stage === 'mature_tree' ? 24 : tree.stage === 'young_tree' ? 14 : tree.stage === 'seedling' ? 5 : 0);
    this.rebuildMarks(tree);
  }

  private rebuildMarks(tree: TreeData) {
    const dryRatio = clamp((52 - this.moisture) / 52 + (55 - this.health) / 90, 0, 1);
    const pestRatio = clamp(this.pests / 100, 0, 1);
    const dewRatio = clamp(this.moisture / 100 * (this.health / 100), 0, 1);
    const height = Math.max(0.6, tree.height || 1 + this.stageIndex * 0.18);
    const maxDry = this.dryMarks.instanceMatrix.count;
    const maxPest = this.pestMarks.instanceMatrix.count;
    const maxDew = this.dewMarks.instanceMatrix.count;
    let dryCount = 0, pestCount = 0, dewCount = 0;

    for (let i = 0; i < maxDry; i++) {
      if (this.random() > dryRatio * 0.88) continue;
      const p = this.canopyPosition(i, height);
      this.dummy.position.copy(p);
      this.dummy.rotation.set(this.random() * 0.2, this.random() * TAU, Math.PI + this.random() * 0.25);
      this.dummy.scale.set(0.55 + this.random() * 0.7, 0.65 + this.random() * 0.8, 0.55 + this.random() * 0.7);
      this.dummy.updateMatrix();
      this.dryMarks.setMatrixAt(dryCount++, this.dummy.matrix);
      if (dryCount >= this.dryMarks.count) break;
    }
    for (let i = 0; i < maxPest; i++) {
      if (this.random() > pestRatio * 0.82) continue;
      const p = this.canopyPosition(i + 81, height);
      this.dummy.position.copy(p);
      this.dummy.rotation.set(this.random() * TAU, this.random() * TAU, this.random() * TAU);
      this.dummy.scale.setScalar(0.5 + this.random() * 0.9);
      this.dummy.updateMatrix();
      this.pestMarks.setMatrixAt(pestCount++, this.dummy.matrix);
      if (pestCount >= this.pestMarks.count) break;
    }
    for (let i = 0; i < maxDew; i++) {
      if (this.random() > dewRatio * 0.55) continue;
      const p = this.canopyPosition(i + 177, height);
      this.dummy.position.copy(p);
      this.dummy.position.y += 0.025;
      this.dummy.scale.setScalar(0.45 + this.random() * 0.65);
      this.dummy.updateMatrix();
      this.dewMarks.setMatrixAt(dewCount++, this.dummy.matrix);
      if (dewCount >= this.dewMarks.count) break;
    }
    this.dryMarks.count = dryCount;
    this.pestMarks.count = pestCount;
    this.dewMarks.count = dewCount;
    this.dryMarks.instanceMatrix.needsUpdate = true;
    this.pestMarks.instanceMatrix.needsUpdate = true;
    this.dewMarks.instanceMatrix.needsUpdate = true;
    this.dryMarks.visible = dryRatio > 0.08;
    this.pestMarks.visible = pestRatio > 0.04;
    this.dewMarks.visible = dewRatio > 0.18;
    this.healthGlow.intensity = this.health > 82 && this.nutrientBalance > 55 ? 0.08 + (this.health - 82) * 0.012 : 0;
  }

  public animate(delta: number) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    const t = this.elapsed;
    const dewMaterial = this.dewMarks.material as THREE.MeshBasicMaterial;
    dewMaterial.opacity = 0.4 + (Math.sin(t * 2.4) + 1) * 0.13;
    this.dewMarks.rotation.y = Math.sin(t * 0.22) * 0.025;
    this.pestMarks.rotation.y = Math.sin(t * 0.16) * 0.012;
    this.healthGlow.intensity *= 0.985;
    this.healthGlow.position.y = 1 + Math.sin(t * 0.7) * 0.08;
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.target.remove(this.root);
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.dewParticles.length = 0;
  }
}
