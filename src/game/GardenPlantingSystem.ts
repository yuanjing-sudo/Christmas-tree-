import * as THREE from 'three';

export type GardenPlantSpecies = 'snowdrop' | 'winter-heather' | 'blue-aster' | 'fern' | 'mushroom' | 'juniper' | 'holly' | 'lavender';

export interface GardenPlantPlacement {
  id: string;
  species: GardenPlantSpecies;
  position: { x: number; y: number; z: number };
  scale: number;
  rotation: number;
}

interface PlantActor {
  group: THREE.Group;
  species: GardenPlantSpecies;
  phase: number;
  sway: number;
  baseY: number;
}

export const GARDEN_PLANT_CATALOG: { id: GardenPlantSpecies; name: string; description: string; color: number }[] = [
  { id: 'snowdrop', name: 'Snowdrop', description: 'A delicate winter flower with a nodding white bell.', color: 0xf2f4e9 },
  { id: 'winter-heather', name: 'Winter Heather', description: 'A low cushion of tiny pink-purple winter blossoms.', color: 0xb887c5 },
  { id: 'blue-aster', name: 'Blue Aster', description: 'A cool blue flower that brightens the woodland edge.', color: 0x779bd4 },
  { id: 'fern', name: 'Woodland Fern', description: 'Layered fronds that bring a soft, forest-floor texture.', color: 0x54834b },
  { id: 'mushroom', name: 'Forest Mushroom', description: 'A small cluster of warm russet woodland fungi.', color: 0xb56d4d },
  { id: 'juniper', name: 'Dwarf Juniper', description: 'A compact evergreen shrub with blue-green foliage.', color: 0x527d75 },
  { id: 'holly', name: 'Winter Holly', description: 'Glossy leaves with bright berries for a festive accent.', color: 0x36784c },
  { id: 'lavender', name: 'Winter Lavender', description: 'Slender stems with muted violet flower spikes.', color: 0x9b83bb },
];

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Manually placed decorative plants, saved independently from ambient flora. */
export class GardenPlantingSystem {
  public readonly root = new THREE.Group();
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly actors: PlantActor[] = [];
  private readonly lowPower: boolean;
  private elapsed = 0;
  private moisture = 0.55;
  private disposed = false;

