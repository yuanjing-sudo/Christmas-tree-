import * as THREE from 'three';
import { WeatherType } from '../types';

type ParticleKind = 'snow' | 'pollen' | 'leaf' | 'firefly' | 'wind' | 'frost';
type AtmosphereParticle = {
  mesh: THREE.Object3D;
  kind: ParticleKind;
  velocity: THREE.Vector3;
  origin: THREE.Vector3;
  phase: number;
  age: number;
  life: number;
  spin: number;
};

export interface AtmosphereOptions {
  lowPower?: boolean;
  seed?: number;
  particleScale?: number;
}

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function randomGenerator(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return state / 0x80000000;
  };
}

function makeMat(color: number, emissive = 0x000000, transparent = false) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: emissive ? 0.8 : 0,
    roughness: 0.75,
    transparent,
    opacity: transparent ? 0.82 : 1,
    depthWrite: !transparent,
  });
}

/**
 * Local atmospheric effects, separate from the distant snowfall and sky.
 * This system adds depth at camera scale and keeps particle counts bounded.
 */
export class SeasonalAtmosphereSystem {
  public readonly root = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly lowPower: boolean;
  private readonly particleScale: number;
  private readonly random: () => number;
  private readonly particles: AtmosphereParticle[] = [];
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly snowGeometry: THREE.BufferGeometry;
  private readonly snowPoints: THREE.Points;
  private readonly snowPositions: Float32Array;
  private readonly snowVelocity: Float32Array;
  private readonly snowPhases: Float32Array;
  private readonly snowCount: number;
  private readonly ambientMotes: THREE.Points;
  private readonly motePositions: Float32Array;
  private readonly motePhases: Float32Array;
  private readonly fireflyMeshes: THREE.Mesh[] = [];
  private readonly windLines: THREE.Line[] = [];
  private readonly cloudShadows: THREE.Mesh[] = [];
  private readonly lightShafts: THREE.Mesh[] = [];
  private readonly reusableVector = new THREE.Vector3();
  private weather: WeatherType = 'snow';
  private hour = 14;
  private wind = 0.25;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, options: AtmosphereOptions = {}) {
    this.scene = scene;
    this.lowPower = options.lowPower ?? false;
    this.particleScale = clamp(options.particleScale ?? 1, 0.2, 1.5) * (this.lowPower ? 0.45 : 1);
    this.random = randomGenerator(options.seed ?? 91271);
    this.root.name = 'seasonal-atmosphere-root';
    scene.add(this.root);
    this.snowCount = Math.floor(700 * this.particleScale);
    this.snowPositions = new Float32Array(this.snowCount * 3);
    this.snowVelocity = new Float32Array(this.snowCount);
    this.snowPhases = new Float32Array(this.snowCount);
    this.snowGeometry = new THREE.BufferGeometry();
    this.initializeSnow();
    this.snowPoints = new THREE.Points(
      this.snowGeometry,
      this.remember(new THREE.PointsMaterial({
        color: 0xffffff,
        size: this.lowPower ? 0.065 : 0.085,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        sizeAttenuation: true,
      })),
    );
    this.root.add(this.snowPoints);
    const moteCount = Math.floor(180 * this.particleScale);
    this.motePositions = new Float32Array(moteCount * 3);
    this.motePhases = new Float32Array(moteCount);
    this.initializeMotes(moteCount);
    const moteGeo = this.remember(new THREE.BufferGeometry());
    moteGeo.setAttribute('position', new THREE.BufferAttribute(this.motePositions, 3));
    const moteMat = this.remember(new THREE.PointsMaterial({
      color: 0xe6f4ff,
      size: 0.035,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.ambientMotes = new THREE.Points(moteGeo, moteMat);
    this.root.add(this.ambientMotes);
    this.buildFireflies();
    this.buildWindLines();
    this.buildCloudShadows();
    this.buildLightShafts();
    this.setEnvironment(this.weather, this.hour);
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private initializeSnow() {
    for (let i = 0; i < this.snowCount; i++) {
      const j = i * 3;
      this.snowPositions[j] = (this.random() - 0.5) * 26;
      this.snowPositions[j + 1] = this.random() * 15;
      this.snowPositions[j + 2] = (this.random() - 0.5) * 26;
      this.snowVelocity[i] = 0.45 + this.random() * 1.4;
      this.snowPhases[i] = this.random() * TAU;
    }
    this.snowGeometry.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    this.snowGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 7, 0), 22);
  }

  private initializeMotes(count: number) {
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      const angle = this.random() * TAU;
      const radius = 2.8 + this.random() * 8;
      this.motePositions[j] = Math.cos(angle) * radius;
      this.motePositions[j + 1] = 0.3 + this.random() * 6.5;
      this.motePositions[j + 2] = Math.sin(angle) * radius;
      this.motePhases[i] = this.random() * TAU;
    }
  }

  private buildFireflies() {
    const count = Math.floor(22 * this.particleScale);
    const geo = this.remember(new THREE.SphereGeometry(0.035, 7, 5));
    const mat = this.remember(new THREE.MeshBasicMaterial({
      color: 0xc8ff9c,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
    }));
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((this.random() - 0.5) * 8, 0.7 + this.random() * 4, (this.random() - 0.5) * 8);
      mesh.visible = false;
      this.root.add(mesh);
      this.fireflyMeshes.push(mesh);
    }
  }

  private buildWindLines() {
    const mat = this.remember(new THREE.LineBasicMaterial({
      color: 0xd6efff,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }));
    for (let i = 0; i < Math.floor(12 * this.particleScale); i++) {
      const points = [
        new THREE.Vector3(-0.5, 0, 0),
        new THREE.Vector3(-0.15, 0.04, 0.02),
        new THREE.Vector3(0.25, 0.02, 0.04),
        new THREE.Vector3(0.7, -0.015, 0.01),
      ];
      const geo = this.remember(new THREE.BufferGeometry().setFromPoints(points));
      const line = new THREE.Line(geo, mat);
      line.position.set((this.random() - 0.5) * 14, 1 + this.random() * 5, (this.random() - 0.5) * 12);
      line.visible = false;
      this.root.add(line);
      this.windLines.push(line);
    }
  }

  private buildCloudShadows() {
    const mat = this.remember(new THREE.MeshBasicMaterial({
      color: 0x40546a,
      transparent: true,
      opacity: 0.035,
      depthWrite: false,
    }));
    for (let i = 0; i < 4; i++) {
      const geo = this.remember(new THREE.CircleGeometry(2.5 + this.random() * 2, 24));
      const cloud = new THREE.Mesh(geo, mat);
      cloud.rotation.x = -Math.PI / 2;
      cloud.position.set((this.random() - 0.5) * 12, 0.015, (this.random() - 0.5) * 12);
      cloud.scale.set(1.3 + this.random(), 0.55 + this.random() * 0.3, 1);
      cloud.visible = false;
      this.root.add(cloud);
      this.cloudShadows.push(cloud);
    }
  }

  private buildLightShafts() {
    const mat = this.remember(new THREE.MeshBasicMaterial({
      color: 0xffe7b6,
      transparent: true,
      opacity: 0.025,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    for (let i = 0; i < 5; i++) {
      const geo = this.remember(new THREE.PlaneGeometry(1.2 + this.random(), 8 + this.random() * 4));
      const shaft = new THREE.Mesh(geo, mat);
      shaft.position.set(-5 + i * 2.5, 4.5, -3 - this.random() * 3);
      shaft.rotation.z = (this.random() - 0.5) * 0.3;
      shaft.visible = false;
      this.root.add(shaft);
      this.lightShafts.push(shaft);
    }
  }

  public setEnvironment(weather: WeatherType, hour: number) {
    this.weather = weather;
    this.hour = ((hour % 24) + 24) % 24;
    this.wind = weather === 'windy' ? 1 : weather === 'snow' ? 0.62 : weather === 'frost' ? 0.34 : 0.16;
    const night = this.hour < 6 || this.hour > 19;
    this.snowPoints.visible = weather === 'snow' || weather === 'frost';
    this.ambientMotes.visible = weather !== 'snow';
    this.fireflyMeshes.forEach((mesh) => { mesh.visible = night && weather !== 'snow'; });
    this.windLines.forEach((line) => { line.visible = weather === 'windy'; });
    this.cloudShadows.forEach((mesh) => { mesh.visible = weather === 'sunny'; });
    this.lightShafts.forEach((mesh) => { mesh.visible = weather === 'sunny' && this.hour > 7 && this.hour < 17; });
    const snowMaterial = this.snowPoints.material as THREE.PointsMaterial;
    snowMaterial.opacity = weather === 'frost' ? 0.42 : 0.76;
    snowMaterial.size = weather === 'frost' ? 0.045 : (this.lowPower ? 0.06 : 0.085);
  }

  public setWindStrength(value: number) {
    this.wind = clamp(value, 0, 1.5);
  }

  public spawnLeafBurst(position: THREE.Vector3, amount = 10) {
    this.spawnParticles('leaf', position, amount);
  }

  public spawnPollenBurst(position: THREE.Vector3, amount = 14) {
    this.spawnParticles('pollen', position, amount);
  }

  public spawnFrostBurst(position: THREE.Vector3, amount = 12) {
    this.spawnParticles('frost', position, amount);
  }

  private spawnParticles(kind: ParticleKind, position: THREE.Vector3, amount: number) {
    if (this.disposed) return;
    const cap = this.lowPower ? 12 : 32;
    const count = Math.min(cap, Math.max(1, Math.floor(amount)));
    const geometry = kind === 'leaf'
      ? new THREE.PlaneGeometry(0.12, 0.075)
      : new THREE.SphereGeometry(kind === 'frost' ? 0.028 : 0.018, 5, 4);
    const color = kind === 'leaf' ? 0xb18a52 : kind === 'frost' ? 0xc9edff : 0xf3d27c;
    const mat = this.remember(makeMat(color, kind === 'frost' ? 0x9bdfff : 0, true));
    this.remember(geometry);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.copy(position).add(new THREE.Vector3((this.random() - 0.5) * 0.8, this.random() * 0.5, (this.random() - 0.5) * 0.8));
      this.root.add(mesh);
      this.particles.push({
        mesh,
        kind,
        velocity: new THREE.Vector3((this.random() - 0.5) * 1.2, 0.3 + this.random() * 1.1, (this.random() - 0.5) * 1.2),
        origin: position.clone(),
        phase: this.random() * TAU,
        age: 0,
        life: 1.2 + this.random() * 1.8,
        spin: (this.random() - 0.5) * 5,
      });
    }
  }

  private updateSnow(delta: number, t: number) {
    if (!this.snowPoints.visible) return;
    for (let i = 0; i < this.snowCount; i++) {
      const j = i * 3;
      this.snowPositions[j + 1] -= this.snowVelocity[i] * delta * (this.weather === 'frost' ? 0.55 : 1);
      this.snowPositions[j] += (Math.sin(t * 0.6 + this.snowPhases[i]) * 0.08 + this.wind * 0.4) * delta;
      this.snowPositions[j + 2] += Math.cos(t * 0.45 + this.snowPhases[i]) * delta * 0.12;
      if (this.snowPositions[j + 1] < 0.1) {
        this.snowPositions[j + 1] = 13 + this.random() * 3;
        this.snowPositions[j] = (this.random() - 0.5) * 26;
        this.snowPositions[j + 2] = (this.random() - 0.5) * 26;
        this.snowVelocity[i] = 0.45 + this.random() * 1.4;
      }
    }
    (this.snowGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateMotes(delta: number, t: number) {
    const attr = this.ambientMotes.geometry.attributes.position as THREE.BufferAttribute;
    const array = attr.array as Float32Array;
    for (let i = 0; i < this.motePhases.length; i++) {
      const j = i * 3;
      array[j + 1] += delta * (0.08 + (i % 5) * 0.018);
      array[j] += Math.sin(t * 0.35 + this.motePhases[i]) * delta * 0.04;
      array[j + 2] += Math.cos(t * 0.3 + this.motePhases[i]) * delta * 0.035;
      if (array[j + 1] > 7.5) array[j + 1] = 0.2;
    }
    attr.needsUpdate = true;
  }

  private updateFireflies(t: number) {
    this.fireflyMeshes.forEach((mesh, i) => {
      const a = t * (0.16 + (i % 3) * 0.025) + i * 1.7;
      const r = 2.4 + (i % 5) * 0.65;
      mesh.position.set(Math.cos(a) * r, 0.7 + (i % 4) * 0.6 + Math.sin(t * 1.4 + i) * 0.22, Math.sin(a) * r);
      const material = mesh.material as THREE.MeshBasicMaterial;
      material.opacity = 0.2 + (Math.sin(t * (2.1 + i % 4) + i) + 1) * 0.36;
      mesh.scale.setScalar(0.65 + (Math.sin(t * 2.6 + i) + 1) * 0.25);
    });
  }

  private updateWindLines(delta: number, t: number) {
    this.windLines.forEach((line, i) => {
      line.position.x += delta * (1.8 + this.wind * 5);
      line.position.y += Math.sin(t * 1.5 + i) * delta * 0.18;
      (line.material as THREE.LineBasicMaterial).opacity = 0.05 + this.wind * 0.14;
      if (line.position.x > 9) line.position.x = -9;
      line.rotation.z = Math.sin(t * 0.8 + i) * 0.04;
    });
  }

  private updateCloudShadows(delta: number, t: number) {
    this.cloudShadows.forEach((cloud, i) => {
      cloud.position.x += delta * (0.18 + i * 0.025);
      cloud.position.z = Math.sin(t * 0.12 + i) * 2.8;
      (cloud.material as THREE.MeshBasicMaterial).opacity = 0.018 + (Math.sin(t * 0.18 + i) + 1) * 0.012;
      if (cloud.position.x > 10) cloud.position.x = -10;
    });
  }

  private updateLightShafts(t: number) {
    this.lightShafts.forEach((shaft, i) => {
      shaft.rotation.z = Math.sin(t * 0.08 + i) * 0.08;
      (shaft.material as THREE.MeshBasicMaterial).opacity = 0.012 + (Math.sin(t * 0.21 + i * 0.8) + 1) * 0.012;
    });
  }

  private updateSpawnedParticles(delta: number, t: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];
      particle.age += delta;
      particle.velocity.y -= delta * (particle.kind === 'leaf' ? 1.15 : 0.24);
      particle.velocity.x += Math.sin(t + particle.phase) * delta * 0.08;
      particle.velocity.z += Math.cos(t * 0.8 + particle.phase) * delta * 0.06;
      particle.mesh.position.addScaledVector(particle.velocity, delta);
      particle.mesh.rotation.z += particle.spin * delta;
      particle.mesh.rotation.x += particle.spin * delta * 0.4;
      const alpha = clamp(1 - particle.age / particle.life, 0, 1);
      particle.mesh.scale.setScalar(alpha);
      if (particle.age >= particle.life) {
        this.root.remove(particle.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  public animate(delta: number) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    const t = this.elapsed;
    this.updateSnow(dt, t);
    this.updateMotes(dt, t);
    this.updateFireflies(t);
    this.updateWindLines(dt, t);
    this.updateCloudShadows(dt, t);
    this.updateLightShafts(t);
    this.updateSpawnedParticles(dt, t);
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.particles.length = 0;
    this.scene.remove(this.root);
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.fireflyMeshes.length = 0;
    this.windLines.length = 0;
    this.cloudShadows.length = 0;
    this.lightShafts.length = 0;
  }
}
