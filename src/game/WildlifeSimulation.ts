import * as THREE from 'three';
import { WildlifeData } from '../types';

type Bird = { group: THREE.Group; left: THREE.Group; right: THREE.Group; phase: number; orbit: number; perch: THREE.Vector3 };
type Nest = { group: THREE.Group; twigs: number; timer: number };
type Squirrel = { group: THREE.Group; tail: THREE.Group; head: THREE.Group; ears: THREE.Group[]; paws: THREE.Group[]; timer: number; phase: number; angle: number; idleOffset: number };

export class WildlifeSimulation {
  private root = new THREE.Group();
  private birds: Bird[] = [];
  private nests: Nest[] = [];
  private squirrels: Squirrel[] = [];
  private elapsed = 0;
  private twigMat = new THREE.MeshStandardMaterial({ color: 0x79583a, roughness: 1 });

  constructor(scene: THREE.Scene, data: WildlifeData) {
    scene.add(this.root);
    for (let i = 0; i < Math.max(1, Math.min(4, data.nestsCount || 1)); i++) this.addNest(i);
    for (let i = 0; i < Math.max(1, Math.min(5, data.birdsCount)); i++) this.addBird(i);
    for (let i = 0; i < Math.max(1, Math.min(3, data.squirrelsCount)); i++) this.addSquirrel(i);
  }

