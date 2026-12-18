import * as THREE from 'three';

export interface SoilEcologyOptions {
  lowPower?: boolean;
  seed?: number;
  density?: number;
}

type RootRibbon = {
  mesh: THREE.Mesh;
  phase: number;
  amplitude: number;
  basePosition: THREE.Vector3;
};

type Microbe = {
  mesh: THREE.Mesh;
  phase: number;
  speed: number;
  radius: number;
  height: number;
};

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function randomSeed(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * A close-range soil ecology layer: feeder roots, mycorrhizal threads,
 * moisture glints and slow-moving microfauna. The network is intentionally
 * subtle so it reads as depth rather than bright sci-fi wiring.
 */
export class GardenSoilEcologySystem {
  public readonly root = new THREE.Group();
  private readonly random: () => number;
  private readonly lowPower: boolean;
  private readonly density: number;
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly rootRibbons: RootRibbon[] = [];
  private readonly microbes: Microbe[] = [];
  private readonly nutrientMotes: THREE.Points;
  private readonly motePositions: Float32Array;
  private readonly motePhases: Float32Array;
  private moisture = 0.55;
  private nutrients = 0.65;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, options: SoilEcologyOptions = {}) {
    this.lowPower = options.lowPower ?? false;
    this.density = clamp(options.density ?? 1, 0.2, 1.4) * (this.lowPower ? 0.45 : 1);
    this.random = randomSeed(options.seed ?? 173205);
    this.root.name = 'soil-ecology-network';
    scene.add(this.root);
    this.buildRootNetwork();
    this.buildMicrobes();
    const count = Math.floor(70 * this.density);
    this.motePositions = new Float32Array(count * 3);
    this.motePhases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const angle = this.random() * TAU;
      const radius = 0.25 + this.random() * 2.1;
      this.motePositions[i * 3] = Math.cos(angle) * radius;
      this.motePositions[i * 3 + 1] = 0.38 + this.random() * 0.42;
      this.motePositions[i * 3 + 2] = Math.sin(angle) * radius;
      this.motePhases[i] = this.random() * TAU;
    }
    const moteGeometry = this.remember(new THREE.BufferGeometry());
    moteGeometry.setAttribute('position', new THREE.BufferAttribute(this.motePositions, 3));
    const moteMaterial = this.remember(new THREE.PointsMaterial({
      color: 0xd9e9a2,
      size: 0.026,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.nutrientMotes = new THREE.Points(moteGeometry, moteMaterial);
    this.root.add(this.nutrientMotes);
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private buildRootNetwork() {
    const rootMaterial = this.remember(new THREE.MeshStandardMaterial({ color: 0x62432e, roughness: 0.98 }));
    const fineRootMaterial = this.remember(new THREE.MeshStandardMaterial({ color: 0x806044, roughness: 1 }));
    const threadMaterial = this.remember(new THREE.MeshBasicMaterial({
      color: 0x9dbb6c,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
    }));
    const count = Math.floor(11 * this.density);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + this.random() * 0.25;
      const length = 0.65 + this.random() * 1.2;
      const start = new THREE.Vector3(Math.cos(angle) * 0.14, 0.37, Math.sin(angle) * 0.14);
      const middle = new THREE.Vector3(Math.cos(angle) * length * 0.5, 0.34 + this.random() * 0.035, Math.sin(angle) * length * 0.5);
      const end = new THREE.Vector3(Math.cos(angle + (this.random() - 0.5) * 0.25) * length, 0.36, Math.sin(angle + (this.random() - 0.5) * 0.25) * length);
      const curve = new THREE.CatmullRomCurve3([start, middle, end]);
      const mesh = new THREE.Mesh(this.remember(new THREE.TubeGeometry(curve, 14, 0.012 + this.random() * 0.014, 5, false)), rootMaterial);
      mesh.castShadow = false;
      this.root.add(mesh);
      this.rootRibbons.push({ mesh, phase: this.random() * TAU, amplitude: 0.002, basePosition: mesh.position.clone() });

      for (let branch = 0; branch < 2; branch++) {
        const t = 0.45 + branch * 0.2;
        const split = curve.getPoint(t);
        const direction = new THREE.Vector3(Math.cos(angle + (branch ? 0.65 : -0.65)), 0, Math.sin(angle + (branch ? 0.65 : -0.65)));
        const tip = split.clone().addScaledVector(direction, length * 0.36);
        tip.y = 0.35;
        const sideCurve = new THREE.CatmullRomCurve3([split, split.clone().lerp(tip, 0.55).add(new THREE.Vector3(0, 0.018, 0)), tip]);
        const fine = new THREE.Mesh(this.remember(new THREE.TubeGeometry(sideCurve, 7, 0.005, 4, false)), fineRootMaterial);
        this.root.add(fine);
      }

      if (i % 2 === 0) {
        const threadCurve = new THREE.CatmullRomCurve3([
          middle.clone().add(new THREE.Vector3(0, 0.018, 0)),
          middle.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.035, 0)),
          end.clone().add(new THREE.Vector3(0, 0.014, 0)),
        ]);
        const thread = new THREE.Mesh(this.remember(new THREE.TubeGeometry(threadCurve, 10, 0.0025, 3, false)), threadMaterial);
        this.root.add(thread);
      }
    }
  }

  private buildMicrobes() {
    const shell = this.remember(new THREE.MeshStandardMaterial({ color: 0x8d9d61, roughness: 0.65 }));
    const glow = this.remember(new THREE.MeshBasicMaterial({ color: 0xd3e89b, transparent: true, opacity: 0.65 }));
    const count = Math.floor((this.lowPower ? 7 : 18) * this.density);
    for (let i = 0; i < count; i++) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(this.remember(new THREE.SphereGeometry(0.025 + this.random() * 0.018, 7, 5)), shell);
      body.scale.set(1.4, 0.8, 0.8);
      group.add(body);
      const spot = new THREE.Mesh(this.remember(new THREE.SphereGeometry(0.009, 5, 4)), glow);
      spot.position.set(0.02, 0.01, 0.01);
      group.add(spot);
      const angle = this.random() * TAU;
      const radius = 0.55 + this.random() * 1.7;
      group.position.set(Math.cos(angle) * radius, 0.39 + this.random() * 0.05, Math.sin(angle) * radius);
      this.root.add(group);
      this.microbes.push({ mesh: group as unknown as THREE.Mesh, phase: this.random() * TAU, speed: 0.25 + this.random() * 0.4, radius, height: group.position.y });
    }
  }

  setMoisture(value: number) {
    this.moisture = clamp(value, 0, 1);
    this.updateVisibility();
  }

  setNutrients(value: number) {
    this.nutrients = clamp(value, 0, 1);
    this.updateVisibility();
  }

  private updateVisibility() {
    this.root.visible = true;
    this.nutrientMotes.visible = this.nutrients > 0.12;
    (this.nutrientMotes.material as THREE.PointsMaterial).opacity = 0.08 + this.nutrients * 0.25;
    this.microbes.forEach((microbe) => { microbe.mesh.visible = this.moisture > 0.16; });
  }

  animate(delta: number) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    this.rootRibbons.forEach((root, index) => {
      root.mesh.rotation.y = Math.sin(this.elapsed * 0.15 + root.phase) * 0.004;
      root.mesh.position.y = root.basePosition.y + Math.sin(this.elapsed * 0.22 + root.phase) * root.amplitude;
    });
    this.microbes.forEach((microbe) => {
      const angle = this.elapsed * microbe.speed + microbe.phase;
      microbe.mesh.position.x = Math.cos(angle) * microbe.radius;
      microbe.mesh.position.z = Math.sin(angle) * microbe.radius;
      microbe.mesh.position.y = microbe.height + Math.sin(this.elapsed * 1.2 + microbe.phase) * 0.018;
      microbe.mesh.rotation.y = angle;
    });
    const positions = this.nutrientMotes.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < positions.count; i++) {
      const phase = this.motePhases[i];
      positions.setY(i, 0.38 + (Math.sin(this.elapsed * 0.6 + phase) * 0.5 + 0.5) * (0.08 + this.moisture * 0.3));
      positions.setX(i, positions.getX(i) + Math.sin(this.elapsed * 0.3 + phase) * dt * 0.012);
    }
    positions.needsUpdate = true;
    (this.nutrientMotes.material as THREE.PointsMaterial).opacity = 0.05 + this.nutrients * this.moisture * 0.35;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.root.removeFromParent();
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.rootRibbons.length = 0;
    this.microbes.length = 0;
  }
}
