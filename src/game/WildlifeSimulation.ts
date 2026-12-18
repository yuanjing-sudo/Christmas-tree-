import * as THREE from 'three';
import { WildlifeData } from '../types';

export class WildlifeSimulation {
  private scene: THREE.Scene;
  private wildlifeGroup: THREE.Group;
  private birds: THREE.Group[] = [];
  private squirrels: THREE.Group[] = [];
  private nests: THREE.Group[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.wildlifeGroup = new THREE.Group();
    this.scene.add(this.wildlifeGroup);

    this.spawnInitialWildlife();
  }

  private spawnInitialWildlife() {
    // Spawn 2 birds perching on branches
    for (let i = 0; i < 2; i++) {
      const bird = this.createBirdMesh();
      const angle = (i * Math.PI) + Math.random();
      const radius = 1.2 + Math.random() * 0.5;
      const height = 2.5 + i * 1.5;
      bird.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
      this.birds.push(bird);
      this.wildlifeGroup.add(bird);
    }

    // Spawn 1 squirrel on ground/lower branch
    const squirrel = this.createSquirrelMesh();
    squirrel.position.set(2, 0.2, 1.5);
    this.squirrels.push(squirrel);
    this.wildlifeGroup.add(squirrel);
  }

  private createBirdMesh(): THREE.Group {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xcc5500, roughness: 0.7 }); // Robin orange/brown
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xffaa00, roughness: 0.5 });

    // Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.2, 0.35), bodyMat);
    body.position.set(0, 0.1, 0);
    body.castShadow = true;
    group.add(body);

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), bodyMat);
    head.position.set(0, 0.25, 0.15);
    head.castShadow = true;
    group.add(head);

    // Beak
    const beak = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.12), beakMat);
    beak.position.set(0, 0.23, 0.28);
    group.add(beak);

    // Wings
    const wingGeo = new THREE.BoxGeometry(0.35, 0.05, 0.2);
    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.position.set(0.2, 0.12, 0);
    group.add(leftWing);

    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.set(-0.2, 0.12, 0);
    group.add(rightWing);

    group.scale.set(0.9, 0.9, 0.9);
    return group;
  }

  private createSquirrelMesh(): THREE.Group {
    const group = new THREE.Group();
    const furMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.9 });
    const lightFurMat = new THREE.MeshStandardMaterial({ color: 0xd2b48c, roughness: 0.9 });

    // Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.5), furMat);
    body.position.set(0, 0.2, 0);
    body.castShadow = true;
    group.add(body);

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.25), furMat);
    head.position.set(0, 0.35, 0.3);
    head.castShadow = true;
    group.add(head);

    // Bushy Tail
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.5, 0.3), lightFurMat);
    tail.position.set(0, 0.5, -0.3);
    tail.rotation.x = -0.3;
    tail.castShadow = true;
    group.add(tail);

    group.scale.set(0.9, 0.9, 0.9);
    return group;
  }

  public update(_delta: number, _wildlifeData: WildlifeData) {
    // Gentle idle animations for wildlife
    const time = Date.now() * 0.003;
    this.birds.forEach((bird, idx) => {
      bird.position.y += Math.sin(time + idx) * 0.001;
    });

    this.squirrels.forEach((squirrel, idx) => {
      squirrel.rotation.y = Math.sin(time * 0.5 + idx) * 0.2;
    });
  }
}
