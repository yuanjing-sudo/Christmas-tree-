import * as THREE from 'three';
import { WeatherType } from '../types';

type FlyerState = 'cruise' | 'approach' | 'perched' | 'takeoff' | 'startle';

type Flyer = {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  abdomen: THREE.Group;
  antennae: THREE.Group;
  legs: THREE.Group;
  state: FlyerState;
  stateTime: number;
  phase: number;
  orbit: number;
  speed: number;
  target: THREE.Vector3;
  perch: THREE.Vector3;
  scale: number;
  kind: 'butterfly' | 'bee' | 'dragonfly' | 'moth';
};

type PerchPoint = {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  occupied: boolean;
};

export interface WildlifeDetailOptions {
  lowPower?: boolean;
  seed?: number;
  count?: number;
}

const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function standard(color: number, roughness = 0.72, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide });
}

function wingShape(width: number, length: number, scallop: number) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.15, length * 0.15, width * 0.72, length * 0.12, width, length * 0.43);
  shape.bezierCurveTo(width * 1.1, length * 0.65, width * 0.72, length * 0.94, width * 0.38, length);
  shape.bezierCurveTo(width * 0.14, length * 0.96, width * 0.05, length * 0.74, 0, length * 0.58);
  shape.bezierCurveTo(-width * scallop, length * 0.4, -width * 0.08, length * 0.16, 0, 0);
  return shape;
}

/**
 * A second, more lifelike wildlife layer: butterflies have articulated wings,
 * visible veins and eyespots; bees hover near flowers; dragonflies dart in
 * short arcs. A small perch registry prevents every creature selecting the
 * same landing point.
 */
