import * as THREE from 'three';
import { GardenPlantPlacement, WeatherType } from '../types';

type PollinatorState = 'approach' | 'hover' | 'depart';

type Pollinator = {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  targetIndex: number;
  state: PollinatorState;
  stateTime: number;
  phase: number;
  speed: number;
  start: THREE.Vector3;
  target: THREE.Vector3;
};

type PollenMote = {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  phase: number;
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

/**
 * Pollinators now visit the flowers the player actually planted. The small
 * agents hover, land briefly, then carry a few visible pollen motes onward.
 */
export class GardenPollinationSystem {
  public readonly root = new THREE.Group();
  private readonly random: () => number;
  private readonly lowPower: boolean;
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly pollinators: Pollinator[] = [];
  private readonly pollenGeometry: THREE.BufferGeometry;
  private readonly pollenMaterial: THREE.MeshBasicMaterial;
  private readonly pollen: PollenMote[] = [];
  private targets: THREE.Vector3[] = [];
  private weather: WeatherType = 'snow';
  private hour = 14;
  private wind = 0.2;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, lowPower = false, seed = 223606) {
    this.lowPower = lowPower;
    this.random = seeded(seed);
    this.root.name = 'garden-pollination';
    scene.add(this.root);
    this.pollenGeometry = this.remember(new THREE.SphereGeometry(0.012, 5, 4));
    this.pollenMaterial = this.remember(new THREE.MeshBasicMaterial({ color: 0xf4d77a, transparent: true, opacity: 0.75 }));
    this.buildPollinators();
  }

  private remember<T extends THREE.BufferGeometry | THREE.Material>(value: T): T {
    if (value instanceof THREE.BufferGeometry) this.geometries.add(value);
    else this.materials.add(value);
    return value;
  }

  private buildPollinators() {
    const count = this.lowPower ? 1 : 3;
    const bodyMaterial = this.remember(new THREE.MeshStandardMaterial({ color: 0xe6bd4d, roughness: 0.55 }));
    const stripeMaterial = this.remember(new THREE.MeshStandardMaterial({ color: 0x2e2922, roughness: 0.78 }));
    const wingMaterial = this.remember(new THREE.MeshStandardMaterial({
      color: 0xeaf3ed, transparent: true, opacity: 0.56, roughness: 0.28, side: THREE.DoubleSide, depthWrite: false,
    }));
    for (let i = 0; i < count; i++) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(this.remember(new THREE.SphereGeometry(0.035, 8, 6)), bodyMaterial);
      body.scale.set(0.75, 0.75, 1.8);
      group.add(body);
      const head = new THREE.Mesh(this.remember(new THREE.SphereGeometry(0.025, 7, 5)), stripeMaterial);
      head.position.z = 0.07;
      group.add(head);
      for (let stripe = 0; stripe < 2; stripe++) {
        const band = new THREE.Mesh(this.remember(new THREE.TorusGeometry(0.031, 0.004, 4, 10)), stripeMaterial);
        band.rotation.x = Math.PI / 2;
        band.position.z = -0.01 - stripe * 0.025;
        group.add(band);
      }
      const leftWing = new THREE.Group();
      const rightWing = new THREE.Group();
      for (const [wing, side] of [[leftWing, -1], [rightWing, 1]] as const) {
        const surface = new THREE.Mesh(this.remember(new THREE.SphereGeometry(0.055, 8, 5)), wingMaterial);
        surface.scale.set(0.65, 0.08, 1.45);
        surface.position.set(side * 0.04, 0.045, 0);
        wing.add(surface);
        group.add(wing);
      }
      group.position.set((this.random() - 0.5) * 4, 1.1 + this.random(), (this.random() - 0.5) * 4);
      this.root.add(group);
      this.pollinators.push({
        group, leftWing, rightWing, targetIndex: -1,
        state: 'approach', stateTime: this.random() * 2,
        phase: this.random() * TAU, speed: 0.55 + this.random() * 0.35,
        start: group.position.clone(), target: group.position.clone(),
      });
    }
  }

  getPollinatorCount() {
    return this.pollinators.length;
  }

  getFlowerTargetCount() {
    return this.targets.length;
  }

  setPlants(plants: GardenPlantPlacement[]) {
    this.targets = plants
      .filter((plant) => ['snowdrop', 'winter-heather', 'blue-aster', 'lavender', 'winter-rose', 'camellia', 'primrose', 'hebe'].includes(plant.species))
      .map((plant) => new THREE.Vector3(plant.position.x, plant.position.y + 0.3, plant.position.z));
    this.pollinators.forEach((pollinator, index) => {
      if (this.targets.length) this.chooseTarget(pollinator, index);
    });
    this.root.visible = this.targets.length > 0 && this.hour > 6 && this.hour < 19 && this.weather !== 'snow' && this.weather !== 'frost';
  }

  setEnvironment(weather: WeatherType, hour: number, wind = this.wind) {
    this.weather = weather;
    this.hour = ((hour % 24) + 24) % 24;
    this.wind = clamp(wind, 0, 1.5);
    const active = this.targets.length > 0 && this.hour > 6 && this.hour < 19 && weather !== 'snow' && weather !== 'frost';
    this.root.visible = active;
  }

  private chooseTarget(pollinator: Pollinator, offset = 0) {
    if (!this.targets.length) return;
    const index = (pollinator.targetIndex + 1 + offset) % this.targets.length;
    pollinator.targetIndex = index;
    pollinator.start.copy(pollinator.group.position);
    pollinator.target.copy(this.targets[index]);
    pollinator.target.y += 0.06 + this.random() * 0.08;
    pollinator.state = 'approach';
    pollinator.stateTime = 1.2 + this.random() * 1.2;
  }

  private spawnPollen(position: THREE.Vector3) {
    const count = this.lowPower ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.pollenGeometry, this.pollenMaterial);
      mesh.position.copy(position);
      this.root.add(mesh);
      this.pollen.push({
        mesh,
        velocity: new THREE.Vector3((this.random() - 0.5) * 0.15, 0.08 + this.random() * 0.1, (this.random() - 0.5) * 0.15),
        life: 0.8 + this.random() * 0.8,
        phase: this.random() * TAU,
      });
    }
  }

  setWind(value: number) {
    this.wind = clamp(value, 0, 1.5);
  }

  animate(delta: number) {
    if (this.disposed || !this.root.visible) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    this.pollinators.forEach((pollinator, index) => {
      pollinator.phase += dt * pollinator.speed;
      pollinator.stateTime -= dt;
      if (pollinator.state === 'approach') {
        const distance = pollinator.group.position.distanceTo(pollinator.target);
        pollinator.group.position.lerp(pollinator.target, 1 - Math.exp(-dt * 1.6));
        if (distance < 0.09 || pollinator.stateTime <= 0) {
          pollinator.state = 'hover';
          pollinator.stateTime = 1.1 + this.random() * 1.5;
          this.spawnPollen(pollinator.group.position);
        }
      } else if (pollinator.state === 'hover') {
        pollinator.group.position.y = pollinator.target.y + Math.sin(this.elapsed * 5 + pollinator.phase) * 0.025;
        pollinator.group.position.x = pollinator.target.x + Math.sin(this.elapsed * 1.3 + pollinator.phase) * 0.035;
        if (pollinator.stateTime <= 0) {
          pollinator.state = 'depart';
          pollinator.stateTime = 0.45;
          this.chooseTarget(pollinator, index);
        }
      }
      const wingBeat = Math.sin(this.elapsed * 34 + pollinator.phase) * 0.7;
      pollinator.leftWing.rotation.z = wingBeat;
      pollinator.rightWing.rotation.z = -wingBeat;
      pollinator.group.rotation.y = Math.atan2(
        pollinator.target.x - pollinator.group.position.x,
        pollinator.target.z - pollinator.group.position.z,
      );
      pollinator.group.position.x += Math.sin(this.elapsed * 1.7 + pollinator.phase) * dt * this.wind * 0.035;
    });
    for (let i = this.pollen.length - 1; i >= 0; i--) {
      const mote = this.pollen[i];
      mote.life -= dt;
      mote.mesh.position.addScaledVector(mote.velocity, dt);
      mote.mesh.position.y += Math.sin(this.elapsed * 4 + mote.phase) * dt * 0.02;
      (mote.mesh.material as THREE.MeshBasicMaterial).opacity = clamp(mote.life, 0, 1) * 0.75;
      if (mote.life <= 0) {
        mote.mesh.removeFromParent();
        this.pollen.splice(i, 1);
      }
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
    this.pollinators.length = 0;
    this.pollen.length = 0;
    this.targets.length = 0;
  }
}
