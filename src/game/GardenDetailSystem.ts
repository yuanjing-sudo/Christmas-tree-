import * as THREE from 'three';

export type GardenSeason = 'winter' | 'spring' | 'summer' | 'autumn';
export type GardenWeather = 'snow' | 'sunny' | 'windy' | 'frost';

export interface GardenDetailOptions {
  seed?: number;
  density?: number;
  radius?: number;
  lowPower?: boolean;
  season?: GardenSeason;
  weather?: GardenWeather;
}

type SwayingPlant = {
  group: THREE.Group;
  phase: number;
  amplitude: number;
  speed: number;
  baseRotation: number;
};

type FloatingDetail = {
  mesh: THREE.Object3D;
  velocity: THREE.Vector3;
  phase: number;
  life: number;
};

type GroundPatch = {
  mesh: THREE.Mesh;
  baseScale: THREE.Vector3;
  phase: number;
};

const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function material(color: number, roughness = 0.92, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function makeCurve(points: THREE.Vector3[], radius: number, segments = 16) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, segments, radius, 5, false);
}

/**
 * Builds the small-scale botanical world around the main evergreen.
 * Large scenery belongs to WorldScene; this class owns the details that make
 * the garden feel inhabited when the camera moves close to the ground.
 */
export class GardenDetailSystem {
  public readonly root = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly random: () => number;
  private readonly options: Required<GardenDetailOptions>;
  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private readonly plants: SwayingPlant[] = [];
  private readonly floating: FloatingDetail[] = [];
  private readonly patches: GroundPatch[] = [];
  private readonly animatedMeshes: THREE.Object3D[] = [];
  private readonly seasonMaterials = new Map<string, THREE.MeshStandardMaterial>();
  private elapsed = 0;
  private wind = 0.2;
  private moisture = 0.55;
  private disposed = false;

  constructor(scene: THREE.Scene, options: GardenDetailOptions = {}) {
    this.scene = scene;
    this.options = {
      seed: options.seed ?? 7319,
      density: clamp(options.density ?? 1, 0.25, 2),
      radius: options.radius ?? 11,
      lowPower: options.lowPower ?? false,
      season: options.season ?? 'winter',
      weather: options.weather ?? 'snow',
    };
    this.random = seededRandom(this.options.seed);
    this.root.name = 'garden-micro-detail-root';
    this.scene.add(this.root);
    this.createMaterials();
    this.buildGroundCover();
    this.buildFernColonies();
    this.buildFlowerPatches();
    this.buildMossAndLichen();
    this.buildStonesAndPebbles();
    this.buildFallenBranches();
    this.buildPineLitter();
    this.buildSeedPods();
    this.buildTinyMushrooms();
    this.buildRootDetails();
    this.buildDewAndFrost();
    this.setSeason(this.options.season);
    this.setWeather(this.options.weather);
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.ownedGeometries.add(value);
    else this.ownedMaterials.add(value);
    return value;
  }