export class WildlifeDetailSystem {
  public readonly root = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly random: () => number;
  private readonly lowPower: boolean;
  private readonly flyers: Flyer[] = [];
  private readonly perches: PerchPoint[] = [];
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly flowerTargets: THREE.Vector3[] = [];
  private weather: WeatherType = 'snow';
  private hour = 14;
  private wind = 0.2;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, options: WildlifeDetailOptions = {}) {
    this.scene = scene;
    this.lowPower = options.lowPower ?? false;
    this.random = seededRandom(options.seed ?? 43191);
    this.root.name = 'wildlife-detail-root';
    this.scene.add(this.root);
    this.buildPerches();
    this.buildFlyers(options.count ?? 9);
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private addMesh(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D) {
    const mesh = new THREE.Mesh(this.remember(geo), mat);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private buildPerches() {
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * TAU;
      const radius = 2.8 + this.random() * 0.55;
      this.perches.push({
        position: new THREE.Vector3(Math.cos(angle) * radius, 0.78 + this.random() * 0.65, Math.sin(angle) * radius),
        normal: new THREE.Vector3(Math.cos(angle), 0.15, Math.sin(angle)).normalize(),
        occupied: false,
      });
      this.flowerTargets.push(new THREE.Vector3(Math.cos(angle) * (3.0 + this.random()), 0.6, Math.sin(angle) * (3.0 + this.random())));
    }
  }

  private buildFlyers(count: number) {
    const actual = Math.min(this.lowPower ? 4 : 16, Math.max(2, count));
    for (let i = 0; i < actual; i++) {
      const kind: Flyer['kind'] = i % 7 === 0 ? 'dragonfly' : i % 5 === 0 ? 'bee' : i % 3 === 0 ? 'moth' : 'butterfly';
      const flyer = this.createFlyer(kind, i);
      const angle = this.random() * TAU;
      const radius = 1.8 + this.random() * 3.2;
      flyer.root.position.set(Math.cos(angle) * radius, 1.2 + this.random() * 2.5, Math.sin(angle) * radius);
      flyer.phase = this.random() * TAU;
      flyer.orbit = angle;
      flyer.speed = 0.55 + this.random() * 0.75;
      flyer.state = 'cruise';
      flyer.stateTime = this.random() * 4;
      flyer.target.copy(this.randomFlowerTarget());
      flyer.perch.set(0, 0, 0);
      this.root.add(flyer.root);
      this.flyers.push(flyer);
    }
  }

  private createFlyer(kind: Flyer['kind'], index: number): Flyer {
    const root = new THREE.Group();
    const bodyColor = kind === 'bee' ? 0xe3b33f : kind === 'moth' ? 0xb4a28d : kind === 'dragonfly' ? 0x538b91 : [0x478ec0, 0xd67a91, 0xd9a84d, 0x8e7ac5][index % 4];
    const bodyMat = this.remember(standard(bodyColor, 0.48, kind === 'dragonfly' ? 0.25 : 0.02));
    const wingMat = this.remember(new THREE.MeshStandardMaterial({
      color: kind === 'moth' ? 0xcbbba5 : kind === 'bee' ? 0xe8f1e8 : 0x9bcbe0,
      transparent: true,
      opacity: kind === 'dragonfly' ? 0.42 : 0.62,
      roughness: 0.35,
      metalness: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    }));
    const darkMat = this.remember(standard(0x2a2927, 0.6));
    const body = this.addMesh(new THREE.SphereGeometry(0.045, 10, 7), bodyMat, root);
    body.scale.set(0.7, 0.72, kind === 'bee' ? 2.5 : kind === 'dragonfly' ? 3.2 : 1.9);
    body.position.z = 0.02;
    const head = this.addMesh(new THREE.SphereGeometry(0.035, 9, 7), bodyMat, root);
    head.position.z = 0.09;
    const eyeMat = this.remember(new THREE.MeshBasicMaterial({ color: 0x111820 }));
    for (const side of [-1, 1]) {
      const eye = this.addMesh(new THREE.SphereGeometry(0.009, 6, 5), eyeMat, root);
      eye.position.set(side * 0.025, 0.012, 0.105);
    }
    if (kind === 'bee') {
      for (let stripe = 0; stripe < 3; stripe++) {
        const band = this.addMesh(new THREE.TorusGeometry(0.035, 0.006, 4, 12), darkMat, root);
        band.rotation.x = Math.PI / 2;
        band.position.z = -0.025 - stripe * 0.025;
      }
    }
    const leftWing = new THREE.Group();
    const rightWing = new THREE.Group();
    const wingWidth = kind === 'dragonfly' ? 0.12 : 0.14;
    const wingLength = kind === 'moth' ? 0.19 : 0.17;
    const shape = wingShape(wingWidth, wingLength, 0.24);
    const wingGeo = this.remember(new THREE.ShapeGeometry(shape, 8));
    const leftSurface = this.addMesh(wingGeo, wingMat, leftWing);
    leftSurface.rotation.x = -Math.PI / 2;
    leftSurface.rotation.z = 0.08;
    const rightSurface = this.addMesh(wingGeo, wingMat, rightWing);
    rightSurface.rotation.x = -Math.PI / 2;
    rightSurface.rotation.z = Math.PI - 0.08;
    leftWing.position.set(-0.018, 0.015, 0.005);
    rightWing.position.set(0.018, 0.015, 0.005);
    root.add(leftWing, rightWing);
    if (kind === 'butterfly' || kind === 'moth') {
      this.addWingVeins(leftWing, wingWidth, wingLength, darkMat, -1);
      this.addWingVeins(rightWing, wingWidth, wingLength, darkMat, 1);
      this.addWingEyespots(leftWing, wingWidth, wingLength, index);
      this.addWingEyespots(rightWing, wingWidth, wingLength, index + 1);
    }
    const antennae = new THREE.Group();
    for (const side of [-1, 1]) {
      const points = [
        new THREE.Vector3(side * 0.012, 0.018, 0.105),
        new THREE.Vector3(side * 0.026, 0.07, 0.14),
        new THREE.Vector3(side * 0.04, 0.095, 0.17),
      ];
      const antenna = this.addMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 7, 0.0025, 4, false), darkMat, antennae);
      antenna.name = 'fine-antenna';
    }
    root.add(antennae);
    const legs = new THREE.Group();
    for (let leg = 0; leg < 6; leg++) {
      const side = leg % 2 === 0 ? -1 : 1;
      const z = 0.045 - Math.floor(leg / 2) * 0.045;
      const points = [
        new THREE.Vector3(side * 0.018, -0.018, z),
        new THREE.Vector3(side * 0.055, -0.07, z + 0.015),
        new THREE.Vector3(side * 0.065, -0.085, z + 0.03),
      ];
      this.addMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 5, 0.0028, 4, false), darkMat, legs);
    }
    root.add(legs);
    const abdomen = new THREE.Group();
    root.add(abdomen);
    const scale = kind === 'dragonfly' ? 0.85 : kind === 'bee' ? 1.15 : 1;
    root.scale.setScalar(scale);
    return {
      root, leftWing, rightWing, abdomen, antennae, legs,
      state: 'cruise', stateTime: 0, phase: 0, orbit: 0, speed: 1,
      target: new THREE.Vector3(), perch: new THREE.Vector3(), scale, kind,
    };
  }

  private addWingVeins(group: THREE.Group, width: number, length: number, mat: THREE.Material, side: number) {
    const center = new THREE.Vector3(0, 0.002, 0);
    for (let vein = 0; vein < 5; vein++) {
      const endX = width * (0.2 + vein * 0.16);
      const endY = 0.002;
      const endZ = length * (0.42 + (vein % 3) * 0.16);
      const points = [
        center.clone(),
        new THREE.Vector3(endX * 0.45, 0.003, endZ * 0.42),
        new THREE.Vector3(endX, endY, endZ),
      ];
      const line = this.addMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 6, 0.0016, 3, false), mat, group);
      line.scale.x = side;
    }
  }

  private addWingEyespots(group: THREE.Group, width: number, length: number, variant: number) {
    const colors = [0xf2d7a0, 0x2d4e69, 0xeee6d3, 0x704c7c];
    const outer = this.remember(new THREE.MeshBasicMaterial({ color: colors[variant % colors.length], side: THREE.DoubleSide }));
    const inner = this.remember(new THREE.MeshBasicMaterial({ color: 0x273f56, side: THREE.DoubleSide }));
    const spot = this.addMesh(new THREE.CircleGeometry(0.014, 10), outer, group);
    spot.position.set(width * 0.56, 0.004, length * 0.72);
    const center = this.addMesh(new THREE.CircleGeometry(0.006, 8), inner, group);
    center.position.set(width * 0.56, 0.006, length * 0.72);
  }

  private randomFlowerTarget() {
    const index = Math.floor(this.random() * this.flowerTargets.length);
    return this.flowerTargets[index].clone();
  }

  private choosePerch(flyer: Flyer) {
    const available = this.perches.filter((perch) => !perch.occupied);
    if (!available.length) return null;
    let best = available[0];
    let bestDistance = Infinity;
    for (const perch of available) {
      const distance = perch.position.distanceToSquared(flyer.root.position);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = perch;
      }
    }
    best.occupied = true;
    return best;
  }

  private releasePerch(flyer: Flyer) {
    const perch = this.perches.find((item) => item.position.distanceToSquared(flyer.perch) < 0.0001);
    if (perch) perch.occupied = false;
  }

  public setEnvironment(weather: WeatherType, hour: number) {
    this.weather = weather;
    this.hour = ((hour % 24) + 24) % 24;
    const active = weather !== 'frost' && weather !== 'snow' && this.hour > 6 && this.hour < 19;
    this.flyers.forEach((flyer) => {
      flyer.root.visible = active || (flyer.kind === 'moth' && (this.hour < 6 || this.hour > 19));
    });
  }

  public setWind(value: number) {
    this.wind = clamp(value, 0, 1.5);
  }

  private transition(flyer: Flyer, state: FlyerState) {
    if (flyer.state === state) return;
    if (flyer.state === 'perched') this.releasePerch(flyer);
    flyer.state = state;
    flyer.stateTime = 0;
  }

  private updateFlyer(flyer: Flyer, index: number, delta: number, t: number) {
    if (!flyer.root.visible) return;
    flyer.stateTime += delta;
    const flapSpeed = flyer.state === 'perched' ? 1.1 : flyer.kind === 'dragonfly' ? 28 : flyer.kind === 'bee' ? 19 : 12;
    const flap = flyer.state === 'perched' ? 0.06 : flyer.kind === 'dragonfly' ? 0.95 : 0.78;
    const wingAngle = Math.sin(t * flapSpeed * flyer.speed + flyer.phase) * flap;
    flyer.leftWing.rotation.z = wingAngle;
    flyer.rightWing.rotation.z = -wingAngle;
    flyer.leftWing.rotation.x = Math.cos(t * flapSpeed + flyer.phase) * 0.12;
    flyer.rightWing.rotation.x = -flyer.leftWing.rotation.x;
    flyer.abdomen.rotation.x = Math.sin(t * 4 + flyer.phase) * 0.08;
    flyer.antennae.rotation.x = Math.sin(t * 2 + flyer.phase) * 0.08;

    if (flyer.state === 'cruise') {
      const orbit = t * 0.22 * flyer.speed + flyer.orbit;
      const radius = flyer.kind === 'bee' ? 2.8 : 3.4 + Math.sin(t * 0.3 + index) * 0.7;
      const height = flyer.kind === 'bee' ? 0.8 : 1.6 + Math.sin(t * 0.8 + flyer.phase) * 0.55;
      const target = new THREE.Vector3(Math.cos(orbit) * radius, height, Math.sin(orbit * 1.18) * radius);
      target.x += Math.sin(t * 1.5 + index) * 0.28;
      target.z += Math.cos(t * 1.1 + index) * 0.25;
      flyer.root.position.lerp(target, Math.min(1, delta * (flyer.kind === 'dragonfly' ? 2.8 : 1.8)));
      flyer.root.rotation.y = Math.atan2(target.x - flyer.root.position.x, target.z - flyer.root.position.z);
      flyer.root.rotation.z = Math.sin(t * 1.5 + flyer.phase) * 0.12;
      if (flyer.stateTime > 4.5 + this.random() * 3.5 && flyer.kind !== 'dragonfly') {
        const perch = this.choosePerch(flyer);
        if (perch) {
          flyer.perch.copy(perch.position);
          this.transition(flyer, 'approach');
        } else {
          flyer.stateTime = 0;
        }
      }
    } else if (flyer.state === 'approach') {
      const target = flyer.perch.clone().add(new THREE.Vector3(0, 0.06, 0));
      flyer.root.position.lerp(target, Math.min(1, delta * 1.25));
      flyer.root.rotation.z = mixAngle(flyer.root.rotation.z, 0, delta * 1.2);
      if (flyer.root.position.distanceTo(target) < 0.09 || flyer.stateTime > 2.5) {
        flyer.root.position.copy(target);
        this.transition(flyer, 'perched');
      }
    } else if (flyer.state === 'perched') {
      flyer.root.position.y = flyer.perch.y + Math.sin(t * 2 + flyer.phase) * 0.006;
      flyer.root.rotation.z = Math.sin(t * 1.2 + flyer.phase) * 0.018;
      if (flyer.stateTime > 2.2 + this.random() * 3.8) this.transition(flyer, 'takeoff');
    } else if (flyer.state === 'takeoff') {
      flyer.root.position.y += delta * 1.3;
      flyer.root.position.x += Math.sin(t * 1.7 + flyer.phase) * delta * 0.35;
      flyer.root.position.z += Math.cos(t * 1.4 + flyer.phase) * delta * 0.35;
      if (flyer.stateTime > 0.55) {
        flyer.orbit = Math.atan2(flyer.root.position.z, flyer.root.position.x);
        this.transition(flyer, 'cruise');
      }
    }
  }

  public animate(delta: number) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    this.flyers.forEach((flyer, index) => this.updateFlyer(flyer, index, dt, this.elapsed));
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.flyers.forEach((flyer) => this.releasePerch(flyer));
    this.scene.remove(this.root);
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.flyers.length = 0;
    this.perches.length = 0;
    this.flowerTargets.length = 0;
  }
}

function mixAngle(current: number, target: number, amount: number) {
  let difference = (target - current + Math.PI) % (Math.PI * 2) - Math.PI;
  return current + difference * Math.min(1, amount);
}
