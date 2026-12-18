import * as THREE from 'three';
import { WildlifeData } from '../types';

type Bird = { group: THREE.Group; left: THREE.Group; right: THREE.Group; phase: number; orbit: number; perch: THREE.Vector3 };
type Nest = { group: THREE.Group; twigs: number; timer: number };
type Squirrel = { group: THREE.Group; tail: THREE.Mesh; timer: number; phase: number; angle: number; stash: THREE.Group };

export class WildlifeSimulation {
  private root = new THREE.Group();
  private birds: Bird[] = [];
  private nests: Nest[] = [];
  private squirrels: Squirrel[] = [];
  private elapsed = 0;
  private twigMat = new THREE.MeshStandardMaterial({ color: 0x79583a, roughness: 1 });
  private nutMat = new THREE.MeshStandardMaterial({ color: 0x9b632c, roughness: 0.9 });

  constructor(scene: THREE.Scene, data: WildlifeData) {
    scene.add(this.root);
    for (let i = 0; i < Math.max(1, Math.min(4, data.nestsCount || 1)); i++) this.addNest(i);
    for (let i = 0; i < Math.max(1, Math.min(5, data.birdsCount)); i++) this.addBird(i);
    for (let i = 0; i < Math.max(1, Math.min(3, data.squirrelsCount)); i++) this.addSquirrel(i);
  }

  private addBird(index: number) {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: index % 2 ? 0x6389a4 : 0xb96842, roughness: 0.85 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x303b46 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), bodyMat);
    body.scale.set(1, 0.8, 1.35); body.position.y = 0.1; group.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), bodyMat);
    head.position.set(0, 0.19, 0.14); group.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 5), new THREE.MeshStandardMaterial({ color: 0xe6a52e }));
    beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.17, 0.25); group.add(beak);
    const wingGeo = new THREE.BoxGeometry(0.28, 0.035, 0.16);
    const left = new THREE.Group(); const lm = new THREE.Mesh(wingGeo, darkMat); lm.position.x = 0.13; left.add(lm); left.position.set(0.04, 0.13, 0); group.add(left);
    const right = new THREE.Group(); const rm = new THREE.Mesh(wingGeo, darkMat); rm.position.x = -0.13; right.add(rm); right.position.set(-0.04, 0.13, 0); group.add(right);
    const angle = index * Math.PI + 0.4;
    const perch = new THREE.Vector3(Math.cos(angle) * 1.15, 2.4 + index * 0.55, Math.sin(angle) * 1.15);
    group.position.copy(perch); this.root.add(group);
    this.birds.push({ group, left, right, phase: 3 + index * 2, orbit: angle, perch });
  }

  private addNest(index: number) {
    const group = new THREE.Group();
    group.position.set(index % 2 ? -0.82 : 0.82, 2.7 + index * 0.4, index % 2 ? 0.2 : -0.15);
    this.root.add(group); this.nests.push({ group, twigs: 0, timer: 0.2 });
  }

  private addTwig(nest: Nest, index: number) {
    const angle = index * 2.399;
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.32, 4), this.twigMat);
    twig.position.set(Math.cos(angle) * (0.14 + (index % 4) * 0.012), 0.02, Math.sin(angle) * (0.14 + (index % 4) * 0.012));
    twig.rotation.set(Math.sin(angle) * 0.35, angle, Math.cos(angle) * 0.35);
    twig.castShadow = true; nest.group.add(twig);
  }

  private addSquirrel(index: number) {
    const group = new THREE.Group();
    const fur = new THREE.MeshStandardMaterial({ color: 0x8b542e, roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), fur);
    body.scale.set(0.8, 1.15, 1.3); body.position.y = 0.18; group.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), fur);
    head.position.set(0, 0.36, 0.15); group.add(head);
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.075, 6, 10, Math.PI * 1.65), fur);
    tail.position.set(0, 0.38, -0.22); tail.rotation.x = -0.7; group.add(tail);
    const stash = new THREE.Group(); stash.position.set(2.1, 0.37, 1.2); this.root.add(stash);
    group.position.set(2.1, 0.37, 1.2); this.root.add(group);
    this.squirrels.push({ group, tail, timer: 4 + index, phase: 0, angle: index * 2.1, stash });
  }

  update(delta: number, data: WildlifeData) {
    const dt = Math.min(Math.max(delta, 0), 0.05); this.elapsed += dt;
    this.birds.forEach((bird, i) => {
      bird.phase -= dt; if (bird.phase <= 0) bird.phase = 5 + i * 1.4;
      const flying = Math.floor((this.elapsed + i * 2) / 8) % 2 === 1;
      const flap = flying ? Math.sin(this.elapsed * 18 + i) * 0.72 : Math.sin(this.elapsed * 3 + i) * 0.08;
      bird.left.rotation.z = -flap; bird.right.rotation.z = flap;
      if (flying) {
        bird.orbit += dt * (0.6 + i * 0.06); const r = 1.65 + Math.sin(this.elapsed * 0.4 + i) * 0.2;
        bird.group.position.lerp(new THREE.Vector3(Math.cos(bird.orbit) * r, 2.8 + Math.sin(this.elapsed * 2 + i) * 0.5, Math.sin(bird.orbit) * r), Math.min(1, dt * 2));
        bird.group.rotation.y = bird.orbit + Math.PI / 2;
      } else bird.group.position.lerp(bird.perch, Math.min(1, dt * 2));
    });
    this.nests.forEach((nest) => { nest.timer -= dt; if (nest.timer <= 0 && nest.twigs < 28) { this.addTwig(nest, nest.twigs++); nest.timer = 0.8; } });
    this.squirrels.forEach((s, i) => {
      s.timer -= dt;
      if (s.timer <= 0) { s.phase = (s.phase + 1) % 3; s.timer = s.phase === 0 ? 5 : s.phase === 1 ? 4 : 2.5; }
      if (s.phase === 0) { s.angle += dt * 0.45; const r = 1.8 + Math.sin(this.elapsed * 0.7 + i) * 0.3; s.group.position.set(Math.cos(s.angle) * r, 0.37, Math.sin(s.angle) * r); }
      else if (s.phase === 1) {
        const p = THREE.MathUtils.clamp(1 - s.timer / 4, 0, 1);
        const a = s.angle + p * Math.PI * 1.4;
        // A proper jump arc: launch, rise, then fall back to the ground under gravity.
        const jumpHeight = Math.sin(Math.PI * p) * 1.55;
        const radius = 0.48 - p * 0.22;
        s.group.position.set(Math.cos(a) * radius, 0.37 + jumpHeight, Math.sin(a) * radius);
        const landingSquash = p > 0.88 ? 1 - Math.sin(((p - 0.88) / 0.12) * Math.PI) * 0.12 : 1;
        s.group.scale.set(1, landingSquash, 1);
      }
      else {
        s.group.position.set(1.2 + i * 0.3, 0.37, 1.05);
        if (s.stash.children.length < 12 && Math.floor(this.elapsed * 2) % 3 === 0) {
          const nut = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), this.nutMat);
          nut.position.set((Math.random() - 0.5) * 0.28, s.stash.children.length * 0.025, (Math.random() - 0.5) * 0.24); s.stash.add(nut);
        }
      }
      if (s.phase !== 1) s.group.scale.set(1, 1, 1);
      s.tail.rotation.x = -0.7 + Math.sin(this.elapsed * 4 + i) * 0.18;
    });
    this.root.scale.setScalar(data.ecosystemHealth < 20 ? 0.98 : 1);
  }

  dispose() {
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()); });
    this.root.removeFromParent(); this.twigMat.dispose(); this.nutMat.dispose();
  }
}