  constructor(scene: THREE.Scene, lowPower = false) {
    this.lowPower = lowPower;
    this.root.name = 'player-planted-garden-flora';
    scene.add(this.root);
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private material(color: number, roughness = 0.8) {
    return this.remember(new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide }));
  }

  private add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) {
    const mesh = new THREE.Mesh(this.remember(geometry), material);
    mesh.castShadow = !this.lowPower;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private build(placement: GardenPlantPlacement): PlantActor {
    const group = new THREE.Group();
    const species = placement.species;
    const flowerColor = GARDEN_PLANT_CATALOG.find((entry) => entry.id === species)?.color ?? 0x7aa56b;
    const green = this.material(species === 'juniper' ? 0x3e6d60 : species === 'holly' ? 0x286341 : 0x527c45, 0.9);
    const petal = this.material(flowerColor, 0.52);
    const center = this.material(0xe2b34e, 0.55);
    const stemMaterial = this.material(0x477346, 0.94);
    const berries = this.material(0xb72e35, 0.35);
    const baseY = placement.position.y;
    const flowerCount = species === 'winter-heather' ? 9 : species === 'blue-aster' ? 2 : 1;

    if (species === 'fern') {
      for (let frond = 0; frond < 7; frond++) {
        const angle = (frond / 7) * TAU;
        const frondGroup = new THREE.Group();
        frondGroup.rotation.y = angle;
        frondGroup.rotation.z = -0.42;
        const rachis = this.add(frondGroup, new THREE.CylinderGeometry(0.006, 0.01, 0.42, 5), stemMaterial);
        rachis.position.y = 0.21;
        for (let pair = 0; pair < 6; pair++) {
          const t = (pair + 1) / 7;
          for (const side of [-1, 1]) {
            const leaflet = this.add(frondGroup, new THREE.SphereGeometry(0.04, 7, 5), green);
            leaflet.scale.set(0.5, 0.16, 1.2);
            leaflet.position.set(side * (0.04 + t * 0.05), t * 0.38, 0);
            leaflet.rotation.z = side * 0.55;
          }
        }
        group.add(frondGroup);
      }
    } else if (species === 'mushroom') {
      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * TAU;
        const stem = this.add(group, new THREE.CylinderGeometry(0.018, 0.026, 0.12 + (i % 2) * 0.05, 7), this.material(0xe6dcc8));
        stem.position.set(Math.cos(angle) * 0.08, 0.08, Math.sin(angle) * 0.08);
        const cap = this.add(group, new THREE.SphereGeometry(0.075, 9, 6, 0, TAU, 0, Math.PI / 2), petal);
        cap.scale.y = 0.62;
        cap.position.set(stem.position.x, stem.position.y + 0.07, stem.position.z);
      }
    } else if (species === 'juniper') {
      for (let tier = 0; tier < 4; tier++) {
        const ring = new THREE.Group();
        ring.position.y = 0.12 + tier * 0.11;
        for (let leaf = 0; leaf < 8; leaf++) {
          const angle = (leaf / 8) * TAU + tier * 0.2;
          const sprig = this.add(ring, new THREE.ConeGeometry(0.055, 0.24, 5), green);
          sprig.position.set(Math.cos(angle) * 0.12, 0.04, Math.sin(angle) * 0.12);
          sprig.rotation.z = Math.cos(angle) * 0.7;
          sprig.rotation.x = Math.sin(angle) * 0.7;
        }
        group.add(ring);
      }
    } else if (species === 'holly') {
      for (let leaf = 0; leaf < 8; leaf++) {
        const angle = (leaf / 8) * TAU;
        const leafMesh = this.add(group, new THREE.SphereGeometry(0.075, 8, 6), green);
        leafMesh.scale.set(0.5, 0.12, 1.25);
        leafMesh.position.set(Math.cos(angle) * 0.09, 0.16 + (leaf % 3) * 0.06, Math.sin(angle) * 0.09);
        leafMesh.rotation.y = -angle;
      }
      for (let berry = 0; berry < 5; berry++) {
        const angle = (berry / 5) * TAU;
        const fruit = this.add(group, new THREE.SphereGeometry(0.025, 7, 5), berries);
        fruit.position.set(Math.cos(angle) * 0.08, 0.14 + (berry % 2) * 0.05, Math.sin(angle) * 0.08);
      }
    } else {
      const stemCount = species === 'lavender' ? 5 : species === 'winter-heather' ? 7 : 1;
      for (let stemIndex = 0; stemIndex < stemCount; stemIndex++) {
        const stem = new THREE.Group();
        stem.position.set((this.seededOffset(placement.id, stemIndex) - 0.5) * 0.12, 0, (this.seededOffset(placement.id, stemIndex + 10) - 0.5) * 0.12);
        const height = species === 'snowdrop' ? 0.34 : species === 'lavender' ? 0.48 : species === 'winter-heather' ? 0.22 : 0.4;
        const stalk = this.add(stem, new THREE.CylinderGeometry(0.006, 0.01, height, 5), stemMaterial);
        stalk.position.y = height * 0.5;
        if (species === 'snowdrop') {
          const bell = this.add(stem, new THREE.SphereGeometry(0.07, 9, 7), petal);
          bell.scale.set(0.55, 0.75, 0.55);
          bell.position.y = height;
          bell.rotation.z = 0.22;
        } else if (species === 'lavender') {
          for (let bud = 0; bud < 6; bud++) {
            const bloom = this.add(stem, new THREE.SphereGeometry(0.028, 6, 5), petal);
            bloom.position.set((bud % 2 ? 0.025 : -0.025), height * (0.62 + bud * 0.055), 0);
          }
        } else {
          for (let flower = 0; flower < flowerCount; flower++) {
            const head = new THREE.Group();
            head.position.y = height;
            for (let p = 0; p < 7; p++) {
              const angle = (p / 7) * TAU;
              const bloom = this.add(head, new THREE.SphereGeometry(0.045, 7, 5), petal);
              bloom.scale.set(0.5, 0.16, 1.1);
              bloom.position.set(Math.cos(angle) * 0.05, 0, Math.sin(angle) * 0.05);
            }
            const middle = this.add(head, new THREE.SphereGeometry(0.025, 7, 5), center);
            middle.position.y = 0.01;
            stem.add(head);
          }
        }
        group.add(stem);
      }
    }

    group.position.set(placement.position.x, baseY, placement.position.z);
    group.rotation.y = placement.rotation;
    group.scale.setScalar(clamp(placement.scale, 0.55, 1.7));
    this.root.add(group);
    return { group, species, phase: this.seededOffset(placement.id, 37) * TAU, sway: 0.05 + this.seededOffset(placement.id, 53) * 0.08, baseY, baseScale: clamp(placement.scale, 0.55, 1.7) };
  }

  private seededOffset(id: string, salt: number) {
    let value = salt;
    for (let i = 0; i < id.length; i++) value = (value * 31 + id.charCodeAt(i)) >>> 0;
    const result = Math.sin(value * 12.9898) * 43758.5453;
    return result - Math.floor(result);
  }

  setPlants(placements: GardenPlantPlacement[]) {
    this.clearActors();
    placements.forEach((placement) => this.actors.push(this.build(placement)));
  }

  setMoisture(value: number) {
    this.moisture = clamp(value, 0, 1);
  }

  animate(delta: number, wind = 0.2) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    this.actors.forEach((actor) => {
      const sway = Math.sin(this.elapsed * 1.15 + actor.phase) * actor.sway * (0.2 + wind);
      const drynessDroop = (1 - this.moisture) * (actor.species === 'snowdrop' || actor.species === 'lavender' ? 0.12 : 0.06);
      actor.group.rotation.z = sway + drynessDroop;
      actor.group.rotation.x = Math.cos(this.elapsed * 0.8 + actor.phase) * sway * 0.4;
      if (actor.species === 'holly' || actor.species === 'juniper') {
        const pulse = 1 + Math.sin(this.elapsed * 0.6 + actor.phase) * 0.008;
        actor.group.scale.setScalar(actor.baseScale * pulse);
      }
    });
  }

  private clearActors() {
    this.root.clear();
    this.actors.length = 0;
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.geometries.clear();
    this.materials.clear();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.clearActors();
    this.root.removeFromParent();
  }
}
