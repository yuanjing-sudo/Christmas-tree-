import * as THREE from 'three';
import { WeatherType } from '../types';

type Lantern = {
  group: THREE.Group;
  light: THREE.PointLight;
  flame: THREE.Mesh;
  halo: THREE.Mesh;
  phase: number;
  baseIntensity: number;
  sway: number;
};

export interface GardenLightingOptions {
  lowPower?: boolean;
  radius?: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Small practical light sources and local glow volumes for the garden.
 * WorldScene remains responsible for global sun/sky illumination.
 */
export class GardenLightingSystem {
  public readonly root = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly lowPower: boolean;
  private readonly lanterns: Lantern[] = [];
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly ambientGlow: THREE.Mesh;
  private readonly moonFill: THREE.PointLight;
  private hour = 14;
  private weather: WeatherType = 'snow';
  private elapsed = 0;
  private nightFactor = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, options: GardenLightingOptions = {}) {
    this.scene = scene;
    this.lowPower = options.lowPower ?? false;
    this.root.name = 'garden-practical-lighting';
    scene.add(this.root);
    this.ambientGlow = this.createAmbientGlow();
    this.moonFill = new THREE.PointLight(0x9dbce8, 0, 18, 2);
    this.moonFill.position.set(-5, 7, -3);
    this.root.add(this.moonFill);
    this.buildLanterns(options.radius ?? 4.2);
    this.setEnvironment(this.hour, this.weather);
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private createAmbientGlow() {
    const geometry = this.remember(new THREE.CircleGeometry(3.4, 48));
    const material = this.remember(new THREE.MeshBasicMaterial({
      color: 0xffd18a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.43;
    this.root.add(mesh);
    return mesh;
  }

  private buildLanterns(radius: number) {
    const count = this.lowPower ? 3 : 5;
    const frameMat = this.remember(new THREE.MeshStandardMaterial({ color: 0x493b2b, roughness: 0.48, metalness: 0.52 }));
    const glassMat = this.remember(new THREE.MeshStandardMaterial({
      color: 0xffd78e,
      emissive: 0xffa43a,
      emissiveIntensity: 0.18,
      roughness: 0.18,
      metalness: 0.08,
      transparent: true,
      opacity: 0.52,
    }));
    const flameMat = this.remember(new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    const haloMat = this.remember(new THREE.MeshBasicMaterial({
      color: 0xffc777,
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    for (let i = 0; i < count; i++) {
      const group = new THREE.Group();
      const angle = (i / count) * Math.PI * 2 + 0.28;
      group.position.set(Math.cos(angle) * radius, 0.42, Math.sin(angle) * radius);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 1.15, 8), frameMat);
      post.position.y = 0.57;
      group.add(post);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.08, 8), frameMat);
      base.position.y = 1.12;
      group.add(base);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.32, 8, 1, true), glassMat);
      body.position.y = 1.34;
      group.add(body);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 8), frameMat);
      top.position.y = 1.58;
      group.add(top);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.045, 8), frameMat);
      cap.position.y = 1.18;
      group.add(cap);
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 5, 12), frameMat);
      loop.position.y = 1.69;
      group.add(loop);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), flameMat);
      flame.scale.set(0.7, 1.7, 0.7);
      flame.position.y = 1.34;
      group.add(flame);
      const halo = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), haloMat);
      halo.position.y = 1.32;
      halo.scale.set(1, 1.4, 1);
      group.add(halo);
      const light = new THREE.PointLight(0xffbd70, 0, 4.5, 2);
      light.position.y = 1.35;
      light.castShadow = false;
      group.add(light);
      this.root.add(group);
      this.lanterns.push({
        group, light, flame, halo,
        phase: i * 1.9 + Math.random() * 0.4,
        baseIntensity: 0.85 + (i % 3) * 0.12,
        sway: 0.018 + (i % 2) * 0.01,
      });
    }
  }

  public setEnvironment(hour: number, weather: WeatherType) {
    this.hour = ((hour % 24) + 24) % 24;
    this.weather = weather;
    const daylight = Math.max(0, Math.sin(((this.hour - 6) / 12) * Math.PI));
    this.nightFactor = clamp(1 - daylight, 0, 1);
    const visibility = weather === 'frost' ? 0.75 : weather === 'snow' ? 0.62 : 1;
    this.lanterns.forEach((lantern) => {
      const intensity = this.nightFactor * visibility;
      lantern.light.intensity = lantern.baseIntensity * intensity;
      lantern.flame.visible = intensity > 0.04;
      lantern.halo.visible = intensity > 0.04;
      (lantern.halo.material as THREE.MeshBasicMaterial).opacity = 0.06 * intensity;
    });
    this.moonFill.intensity = this.nightFactor * (weather === 'frost' ? 0.85 : 0.52);
    (this.ambientGlow.material as THREE.MeshBasicMaterial).opacity = 0.025 * this.nightFactor;
  }

  public animate(delta: number) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    const t = this.elapsed;
    this.lanterns.forEach((lantern, index) => {
      const flicker = 0.84 + Math.sin(t * 8.5 + lantern.phase) * 0.07 + Math.sin(t * 17.2 + index) * 0.04;
      lantern.light.intensity = lantern.baseIntensity * this.nightFactor * flicker;
      lantern.flame.scale.y = 1.45 + Math.sin(t * 11 + lantern.phase) * 0.22;
      lantern.flame.rotation.z = Math.sin(t * 5 + lantern.phase) * 0.08;
      lantern.halo.scale.set(1 + Math.sin(t * 2.2 + index) * 0.04, 1.35 + Math.sin(t * 1.7 + index) * 0.06, 1);
      lantern.group.rotation.z = Math.sin(t * 0.7 + lantern.phase) * lantern.sway;
    });
    this.ambientGlow.rotation.z += dt * 0.015;
    this.ambientGlow.scale.setScalar(0.98 + Math.sin(t * 0.45) * 0.015);
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.remove(this.root);
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.lanterns.length = 0;
  }
}
