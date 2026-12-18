import * as THREE from 'three';

type EffectKind = 'water' | 'soil' | 'leaf' | 'pollen' | 'spark' | 'snow';
type EffectParticle = {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  age: number;
  lifetime: number;
  phase: number;
  kind: EffectKind;
  spin: THREE.Vector3;
};

type Ripple = {
  mesh: THREE.Mesh;
  age: number;
  lifetime: number;
  maxRadius: number;
  phase: number;
};

type DampPatch = {
  mesh: THREE.Mesh;
  age: number;
  lifetime: number;
  strength: number;
};

export interface GardenInteractionOptions {
  lowPower?: boolean;
  maxParticles?: number;
  seed?: number;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const TAU = Math.PI * 2;

function randomSource(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 22695477 + 1) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Physical feedback for the garden tools. Effects are spatially anchored,
 * have bounded lifetimes, and share geometry/materials to avoid creating an
 * unbounded trail of GPU resources during repeated interactions.
 */
export class GardenInteractionSystem {
  public readonly root = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly random: () => number;
  private readonly lowPower: boolean;
  private readonly maxParticles: number;
  private readonly particles: EffectParticle[] = [];
  private readonly ripples: Ripple[] = [];
  private readonly dampPatches: DampPatch[] = [];
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly particleGeometries: Record<EffectKind, THREE.BufferGeometry>;
  private readonly particleMaterials: Record<EffectKind, THREE.MeshStandardMaterial>;
  private readonly rippleMaterial: THREE.MeshBasicMaterial;
  private readonly dampMaterial: THREE.MeshBasicMaterial;
  private readonly rippleGeometry: THREE.RingGeometry;
  private readonly dampGeometry: THREE.CircleGeometry;
  private readonly reusableVector = new THREE.Vector3();
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, options: GardenInteractionOptions = {}) {
    this.scene = scene;
    this.lowPower = options.lowPower ?? false;
    this.maxParticles = options.maxParticles ?? (this.lowPower ? 100 : 260);
    this.random = randomSource(options.seed ?? 22031);
    this.root.name = 'garden-interaction-effects';
    this.scene.add(this.root);
    this.particleGeometries = {
      water: this.remember(new THREE.SphereGeometry(0.018, 6, 5)),
      soil: this.remember(new THREE.IcosahedronGeometry(0.024, 0)),
      leaf: this.remember(new THREE.PlaneGeometry(0.09, 0.045)),
      pollen: this.remember(new THREE.SphereGeometry(0.014, 5, 4)),
      spark: this.remember(new THREE.OctahedronGeometry(0.025, 0)),
      snow: this.remember(new THREE.SphereGeometry(0.02, 5, 4)),
    };
    this.particleMaterials = {
      water: this.remember(new THREE.MeshStandardMaterial({ color: 0x9cddf4, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.82 })),
      soil: this.remember(new THREE.MeshStandardMaterial({ color: 0x795438, roughness: 1 })),
      leaf: this.remember(new THREE.MeshStandardMaterial({ color: 0xa77b42, side: THREE.DoubleSide, roughness: 0.9 })),
      pollen: this.remember(new THREE.MeshStandardMaterial({ color: 0xffdf8a, emissive: 0x9a6820, emissiveIntensity: 0.45, roughness: 0.7 })),
      spark: this.remember(new THREE.MeshStandardMaterial({ color: 0xd6f5c1, emissive: 0x8cd86c, emissiveIntensity: 0.7, roughness: 0.25 })),
      snow: this.remember(new THREE.MeshStandardMaterial({ color: 0xf3fbff, roughness: 0.6 })),
    };
    this.rippleMaterial = this.remember(new THREE.MeshBasicMaterial({
      color: 0x9adff3, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false,
    }));
    this.dampMaterial = this.remember(new THREE.MeshBasicMaterial({
      color: 0x263b2b, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false,
    }));
    this.rippleGeometry = this.remember(new THREE.RingGeometry(0.08, 0.11, 32));
    this.dampGeometry = this.remember(new THREE.CircleGeometry(1, 28));
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private addParticle(kind: EffectKind, position: THREE.Vector3, velocity: THREE.Vector3, lifetime: number, spin?: THREE.Vector3) {
    if (this.disposed) return;
    if (this.particles.length >= this.maxParticles) {
      const oldest = this.particles.shift();
      if (oldest) this.root.remove(oldest.mesh);
    }
    const mesh = new THREE.Mesh(this.particleGeometries[kind], this.particleMaterials[kind]);
    mesh.position.copy(position);
    mesh.rotation.set(this.random() * TAU, this.random() * TAU, this.random() * TAU);
    const scale = kind === 'leaf' ? 0.75 + this.random() * 0.75 : 0.6 + this.random() * 0.8;
    mesh.scale.setScalar(scale);
    this.root.add(mesh);
    this.particles.push({
      mesh,
      velocity,
      age: 0,
      lifetime,
      phase: this.random() * TAU,
      kind,
      spin: spin ?? new THREE.Vector3((this.random() - 0.5) * 4, (this.random() - 0.5) * 4, (this.random() - 0.5) * 4),
    });
  }

  private addRipple(position: THREE.Vector3, maxRadius = 0.7, lifetime = 1.3) {
    const mesh = new THREE.Mesh(this.rippleGeometry, this.rippleMaterial);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(position);
    mesh.position.y = Math.max(0.39, position.y) + 0.012;
    this.root.add(mesh);
    this.ripples.push({ mesh, age: 0, lifetime, maxRadius, phase: this.random() * TAU });
  }

  private addDampPatch(position: THREE.Vector3, strength = 1) {
    const mesh = new THREE.Mesh(this.dampGeometry, this.dampMaterial);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(position);
    mesh.position.y = 0.405;
    const patchScale = 0.18 + this.random() * 0.12;
    mesh.scale.set(patchScale, patchScale, patchScale);
    this.root.add(mesh);
    this.dampPatches.push({ mesh, age: 0, lifetime: 9 + this.random() * 7, strength });
    while (this.dampPatches.length > 12) {
      const old = this.dampPatches.shift();
      if (old) this.root.remove(old.mesh);
    }
  }

  public water(position: THREE.Vector3, intensity = 1) {
    const amount = this.lowPower ? 9 : 20;
    for (let i = 0; i < amount; i++) {
      const start = position.clone().add(new THREE.Vector3((this.random() - 0.5) * 0.5, 0.08 + this.random() * 0.22, (this.random() - 0.5) * 0.5));
      const velocity = new THREE.Vector3((this.random() - 0.5) * 1.15, 0.35 + this.random() * 1.25, (this.random() - 0.5) * 1.15);
      this.addParticle('water', start, velocity, 0.75 + this.random() * 0.5);
    }
    this.addRipple(position, 0.8 * intensity, 1.35);
    this.addDampPatch(position, intensity);
    for (let i = 0; i < 3; i++) {
      const p = position.clone().add(new THREE.Vector3((this.random() - 0.5) * 0.55, 0, (this.random() - 0.5) * 0.55));
      this.addRipple(p, 0.4 + this.random() * 0.3, 0.8 + this.random() * 0.5);
    }
  }

  public fertilize(position: THREE.Vector3) {
    const amount = this.lowPower ? 10 : 22;
    for (let i = 0; i < amount; i++) {
      const velocity = new THREE.Vector3((this.random() - 0.5) * 0.9, 0.45 + this.random() * 1.15, (this.random() - 0.5) * 0.9);
      this.addParticle('soil', position.clone(), velocity, 0.9 + this.random() * 0.7);
    }
    for (let i = 0; i < 7; i++) {
      const velocity = new THREE.Vector3((this.random() - 0.5) * 0.45, 0.22 + this.random() * 0.5, (this.random() - 0.5) * 0.45);
      this.addParticle('pollen', position.clone(), velocity, 1.1 + this.random() * 0.8);
    }
  }

  public prune(position: THREE.Vector3) {
    const amount = this.lowPower ? 12 : 26;
    for (let i = 0; i < amount; i++) {
      const velocity = new THREE.Vector3((this.random() - 0.5) * 1.5, 0.4 + this.random() * 1.5, (this.random() - 0.5) * 1.5);
      this.addParticle('leaf', position.clone(), velocity, 1.3 + this.random() * 1.2);
    }
  }

  public placeDecoration(position: THREE.Vector3) {
    const amount = this.lowPower ? 7 : 14;
    for (let i = 0; i < amount; i++) {
      const velocity = new THREE.Vector3((this.random() - 0.5) * 0.7, 0.2 + this.random() * 0.8, (this.random() - 0.5) * 0.7);
      this.addParticle('spark', position.clone(), velocity, 0.7 + this.random() * 0.7);
    }
  }

  public addSnowDust(position: THREE.Vector3, amount = 8) {
    for (let i = 0; i < Math.min(24, amount); i++) {
      const velocity = new THREE.Vector3((this.random() - 0.5) * 0.4, 0.15 + this.random() * 0.45, (this.random() - 0.5) * 0.4);
      this.addParticle('snow', position.clone(), velocity, 0.8 + this.random() * 0.8);
    }
  }

  private animateParticles(delta: number, t: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];
      particle.age += delta;
      const gravity = particle.kind === 'water' ? 4.8 : particle.kind === 'leaf' ? 1.2 : particle.kind === 'snow' ? 0.2 : 1.8;
      particle.velocity.y -= gravity * delta;
      particle.velocity.x *= Math.pow(0.992, delta * 60);
      particle.velocity.z *= Math.pow(0.992, delta * 60);
      particle.velocity.x += Math.sin(t + particle.phase) * delta * 0.06;
      particle.mesh.position.addScaledVector(particle.velocity, delta);
      particle.mesh.rotation.x += particle.spin.x * delta;
      particle.mesh.rotation.y += particle.spin.y * delta;
      particle.mesh.rotation.z += particle.spin.z * delta;
      if (particle.mesh.position.y < 0.42 && particle.kind !== 'spark' && particle.kind !== 'pollen') {
        particle.mesh.position.y = 0.42;
        particle.velocity.y *= -0.18;
        particle.velocity.x *= 0.6;
        particle.velocity.z *= 0.6;
      }
      const fade = clamp(1 - particle.age / particle.lifetime, 0, 1);
      particle.mesh.scale.setScalar(fade);
      if (particle.age >= particle.lifetime) {
        this.root.remove(particle.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private animateRipples(delta: number) {
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const ripple = this.ripples[i];
      ripple.age += delta;
      const progress = clamp(ripple.age / ripple.lifetime, 0, 1);
      const scale = 0.2 + progress * ripple.maxRadius * 3;
      ripple.mesh.scale.set(scale, scale, scale);
      (ripple.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.42;
      ripple.mesh.rotation.z = Math.sin(ripple.age * 2 + ripple.phase) * 0.05;
      if (progress >= 1) {
        this.root.remove(ripple.mesh);
        this.ripples.splice(i, 1);
      }
    }
  }

  private animateDampPatches(delta: number) {
    for (let i = this.dampPatches.length - 1; i >= 0; i--) {
      const patch = this.dampPatches[i];
      patch.age += delta;
      const fade = clamp(1 - patch.age / patch.lifetime, 0, 1);
      const scale = 0.75 + (1 - fade) * 0.4;
      patch.mesh.scale.set(scale, scale, scale);
      (patch.mesh.material as THREE.MeshBasicMaterial).opacity = fade * 0.18 * patch.strength;
      if (fade <= 0) {
        this.root.remove(patch.mesh);
        this.dampPatches.splice(i, 1);
      }
    }
  }

  public animate(delta: number) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    this.animateParticles(dt, this.elapsed);
    this.animateRipples(dt);
    this.animateDampPatches(dt);
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.remove(this.root);
    this.particles.length = 0;
    this.ripples.length = 0;
    this.dampPatches.length = 0;
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.geometries.clear();
    this.materials.clear();
  }
}
