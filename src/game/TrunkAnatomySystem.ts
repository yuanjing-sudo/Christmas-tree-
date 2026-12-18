import * as THREE from 'three';
import { TreeData, WeatherType } from '../types';

export interface TrunkAnatomyOptions {
  lowPower?: boolean;
  seed?: number;
  detailScale?: number;
}

type RootSegment = { mesh: THREE.Mesh; phase: number; baseScale: THREE.Vector3 };
type ResinDrop = { mesh: THREE.Mesh; phase: number; speed: number };
type BarkPlate = { mesh: THREE.Mesh; phase: number; amount: number };

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return state / 0x80000000;
  };
}

/** Fine trunk anatomy that scales with the tree's 31-stage growth curve. */
export class TrunkAnatomySystem {
  public readonly root = new THREE.Group();
  private readonly anchor: THREE.Object3D;
  private readonly random: () => number;
  private readonly lowPower: boolean;
  private readonly detailScale: number;
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly roots: RootSegment[] = [];
  private readonly plates: BarkPlate[] = [];
  private readonly resin: ResinDrop[] = [];
  private weather: WeatherType = 'snow';
  private tree?: TreeData;
  private elapsed = 0;
  private disposed = false;

  constructor(anchor: THREE.Object3D, options: TrunkAnatomyOptions = {}) {
    this.anchor = anchor;
    this.lowPower = options.lowPower ?? false;
    this.detailScale = clamp(options.detailScale ?? 1, 0.2, 1.5) * (this.lowPower ? 0.48 : 1);
    this.random = seededRandom(options.seed ?? 8675309);
    this.root.name = 'trunk-anatomy-detail';
    this.anchor.add(this.root);
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private material(color: number, roughness = 0.94, metalness = 0) {
    return this.remember(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  }

  private add(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position: THREE.Vector3,
    parent: THREE.Object3D = this.root,
  ) {
    const mesh = new THREE.Mesh(this.remember(geometry), material);
    mesh.position.copy(position);
    mesh.castShadow = !this.lowPower;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  rebuild(tree: TreeData, weather = this.weather) {
    if (this.disposed) return;
    this.clear();
    this.tree = tree;
    this.weather = weather;
    const stage = tree.stageIndex ?? 0;
    const height = Math.max(0.2, tree.height || 0.2);
    const maturity = clamp(stage / 30, 0, 1);
    const trunkHeight = Math.max(0.22, height * (0.68 + maturity * 0.16));
    const baseRadius = 0.045 + maturity * 0.14;
    this.buildTrunkRidges(trunkHeight, baseRadius, maturity);
    this.buildBarkPlates(trunkHeight, baseRadius, maturity);
    if (stage >= 3) this.buildRootFlare(baseRadius, maturity);
    if (stage >= 8) this.buildSurfaceRoots(baseRadius, maturity);
    if (stage >= 12) this.buildLichenAndMoss(trunkHeight, baseRadius, maturity);
    if (stage >= 18 && tree.health > 45) this.buildResin(trunkHeight, baseRadius);
    this.applyWeather(weather);
  }

  private buildTrunkRidges(height: number, radius: number, maturity: number) {
    const bark = this.material(0x65452f, 0.98);
    const barkLight = this.material(0x856044, 0.96);
    const ridgeCount = Math.max(5, Math.floor((8 + maturity * 10) * this.detailScale));
    for (let ridge = 0; ridge < ridgeCount; ridge++) {
      const angle = (ridge / ridgeCount) * TAU;
      const points: THREE.Vector3[] = [];
      const segments = 12;
      for (let step = 0; step <= segments; step++) {
        const t = step / segments;
        const twist = Math.sin(t * 5 + ridge * 0.7) * 0.035;
        const r = radius * (1 - t * 0.62) + twist;
        points.push(new THREE.Vector3(Math.cos(angle + t * 0.1) * r, 0.12 + t * height, Math.sin(angle + t * 0.1) * r));
      }
      const curve = new THREE.CatmullRomCurve3(points);
      const tube = this.add(
        new THREE.TubeGeometry(curve, segments * 2, 0.006 + maturity * 0.003, 4, false),
        ridge % 3 === 0 ? barkLight : bark,
        new THREE.Vector3(),
      );
      tube.name = 'bark-ridge';
    }
  }

  private buildBarkPlates(height: number, radius: number, maturity: number) {
    const count = Math.floor((30 + maturity * 100) * this.detailScale);
    const dark = this.material(0x493326, 1);
    const mid = this.material(0x765039, 0.98);
    const light = this.material(0x9a7652, 0.98);
    for (let i = 0; i < count; i++) {
      const t = 0.08 + this.random() * 0.84;
      const angle = this.random() * TAU;
      const localRadius = radius * (1 - t * 0.56);
      const y = 0.1 + t * height;
      const plate = this.add(
        new THREE.SphereGeometry(0.018 + this.random() * 0.025, 5, 4),
        i % 7 === 0 ? light : i % 3 === 0 ? dark : mid,
        new THREE.Vector3(Math.cos(angle) * localRadius, y, Math.sin(angle) * localRadius),
      );
      plate.scale.set(0.7 + this.random() * 0.5, 1.4 + this.random() * 1.8, 0.25);
      plate.rotation.y = -angle;
      plate.rotation.z = (this.random() - 0.5) * 0.28;
      this.plates.push({ mesh: plate, phase: this.random() * TAU, amount: this.random() });
    }
  }

  private buildRootFlare(radius: number, maturity: number) {
    const rootMaterial = this.material(0x5a3c29, 0.98);
    const rootLight = this.material(0x765239, 0.98);
    const count = Math.floor((5 + maturity * 5) * this.detailScale);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + this.random() * 0.2;
      const length = 0.32 + maturity * 0.6 + this.random() * 0.22;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(angle) * radius * 0.55, 0.25, Math.sin(angle) * radius * 0.55),
        new THREE.Vector3(Math.cos(angle) * (radius + 0.14), 0.2, Math.sin(angle) * (radius + 0.14)),
        new THREE.Vector3(Math.cos(angle) * length, 0.06, Math.sin(angle) * length),
      ]);
      const mesh = this.add(
        new THREE.TubeGeometry(curve, 10, 0.018 + maturity * 0.022, 5, false),
        i % 3 === 0 ? rootLight : rootMaterial,
        new THREE.Vector3(),
      );
      this.roots.push({ mesh, phase: this.random() * TAU, baseScale: mesh.scale.clone() });
    }
  }

  private buildSurfaceRoots(radius: number, maturity: number) {
    const material = this.material(0x60432f, 0.99);
    const count = Math.floor((8 + maturity * 12) * this.detailScale);
    for (let i = 0; i < count; i++) {
      const angle = this.random() * TAU;
      const length = 0.35 + this.random() * 0.8;
      const start = new THREE.Vector3(Math.cos(angle) * radius * 0.6, 0.11, Math.sin(angle) * radius * 0.6);
      const end = new THREE.Vector3(Math.cos(angle) * (radius + length), 0.025, Math.sin(angle) * (radius + length));
      const mid = start.clone().lerp(end, 0.5);
      mid.y += 0.025 + this.random() * 0.035;
      const curve = new THREE.CatmullRomCurve3([start, mid, end]);
      this.add(new THREE.TubeGeometry(curve, 8, 0.008 + maturity * 0.01, 4, false), material, new THREE.Vector3());
    }
  }

  private buildLichenAndMoss(height: number, radius: number, maturity: number) {
    const moss = this.material(0x536c3d, 1);
    const lichen = this.material(0x9b9a73, 0.92);
    const count = Math.floor((18 + maturity * 36) * this.detailScale);
    for (let i = 0; i < count; i++) {
      const t = 0.06 + this.random() * 0.7;
      const angle = this.random() * TAU;
      const r = radius * (1 - t * 0.55) + 0.008;
      const blob = this.add(
        new THREE.SphereGeometry(0.014 + this.random() * 0.024, 6, 5),
        i % 4 === 0 ? lichen : moss,
        new THREE.Vector3(Math.cos(angle) * r, 0.12 + t * height, Math.sin(angle) * r),
      );
      blob.scale.set(1.2, 0.6, 0.35);
      blob.rotation.y = -angle;
    }
  }

  private buildResin(height: number, radius: number) {
    const resinMaterial = this.remember(new THREE.MeshPhysicalMaterial({
      color: 0xe4a83b,
      roughness: 0.14,
      metalness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      emissive: 0x4b2600,
      emissiveIntensity: 0.16,
    }));
    const count = this.lowPower ? 3 : 7;
    for (let i = 0; i < count; i++) {
      const t = 0.18 + this.random() * 0.68;
      const angle = this.random() * TAU;
      const r = radius * (1 - t * 0.56) + 0.012;
      const mesh = this.add(
        new THREE.SphereGeometry(0.012 + this.random() * 0.009, 7, 6),
        resinMaterial,
        new THREE.Vector3(Math.cos(angle) * r, 0.12 + t * height, Math.sin(angle) * r),
      );
      mesh.scale.set(0.75, 1.6, 0.65);
      this.resin.push({ mesh, phase: this.random() * TAU, speed: 0.4 + this.random() * 0.6 });
    }
  }

  setWeather(weather: WeatherType) {
    if (this.weather === weather) return;
    this.weather = weather;
    this.applyWeather(weather);
  }

  private applyWeather(weather: WeatherType) {
    const frost = weather === 'frost' || weather === 'snow';
    this.plates.forEach(({ mesh }) => {
      const material = mesh.material as THREE.MeshStandardMaterial;
      material.roughness = frost ? 0.78 : 0.98;
      if (frost) material.color.lerp(new THREE.Color(0xc5d4d5), 0.08);
    });
    this.roots.forEach(({ mesh }) => {
      mesh.visible = true;
    });
  }

  animate(delta: number, wind = 0.2) {
    if (this.disposed) return;
    this.elapsed += Math.min(0.05, Math.max(0, delta));
    this.roots.forEach((root) => {
      const pulse = 1 + Math.sin(this.elapsed * 0.35 + root.phase) * 0.006 * wind;
      root.mesh.scale.set(root.baseScale.x * pulse, root.baseScale.y, root.baseScale.z * pulse);
    });
    this.plates.forEach(({ mesh, phase, amount }) => {
      mesh.material && ((mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = this.weather === 'frost' ? 0.035 + Math.sin(this.elapsed + phase) * 0.012 : 0);
      mesh.position.y += Math.sin(this.elapsed * 0.12 + phase) * 0.000015 * amount;
    });
    this.resin.forEach(({ mesh, phase, speed }) => {
      const pulse = 0.94 + (Math.sin(this.elapsed * speed + phase) * 0.5 + 0.5) * 0.12;
      mesh.scale.set(0.75 * pulse, 1.6 * pulse, 0.65 * pulse);
    });
  }

  private clear() {
    this.root.clear();
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.roots.length = 0;
    this.plates.length = 0;
    this.resin.length = 0;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.root.removeFromParent();
  }
}
