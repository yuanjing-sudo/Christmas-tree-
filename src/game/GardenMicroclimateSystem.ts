import * as THREE from 'three';
import { WeatherType } from '../types';

export interface GardenMicroclimateOptions {
  lowPower?: boolean;
  seed?: number;
  particleScale?: number;
}

type DewCluster = {
  group: THREE.Group;
  beads: THREE.Mesh[];
  phase: number;
  home: THREE.Vector3;
};

type MicroParticle = {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  phase: number;
  life: number;
  kind: 'mist' | 'rain' | 'pollen' | 'ice';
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
 * Camera-scale microclimate: low drifting mist, dew glints, short-lived rain
 * streaks and cold-air crystals. It complements, rather than replaces, the
 * existing broad snowfall and seasonal atmosphere layers.
 */
export class GardenMicroclimateSystem {
  public readonly root = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly lowPower: boolean;
  private readonly random: () => number;
  private readonly scale: number;
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly dew: DewCluster[] = [];
  private readonly particles: MicroParticle[] = [];
  private readonly mist!: THREE.Points;
  private readonly mistPositions: Float32Array;
  private readonly mistPhases: Float32Array;
  private readonly mistCount: number;
  private readonly rainStreaks: THREE.Line[] = [];
  private readonly frostCrystals: THREE.Mesh[] = [];
  private weather: WeatherType = 'snow';
  private moisture = 0.5;
  private wind = 0.2;
  private hour = 14;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, options: GardenMicroclimateOptions = {}) {
    this.scene = scene;
    this.lowPower = options.lowPower ?? false;
    this.scale = clamp(options.particleScale ?? 1, 0.2, 1.5) * (this.lowPower ? 0.45 : 1);
    this.random = randomSeed(options.seed ?? 314159);
    this.root.name = 'garden-microclimate';
    this.scene.add(this.root);
    this.mistCount = Math.floor(95 * this.scale);
    this.mistPositions = new Float32Array(this.mistCount * 3);
    this.mistPhases = new Float32Array(this.mistCount);
    this.buildMist();
    this.buildDew();
    this.buildRainStreaks();
    this.buildFrostCrystals();
    this.setEnvironment(this.weather, this.hour);
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private buildMist() {
    for (let i = 0; i < this.mistCount; i++) {
      const angle = this.random() * TAU;
      const radius = 2.5 + this.random() * 7;
      this.mistPositions[i * 3] = Math.cos(angle) * radius;
      this.mistPositions[i * 3 + 1] = 0.45 + this.random() * 2.8;
      this.mistPositions[i * 3 + 2] = Math.sin(angle) * radius;
      this.mistPhases[i] = this.random() * TAU;
    }
    const geometry = this.remember(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.BufferAttribute(this.mistPositions, 3));
    const material = this.remember(new THREE.PointsMaterial({
      color: 0xdceaf0,
      size: this.lowPower ? 0.075 : 0.09,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      sizeAttenuation: true,
    }));
    this.mist = new THREE.Points(geometry, material);
    this.root.add(this.mist);
  }

  private buildDew() {
    const beadMaterial = this.remember(new THREE.MeshPhysicalMaterial({
      color: 0xc9e6ee,
      roughness: 0.06,
      metalness: 0.05,
      transparent: true,
      opacity: 0.8,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      emissive: 0x28434a,
      emissiveIntensity: 0.08,
    }));
    const count = this.lowPower ? 6 : 14;
    for (let i = 0; i < count; i++) {
      const group = new THREE.Group();
      const angle = this.random() * TAU;
      const radius = 2.2 + this.random() * 2.6;
      const home = new THREE.Vector3(Math.cos(angle) * radius, 0.43, Math.sin(angle) * radius);
      const beads: THREE.Mesh[] = [];
      const beadCount = 3 + Math.floor(this.random() * 4);
      for (let b = 0; b < beadCount; b++) {
        const bead = new THREE.Mesh(this.remember(new THREE.SphereGeometry(0.018 + this.random() * 0.018, 7, 5)), beadMaterial);
        bead.position.set((this.random() - 0.5) * 0.22, 0.02 + this.random() * 0.025, (this.random() - 0.5) * 0.2);
        bead.scale.set(0.8, 1.3, 0.8);
        group.add(bead);
        beads.push(bead);
      }
      group.position.copy(home);
      this.root.add(group);
      this.dew.push({ group, beads, phase: this.random() * TAU, home });
    }
  }

  private buildRainStreaks() {
    const material = this.remember(new THREE.LineBasicMaterial({
      color: 0xb5d9e8,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }));
    const count = this.lowPower ? 12 : 34;
    for (let i = 0; i < count; i++) {
      const geometry = this.remember(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.14, 0),
        new THREE.Vector3(0.015, -0.12, 0),
      ]));
      const line = new THREE.Line(geometry, material);
      line.position.set((this.random() - 0.5) * 10, 1 + this.random() * 5, (this.random() - 0.5) * 10);
      line.visible = false;
      this.root.add(line);
      this.rainStreaks.push(line);
    }
  }

  private buildFrostCrystals() {
    const material = this.remember(new THREE.MeshBasicMaterial({
      color: 0xc8e9f4,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }));
    const count = this.lowPower ? 6 : 18;
    for (let i = 0; i < count; i++) {
      const group = new THREE.Group();
      for (let arm = 0; arm < 6; arm++) {
        const bar = new THREE.Mesh(this.remember(new THREE.BoxGeometry(0.008, 0.12, 0.008)), material);
        bar.rotation.z = (arm / 6) * TAU;
        group.add(bar);
      }
      group.position.set((this.random() - 0.5) * 8, 0.8 + this.random() * 3.8, (this.random() - 0.5) * 8);
      group.scale.setScalar(0.25 + this.random() * 0.5);
      group.visible = false;
      this.root.add(group);
      this.frostCrystals.push(group as unknown as THREE.Mesh);
    }
  }

  setEnvironment(weather: WeatherType, hour: number) {
    this.weather = weather;
    this.hour = ((hour % 24) + 24) % 24;
    const night = this.hour < 6 || this.hour > 19;
    const fog = this.weather === 'snow' || this.weather === 'frost';
    this.mist.visible = fog || this.moisture > 0.72;
    (this.mist.material as THREE.PointsMaterial).opacity = fog ? 0.2 : this.moisture > 0.72 ? 0.13 : 0.045;
    this.rainStreaks.forEach((line) => { line.visible = weather === 'windy' && !night; });
    this.frostCrystals.forEach((crystal) => { crystal.visible = weather === 'frost' || (weather === 'snow' && night); });
    this.dew.forEach((cluster) => { cluster.group.visible = night || this.moisture > 0.48; });
  }

  setMoisture(value: number) {
    this.moisture = clamp(value, 0, 1);
    this.setEnvironment(this.weather, this.hour);
  }

  setWind(value: number) {
    this.wind = clamp(value, 0, 1.5);
  }

  spawnMist(position: THREE.Vector3, amount = 12) {
    for (let i = 0; i < Math.min(amount, 30); i++) {
      this.particles.push({
        position: position.clone().add(new THREE.Vector3((this.random() - 0.5) * 0.6, this.random() * 0.5, (this.random() - 0.5) * 0.6)),
        velocity: new THREE.Vector3((this.random() - 0.5) * 0.08, 0.04 + this.random() * 0.12, (this.random() - 0.5) * 0.08),
        phase: this.random() * TAU,
        life: 2 + this.random() * 2,
        kind: 'mist',
      });
    }
  }

  spawnPollen(position: THREE.Vector3, amount = 8) {
    for (let i = 0; i < Math.min(amount, 24); i++) {
      this.particles.push({
        position: position.clone().add(new THREE.Vector3((this.random() - 0.5) * 0.35, 0.1 + this.random() * 0.2, (this.random() - 0.5) * 0.35)),
        velocity: new THREE.Vector3((this.random() - 0.5) * 0.2, 0.08 + this.random() * 0.12, (this.random() - 0.5) * 0.2),
        phase: this.random() * TAU,
        life: 1.5 + this.random() * 1.5,
        kind: 'pollen',
      });
    }
  }

  animate(delta: number) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    const mistPosition = this.mist.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < mistPosition.count; i++) {
      const phase = this.mistPhases[i];
      mistPosition.setX(i, mistPosition.getX(i) + Math.sin(this.elapsed * 0.16 + phase) * dt * (0.06 + this.wind * 0.12));
      mistPosition.setY(i, 0.45 + (Math.sin(this.elapsed * 0.22 + phase) * 0.5 + 0.5) * 2.8);
      mistPosition.setZ(i, mistPosition.getZ(i) + Math.cos(this.elapsed * 0.12 + phase) * dt * 0.05);
    }
    mistPosition.needsUpdate = true;
    this.dew.forEach((cluster) => {
      const pulse = 0.88 + (Math.sin(this.elapsed * 1.8 + cluster.phase) * 0.5 + 0.5) * 0.22;
      cluster.group.position.x = cluster.home.x + Math.sin(this.elapsed * 0.1 + cluster.phase) * 0.008;
      cluster.beads.forEach((bead, index) => {
        const material = bead.material as THREE.MeshPhysicalMaterial;
        material.emissiveIntensity = (0.05 + (Math.sin(this.elapsed * 2.1 + cluster.phase + index) * 0.5 + 0.5) * 0.12) * pulse;
      });
    });
    this.rainStreaks.forEach((line, index) => {
      if (!line.visible) return;
      line.position.y -= dt * (2.5 + this.wind * 3.5);
      line.position.x += dt * this.wind * 0.4;
      if (line.position.y < 0.45) {
        line.position.y = 4.5 + (index % 5) * 0.4;
        line.position.x = (this.random() - 0.5) * 10;
      }
    });
    this.frostCrystals.forEach((crystal, index) => {
      crystal.rotation.y += dt * (0.1 + index * 0.002);
      crystal.rotation.z = Math.sin(this.elapsed * 0.6 + index) * 0.08;
    });
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];
      particle.life -= dt;
      particle.position.addScaledVector(particle.velocity, dt);
      particle.position.x += Math.sin(this.elapsed + particle.phase) * dt * this.wind * 0.12;
      if (particle.life <= 0) this.particles.splice(i, 1);
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.root.removeFromParent();
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.dew.length = 0;
    this.particles.length = 0;
    this.rainStreaks.length = 0;
    this.frostCrystals.length = 0;
  }
}
