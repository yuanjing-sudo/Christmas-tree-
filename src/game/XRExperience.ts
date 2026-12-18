import * as THREE from 'three';
import * as xb from 'xrblocks';
import { GameSaveData } from '../types';
import { ProceduralTreeBuilder } from './ProceduralTreeBuilder';

class EvergreenXRScene extends xb.Script {
  private tree!: THREE.Group;
  private birds: THREE.Group[] = [];
  private wings: THREE.Group[] = [];
  private squirrels: THREE.Group[] = [];
  private snow!: THREE.Points;
  private bulbs: THREE.Mesh[] = [];
  private elapsed = 0;

  constructor(private save: GameSaveData) { super(); }

  init() {
    this.add(new THREE.HemisphereLight(0xdceeff, 0x344a3c, 2.1));
    const sun = new THREE.DirectionalLight(0xffe8c7, 2.2); sun.position.set(-3, 7, 4); this.add(sun);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(4.5, 48), new THREE.MeshStandardMaterial({ color: 0xe8f1f5, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.04; this.add(ground);
    this.tree = ProceduralTreeBuilder.generateTreeGroup(this.save.tree);
    this.tree.scale.setScalar(0.43); this.tree.position.set(0, 0, -2.8); this.add(this.tree);
    this.addNest(0.56, 1.08, -2.55); this.addNest(-0.58, 1.42, -2.9);
    this.addDecorations();
    for (let i = 0; i < Math.min(4, Math.max(2, this.save.wildlife.birdsCount)); i++) this.addBird(i);
    for (let i = 0; i < Math.min(2, Math.max(1, this.save.wildlife.squirrelsCount)); i++) this.addSquirrel(i);
    const positions = new Float32Array(900 * 3);
    for (let i = 0; i < positions.length; i += 3) { positions[i] = (Math.random() - 0.5) * 9; positions[i + 1] = Math.random() * 5; positions[i + 2] = -2.8 + (Math.random() - 0.5) * 9; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.025, transparent: true, opacity: 0.8 })); this.add(this.snow);
  }

  private addNest(x: number, y: number, z: number) {
    const nest = new THREE.Group(); nest.position.set(x, y, z);
    const material = new THREE.MeshStandardMaterial({ color: 0x79583a, roughness: 1 });
    for (let i = 0; i < 18; i++) { const a = i * 2.399; const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.26, 4), material); twig.position.set(Math.cos(a) * 0.13, Math.sin(i * 1.7) * 0.018, Math.sin(a) * 0.13); twig.rotation.set(Math.sin(a) * 0.35, a, Math.cos(a) * 0.35); nest.add(twig); }
    this.add(nest);
  }

  private addDecorations() {
    const colors = [0xc83c46, 0xf2c45b, 0x83b7d8, 0xf3e8d0, 0x58a16a];
    for (let i = 0; i < 38; i++) {
      const t = (i + 0.5) / 38, a = i * 2.399, r = (1.85 * (1 - t * 0.82)) * 0.43;
      const color = colors[i % colors.length];
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.25, emissive: color, emissiveIntensity: 0.2 }));
      bulb.position.set(Math.cos(a) * r, (0.7 + t * 5.1) * 0.43, -2.8 + Math.sin(a) * r); this.add(bulb); this.bulbs.push(bulb);
    }
  }

  private addBird(index: number) {
    const bird = new THREE.Group(), bodyMat = new THREE.MeshStandardMaterial({ color: index % 2 ? 0x6389a4 : 0xb96842, roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), bodyMat); body.scale.set(1, 0.8, 1.35); bird.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), bodyMat); head.position.set(0, 0.07, 0.1); bird.add(head);
    const wingGeo = new THREE.BoxGeometry(0.19, 0.025, 0.12);
    const left = new THREE.Group(), lm = new THREE.Mesh(wingGeo, new THREE.MeshStandardMaterial({ color: 0x303b46 })); lm.position.x = 0.09; left.add(lm); left.position.x = 0.02; bird.add(left);
    const right = new THREE.Group(), rm = new THREE.Mesh(wingGeo, new THREE.MeshStandardMaterial({ color: 0x303b46 })); rm.position.x = -0.09; right.add(rm); right.position.x = -0.02; bird.add(right);
    bird.position.set(Math.cos(index * 2.1) * 1.1, 1.25 + index * 0.18, -2.8 + Math.sin(index * 2.1) * 0.9);
    this.add(bird); this.birds.push(bird); this.wings.push(left, right);
  }

  private addSquirrel(index: number) {
    const squirrel = new THREE.Group(), fur = new THREE.MeshStandardMaterial({ color: 0x925b32, roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), fur); body.scale.set(0.8, 1.15, 1.25); body.position.y = 0.12; squirrel.add(body);
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.055, 6, 10), fur); tail.position.set(0, 0.29, -0.16); squirrel.add(tail);
    squirrel.position.set(index ? -0.8 : 0.85, 0.05, -2.2); this.add(squirrel); this.squirrels.push(squirrel);
  }

  update() {
    const delta = Math.min(xb.getDeltaTime(), 0.05); this.elapsed += delta;
    this.birds.forEach((bird, i) => { const a = this.elapsed * (0.42 + i * 0.035) + i * 2.1; bird.position.set(Math.cos(a) * 1.35, 1.3 + Math.sin(this.elapsed * 2 + i) * 0.24, -2.8 + Math.sin(a) * 1.25); bird.rotation.y = -a; });
    this.wings.forEach((wing, i) => { wing.rotation.z = Math.sin(this.elapsed * 17 + i) * 0.62; });
    this.squirrels.forEach((s, i) => { const a = this.elapsed * 0.22 + i * Math.PI; s.position.set(Math.cos(a) * 0.72, 0.08 + Math.max(0, Math.sin(this.elapsed * 0.5 + i)) * 0.5, -2.8 + Math.sin(a) * 0.72); s.rotation.y = -a; });
    this.bulbs.forEach((bulb, i) => { (bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.12 + (Math.sin(this.elapsed * 3 + i * 0.6) * 0.5 + 0.5) * 0.55; });
    const attr = this.snow.geometry.attributes.position as THREE.BufferAttribute, array = attr.array as Float32Array;
    for (let i = 1; i < array.length; i += 3) { array[i] -= delta * 0.6; if (array[i] < -0.2) array[i] = 4.8; }
    attr.needsUpdate = true; this.tree.rotation.y = Math.sin(this.elapsed * 0.2) * 0.025;
  }

  onSelectEnd() { this.tree.rotation.y += Math.PI / 12; }

  dispose() {
    this.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()); });
  }
}

let xrInitPromise: Promise<unknown> | null = null;
export function startXRExperience(save: GameSaveData): Promise<unknown> {
  if (xrInitPromise) return xrInitPromise;
  const options = new xb.Options(); options.enableVR(); options.targetFrameRate = 72;
  xb.add(new EvergreenXRScene(save));
  xrInitPromise = xb.init(options).catch((error) => { xrInitPromise = null; throw error; });
  return xrInitPromise;
}
