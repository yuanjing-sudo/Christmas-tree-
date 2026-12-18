import * as THREE from 'three';
import { WeatherType, WildlifeData } from '../types';

export interface GroundWildlifeOptions {
  lowPower?: boolean;
  seed?: number;
  count?: number;
}

type CritterKind = 'rabbit' | 'hedgehog';
type CritterMood = 'rest' | 'sniff' | 'wander' | 'groom' | 'hide';

type Critter = {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  ears: THREE.Group[];
  legs: THREE.Group[];
  tail: THREE.Object3D;
  nose: THREE.Object3D;
  kind: CritterKind;
  mood: CritterMood;
  moodTime: number;
  phase: number;
  heading: number;
  speed: number;
  target: THREE.Vector3;
  home: THREE.Vector3;
  blinkTimer: number;
  blinkPhase: number;
};

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function fur(color: number, roughness = 0.94) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

/**
 * Small ground-dwelling visitors with calm, non-looping behaviour. Rabbits
 * pause to listen, sniff and make short hops; hedgehogs shuffle and curl into
 * a resting pose. Counts are deliberately capped for mobile performance.
 */
export class GroundWildlifeSimulation {
  public readonly root = new THREE.Group();
  private readonly random: () => number;
  private readonly lowPower: boolean;
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly critters: Critter[] = [];
  private weather: WeatherType = 'snow';
  private hour = 14;
  private wind = 0.2;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, wildlife: WildlifeData, options: GroundWildlifeOptions = {}) {
    this.lowPower = options.lowPower ?? false;
    this.random = seeded(options.seed ?? 161803);
    this.root.name = 'ground-wildlife';
    scene.add(this.root);
    const desired = options.count ?? Math.min(4, Math.max(1, Math.ceil((wildlife.ecosystemHealth || 40) / 35)));
    const count = Math.min(this.lowPower ? 1 : 3, Math.max(0, desired));
    for (let i = 0; i < count; i++) {
      const kind: CritterKind = i % 3 === 2 ? 'hedgehog' : 'rabbit';
      const critter = this.createCritter(kind, i);
      const angle = this.random() * TAU;
      const radius = 2.2 + this.random() * 1.8;
      critter.home.set(Math.cos(angle) * radius, 0.42, Math.sin(angle) * radius);
      critter.group.position.copy(critter.home);
      critter.target.copy(critter.home);
      critter.heading = angle + Math.PI;
      this.root.add(critter.group);
      this.critters.push(critter);
    }
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private addSphere(
    parent: THREE.Object3D,
    material: THREE.Material,
    scale: [number, number, number],
    position: [number, number, number],
    segments = 12,
  ) {
    const mesh = new THREE.Mesh(this.remember(new THREE.SphereGeometry(1, segments, Math.max(6, segments - 2))), material);
    mesh.scale.set(...scale);
    mesh.position.set(...position);
    mesh.castShadow = !this.lowPower;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private createCritter(kind: CritterKind, index: number): Critter {
    const group = new THREE.Group();
    const body = new THREE.Group();
    const head = new THREE.Group();
    group.add(body, head);
    const warm = kind === 'rabbit' ? (index % 2 ? 0x9b806b : 0xc2aa8c) : 0x8a7964;
    const bodyMat = this.remember(fur(warm));
    const bellyMat = this.remember(fur(kind === 'rabbit' ? 0xe6d8c3 : 0x6e6254));
    const darkMat = this.remember(fur(0x332c28, 0.35));
    const noseMat = this.remember(fur(kind === 'rabbit' ? 0xb87576 : 0x39312c, 0.35));
    const pinkMat = this.remember(fur(0xc98e91, 0.8));
    const creamMat = this.remember(fur(0xe9ddc8));
    const eyeMat = this.remember(new THREE.MeshStandardMaterial({ color: 0x151719, roughness: 0.12 }));
    const eyeGlint = this.remember(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const legs: THREE.Group[] = [];
    const ears: THREE.Group[] = [];
    const tail = new THREE.Group();
    const nose = new THREE.Group();

    if (kind === 'rabbit') {
      this.addSphere(body, bodyMat, [0.19, 0.16, 0.29], [0, 0.15, -0.02], 16);
      this.addSphere(body, bellyMat, [0.13, 0.105, 0.2], [0, 0.12, 0.09], 14);
      this.addSphere(body, bodyMat, [0.12, 0.12, 0.13], [0, 0.12, -0.2], 12);
      this.addSphere(tail, creamMat, [0.075, 0.075, 0.075], [0, 0.13, -0.31], 10);
      body.add(tail);
      head.position.set(0, 0.27, 0.2);
      this.addSphere(head, bodyMat, [0.13, 0.12, 0.13], [0, 0, 0.02], 14);
      this.addSphere(head, creamMat, [0.075, 0.045, 0.065], [0, -0.045, 0.12], 12);
      nose.add(this.addSphere(nose, noseMat, [0.025, 0.02, 0.022], [0, -0.018, 0.18], 8));
      head.add(nose);
      for (const side of [-1, 1]) {
        const ear = new THREE.Group();
        ear.position.set(side * 0.065, 0.09, -0.01);
        const outer = this.addSphere(ear, bodyMat, [0.045, 0.16, 0.035], [0, 0.12, 0], 10);
        outer.rotation.z = side * -0.12;
        const inner = this.addSphere(ear, pinkMat, [0.022, 0.11, 0.009], [0, 0.125, 0.03], 8);
        inner.rotation.z = side * -0.12;
        head.add(ear);
        ears.push(ear);
        const eye = this.addSphere(head, eyeMat, [0.018, 0.021, 0.012], [side * 0.105, 0.018, 0.105], 8);
        this.addSphere(head, eyeGlint, [0.006, 0.006, 0.004], [side * 0.108, 0.026, 0.115], 6);
        eye.name = 'eye';
      }
      for (let i = 0; i < 4; i++) {
        const leg = new THREE.Group();
        leg.position.set(i < 2 ? (i % 2 ? 0.12 : -0.12) : (i % 2 ? 0.13 : -0.13), 0.09, i < 2 ? 0.14 : -0.2);
        const upper = this.addSphere(leg, bodyMat, [0.045, 0.075, 0.05], [0, -0.025, 0], 8);
        upper.rotation.x = 0.25;
        this.addSphere(leg, creamMat, [0.042, 0.024, 0.06], [0, -0.075, 0.02], 8);
        body.add(leg);
        legs.push(leg);
      }
    } else {
      this.addSphere(body, bodyMat, [0.2, 0.14, 0.3], [0, 0.14, -0.02], 16);
      this.addSphere(body, bellyMat, [0.14, 0.09, 0.22], [0, 0.11, 0.06], 12);
      head.position.set(0, 0.18, 0.22);
      this.addSphere(head, bodyMat, [0.12, 0.1, 0.12], [0, 0, 0.03], 14);
      this.addSphere(head, creamMat, [0.075, 0.052, 0.075], [0, -0.025, 0.115], 12);
      this.addSphere(head, noseMat, [0.025, 0.022, 0.03], [0, -0.015, 0.18], 8);
      for (const side of [-1, 1]) {
        const ear = new THREE.Group();
        ear.position.set(side * 0.08, 0.06, -0.01);
        this.addSphere(ear, bodyMat, [0.045, 0.05, 0.035], [0, 0, 0], 8);
        head.add(ear);
        ears.push(ear);
        this.addSphere(head, eyeMat, [0.016, 0.018, 0.012], [side * 0.095, 0.02, 0.095], 8);
        this.addSphere(head, eyeGlint, [0.005, 0.005, 0.004], [side * 0.098, 0.027, 0.104], 6);
      }
      const spines = this.remember(fur(0x554a3e));
      for (let row = 0; row < 5; row++) {
        for (let col = -3; col <= 3; col++) {
          const quill = this.addSphere(body, spines, [0.018, 0.035, 0.025], [col * 0.045, 0.26 + (row % 2) * 0.018, -0.19 + row * 0.075], 6);
          quill.rotation.z = (col / 3) * 0.35;
        }
      }
      for (let i = 0; i < 4; i++) {
        const leg = new THREE.Group();
        leg.position.set(i < 2 ? (i % 2 ? 0.12 : -0.12) : (i % 2 ? 0.13 : -0.13), 0.08, i < 2 ? 0.13 : -0.19);
        this.addSphere(leg, bodyMat, [0.035, 0.06, 0.04], [0, -0.02, 0], 8);
        body.add(leg);
        legs.push(leg);
      }
    }

    return {
      group, body, head, ears, legs, tail, nose, kind,
      mood: 'rest', moodTime: 1 + this.random() * 3,
      phase: this.random() * TAU,
      heading: this.random() * TAU,
      speed: kind === 'rabbit' ? 0.34 : 0.16,
      target: new THREE.Vector3(),
      home: new THREE.Vector3(),
      blinkTimer: this.random() * 3,
      blinkPhase: this.random() * TAU,
    };
  }

  setEnvironment(weather: WeatherType, hour: number, wind = this.wind) {
    this.weather = weather;
    this.hour = ((hour % 24) + 24) % 24;
    this.wind = clamp(wind, 0, 1.5);
    const severe = weather === 'snow' || weather === 'frost';
    this.critters.forEach((critter) => {
      if (severe && critter.mood !== 'hide' && this.random() < 0.45) {
        critter.mood = 'hide';
        critter.moodTime = 3 + this.random() * 4;
      }
      if (this.hour < 5 || this.hour > 22) {
        critter.moodTime = Math.min(critter.moodTime, 1.2);
      }
    });
  }

  update(delta: number, wildlife: WildlifeData) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    const ecosystem = clamp(wildlife.ecosystemHealth / 100, 0.15, 1);
    this.critters.forEach((critter, index) => {
      critter.phase += dt * (critter.kind === 'rabbit' ? 1.5 : 0.65);
      critter.moodTime -= dt;
      critter.blinkTimer -= dt;
      if (critter.moodTime <= 0) this.chooseNextMood(critter, ecosystem);
      const isHidden = critter.mood === 'hide';
      critter.group.visible = !isHidden || this.weather === 'snow' || this.weather === 'frost';
      const position = critter.group.position;
      if (critter.mood === 'wander') {
        const dx = critter.target.x - position.x;
        const dz = critter.target.z - position.z;
        const distance = Math.hypot(dx, dz);
        if (distance < 0.12) {
          critter.mood = 'sniff';
          critter.moodTime = 1.2 + this.random() * 1.5;
        } else {
          const desired = Math.atan2(dx, dz);
          critter.heading += THREE.MathUtils.euclideanModulo(desired - critter.heading + Math.PI, TAU) - Math.PI;
          const step = critter.speed * ecosystem * dt;
          position.x += Math.sin(critter.heading) * step;
          position.z += Math.cos(critter.heading) * step;
        }
      }
      const hop = critter.kind === 'rabbit' && critter.mood === 'wander'
        ? Math.max(0, Math.sin(critter.phase * 2.2)) * 0.07
        : Math.sin(critter.phase * 0.7) * 0.006;
      position.y = 0.42 + hop;
      critter.group.rotation.y = critter.heading;
      const sway = Math.sin(critter.phase) * (critter.mood === 'sniff' ? 0.12 : 0.035);
      critter.head.rotation.x = critter.mood === 'sniff' ? -0.18 + sway : sway;
      critter.head.rotation.z = Math.sin(critter.phase * 0.45 + index) * 0.025;
      critter.ears.forEach((ear, earIndex) => {
        ear.rotation.z = Math.sin(critter.phase * 1.1 + earIndex) * (critter.kind === 'rabbit' ? 0.12 : 0.035);
      });
      critter.legs.forEach((leg, legIndex) => {
        const running = critter.mood === 'wander';
        leg.rotation.x = running ? Math.sin(critter.phase * 2.2 + legIndex * Math.PI) * 0.5 : Math.sin(critter.phase * 0.6 + legIndex) * 0.035;
      });
      if (critter.kind === 'rabbit') {
        critter.tail.rotation.x = Math.sin(critter.phase * 1.5) * 0.08;
        critter.body.rotation.x = critter.mood === 'wander' ? Math.sin(critter.phase * 2.2) * 0.08 : 0;
      } else {
        critter.body.rotation.x = critter.mood === 'hide' ? -0.22 : 0;
      }
      if (critter.blinkTimer <= 0) {
        const eyes = critter.head.children.filter((child) => child.name === 'eye');
        eyes.forEach((eye) => { eye.scale.y = 0.18; });
        critter.blinkTimer = 2.2 + this.random() * 4;
        critter.blinkPhase = 0.12;
      }
      if (critter.blinkPhase > 0) {
        critter.blinkPhase -= dt;
        if (critter.blinkPhase <= 0) {
          critter.head.children.filter((child) => child.name === 'eye').forEach((eye) => { eye.scale.y = 1; });
        }
      }
    });
  }

  private chooseNextMood(critter: Critter, ecosystem: number) {
    const roll = this.random();
    if (this.weather === 'snow' || this.weather === 'frost') {
      critter.mood = roll < 0.7 ? 'hide' : 'rest';
      critter.moodTime = 2 + this.random() * 4;
      return;
    }
    if (roll < 0.32) {
      critter.mood = 'rest';
      critter.moodTime = 1.5 + this.random() * 3.5;
    } else if (roll < 0.55) {
      critter.mood = 'sniff';
      critter.moodTime = 0.8 + this.random() * 2;
    } else if (roll < 0.78 && ecosystem > 0.35) {
      critter.mood = 'groom';
      critter.moodTime = 1 + this.random() * 2;
    } else {
      critter.mood = 'wander';
      critter.moodTime = 2 + this.random() * 3;
      const angle = this.random() * TAU;
      const radius = 2.2 + this.random() * 1.7;
      critter.target.set(Math.cos(angle) * radius, 0.42, Math.sin(angle) * radius);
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
    this.critters.length = 0;
  }
}
