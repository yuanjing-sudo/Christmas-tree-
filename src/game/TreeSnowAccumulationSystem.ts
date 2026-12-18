import * as THREE from 'three';
import { TreeData, WeatherType } from '../types';

type SnowClump = {
  mesh: THREE.Mesh;
  baseScale: THREE.Vector3;
  phase: number;
  exposure: number;
  drift: number;
};

export interface TreeSnowOptions {
  lowPower?: boolean;
  seed?: number;
  clumpDensity?: number;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const TAU = Math.PI * 2;

function randomSeed(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Branch-attached snow deposits. Clumps collect on the upper surfaces of the
 * canopy, grow gradually during snowfall, and shrink or slide away as the
 * weather warms or wind strengthens.
 */
export class TreeSnowAccumulationSystem {
  public readonly root = new THREE.Group();
  private readonly target: THREE.Group;
  private readonly random: () => number;
  private readonly lowPower: boolean;
  private readonly density: number;
  private readonly clumps: SnowClump[] = [];
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly snowMaterial: THREE.MeshStandardMaterial;
  private weather: WeatherType = 'sunny';
  private accumulation = 0;
  private wind = 0.2;
  private elapsed = 0;
  private disposed = false;

  constructor(target: THREE.Group, options: TreeSnowOptions = {}) {
    this.target = target;
    this.lowPower = options.lowPower ?? false;
    this.density = clamp(options.clumpDensity ?? 1, 0.25, 1.5) * (this.lowPower ? 0.55 : 1);
    this.random = randomSeed(options.seed ?? 19007);
    this.root.name = 'tree-branch-snow-layer';
    this.target.add(this.root);
    this.snowMaterial = this.remember(new THREE.MeshStandardMaterial({
      color: 0xf4f9ff,
      roughness: 0.88,
      metalness: 0.02,
    }));
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private makeClump(position: THREE.Vector3, scale: THREE.Vector3, exposure: number) {
    const geometry = this.remember(new THREE.SphereGeometry(1, 7, 5));
    const mesh = new THREE.Mesh(geometry, this.snowMaterial);
    mesh.position.copy(position);
    mesh.scale.copy(scale).multiplyScalar(0.001);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.clumps.push({
      mesh,
      baseScale: scale.clone(),
      phase: this.random() * TAU,
      exposure,
      drift: (this.random() - 0.5) * 0.018,
    });
  }

  public rebuild(tree: TreeData) {
    if (this.disposed) return;
    this.clearClumps();
    const stage = tree.stageIndex ?? (tree.stage === 'mature_tree' ? 24 : tree.stage === 'young_tree' ? 14 : tree.stage === 'seedling' ? 5 : 0);
    if (stage < 7) return;
    const height = Math.max(0.5, tree.height || 1 + stage * 0.18);
    const tiers = Math.min(22, 4 + Math.floor(stage * 0.6));
    const perTier = Math.floor((5 + stage * 0.6) * this.density);
    for (let tier = 0; tier < tiers; tier++) {
      const t = (tier + 0.45) / tiers;
      const y = 0.28 + t * (height - 0.35);
      const canopyRadius = (0.35 + stage / 30 * 1.85) * (1 - t * 0.86);
      for (let i = 0; i < perTier; i++) {
        const angle = (i / perTier) * TAU + tier * 0.58 + (this.random() - 0.5) * 0.22;
        const radius = canopyRadius * (0.68 + this.random() * 0.36);
        const position = new THREE.Vector3(
          Math.cos(angle) * radius,
          y + 0.035 + this.random() * 0.035,
          Math.sin(angle) * radius,
        );
        const width = 0.025 + this.random() * 0.045 + stage * 0.0008;
        const scale = new THREE.Vector3(width * (1.2 + this.random()), width * 0.35, width * 0.8);
        this.makeClump(position, scale, 0.4 + this.random() * 0.6);
      }
    }
    this.setWeather(this.weather);
  }

  private clearClumps() {
    for (const clump of this.clumps) this.root.remove(clump.mesh);
    this.clumps.length = 0;
    this.geometries.forEach((geometry) => geometry.dispose());
    this.geometries.clear();
  }

  public setWeather(weather: WeatherType) {
    this.weather = weather;
    if (weather === 'snow') this.accumulation = Math.max(this.accumulation, 0.24);
    if (weather === 'frost') this.accumulation = Math.max(this.accumulation, 0.12);
    if (weather === 'sunny') this.accumulation = Math.min(this.accumulation, 0.55);
  }

  public setWind(value: number) {
    this.wind = clamp(value, 0, 1.5);
  }

  public animate(delta: number) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    if (this.weather === 'snow') this.accumulation = Math.min(1, this.accumulation + dt * 0.018);
    else if (this.weather === 'frost') this.accumulation = Math.min(0.7, this.accumulation + dt * 0.003);
    else if (this.weather === 'sunny') this.accumulation = Math.max(0, this.accumulation - dt * 0.009);
    else this.accumulation = Math.max(0, this.accumulation - dt * 0.0035);

    for (const clump of this.clumps) {
      const target = this.accumulation * clump.exposure;
      const current = clump.mesh.scale.x / Math.max(0.0001, clump.baseScale.x);
      const next = current + (target - current) * Math.min(1, dt * 0.8);
      clump.mesh.scale.copy(clump.baseScale).multiplyScalar(next);
      clump.mesh.position.y += Math.sin(this.elapsed * 0.7 + clump.phase) * dt * 0.0015;
      clump.mesh.position.x += clump.drift * this.wind * dt;
      clump.mesh.rotation.z = Math.sin(this.elapsed * 0.6 + clump.phase) * 0.025;
      if (this.weather === 'windy' && this.wind > 0.8 && clump.exposure < 0.62) {
        clump.mesh.position.y -= dt * 0.025;
        clump.mesh.scale.multiplyScalar(1 - dt * 0.025);
      }
    }
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.target.remove(this.root);
    this.clearClumps();
    this.materials.forEach((material) => material.dispose());
    this.materials.clear();
    this.clumps.length = 0;
  }
}
