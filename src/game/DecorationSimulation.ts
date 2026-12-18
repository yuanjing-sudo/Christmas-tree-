import * as THREE from 'three';
import { OrnamentPlacement } from '../types';

export class DecorationSimulation {
  private scene: THREE.Scene;
  private decorationGroup: THREE.Group;
  private lightsGroup: THREE.Group;
  private lightBulbs: THREE.Mesh[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.decorationGroup = new THREE.Group();
    this.lightsGroup = new THREE.Group();
    this.scene.add(this.decorationGroup);
    this.scene.add(this.lightsGroup);
  }

  public updateOrnaments(ornaments: OrnamentPlacement[]) {
    // Clear existing
    while (this.decorationGroup.children.length > 0) {
      this.decorationGroup.remove(this.decorationGroup.children[0]);
    }

    ornaments.forEach((orn) => {
      const mesh = this.createOrnamentMesh(orn.type);
      mesh.position.set(orn.position.x, orn.position.y, orn.position.z);
      this.decorationGroup.add(mesh);
    });
  }

  private createOrnamentMesh(type: OrnamentPlacement['type']): THREE.Mesh {
    let color = 0xff0000;
    let geo: THREE.BufferGeometry = new THREE.SphereGeometry(0.12, 16, 16);

    if (type === 'red_bauble') {
      color = 0xdc2626;
      geo = new THREE.SphereGeometry(0.12, 16, 16);
    } else if (type === 'gold_bauble') {
      color = 0xf59e0b;
      geo = new THREE.SphereGeometry(0.12, 16, 16);
    } else if (type === 'silver_bauble' || type === 'snowflake') {
      color = 0xe2e8f0;
      geo = new THREE.OctahedronGeometry(0.12, 0);
    } else if (type === 'blue_bauble') {
      color = 0x3b82f6;
      geo = new THREE.SphereGeometry(0.12, 16, 16);
    } else if (type === 'bell') {
      color = 0xfacc15;
      geo = new THREE.ConeGeometry(0.12, 0.18, 8);
    } else if (type === 'star_topper') {
      color = 0xfde047;
      geo = new THREE.OctahedronGeometry(0.3, 0);
    }

    const mat = new THREE.MeshStandardMaterial({
      color: color,
      metalness: 0.8,
      roughness: 0.2,
      emissive: color,
      emissiveIntensity: type === 'star_topper' ? 0.6 : 0.1,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  }

  public updateLights(enabled: boolean, pattern: string) {
    while (this.lightsGroup.children.length > 0) {
      this.lightsGroup.remove(this.lightsGroup.children[0]);
    }
    this.lightBulbs = [];

    if (!enabled) return;

    // Generate spiral fairy lights around tree
    const count = 36;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const angle = t * Math.PI * 8; // 4 spirals
      const height = 1.0 + t * 4.5;
      const radius = (1.8 - t * 1.5) * 0.9;

      let bulbColor = 0xffea75; // warm white
      if (pattern === 'multicolor') {
        const colors = [0xff3333, 0x33ff33, 0x3366ff, 0xffff33, 0xff33ff];
        bulbColor = colors[i % colors.length];
      } else if (pattern === 'blue_silver') {
        bulbColor = i % 2 === 0 ? 0x66ccff : 0xffffff;
      }

      const bulbGeo = new THREE.SphereGeometry(0.05, 8, 8);
      const bulbMat = new THREE.MeshBasicMaterial({ color: bulbColor });
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);

      bulb.position.set(
        Math.cos(angle) * radius,
        height,
        Math.sin(angle) * radius
      );

      this.lightsGroup.add(bulb);
      this.lightBulbs.push(bulb);
    }
  }

  public animateLights() {
    if (this.lightBulbs.length === 0) return;
    const time = Date.now() * 0.005;
    this.lightBulbs.forEach((bulb, idx) => {
      const mat = bulb.material as THREE.MeshBasicMaterial;
      const intensity = Math.sin(time + idx * 0.5) * 0.5 + 0.5;
      mat.opacity = 0.4 + intensity * 0.6;
      mat.transparent = true;
    });
  }
}