  private addMesh(
    geometry: THREE.BufferGeometry,
    mat: THREE.Material,
    parent: THREE.Object3D = this.root,
    castShadow = false,
    receiveShadow = false,
  ) {
    const mesh = new THREE.Mesh(this.remember(geometry), mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    parent.add(mesh);
    return mesh;
  }

  private createMaterials() {
    const mats: Record<string, number> = {
      grassDeep: 0x294c31,
      grassMid: 0x477846,
      grassLight: 0x71965b,
      fern: 0x326d43,
      fernLight: 0x5b9254,
      moss: 0x54734a,
      mossBright: 0x7e9b5d,
      soil: 0x57402d,
      bark: 0x67452e,
      barkLight: 0x98704a,
      stone: 0x71808a,
      stoneLight: 0xaab7bd,
      flowerGold: 0xe6c46d,
      flowerRose: 0xc77b87,
      flowerBlue: 0x8ca9c6,
      flowerIvory: 0xe8e2ce,
      mushroom: 0xb85d4f,
      mushroomPale: 0xe8d8bd,
      frost: 0xcdeaff,
      dew: 0xa9e2f4,
      seed: 0x9b7044,
    };
    Object.entries(mats).forEach(([key, color]) => this.seasonMaterials.set(key, this.remember(material(color))));
  }

  private mat(key: string) {
    return this.seasonMaterials.get(key)!;
  }

  private count(base: number) {
    const scale = this.options.lowPower ? 0.42 : 1;
    return Math.max(1, Math.floor(base * this.options.density * scale));
  }

  private polarPosition(minRadius: number, maxRadius: number, y = 0.39) {
    const angle = this.random() * TAU;
    const radius = minRadius + Math.sqrt(this.random()) * (maxRadius - minRadius);
    return new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
  }

  private buildGroundCover() {
    const variants = [
      { key: 'grassDeep', height: 0.18, width: 0.025, count: this.count(260) },
      { key: 'grassMid', height: 0.28, width: 0.03, count: this.count(220) },
      { key: 'grassLight', height: 0.13, width: 0.022, count: this.count(150) },
    ];
    const dummy = new THREE.Object3D();
    variants.forEach((variant, variantIndex) => {
      const geo = this.remember(new THREE.ConeGeometry(variant.width, variant.height, 3, 1));
      const mesh = new THREE.InstancedMesh(geo, this.mat(variant.key), variant.count);
      mesh.name = 'grass-blade-cluster-' + variant.key;
      let placed = 0;
      for (let i = 0; i < variant.count * 3; i++) {
        const p = this.polarPosition(2.7, this.options.radius, 0.02);
        if (p.x * p.x + p.z * p.z < 8.1) continue;
        dummy.position.copy(p);
        dummy.position.y += variant.height * 0.5;
        dummy.rotation.set((this.random() - 0.5) * 0.16, this.random() * TAU, (this.random() - 0.5) * 0.2);
        const scale = 0.6 + this.random() * 1.1;
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(placed, dummy.matrix);
        mesh.setColorAt(placed, new THREE.Color().setHSL(0.25 + this.random() * 0.09, 0.25 + this.random() * 0.25, 0.25 + this.random() * 0.18));
        placed++;
        if (placed >= variant.count) break;
      }
      mesh.count = placed;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      this.root.add(mesh);
    });
  }

  private buildFernColonies() {
    const colonyCount = this.count(24);
    for (let colony = 0; colony < colonyCount; colony++) {
      const center = this.polarPosition(3.2, this.options.radius - 0.8, 0.04);
      const group = new THREE.Group();
      group.position.copy(center);
      group.rotation.y = this.random() * TAU;
      const frondCount = 5 + Math.floor(this.random() * 5);
      for (let frondIndex = 0; frondIndex < frondCount; frondIndex++) {
        const frond = new THREE.Group();
        const angle = (frondIndex / frondCount) * TAU + this.random() * 0.3;
        const length = 0.28 + this.random() * 0.35;
        const arch = 0.08 + this.random() * 0.12;
        const points = [
          new THREE.Vector3(0, 0.02, 0),
          new THREE.Vector3(Math.cos(angle) * length * 0.28, arch, Math.sin(angle) * length * 0.28),
          new THREE.Vector3(Math.cos(angle) * length * 0.72, arch * 0.55, Math.sin(angle) * length * 0.72),
          new THREE.Vector3(Math.cos(angle) * length, 0.015, Math.sin(angle) * length),
        ];
        const stem = this.addMesh(makeCurve(points, 0.009, 10), this.mat('fernLight'), frond);
        stem.name = 'fern-central-rib';
        const leafletCount = 7 + Math.floor(this.random() * 5);
        for (let leaflet = 0; leaflet < leafletCount; leaflet++) {
          const t = (leaflet + 1) / (leafletCount + 1);
          const centerPoint = new THREE.Vector3().lerpVectors(points[0], points[3], t);
          centerPoint.y += Math.sin(t * Math.PI) * arch;
          const side = leaflet % 2 === 0 ? -1 : 1;
          const leafLength = (0.09 + Math.sin(t * Math.PI) * 0.07) * (0.75 + this.random() * 0.45);
          const leaf = this.addMesh(
            new THREE.SphereGeometry(0.5, 7, 5),
            this.random() > 0.5 ? this.mat('fern') : this.mat('fernLight'),
            frond,
          );
          leaf.scale.set(leafLength, 0.018, 0.045);
          leaf.position.copy(centerPoint);
          leaf.position.x += Math.cos(angle + side * 0.95) * leafLength * 0.55;
          leaf.position.z += Math.sin(angle + side * 0.95) * leafLength * 0.55;
          leaf.rotation.y = angle + side * 0.7;
          leaf.rotation.z = side * (0.18 + this.random() * 0.22);
        }
        group.add(frond);
        frond.rotation.y = angle;
      }
      this.root.add(group);
      this.plants.push({
        group,
        phase: this.random() * TAU,
        amplitude: 0.025 + this.random() * 0.035,
        speed: 0.65 + this.random() * 0.6,
        baseRotation: group.rotation.z,
      });
    }
  }

  private buildFlowerPatches() {
    const flowerCount = this.count(42);
    const palette = ['flowerGold', 'flowerRose', 'flowerBlue', 'flowerIvory'];
    for (let i = 0; i < flowerCount; i++) {
      const group = new THREE.Group();
      const position = this.polarPosition(3.0, this.options.radius - 1, 0.04);
      group.position.copy(position);
      const stemHeight = 0.14 + this.random() * 0.24;
      const stem = this.addMesh(
        new THREE.CylinderGeometry(0.009, 0.014, stemHeight, 5),
        this.mat('grassDeep'),
        group,
      );
      stem.position.y = stemHeight * 0.5;
      const flower = new THREE.Group();
      flower.position.y = stemHeight;
      const petalMaterial = this.mat(palette[Math.floor(this.random() * palette.length)]);
      const petals = 5 + Math.floor(this.random() * 4);
      for (let p = 0; p < petals; p++) {
        const angle = (p / petals) * TAU;
        const petal = this.addMesh(new THREE.SphereGeometry(0.5, 8, 6), petalMaterial, flower);
        petal.scale.set(0.055 + this.random() * 0.02, 0.018, 0.035);
        petal.position.set(Math.cos(angle) * 0.045, 0, Math.sin(angle) * 0.045);
        petal.rotation.y = -angle;
      }
      const center = this.addMesh(new THREE.SphereGeometry(0.022, 8, 6), this.mat('flowerGold'), flower);
      center.position.y = 0.008;
      flower.add(center);
      group.add(flower);
      for (let leaf = 0; leaf < 2; leaf++) {
        const side = leaf === 0 ? -1 : 1;
        const blade = this.addMesh(new THREE.SphereGeometry(0.5, 7, 5), this.mat('grassMid'), group);
        blade.scale.set(0.09, 0.012, 0.028);
        blade.position.set(side * 0.055, stemHeight * (0.35 + leaf * 0.25), 0);
        blade.rotation.z = side * 0.45;
      }
      this.root.add(group);
      this.plants.push({
        group,
        phase: this.random() * TAU,
        amplitude: 0.035 + this.random() * 0.035,
        speed: 0.8 + this.random() * 0.5,
        baseRotation: 0,
      });
    }
  }

  private buildMossAndLichen() {
    for (let i = 0; i < this.count(34); i++) {
      const p = this.polarPosition(3.1, this.options.radius - 0.5, 0.045);
      const group = new THREE.Group();
      group.position.copy(p);
      const lobes = 3 + Math.floor(this.random() * 5);
      for (let j = 0; j < lobes; j++) {
        const lobe = this.addMesh(new THREE.SphereGeometry(0.5, 8, 6), this.random() > 0.7 ? this.mat('mossBright') : this.mat('moss'), group);
        const size = 0.08 + this.random() * 0.13;
        lobe.scale.set(size * (1.1 + this.random()), 0.025 + this.random() * 0.025, size);
        lobe.position.set((this.random() - 0.5) * 0.22, 0, (this.random() - 0.5) * 0.22);
      }
      group.rotation.y = this.random() * TAU;
      this.root.add(group);
      const patchMesh = group.children[0] as THREE.Mesh;
      this.patches.push({ mesh: patchMesh, baseScale: patchMesh.scale.clone(), phase: this.random() * TAU });
    }
  }

  private buildStonesAndPebbles() {
    const count = this.count(82);
    for (let i = 0; i < count; i++) {
      const radius = 0.035 + this.random() * 0.18;
      const geo = new THREE.IcosahedronGeometry(radius, this.random() > 0.6 ? 1 : 0);
      const stone = this.addMesh(geo, this.random() > 0.7 ? this.mat('stoneLight') : this.mat('stone'), this.root, true, true);
      stone.position.copy(this.polarPosition(2.65, this.options.radius, 0.05));
      stone.rotation.set(this.random() * 0.5, this.random() * TAU, this.random() * 0.5);
      stone.scale.set(0.8 + this.random() * 0.9, 0.45 + this.random() * 0.7, 0.75 + this.random() * 0.8);
      stone.name = 'weathered-garden-stone';
    }
  }

  private buildFallenBranches() {
    for (let i = 0; i < this.count(18); i++) {
      const length = 0.3 + this.random() * 1.15;
      const group = new THREE.Group();
      const points = [
        new THREE.Vector3(-length * 0.5, 0, 0),
        new THREE.Vector3(-length * 0.12, 0.04 + this.random() * 0.04, 0.025),
        new THREE.Vector3(length * 0.28, 0.015, -0.02),
        new THREE.Vector3(length * 0.5, 0.035, 0.01),
      ];
      const branch = this.addMesh(makeCurve(points, 0.018 + this.random() * 0.025, 14), this.mat('bark'), group, true);
      branch.name = 'fallen-twig';
      for (let twig = 0; twig < 2; twig++) {
        const start = points[1 + twig];
        const end = start.clone().add(new THREE.Vector3((this.random() - 0.5) * 0.35, 0.06, (this.random() - 0.5) * 0.3));
        this.addMesh(makeCurve([start, start.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.04, 0)), end], 0.009, 7), this.mat('barkLight'), group);
      }
      group.position.copy(this.polarPosition(3.0, this.options.radius - 0.7, 0.06));
      group.rotation.y = this.random() * TAU;
      group.rotation.z = (this.random() - 0.5) * 0.12;
      this.root.add(group);
    }
  }

  private buildPineLitter() {
    const needleMaterial = this.mat('grassDeep');
    const count = this.count(360);
    const geometry = this.remember(new THREE.ConeGeometry(0.012, 0.22, 4));
    const mesh = new THREE.InstancedMesh(geometry, needleMaterial, count);
    const dummy = new THREE.Object3D();
    let placed = 0;
    for (let i = 0; i < count * 2; i++) {
      const p = this.polarPosition(1.6, this.options.radius - 0.3, 0.065);
      if (p.x * p.x + p.z * p.z < 5.8) continue;
      dummy.position.copy(p);
      dummy.rotation.set(Math.PI / 2 + (this.random() - 0.5) * 0.6, this.random() * TAU, (this.random() - 0.5) * 0.35);
      dummy.scale.set(0.55 + this.random(), 0.7 + this.random() * 1.8, 0.55 + this.random());
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);
      mesh.setColorAt(placed, new THREE.Color().setHSL(0.27 + this.random() * 0.08, 0.38, 0.18 + this.random() * 0.14));
      placed++;
      if (placed >= count) break;
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    this.root.add(mesh);
  }

  private buildSeedPods() {
    for (let i = 0; i < this.count(26); i++) {
      const group = new THREE.Group();
      const body = this.addMesh(new THREE.SphereGeometry(0.065, 9, 7), this.mat('seed'), group);
      body.scale.set(0.65, 1.4, 0.65);
      const cap = this.addMesh(new THREE.SphereGeometry(0.05, 7, 5), this.mat('bark'), group);
      cap.position.y = 0.075;
      group.position.copy(this.polarPosition(3.0, this.options.radius - 1, 0.08));
      group.rotation.z = (this.random() - 0.5) * 0.5;
      this.root.add(group);
    }
  }

  private buildTinyMushrooms() {
    for (let i = 0; i < this.count(18); i++) {
      const group = new THREE.Group();
      const height = 0.08 + this.random() * 0.13;
      const stem = this.addMesh(new THREE.CylinderGeometry(0.018, 0.025, height, 7), this.mat('mushroomPale'), group);
      stem.position.y = height / 2;
      const cap = this.addMesh(new THREE.SphereGeometry(0.085, 9, 6), this.mat('mushroom'), group);
      cap.scale.y = 0.46;
      cap.position.y = height;
      for (let dot = 0; dot < 3; dot++) {
        const spot = this.addMesh(new THREE.SphereGeometry(0.012, 5, 4), this.mat('mushroomPale'), group);
        const a = dot * TAU / 3;
        spot.position.set(Math.cos(a) * 0.05, height + 0.018, Math.sin(a) * 0.05);
      }
      group.position.copy(this.polarPosition(3.0, this.options.radius - 1.2, 0.05));
      group.scale.setScalar(0.7 + this.random() * 0.8);
      this.root.add(group);
      this.animatedMeshes.push(group);
    }
  }

  private buildRootDetails() {
    const rootMat = this.mat('bark');
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * TAU + this.random() * 0.12;
      const length = 1.4 + this.random() * 1.2;
      const points = [
        new THREE.Vector3(Math.cos(angle) * 0.18, 0.18, Math.sin(angle) * 0.18),
        new THREE.Vector3(Math.cos(angle) * 0.55, 0.13, Math.sin(angle) * 0.55),
        new THREE.Vector3(Math.cos(angle) * length * 0.8, 0.08, Math.sin(angle) * length * 0.8),
        new THREE.Vector3(Math.cos(angle) * length, 0.035, Math.sin(angle) * length),
      ];
      const root = this.addMesh(makeCurve(points, 0.035 + this.random() * 0.035, 18), rootMat, this.root, true);
      root.name = 'surface-root-fine-detail';
    }
  }

  private buildDewAndFrost() {
    const count = this.count(52);
    const geometry = this.remember(new THREE.SphereGeometry(0.025, 6, 5));
    const mesh = new THREE.InstancedMesh(geometry, this.mat('dew'), count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const p = this.polarPosition(2.9, this.options.radius - 0.8, 0.12 + this.random() * 0.24);
      dummy.position.copy(p);
      dummy.scale.setScalar(0.35 + this.random() * 0.8);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = 'dew-bead-instanced-cluster';
    this.root.add(mesh);
    const frost = new THREE.InstancedMesh(
      this.remember(new THREE.OctahedronGeometry(0.035, 0)),
      this.mat('frost'),
      this.count(90),
    );
    for (let i = 0; i < frost.count; i++) {
      const p = this.polarPosition(2.8, this.options.radius - 0.5, 0.1 + this.random() * 0.35);
      dummy.position.copy(p);
      dummy.rotation.set(this.random() * TAU, this.random() * TAU, this.random() * TAU);
      dummy.scale.setScalar(0.25 + this.random() * 0.8);
      dummy.updateMatrix();
      frost.setMatrixAt(i, dummy.matrix);
    }
    frost.instanceMatrix.needsUpdate = true;
    frost.name = 'micro-frost-crystal-field';
    this.root.add(frost);
  }

  public setWind(strength: number) {
    this.wind = clamp(strength, 0, 1.5);
  }

  public setMoisture(value: number) {
    this.moisture = clamp(value, 0, 1);
  }

  public setSeason(season: GardenSeason) {
    this.options.season = season;
    const autumn = season === 'autumn';
    const spring = season === 'spring';
    const summer = season === 'summer';
    this.root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      if (mesh.name.includes('grass-blade')) {
        (mesh.material as THREE.Material).needsUpdate = true;
      }
    });
    this.plants.forEach((plant, index) => {
      plant.group.visible = !(season === 'winter' && index % 4 === 0);
      plant.group.scale.y = winterScale(season, index);
    });
    if (autumn) {
      this.seasonMaterials.get('grassMid')?.color.setHex(0x8d7950);
      this.seasonMaterials.get('grassLight')?.color.setHex(0xb18b58);
      this.seasonMaterials.get('fern')?.color.setHex(0x687b45);
    } else if (spring) {
      this.seasonMaterials.get('grassMid')?.color.setHex(0x6f9c55);
      this.seasonMaterials.get('grassLight')?.color.setHex(0x9bbd70);
    } else if (summer) {
      this.seasonMaterials.get('grassMid')?.color.setHex(0x477b43);
      this.seasonMaterials.get('grassLight')?.color.setHex(0x7ca45c);
    } else {
      this.seasonMaterials.get('grassMid')?.color.setHex(0x477846);
      this.seasonMaterials.get('grassLight')?.color.setHex(0x71965b);
    }
  }

  public setWeather(weather: GardenWeather) {
    this.options.weather = weather;
    const frostVisible = weather === 'frost' || weather === 'snow';
    this.root.traverse((object) => {
      if (object.name === 'micro-frost-crystal-field') object.visible = frostVisible;
      if (object.name === 'dew-bead-instanced-cluster') object.visible = weather !== 'snow';
    });
    if (weather === 'snow') this.root.scale.y = 0.99;
    else this.root.scale.y = 1;
  }

  public spawnPollen(origin: THREE.Vector3, amount = 12) {
    if (this.disposed) return;
    const count = Math.min(36, Math.max(1, Math.floor(amount)));
    const mat = this.mat('flowerGold');
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.018, 5, 4), mat);
      mesh.position.copy(origin);
      mesh.position.add(new THREE.Vector3((this.random() - 0.5) * 0.4, this.random() * 0.35, (this.random() - 0.5) * 0.4));
      this.root.add(mesh);
      this.floating.push({
        mesh,
        velocity: new THREE.Vector3((this.random() - 0.5) * 0.3, 0.15 + this.random() * 0.25, (this.random() - 0.5) * 0.3),
        phase: this.random() * TAU,
        life: 1.8 + this.random() * 1.5,
      });
    }
  }

  public animate(delta: number) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    const t = this.elapsed;
    for (const plant of this.plants) {
      const gust = Math.sin(t * 0.7 + plant.phase) * 0.35 + Math.sin(t * 1.9 + plant.phase * 1.7) * 0.12;
      const target = gust * plant.amplitude * (0.35 + this.wind);
      plant.group.rotation.z = mix(plant.group.rotation.z, plant.baseRotation + target, Math.min(1, dt * 3));
      plant.group.rotation.x = Math.sin(t * plant.speed + plant.phase) * plant.amplitude * 0.28 * (0.3 + this.wind);
    }
    for (const patch of this.patches) {
      const pulse = 1 + Math.sin(t * 0.55 + patch.phase) * 0.012 * this.moisture;
      patch.mesh.scale.set(
        patch.baseScale.x * pulse,
        patch.baseScale.y * pulse,
        patch.baseScale.z * pulse,
      );
    }
    for (const object of this.animatedMeshes) {
      object.rotation.y += dt * 0.06;
      object.rotation.z = Math.sin(t * 0.8 + object.position.x) * 0.025;
    }
    for (let i = this.floating.length - 1; i >= 0; i--) {
      const item = this.floating[i];
      item.life -= dt;
      item.velocity.y -= dt * 0.12;
      item.mesh.position.addScaledVector(item.velocity, dt);
      item.mesh.position.x += Math.sin(t * 1.7 + item.phase) * dt * 0.08;
      item.mesh.rotation.x += dt * 0.8;
      item.mesh.rotation.z += dt * 0.6;
      const fade = clamp(item.life / 1.2, 0, 1);
      item.mesh.scale.setScalar(fade);
      if (item.life <= 0) {
        this.root.remove(item.mesh);
        (item.mesh as THREE.Mesh).geometry.dispose();
        this.floating.splice(i, 1);
      }
    }
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.floating.forEach((item) => {
      this.root.remove(item.mesh);
      const mesh = item.mesh as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    this.floating.length = 0;
    this.scene.remove(this.root);
    this.ownedGeometries.forEach((geometry) => geometry.dispose());
    this.ownedMaterials.forEach((mat) => mat.dispose());
    this.ownedGeometries.clear();
    this.ownedMaterials.clear();
    this.plants.length = 0;
    this.patches.length = 0;
    this.animatedMeshes.length = 0;
  }
}

function winterScale(season: GardenSeason, index: number) {
  if (season === 'winter') return index % 3 === 0 ? 0.76 : 0.9;
  if (season === 'autumn') return 0.94;
  if (season === 'spring') return 1.08;
  return 1;
}
