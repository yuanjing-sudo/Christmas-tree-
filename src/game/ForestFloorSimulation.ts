import * as THREE from 'three';
import { WeatherType } from '../types';

export interface ForestFloorOptions {
  lowPower?: boolean;
  seed?: number;
  radius?: number;
  density?: number;
}

type AnimatedPlant = {
  group: THREE.Group;
  stem?: THREE.Object3D;
  leaves: THREE.Object3D[];
  phase: number;
  amplitude: number;
  speed: number;
  baseRotation: number;
  kind: 'fern' | 'flower' | 'mushroom' | 'grass' | 'sprout';
};

type Puddle = {
  mesh: THREE.Mesh;
  rings: THREE.Mesh[];
  phase: number;
  baseScale: number;
};

type GroundPatch = {
  mesh: THREE.Mesh;
  kind: 'moss' | 'needle-litter' | 'leaf-litter' | 'soil' | 'lichen';
  moistureResponse: number;
};

const TAU = Math.PI * 2;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function standard(color: number, roughness = 0.9, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide });
}

/**
 * Procedural forest-floor layer. It is intentionally separate from the large
 * landscape so local details can react to moisture, season and wind without
 * rebuilding the terrain or the tree.
 */
export class ForestFloorSimulation {
  public readonly root = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly random: () => number;
  private readonly lowPower: boolean;
  private readonly radius: number;
  private readonly density: number;
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly plants: AnimatedPlant[] = [];
  private readonly puddles: Puddle[] = [];
  private readonly patches: GroundPatch[] = [];
  private readonly stones: THREE.Mesh[] = [];
  private readonly fallenBranches: THREE.Group[] = [];
  private readonly driftingSeeds: THREE.Points[] = [];
  private readonly reusableDummy = new THREE.Object3D();
  private readonly reusableColor = new THREE.Color();
  private moisture = 0.55;
  private wind = 0.2;
  private weather: WeatherType = 'snow';
  private hour = 14;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, options: ForestFloorOptions = {}) {
    this.scene = scene;
    this.lowPower = options.lowPower ?? false;
    this.radius = options.radius ?? 5.3;
    this.density = clamp(options.density ?? 1, 0.25, 1.5) * (this.lowPower ? 0.52 : 1);
    this.random = seeded(options.seed ?? 271828);
    this.root.name = 'evergreen-forest-floor';
    this.scene.add(this.root);
    this.buildGroundPatches();
    this.buildStones();
    this.buildFallenBranches();
    this.buildPlants();
    this.buildPuddles();
    this.buildSeedDrift();
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private mesh(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    parent: THREE.Object3D = this.root,
    castShadow = false,
  ) {
    const object = new THREE.Mesh(this.remember(geometry), material);
    object.castShadow = castShadow;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }

  private polar(minRadius: number, maxRadius: number, y = 0.39) {
    const angle = this.random() * TAU;
    const radius = minRadius + this.random() * (maxRadius - minRadius);
    return new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
  }

  private buildGroundPatches() {
    const mossMaterial = this.remember(standard(0x526b3d, 1));
    const darkMossMaterial = this.remember(standard(0x344c31, 1));
    const litterMaterial = this.remember(standard(0x66513a, 1));
    const soilMaterial = this.remember(standard(0x392719, 1));
    const lichenMaterial = this.remember(standard(0x9a9c73, 1));
    const variants = [
      { kind: 'moss' as const, count: Math.floor(26 * this.density), material: mossMaterial, scale: [0.22, 0.035, 0.16] as const },
      { kind: 'moss' as const, count: Math.floor(20 * this.density), material: darkMossMaterial, scale: [0.15, 0.025, 0.12] as const },
      { kind: 'needle-litter' as const, count: Math.floor(30 * this.density), material: litterMaterial, scale: [0.13, 0.012, 0.07] as const },
      { kind: 'soil' as const, count: Math.floor(12 * this.density), material: soilMaterial, scale: [0.3, 0.018, 0.24] as const },
      { kind: 'lichen' as const, count: Math.floor(16 * this.density), material: lichenMaterial, scale: [0.07, 0.018, 0.055] as const },
    ];
    for (const variant of variants) {
      const geometry = this.remember(new THREE.CircleGeometry(1, variant.kind === 'needle-litter' ? 5 : 10));
      const mesh = new THREE.InstancedMesh(geometry, variant.material, Math.max(1, variant.count));
      let placed = 0;
      for (let i = 0; i < variant.count * 5 && placed < variant.count; i++) {
        const position = this.polar(1.45, this.radius, 0.375 + this.random() * 0.018);
        if (position.x * position.x + position.z * position.z < 2.4) continue;
        this.reusableDummy.position.copy(position);
        this.reusableDummy.rotation.set(-Math.PI / 2 + (this.random() - 0.5) * 0.08, this.random() * TAU, (this.random() - 0.5) * 0.08);
        const scale = 0.65 + this.random() * 1.2;
        this.reusableDummy.scale.set(variant.scale[0] * scale, variant.scale[1] * scale, variant.scale[2] * scale);
        this.reusableDummy.updateMatrix();
        mesh.setMatrixAt(placed, this.reusableDummy.matrix);
        if (variant.kind === 'moss' || variant.kind === 'lichen') {
          this.reusableColor.setHSL(0.22 + this.random() * 0.1, 0.2 + this.random() * 0.3, 0.24 + this.random() * 0.18);
          mesh.setColorAt(placed, this.reusableColor);
        }
        placed++;
      }
      mesh.count = placed;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.patches.push({
        mesh,
        kind: variant.kind,
        moistureResponse: variant.kind === 'moss' ? 0.6 : variant.kind === 'lichen' ? 0.22 : 0.12,
      });
    }
  }

  private buildStones() {
    const stoneMaterials = [
      this.remember(standard(0x667078, 0.96)),
      this.remember(standard(0x858b88, 0.98)),
      this.remember(standard(0x4c555b, 0.96)),
    ];
    const count = Math.floor(32 * this.density);
    for (let i = 0; i < count; i++) {
      const geo = this.remember(new THREE.DodecahedronGeometry(0.12 + this.random() * 0.2, 1));
      const stone = this.mesh(geo, stoneMaterials[i % stoneMaterials.length]);
      const p = this.polar(2.1, this.radius - 0.25, 0.4);
      stone.position.copy(p);
      stone.scale.set(0.7 + this.random() * 1.4, 0.45 + this.random() * 0.55, 0.7 + this.random() * 1.3);
      stone.rotation.set(this.random() * 0.3, this.random() * TAU, this.random() * 0.3);
      this.stones.push(stone);
    }
  }

  private buildFallenBranches() {
    const count = Math.floor(14 * this.density);
    const bark = this.remember(standard(0x59412f, 1));
    const twig = this.remember(standard(0x806246, 1));
    for (let i = 0; i < count; i++) {
      const group = new THREE.Group();
      const length = 0.35 + this.random() * 0.72;
      const main = this.mesh(
        this.remember(new THREE.CylinderGeometry(0.018, 0.035, length, 6)),
        bark,
        group,
      );
      main.rotation.z = Math.PI / 2 + (this.random() - 0.5) * 0.5;
      main.rotation.x = (this.random() - 0.5) * 0.45;
      for (let b = 0; b < 3; b++) {
        const branch = this.mesh(
          this.remember(new THREE.CylinderGeometry(0.008, 0.018, length * (0.2 + this.random() * 0.2), 5)),
          twig,
          group,
        );
        branch.position.set((this.random() - 0.5) * length * 0.55, (this.random() - 0.5) * 0.06, (this.random() - 0.5) * 0.07);
        branch.rotation.z = (this.random() - 0.5) * 1.8;
      }
      const p = this.polar(2.5, this.radius - 0.3, 0.43);
      group.position.copy(p);
      group.rotation.y = this.random() * TAU;
      this.root.add(group);
      this.fallenBranches.push(group);
    }
  }

  private buildPlants() {
    const total = Math.floor(76 * this.density);
    for (let i = 0; i < total; i++) {
      const roll = this.random();
      const kind: AnimatedPlant['kind'] = roll < 0.34 ? 'fern' : roll < 0.58 ? 'grass' : roll < 0.8 ? 'flower' : roll < 0.93 ? 'mushroom' : 'sprout';
      if (kind === 'fern') this.buildFern(i);
      else if (kind === 'grass') this.buildGrass(i);
      else if (kind === 'flower') this.buildFlower(i);
      else if (kind === 'mushroom') this.buildMushroom(i);
      else this.buildSprout(i);
    }
  }

  private buildFern(index: number) {
    const group = new THREE.Group();
    const green = this.remember(standard(index % 3 === 0 ? 0x477342 : 0x5e8a4e, 0.86));
    const vein = this.remember(standard(0x9bb078, 0.9));
    const stem = this.mesh(this.remember(new THREE.CylinderGeometry(0.009, 0.014, 0.42, 5)), green, group);
    stem.position.y = 0.2;
    const leaves: THREE.Object3D[] = [];
    for (let frond = 0; frond < 7; frond++) {
      const angle = (frond / 7) * TAU;
      const frondGroup = new THREE.Group();
      frondGroup.position.y = 0.12 + (frond % 3) * 0.025;
      frondGroup.rotation.y = angle;
      frondGroup.rotation.z = -0.35 - this.random() * 0.28;
      const rachis = this.mesh(this.remember(new THREE.CylinderGeometry(0.004, 0.009, 0.48, 4)), vein, frondGroup);
      rachis.position.y = 0.24;
      const leafletGeo = this.remember(new THREE.SphereGeometry(0.045, 7, 5));
      for (let pair = 0; pair < 6; pair++) {
        const t = (pair + 1) / 7;
        for (const side of [-1, 1]) {
          const leaflet = this.mesh(leafletGeo, green, frondGroup);
          leaflet.scale.set(0.55, 0.18, 1.25);
          leaflet.position.set(side * (0.055 + t * 0.045), t * 0.44, 0);
          leaflet.rotation.z = side * 0.55;
          leaves.push(leaflet);
        }
      }
      group.add(frondGroup);
      leaves.push(frondGroup);
    }
    this.finishPlant(group, stem, leaves, 'fern', 0.35, 0.16);
  }

  private buildGrass(index: number) {
    const group = new THREE.Group();
    const green = this.remember(standard(index % 4 === 0 ? 0x9b9a4c : 0x63864a, 0.9));
    const leaves: THREE.Object3D[] = [];
    const count = 5 + Math.floor(this.random() * 5);
    for (let blade = 0; blade < count; blade++) {
      const height = 0.18 + this.random() * 0.3;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3((this.random() - 0.5) * 0.08, height * 0.48, 0),
        new THREE.Vector3((this.random() - 0.5) * 0.18, height, (this.random() - 0.5) * 0.08),
      ]);
      const bladeMesh = this.mesh(this.remember(new THREE.TubeGeometry(curve, 5, 0.009, 4, false)), green, group);
      leaves.push(bladeMesh);
    }
    this.finishPlant(group, undefined, leaves, 'grass', 0.2, 0.12);
  }

  private buildFlower(index: number) {
    const group = new THREE.Group();
    const stemMat = this.remember(standard(0x477447, 0.9));
    const petalPalette = [0xe7c3c7, 0xe9d68b, 0xc4b5e2, 0xf0e5cf, 0xc7d9e8];
    const petalMat = this.remember(standard(petalPalette[index % petalPalette.length], 0.55));
    const centerMat = this.remember(standard(0xe0ad45, 0.5));
    const stem = this.mesh(this.remember(new THREE.CylinderGeometry(0.012, 0.018, 0.32, 6)), stemMat, group);
    stem.position.y = 0.16;
    const head = new THREE.Group();
    head.position.y = 0.31;
    for (let petal = 0; petal < 7; petal++) {
      const angle = (petal / 7) * TAU;
      const mesh = this.mesh(this.remember(new THREE.SphereGeometry(0.07, 8, 6)), petalMat, head);
      mesh.scale.set(0.45, 0.2, 1.1);
      mesh.position.set(Math.cos(angle) * 0.075, 0, Math.sin(angle) * 0.075);
      mesh.rotation.y = -angle;
    }
    const center = this.mesh(this.remember(new THREE.SphereGeometry(0.043, 8, 6)), centerMat, head);
    center.position.y = 0.018;
    group.add(head);
    const leafMat = this.remember(standard(0x527d45, 0.9));
    const leaves: THREE.Object3D[] = [head];
    for (let side = -1; side <= 1; side += 2) {
      const leaf = this.mesh(this.remember(new THREE.SphereGeometry(0.06, 7, 5)), leafMat, group);
      leaf.scale.set(1.4, 0.16, 0.5);
      leaf.position.set(side * 0.055, 0.16, 0);
      leaf.rotation.z = side * 0.55;
      leaves.push(leaf);
    }
    this.finishPlant(group, stem, leaves, 'flower', 0.28, 0.11);
  }

  private buildMushroom(index: number) {
    const group = new THREE.Group();
    const stemMat = this.remember(standard(0xe5dcc7, 0.96));
    const capMat = this.remember(standard(index % 3 === 0 ? 0xa94e3d : index % 3 === 1 ? 0xb87943 : 0x9a6e9d, 0.62));
    const stem = this.mesh(this.remember(new THREE.CylinderGeometry(0.035, 0.055, 0.18, 8)), stemMat, group);
    stem.position.y = 0.09;
    const cap = this.mesh(this.remember(new THREE.SphereGeometry(0.12, 10, 7, 0, TAU, 0, Math.PI / 2)), capMat, group);
    cap.scale.y = 0.62;
    cap.position.y = 0.18;
    for (let dot = 0; dot < 4; dot++) {
      const angle = (dot / 4) * TAU;
      const spot = this.mesh(this.remember(new THREE.SphereGeometry(0.014, 5, 4)), this.remember(new THREE.MeshStandardMaterial({ color: 0xf1e8d7 })), group);
      spot.position.set(Math.cos(angle) * 0.07, 0.22, Math.sin(angle) * 0.07);
    }
    this.finishPlant(group, stem, [cap], 'mushroom', 0.13, 0.05);
  }

  private buildSprout(index: number) {
    const group = new THREE.Group();
    const green = this.remember(standard(index % 2 ? 0x78a95c : 0x8dbb68, 0.85));
    const stem = this.mesh(this.remember(new THREE.CylinderGeometry(0.012, 0.018, 0.16, 5)), green, group);
    stem.position.y = 0.08;
    const leaves: THREE.Object3D[] = [];
    for (let i = 0; i < 4; i++) {
      const leaf = this.mesh(this.remember(new THREE.SphereGeometry(0.065, 7, 5)), green, group);
      leaf.scale.set(0.38, 0.16, 1.15);
      leaf.position.set((i % 2 ? 1 : -1) * 0.045, 0.1 + (i > 1 ? 0.04 : 0), 0);
      leaf.rotation.y = (i / 4) * TAU;
      leaf.rotation.z = (i % 2 ? 1 : -1) * 0.38;
      leaves.push(leaf);
    }
    this.finishPlant(group, stem, leaves, 'sprout', 0.22, 0.09);
  }

  private finishPlant(
    group: THREE.Group,
    stem: THREE.Object3D | undefined,
    leaves: THREE.Object3D[],
    kind: AnimatedPlant['kind'],
    amplitude: number,
    speed: number,
  ) {
    const position = this.polar(2.0, this.radius - 0.3, 0.4);
    group.position.copy(position);
    group.rotation.y = this.random() * TAU;
    const scale = 0.65 + this.random() * 0.85;
    group.scale.setScalar(scale);
    this.root.add(group);
    this.plants.push({
      group,
      stem,
      leaves,
      phase: this.random() * TAU,
      amplitude,
      speed: speed * (0.7 + this.random() * 0.7),
      baseRotation: group.rotation.z,
      kind,
    });
  }

  private buildPuddles() {
    const waterMaterial = this.remember(new THREE.MeshPhysicalMaterial({
      color: 0x9bbbc7,
      roughness: 0.12,
      metalness: 0.08,
      transparent: true,
      opacity: 0.36,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    }));
    const ringMaterial = this.remember(new THREE.MeshBasicMaterial({
      color: 0xd8eff7,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }));
    for (let i = 0; i < Math.floor(7 * this.density); i++) {
      const group = new THREE.Group();
      const base = this.mesh(this.remember(new THREE.CircleGeometry(0.18 + this.random() * 0.25, 24)), waterMaterial, group);
      base.rotation.x = -Math.PI / 2;
      base.position.y = 0.406;
      base.scale.set(1.2 + this.random(), 0.6 + this.random() * 0.5, 1);
      const rings: THREE.Mesh[] = [];
      for (let r = 0; r < 3; r++) {
        const ring = this.mesh(this.remember(new THREE.RingGeometry(0.035, 0.043, 24)), ringMaterial, group);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set((this.random() - 0.5) * 0.14, 0.412 + r * 0.0005, (this.random() - 0.5) * 0.14);
        rings.push(ring);
      }
      const p = this.polar(2.4, this.radius - 0.4, 0);
      group.position.set(p.x, 0, p.z);
      this.root.add(group);
      this.puddles.push({ mesh: base, rings, phase: this.random() * TAU, baseScale: 0.6 + this.random() * 0.6 });
      group.visible = false;
    }
  }

  private buildSeedDrift() {
    const count = this.lowPower ? 12 : 28;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (this.random() - 0.5) * 8;
      positions[i * 3 + 1] = 0.7 + this.random() * 3;
      positions[i * 3 + 2] = (this.random() - 0.5) * 8;
      phases[i] = this.random() * TAU;
    }
    const geometry = this.remember(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = this.remember(new THREE.PointsMaterial({
      color: 0xd9c79b,
      size: 0.035,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }));
    const points = new THREE.Points(geometry, material);
    this.root.add(points);
    this.driftingSeeds.push(points);
    points.userData.phases = phases;
  }

  setWeather(weather: WeatherType) {
    this.weather = weather;
    this.root.traverse((object) => {
      if (object.name === 'unused') object.visible = false;
    });
    this.puddles.forEach((puddle) => {
      puddle.mesh.parent!.visible = weather === 'snow' || weather === 'frost' || this.moisture > 0.68;
    });
  }

  setTime(hour: number) {
    this.hour = ((hour % 24) + 24) % 24;
    const night = this.hour < 6 || this.hour > 19;
    this.plants.forEach((plant) => {
      if (plant.kind === 'flower') plant.group.visible = !night || this.random() > 0.12;
      if (plant.kind === 'mushroom') plant.group.visible = true;
    });
  }

  setMoisture(value: number) {
    this.moisture = clamp(value, 0, 1);
    for (const patch of this.patches) {
      const material = (patch.mesh as THREE.InstancedMesh).material as THREE.MeshStandardMaterial;
      material.emissive.setHex(patch.kind === 'moss' && this.moisture > 0.55 ? 0x10200a : 0x000000);
      material.emissiveIntensity = patch.moistureResponse * this.moisture;
    }
    this.puddles.forEach((puddle) => {
      if (puddle.mesh.parent) puddle.mesh.parent.visible = this.moisture > 0.68 || this.weather === 'snow' || this.weather === 'frost';
    });
  }

  setWind(value: number) {
    this.wind = clamp(value, 0, 1.5);
  }

  animate(delta: number) {
    if (this.disposed) return;
    const dt = Math.min(Math.max(delta, 0), 0.05);
    this.elapsed += dt;
    for (const plant of this.plants) {
      const sway = Math.sin(this.elapsed * (1.2 + plant.speed * 4) + plant.phase) * plant.amplitude * (0.2 + this.wind);
      if (plant.kind === 'fern' || plant.kind === 'grass') {
        plant.group.rotation.z = plant.baseRotation + sway;
        plant.group.rotation.x = Math.cos(this.elapsed * 0.8 + plant.phase) * sway * 0.45;
      } else {
        plant.group.rotation.z = sway * 0.38;
        plant.group.rotation.x = Math.cos(this.elapsed * 0.7 + plant.phase) * 0.025;
      }
      if (plant.kind === 'flower') {
        const head = plant.leaves[0];
        head.rotation.z = sway * 1.6;
        head.rotation.x = Math.cos(this.elapsed + plant.phase) * 0.05;
      }
      if (plant.kind === 'mushroom') {
        const pulse = 1 + Math.sin(this.elapsed * 1.3 + plant.phase) * 0.025;
        plant.group.scale.setScalar(pulse);
      }
    }
    this.puddles.forEach((puddle) => {
      puddle.rings.forEach((ring, index) => {
        const phase = (this.elapsed * (0.38 + index * 0.08) + puddle.phase + index / 3) % 1;
        ring.scale.setScalar(0.35 + phase * 1.8);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.28 * this.moisture;
      });
    });
    for (const points of this.driftingSeeds) {
      const position = points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const phases = points.userData.phases as Float32Array;
      for (let i = 0; i < position.count; i++) {
        const phase = phases[i];
        const y = position.getY(i) - dt * (0.06 + this.wind * 0.16);
        position.setY(i, y < 0.42 ? 3.6 + phase * 0.15 : y);
        position.setX(i, position.getX(i) + Math.sin(this.elapsed * 0.7 + phase) * dt * 0.12);
        position.setZ(i, position.getZ(i) + Math.cos(this.elapsed * 0.6 + phase) * dt * this.wind * 0.12);
      }
      position.needsUpdate = true;
    }
    this.root.visible = true;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.root.removeFromParent();
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.plants.length = 0;
    this.puddles.length = 0;
    this.patches.length = 0;
    this.stones.length = 0;
    this.fallenBranches.length = 0;
    this.driftingSeeds.length = 0;
  }
}