  private addBird(index: number) {
    const group = new THREE.Group();
    group.name = 'songbird-' + index;
    const plumage = new THREE.MeshStandardMaterial({ color: index % 2 ? 0x668da7 : 0xb8754b, roughness: 0.88 });
    const wingPlumage = new THREE.MeshStandardMaterial({ color: index % 2 ? 0x45677e : 0x8e5438, roughness: 0.9 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xe8d9bf, roughness: 0.96 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xd99a38, roughness: 0.68 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x171b20, roughness: 0.16 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x8b633e, roughness: 0.9 });
    const sphere = (parent: THREE.Object3D, material: THREE.Material, scale: [number, number, number], position: [number, number, number]) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), material);
      mesh.scale.set(...scale);
      mesh.position.set(...position);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };

    // A compact passerine silhouette: rounded breast, tapered back and a clear tail.
    sphere(group, plumage, [0.12, 0.105, 0.205], [0, 0.105, -0.005]);
    sphere(group, bellyMat, [0.087, 0.072, 0.125], [0, 0.075, 0.085]);
    const throat = sphere(group, bellyMat, [0.062, 0.065, 0.06], [0, 0.145, 0.145]);
    throat.rotation.x = -0.18;

    const head = sphere(group, plumage, [0.086, 0.083, 0.09], [0, 0.205, 0.145]);
    // Small dark eyes with catchlights make the head readable from both sides.
    for (const side of [-1, 1]) {
      sphere(group, eyeMat, [0.012, 0.014, 0.009], [side * 0.066, 0.22, 0.207]);
      sphere(group, glintMat, [0.004, 0.004, 0.003], [side * 0.069, 0.226, 0.213]);
    }

    // Short tapered beak points along the bird's forward (+Z) axis.
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.085, 7), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.19, 0.252);
    beak.castShadow = true;
    group.add(beak);

    // Three narrow tail feathers fan backward instead of leaving a blunt duck-like body.
    for (let feather = -1; feather <= 1; feather++) {
      const tail = sphere(group, wingPlumage, [0.025, 0.022, 0.12], [feather * 0.035, 0.12 + Math.abs(feather) * 0.008, -0.245]);
      tail.rotation.y = feather * 0.2;
      tail.rotation.x = -0.12;
    }

    // Pivoted wings carry layered feather shapes and flap independently.
    const makeWing = (side: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.085, 0.155, 0.005);
      const cover = sphere(pivot, wingPlumage, [0.105, 0.027, 0.145], [side * 0.07, 0, -0.01]);
      cover.rotation.y = side * -0.16;
      for (let feather = 0; feather < 3; feather++) {
        const plume = sphere(pivot, plumage, [0.027, 0.018, 0.095], [side * (0.11 + feather * 0.027), -0.004, -0.055 - feather * 0.055]);
        plume.rotation.y = side * (0.2 + feather * 0.12);
      }
      group.add(pivot);
      return pivot;
    };
    const left = makeWing(-1);
    const right = makeWing(1);

    // Thin feet and toes are visible when the bird settles on a branch.
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.075, 5), legMat);
      leg.position.set(side * 0.045, 0.018, 0.035);
      group.add(leg);
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.045, 4), legMat);
      toe.rotation.x = Math.PI / 2;
      toe.position.set(side * 0.045, -0.017, 0.065);
      group.add(toe);
    }

    const angle = index * Math.PI + 0.4;
    const perch = new THREE.Vector3(Math.cos(angle) * 1.15, 2.4 + index * 0.55, Math.sin(angle) * 1.15);
    group.position.copy(perch);
    group.rotation.y = Math.atan2(-perch.x, -perch.z);
    this.root.add(group);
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
    // Warm, layered squirrel coat: chestnut guard fur, russet highlights and a
    // soft cream underside. Smooth high-resolution forms avoid the old lumpy look.
    const fur = new THREE.MeshStandardMaterial({ color: index % 2 ? 0x9b6038 : 0xa9673b, roughness: 0.94 });
    const furLight = new THREE.MeshStandardMaterial({ color: 0xc98550, roughness: 0.92 });
    const cream = new THREE.MeshStandardMaterial({ color: 0xf1dfc5, roughness: 1 });
    const innerEar = new THREE.MeshStandardMaterial({ color: 0xd58c83, roughness: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x211a17, roughness: 0.22 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x56352e, roughness: 0.45 });
    const glint = new THREE.MeshBasicMaterial({ color: 0xffffff });
    // Each squirrel receives a deterministic coat pattern and its own texture
    // instances: warm gradient underfur, fine guard-hair strokes and subtle mottling.
    const coatTexture = makeFurTexture(index, 0x9b6038, 0xd99a62);
    const highlightTexture = makeFurTexture(index + 17, 0xc98550, 0xf0bd86);
    const creamTexture = makeFurTexture(index + 31, 0xe8d5b8, 0xfff2dc);
    fur.map = coatTexture; fur.color.set(0xffffff); fur.needsUpdate = true;
    furLight.map = highlightTexture; furLight.color.set(0xffffff); furLight.needsUpdate = true;
    cream.map = creamTexture; cream.color.set(0xffffff); cream.needsUpdate = true;
    const sphere = (mat: THREE.Material, scale: [number, number, number], pos: [number, number, number], parent: THREE.Group) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
      mesh.scale.set(...scale); mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
    };

    // Compact seated body with a clearly readable cream bib.
    sphere(fur, [0.205, 0.285, 0.19], [0, 0.29, -0.015], group);
    sphere(cream, [0.145, 0.205, 0.035], [0, 0.29, 0.148], group);
    // Small haunches and feet.
    for (const side of [-1, 1]) {
      sphere(furLight, [0.105, 0.125, 0.12], [side * 0.145, 0.13, -0.015], group);
      const foot = new THREE.Group(); foot.position.set(side * 0.13, 0.055, 0.105); group.add(foot);
      sphere(cream, [0.065, 0.045, 0.105], [0, 0, 0.025], foot);
      for (let toe = -1; toe <= 1; toe++) sphere(cream, [0.018, 0.025, 0.045], [toe * 0.027, -0.002, 0.105], foot);
    }

    // Head sits forward and slightly oversized for a sweet, alert expression.
    const head = new THREE.Group(); head.position.set(0, 0.53, 0.105); group.add(head);
    sphere(fur, [0.205, 0.19, 0.19], [0, 0, 0], head);
    // Cream cheeks and muzzle pads, with a tiny triangular nose.
    sphere(cream, [0.105, 0.075, 0.075], [-0.065, -0.075, 0.145], head);
    sphere(cream, [0.105, 0.075, 0.075], [0.065, -0.075, 0.145], head);
    sphere(cream, [0.075, 0.055, 0.045], [0, -0.12, 0.19], head);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), noseMat);
    nose.scale.set(1.15, 0.78, 0.8); nose.position.set(0, -0.045, 0.226); head.add(nose);
    // Large glossy eyes with tiny catchlights.
    for (const side of [-1, 1]) {
      sphere(dark, [0.027, 0.038, 0.018], [side * 0.105, 0.035, 0.168], head);
      sphere(glint, [0.009, 0.012, 0.006], [side * 0.112, 0.049, 0.184], head);
    }
    // Rounded ears with inset pink inner surfaces.
    const ears: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const ear = new THREE.Group(); ear.position.set(side * 0.135, 0.145, -0.005); ear.rotation.z = side * -0.18; head.add(ear);
      sphere(furLight, [0.072, 0.105, 0.045], [0, 0.045, 0], ear);
      sphere(innerEar, [0.042, 0.068, 0.012], [0, 0.048, 0.039], ear);
      ears.push(ear);
    }
    // Forepaws held neatly against the chest.
    const paws: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const paw = new THREE.Group(); paw.position.set(side * 0.105, 0.32, 0.17); group.add(paw);
      sphere(furLight, [0.052, 0.105, 0.055], [0, 0, 0], paw);
      sphere(cream, [0.042, 0.052, 0.027], [0, -0.075, 0.025], paw);
      paws.push(paw);
    }

    // A large plush plume, built as a smooth tapered curved tube rather than
    // a torus or overlapping blobs. The tip curls gently forward.
    const tail = new THREE.Group(); tail.position.set(0, 0.32, -0.16); group.add(tail);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.02, 0.18, -0.035),
      new THREE.Vector3(-0.015, 0.39, -0.055),
      new THREE.Vector3(0.055, 0.56, -0.025),
      new THREE.Vector3(0.16, 0.58, 0.015),
      new THREE.Vector3(0.205, 0.48, 0.045),
    ]);
    const tailGeo = new THREE.TubeGeometry(curve, 40, 0.112, 16, false);
    // Vertex-coloured tail: darker roots, copper midtones and sunlit tips.
    const tailPositions = tailGeo.getAttribute('position');
    const tailColors = new Float32Array(tailPositions.count * 3);
    const tailColorA = new THREE.Color(0x754329), tailColorB = new THREE.Color(0xb66e40), tailColorC = new THREE.Color(0xe1a36b);
    const tailY = Array.from({ length: tailPositions.count }, (_, v) => tailPositions.getY(v));
    const minTailY = Math.min(...tailY), maxTailY = Math.max(...tailY);
    for (let v = 0; v < tailPositions.count; v++) {
      const t = (tailY[v] - minTailY) / Math.max(0.001, maxTailY - minTailY);
      const shade = t < 0.58 ? tailColorA.clone().lerp(tailColorB, t / 0.58) : tailColorB.clone().lerp(tailColorC, (t - 0.58) / 0.42);
      tailColors[v * 3] = shade.r; tailColors[v * 3 + 1] = shade.g; tailColors[v * 3 + 2] = shade.b;
    }
    tailGeo.setAttribute('color', new THREE.BufferAttribute(tailColors, 3));
    const tailMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.92 });
    const tailMesh = new THREE.Mesh(tailGeo, tailMaterial); tailMesh.castShadow = true; tailMesh.receiveShadow = true; tail.add(tailMesh);
    // Fine curved guard hairs follow the plume silhouette and catch the light.
    const tailHairMat = new THREE.MeshStandardMaterial({ color: 0xe6b17e, roughness: 1, transparent: true, opacity: 0.76 });
    for (let strand = 0; strand < 9; strand++) {
      const u = strand / 8;
      const hairCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.07 + u * 0.025, 0.08, 0.012),
        new THREE.Vector3(-0.075 + u * 0.035, 0.27, 0.02),
        new THREE.Vector3(-0.025 + u * 0.055, 0.46, 0.028),
        new THREE.Vector3(0.08 + u * 0.045, 0.57, 0.04),
      ]);
      const hair = new THREE.Mesh(new THREE.TubeGeometry(hairCurve, 16, 0.0035, 4, false), tailHairMat);
      tail.add(hair);
    }
    // Soft lighter edging follows the outer curve like natural tail fur.
    const edgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.055, 0.12, 0.012),
      new THREE.Vector3(-0.09, 0.31, 0.005),
      new THREE.Vector3(-0.07, 0.49, 0.012),
      new THREE.Vector3(0.02, 0.63, 0.035),
      new THREE.Vector3(0.13, 0.62, 0.055),
    ]);
    const edge = new THREE.Mesh(new THREE.TubeGeometry(edgeCurve, 24, 0.027, 8, false), furLight);
    edge.castShadow = true; tail.add(edge);

    // Individual facial markings and sculpted cheek tufts break up the smooth toy-like silhouette.
    const browMat = new THREE.MeshStandardMaterial({ color: 0x75472f, roughness: 0.95 });
    for (const side of [-1, 1]) {
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.045, 3, 5), browMat);
      brow.position.set(side * 0.105, 0.087, 0.165); brow.rotation.z = side * -0.42; head.add(brow);
      for (let tuft = 0; tuft < 3; tuft++) {
        const tuftCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * (0.13 + tuft * 0.012), -0.085 - tuft * 0.014, 0.12),
          new THREE.Vector3(side * (0.18 + tuft * 0.018), -0.11 - tuft * 0.012, 0.13),
          new THREE.Vector3(side * (0.205 + tuft * 0.016), -0.14 - tuft * 0.012, 0.11),
        ]);
        head.add(new THREE.Mesh(new THREE.TubeGeometry(tuftCurve, 8, 0.008 - tuft * 0.001, 5, false), furLight));
      }
      // Tiny ear-fur tips make the ear outline less geometric.
      const ear = ears[side === -1 ? 0 : 1];
      const earTip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.085, 6), furLight);
      earTip.position.set(0, 0.12, 0); earTip.rotation.z = side * -0.16; ear.add(earTip);
    }
    // A subtle darker dorsal stripe fades into the shoulder coat.
    sphere(furLight, [0.045, 0.16, 0.055], [0, 0.37, -0.145], group).rotation.x = -0.2;

    // Fine whiskers, subtle and short so the face stays clean at game scale.
    const whiskerMat = new THREE.LineBasicMaterial({ color: 0xd8c7ad, transparent: true, opacity: 0.72 });
    for (const side of [-1, 1]) for (let w = 0; w < 2; w++) {
      const points = [new THREE.Vector3(side * 0.075, -0.085 - w * 0.025, 0.18), new THREE.Vector3(side * 0.19, -0.07 - w * 0.045, 0.19)];
      head.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), whiskerMat));
    }

    group.position.set(2.1, 0.37, 1.2); this.root.add(group);
    this.squirrels.push({ group, tail, head, ears, paws, timer: 4 + index, phase: 0, angle: index * 2.1, idleOffset: index * 1.7 });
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
        bird.group.rotation.y = -bird.orbit;
      } else {
        bird.group.position.lerp(bird.perch, Math.min(1, dt * 2));
        bird.group.rotation.y = Math.atan2(-bird.perch.x, -bird.perch.z);
      }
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
        // Squirrels forage and pause; seeds remain attached to mature branches, never littering the soil.
      }
      if (s.phase !== 1) s.group.scale.set(1, 1, 1);
      const breathe = Math.sin(this.elapsed * 2.4 + s.idleOffset);
      s.group.position.y += breathe * 0.008;
      s.head.rotation.y = Math.sin(this.elapsed * 0.75 + s.idleOffset) * 0.09;
      s.head.rotation.x = Math.sin(this.elapsed * 1.15 + s.idleOffset) * 0.035;
      s.tail.rotation.x = Math.sin(this.elapsed * 2.1 + s.idleOffset) * 0.09;
      s.tail.rotation.z = Math.sin(this.elapsed * 1.6 + s.idleOffset) * 0.12;
      s.ears[0].rotation.z = -0.18 + Math.sin(this.elapsed * 1.3 + s.idleOffset) * 0.035;
      s.ears[1].rotation.z = 0.18 + Math.sin(this.elapsed * 1.3 + s.idleOffset + 0.4) * 0.035;
      s.paws.forEach((paw, p) => { paw.rotation.x = Math.sin(this.elapsed * 1.8 + s.idleOffset + p) * 0.045; });
    });
    this.root.scale.setScalar(data.ecosystemHealth < 20 ? 0.98 : 1);
  }

  dispose() {
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()); });
    this.root.removeFromParent(); this.twigMat.dispose();
  }
}

function makeFurTexture(seed: number, baseHex: number, highlightHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);
  const base = new THREE.Color(baseHex), light = new THREE.Color(highlightHex);
  const gradient = ctx.createLinearGradient(0, 0, 256, 256);
  gradient.addColorStop(0, '#' + light.getHexString());
  gradient.addColorStop(0.42, '#' + base.clone().lerp(light, 0.28).getHexString());
  gradient.addColorStop(1, '#' + base.clone().multiplyScalar(0.72).getHexString());
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 256, 256);
  // Fine directional strokes mimic short layered guard hairs, not a noisy speckle.
  let state = (seed + 1) * 2654435761;
  const random = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
  for (let i = 0; i < 1500; i++) {
    const x = random() * 256, y = random() * 256, length = 3 + random() * 13;
    ctx.strokeStyle = random() > 0.52 ? 'rgba(255,224,185,0.12)' : 'rgba(65,35,20,0.10)';
    ctx.lineWidth = 0.35 + random() * 0.7;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (random() - 0.5) * 3, y + length * 0.5, x + (random() - 0.5) * 5, y + length); ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.4, 1.4);
  texture.anisotropy = 4;
  return texture;
}
