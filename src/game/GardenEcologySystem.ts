import * as THREE from 'three';

type CrawlerKind = 'ladybird' | 'snail' | 'caterpillar' | 'ant' | 'beetle';
type CrawlerState = 'wander' | 'pause' | 'turn' | 'climb';

type Crawler = {
  root: THREE.Group;
  kind: CrawlerKind;
  state: CrawlerState;
  position: THREE.Vector3;
  target: THREE.Vector3;
  direction: THREE.Vector3;
  phase: number;
  speed: number;
  stateTime: number;
  pauseFor: number;
  legs: THREE.Group[];
  feelers: THREE.Group[];
  bodySegments: THREE.Mesh[];
};

export interface GardenEcologyOptions {
  lowPower?: boolean;
  seed?: number;
  density?: number;
}

const TAU = Math.PI * 2;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function mat(color: number, roughness = 0.8) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

/**
 * Tiny-scale garden inhabitants: ladybirds, snails, caterpillars, ants and
 * beetles. Their motion is deliberately subtle so they enrich close views
 * without competing with the tree or the larger birds and squirrels.
 */
export class GardenEcologySystem {
  public readonly root = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly random: () => number;
  private readonly lowPower: boolean;
  private readonly crawlers: Crawler[] = [];
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private elapsed = 0;
  private disposed = false;
  private weatherFactor = 1;

  constructor(scene: THREE.Scene, options: GardenEcologyOptions = {}) {
    this.scene = scene;
    this.lowPower = options.lowPower ?? false;
    this.random = seeded(options.seed ?? 72831);
    this.root.name = 'garden-micro-ecology';
    this.scene.add(this.root);
    const density = clamp(options.density ?? 1, 0.2, 1.6);
    const count = Math.floor((this.lowPower ? 9 : 22) * density);
    for (let i = 0; i < count; i++) {
      const kind: CrawlerKind = i % 7 === 0 ? 'snail' : i % 5 === 0 ? 'caterpillar' : i % 4 === 0 ? 'ant' : i % 3 === 0 ? 'beetle' : 'ladybird';
      this.addCrawler(kind, i);
    }
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D) {
    const mesh = new THREE.Mesh(this.remember(geometry), material);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private addCrawler(kind: CrawlerKind, index: number) {
    const root = new THREE.Group();
    root.name = 'tiny-garden-' + kind;
    const dark = this.remember(mat(0x292c25, 0.72));
    const shellColor = kind === 'ladybird' ? 0xb83d37 : kind === 'snail' ? 0x8b6847 : kind === 'caterpillar' ? 0x4d8c55 : kind === 'beetle' ? 0x315b4c : 0x45352a;
    const shellMat = this.remember(mat(shellColor, kind === 'beetle' ? 0.32 : 0.7));
    const cream = this.remember(mat(0xd9c9a8));
    const legs: THREE.Group[] = [];
    const feelers: THREE.Group[] = [];
    const bodySegments: THREE.Mesh[] = [];

    if (kind === 'snail') {
      const foot = this.mesh(new THREE.SphereGeometry(0.07, 10, 7), cream, root);
      foot.scale.set(1.8, 0.42, 0.82);
      const shell = this.mesh(new THREE.SphereGeometry(0.075, 12, 9), shellMat, root);
      shell.scale.set(0.95, 1.05, 0.95);
      shell.position.set(0, 0.065, -0.015);
      const spiralMat = this.remember(new THREE.MeshBasicMaterial({ color: 0x4c3829 }));
      const spiralPoints: THREE.Vector3[] = [];
      for (let i = 0; i <= 36; i++) {
        const t = i / 36;
        const a = t * TAU * 2.2;
        const r = 0.005 + t * 0.045;
        spiralPoints.push(new THREE.Vector3(Math.cos(a) * r, 0.076 + t * 0.006, Math.sin(a) * r));
      }
      this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiralPoints), 40, 0.0028, 4, false), spiralMat, root);
      for (let side = -1; side <= 1; side += 2) {
        const stalk = new THREE.Group();
        const points = [new THREE.Vector3(side * 0.035, 0.025, 0.055), new THREE.Vector3(side * 0.045, 0.09, 0.07), new THREE.Vector3(side * 0.055, 0.105, 0.085)];
        this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 7, 0.004, 4, false), cream, stalk);
        const eye = this.mesh(new THREE.SphereGeometry(0.009, 6, 5), dark, stalk);
        eye.position.copy(points[2]);
        root.add(stalk);
        feelers.push(stalk);
      }
    } else if (kind === 'caterpillar') {
      const segments = 7;
      for (let s = 0; s < segments; s++) {
        const segment = this.mesh(new THREE.SphereGeometry(0.035, 9, 7), s % 2 ? shellMat : this.remember(mat(0x78a85d)), root);
        segment.position.set(0, 0.035 + Math.sin((s / segments) * Math.PI) * 0.015, (s - (segments - 1) / 2) * 0.045);
        segment.scale.set(0.92, 0.85, 1.05);
        bodySegments.push(segment);
        if (s < segments - 1) {
          for (const side of [-1, 1]) {
            const leg = this.createLeg(root, dark, side * 0.025, 0.018, segment.position.z);
            legs.push(leg);
          }
        }
      }
      const head = this.mesh(new THREE.SphereGeometry(0.032, 8, 6), shellMat, root);
      head.position.z = 0.18;
      for (const side of [-1, 1]) {
        const feeler = this.mesh(new THREE.SphereGeometry(0.006, 5, 4), dark, root);
        feeler.position.set(side * 0.018, 0.07, 0.205);
      }
    } else {
      const body = this.mesh(new THREE.SphereGeometry(kind === 'ant' ? 0.025 : 0.052, 10, 7), shellMat, root);
      body.scale.set(0.8, 0.75, kind === 'ant' ? 1.8 : 1.25);
      body.position.y = 0.045;
      if (kind === 'ant') {
        const abdomen = this.mesh(new THREE.SphereGeometry(0.025, 8, 6), dark, root);
        abdomen.position.z = -0.06;
        const thorax = this.mesh(new THREE.SphereGeometry(0.016, 7, 5), dark, root);
        thorax.position.z = 0.04;
      }
      if (kind === 'ladybird') {
        const wingCase = this.mesh(new THREE.SphereGeometry(0.052, 12, 8), shellMat, root);
        wingCase.scale.set(0.95, 0.62, 1.05);
        wingCase.position.y = 0.055;
        const seam = this.mesh(new THREE.BoxGeometry(0.003, 0.035, 0.09), dark, root);
        seam.position.y = 0.09;
        for (let spot = 0; spot < 6; spot++) {
          const a = spot * TAU / 6;
          const dot = this.mesh(new THREE.SphereGeometry(0.006, 5, 4), dark, root);
          dot.position.set(Math.cos(a) * 0.032, 0.088, Math.sin(a) * 0.035);
        }
      }
      if (kind === 'beetle') {
        const sheen = this.mesh(new THREE.SphereGeometry(0.051, 12, 8), shellMat, root);
        sheen.scale.set(1.05, 0.55, 1.2);
        sheen.position.y = 0.06;
      }
      const legPairs = kind === 'ant' ? 3 : 3;
      for (let pair = 0; pair < legPairs; pair++) {
        for (const side of [-1, 1]) {
          const z = 0.045 - pair * 0.05;
          legs.push(this.createLeg(root, dark, side * 0.035, 0.04, z));
        }
      }
      for (const side of [-1, 1]) {
        const feeler = new THREE.Group();
        const points = [
          new THREE.Vector3(side * 0.012, 0.05, 0.045),
          new THREE.Vector3(side * 0.025, 0.09, 0.08),
          new THREE.Vector3(side * 0.04, 0.095, 0.1),
        ];
        this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 6, 0.0025, 4, false), dark, feeler);
        root.add(feeler);
        feelers.push(feeler);
      }
    }

    const angle = this.random() * TAU;
    const radius = 2.7 + this.random() * 6.8;
    const position = new THREE.Vector3(Math.cos(angle) * radius, 0.43, Math.sin(angle) * radius);
    root.position.copy(position);
    root.rotation.y = this.random() * TAU;
    const scale = kind === 'snail' ? 1.15 : kind === 'caterpillar' ? 0.95 : 0.72 + this.random() * 0.35;
    root.scale.setScalar(scale);
    this.root.add(root);
    this.crawlers.push({
      root, kind, state: 'wander', position, target: this.pickTarget(position),
      direction: new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)),
      phase: this.random() * TAU,
      speed: kind === 'snail' ? 0.045 : kind === 'caterpillar' ? 0.09 : 0.14 + this.random() * 0.12,
      stateTime: 0,
      pauseFor: 1 + this.random() * 3,
      legs,
      feelers,
      bodySegments,
    });
  }

  private createLeg(parent: THREE.Object3D, material: THREE.Material, x: number, y: number, z: number) {
    const group = new THREE.Group();
    const points = [
      new THREE.Vector3(x * 0.3, y, z),
      new THREE.Vector3(x, y * 0.3, z + 0.01),
      new THREE.Vector3(x * 1.2, -0.01, z + 0.025),
    ];
    this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 5, 0.0028, 4, false), material, group);
    parent.add(group);
    return group;
  }

  private pickTarget(from: THREE.Vector3) {
    const angle = this.random() * TAU;
    const distance = 0.4 + this.random() * 1.6;
    return new THREE.Vector3(
      clamp(from.x + Math.cos(angle) * distance, -9, 9),
      0.43,
      clamp(from.z + Math.sin(angle) * distance, -9, 9),
    );
  }

  public setWeather(weather: 'snow' | 'sunny' | 'windy' | 'frost') {
    this.weatherFactor = weather === 'snow' ? 0.08 : weather === 'frost' ? 0.18 : weather === 'windy' ? 0.65 : 1;
    this.root.visible = weather !== 'snow';
  }

  private updateCrawler(crawler: Crawler, index: number, delta: number, time: number) {
    crawler.stateTime += delta;
    const root = crawler.root;
    if (crawler.state === 'wander') {
      const toTarget = crawler.target.clone().sub(root.position);
      toTarget.y = 0;
      const distance = toTarget.length();
      if (distance < 0.08) {
        crawler.state = 'pause';
        crawler.stateTime = 0;
        crawler.pauseFor = 0.8 + this.random() * 3.2;
      } else {
        toTarget.normalize();
        crawler.direction.lerp(toTarget, Math.min(1, delta * 1.4)).normalize();
        root.position.addScaledVector(crawler.direction, crawler.speed * this.weatherFactor * delta);
        root.rotation.y = Math.atan2(crawler.direction.x, crawler.direction.z);
        root.position.y = 0.43 + Math.sin(time * 9 + crawler.phase) * 0.006;
      }
    } else if (crawler.state === 'pause') {
      root.position.y = 0.43 + Math.sin(time * 1.4 + crawler.phase) * 0.002;
      if (crawler.stateTime > crawler.pauseFor) {
        crawler.target.copy(this.pickTarget(root.position));
        crawler.state = 'turn';
        crawler.stateTime = 0;
      }
    } else if (crawler.state === 'turn') {
      root.rotation.y += Math.sin(time * 2 + crawler.phase) * delta * 0.7;
      if (crawler.stateTime > 0.4) {
        crawler.state = 'wander';
        crawler.stateTime = 0;
      }
    }
    const gait = crawler.state === 'wander' ? Math.sin(time * 12 * crawler.speed * 8 + crawler.phase) : 0;
    crawler.legs.forEach((leg, legIndex) => {
      leg.rotation.x = gait * (legIndex % 2 === 0 ? 0.24 : -0.24);
      leg.rotation.z = gait * 0.08;
    });
    crawler.feelers.forEach((feeler, feelerIndex) => {
      feeler.rotation.x = Math.sin(time * 2.4 + crawler.phase + feelerIndex) * 0.09;
      feeler.rotation.z = Math.cos(time * 1.8 + crawler.phase + feelerIndex) * 0.07;
    });
    crawler.bodySegments.forEach((segment, segmentIndex) => {
      segment.position.y = 0.035 + Math.sin(time * 8 + segmentIndex * 0.8 + crawler.phase) * 0.008;
      segment.rotation.x = Math.sin(time * 4 + segmentIndex * 0.5 + crawler.phase) * 0.045;
    });
    if (crawler.kind === 'snail') root.rotation.z = Math.sin(time * 1.2 + crawler.phase) * 0.025;
    if (crawler.kind === 'caterpillar') root.position.y += Math.max(0, gait) * 0.0015;
  }

  public animate(delta: number) {
    if (this.disposed || !this.root.visible) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    this.crawlers.forEach((crawler, index) => this.updateCrawler(crawler, index, dt, this.elapsed));
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.remove(this.root);
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.crawlers.length = 0;
  }
}
