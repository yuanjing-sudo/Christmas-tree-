import * as THREE from 'three';
import { WeatherType } from '../types';

type Animated = { object: THREE.Object3D; phase: number; speed: number; base: THREE.Vector3 };

const mat = (color: number, emissive = 0) => new THREE.MeshStandardMaterial({
  color, roughness: 0.72, metalness: 0.08, emissive, emissiveIntensity: emissive ? 0.65 : 0,
});
const glow = (color: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 });
const sphere = (radius: number, material: THREE.Material) => new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), material);

/**
 * A lightweight collection of independent garden animation motifs.
 * Geometry and materials are shared where possible; all objects are disposed
 * when the 3D garden unmounts.
 */
export class GardenAnimationDirector {
  private scene: THREE.Scene;
  private elapsed = 0;
  private motionScale = 1;
  private qualityScale = 1;
  private weather: WeatherType = 'snow';
  private hour = 14;
  private animated: Animated[] = [];
  private butterflies: THREE.Group[] = [];
  private fireflies: THREE.Mesh[] = [];
  private pollen: THREE.Mesh[] = [];
  private leaves: THREE.Mesh[] = [];
  private petals: THREE.Mesh[] = [];
  private snowflakes: THREE.Group[] = [];
  private stars: THREE.Mesh[] = [];
  private clouds: THREE.Group[] = [];
  private flowers: THREE.Group[] = [];
  private grass: THREE.Mesh[] = [];
  private mushrooms: THREE.Group[] = [];
  private dew: THREE.Mesh[] = [];
  private gifts: THREE.Group[] = [];
  private candyCanes: THREE.Group[] = [];
  private frost: THREE.Mesh[] = [];
  private glints: THREE.Mesh[] = [];
  private ripples: THREE.Mesh[] = [];
  private ribbons: THREE.Line[] = [];
  private aurora: THREE.Line[] = [];
  private lantern!: THREE.Group;
  private shootingStar!: THREE.Line;
  private spiral: THREE.Mesh[] = [];
  private actionParticles: { mesh: THREE.Mesh; velocity: THREE.Vector3; age: number; life: number }[] = [];
  private burstGeometry = new THREE.SphereGeometry(0.045, 6, 5);
  private burstMaterials = [glow(0xffd36a), glow(0x9cf2bb), glow(0xff9fc6)];
  private shared: THREE.Material[] = [];
  private geometries: THREE.BufferGeometry[] = [];

  constructor(scene: THREE.Scene, lowPower = false) {
    this.scene = scene;
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.motionScale = (reducedMotion ? 0.35 : 1) * (lowPower ? 0.72 : 1);
    this.qualityScale = lowPower ? 0.58 : 1;
    this.buildButterflies();       // 1. butterfly wingbeats
    this.buildFireflies();         // 2. firefly orbit and glow
    this.buildPollen();            // 3. pollen motes
    this.buildLeaves();            // 4. windblown leaves
    this.buildPetals();            // 5. drifting petals
    this.buildSnowflakes();        // 6. tumbling snowflakes
    this.buildStars();             // 7. twinkling garden stars
    this.buildShootingStar();      // 8. shooting star
    this.buildAurora();            // 9. aurora ribbons
    this.buildClouds();            // 10. drifting clouds
    this.buildFlowers();           // 11. flower heads sway
    this.buildGrass();             // 12. grass blades ripple
    this.buildMushrooms();         // 13. bioluminescent mushrooms
    this.buildDew();               // 14. dew beads shimmer
    this.buildLantern();           // 15. hanging lantern sway
    this.buildGifts();             // 18. tiny gifts bob
    this.buildCandyCanes();        // 19. candy canes spin
    this.buildSpiral();            // 20. magical spiral motes
    this.buildFrost();             // 21. frost crystals pulse
    this.buildRipples();           // 22. water rings expand
    this.buildGlints();            // 23. branch glints
    this.buildWindRibbons();       // 24. wind ribbons
  }

  private count(n: number) { return Math.max(1, Math.round(n * this.qualityScale)); }

  private add<T extends THREE.Object3D>(object: T, phase = Math.random() * Math.PI * 2, speed = 1): T {
    this.scene.add(object);
    this.animated.push({ object, phase, speed, base: object.position.clone() });
    return object;
  }
  private remember(material: THREE.Material) { this.shared.push(material); return material; }
  private rememberGeo<T extends THREE.BufferGeometry>(geometry: T) { this.geometries.push(geometry); return geometry; }
  private randomAround(radius: number, yMin: number, yMax: number) {
    const angle = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius;
    return new THREE.Vector3(Math.cos(angle) * r, yMin + Math.random() * (yMax - yMin), Math.sin(angle) * r);
  }

  private buildButterflies() {
    const bodyMat = this.remember(mat(0x30263d));
    const wingMats = [0xf6a7c8, 0xffd27a, 0x8dc9f2].map((color) => this.remember(new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.02, side: THREE.DoubleSide })));
    const spotMat = this.remember(new THREE.MeshBasicMaterial({ color: 0xfff0d9, side: THREE.DoubleSide }));
    for (let i = 0; i < this.count(3); i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.13, 3, 6), bodyMat);
      body.rotation.x = Math.PI / 2; g.add(body);
      const head = sphere(0.045, bodyMat); head.position.z = 0.105; g.add(head);
      for (const side of [-1, 1]) {
        for (const upper of [true, false]) {
          const shape = new THREE.Shape();
          if (upper) {
            shape.moveTo(0, 0); shape.bezierCurveTo(0.02, 0.2, 0.2, 0.23, 0.23, 0.08);
            shape.bezierCurveTo(0.25, -0.02, 0.1, -0.07, 0, 0);
          } else {
            shape.moveTo(0, 0); shape.bezierCurveTo(0.1, -0.02, 0.18, -0.17, 0.09, -0.22);
            shape.bezierCurveTo(0.01, -0.25, -0.04, -0.1, 0, 0);
          }
          const wing = new THREE.Mesh(new THREE.ShapeGeometry(shape, 10), wingMats[i % wingMats.length]);
          wing.position.set(side * 0.025, upper ? 0.035 : -0.015, 0.015);
          wing.scale.x = side; wing.userData.side = side; wing.userData.upper = upper; g.add(wing);
          const spot = sphere(0.022, spotMat);
          spot.position.set(side * (upper ? 0.13 : 0.075), upper ? 0.09 : -0.105, 0.03);
          spot.scale.set(1, 1.25, 0.25); g.add(spot);
        }
        const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.13, 5), bodyMat);
        antenna.position.set(side * 0.025, 0.12, 0.12); antenna.rotation.z = side * -0.3; g.add(antenna);
      }
      g.position.copy(this.randomAround(3.4, 1.0, 4.8));
      g.userData.perchIndex = i % 7; g.userData.perched = false; g.userData.flightPhase = Math.random() * Math.PI * 2;
      this.butterflies.push(this.add(g, i * 2.1, 0.8 + Math.random() * 0.5));
    }
  }
  private buildFireflies() {
    const material = this.remember(glow(0xc8ff75));
    for (let i = 0; i < this.count(18); i++) {
      const m = sphere(0.045 + Math.random() * 0.025, material);
      m.position.copy(this.randomAround(3.4, 0.5, 3.8));
      this.fireflies.push(this.add(m, i * 0.7, 0.7 + Math.random() * 1.3));
    }
  }

  private buildPollen() {
    const material = this.remember(glow(0xffe8a1));
    for (let i = 0; i < this.count(26); i++) {
      const m = sphere(0.018 + Math.random() * 0.018, material);
      m.position.copy(this.randomAround(4.4, 0.5, 6.8));
      this.pollen.push(this.add(m, i * 0.37, 0.35 + Math.random() * 0.45));
    }
  }

  private buildLeaves() {
    const material = this.remember(mat(0x568b43));
    for (let i = 0; i < this.count(14); i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.075), material);
      m.position.copy(this.randomAround(5, 0.6, 5.8));
      this.leaves.push(this.add(m, i * 0.8, 0.4 + Math.random() * 0.8));
    }
  }

  private buildPetals() {
    const material = this.remember(mat(0xffc5d7));
    for (let i = 0; i < this.count(12); i++) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.07, 6), material);
      m.position.copy(this.randomAround(4.5, 0.8, 4.8));
      this.petals.push(this.add(m, i * 0.9, 0.3 + Math.random() * 0.6));
    }
  }

  private buildSnowflakes() {
    const material = this.remember(glow(0xe6f6ff));
    for (let i = 0; i < this.count(20); i++) {
      const g = new THREE.Group();
      for (let a = 0; a < 3; a++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.22, 0.018), material);
        bar.rotation.z = a * Math.PI / 3; g.add(bar);
      }
      g.position.copy(this.randomAround(6, 0.8, 6.5));
      this.snowflakes.push(this.add(g, i * 0.45, 0.6 + Math.random()));
    }
  }

  private buildStars() {
    const material = this.remember(glow(0xfff0bd));
    for (let i = 0; i < this.count(22); i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.045 + Math.random() * 0.045), material);
      m.position.copy(this.randomAround(7, 4.5, 9));
      this.stars.push(this.add(m, i * 0.51, 0.6 + Math.random()));
    }
  }

  private buildShootingStar() {
    const geometry = this.rememberGeo(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(-1.1, 0.45, 0)]));
    this.shootingStar = new THREE.Line(geometry, this.remember(glow(0xfff1bf)));
    this.shootingStar.position.set(4, 8, -4); this.shootingStar.visible = false;
    this.scene.add(this.shootingStar);
  }

  private buildAurora() {
    for (let i = 0; i < this.count(3); i++) {
      const points: THREE.Vector3[] = [];
      for (let j = 0; j <= 32; j++) points.push(new THREE.Vector3(-13 + j * 0.8, 8 + Math.sin(j * 0.3 + i) * 0.65, -12 - i * 1.4));
      const line = new THREE.Line(this.rememberGeo(new THREE.BufferGeometry().setFromPoints(points)), this.remember(glow([0x57e6bb, 0x8b9cff, 0x6cc7ed][i])));
      line.visible = false; this.aurora.push(this.add(line, i, 0.2));
    }
  }

  private buildClouds() {
    const material = this.remember(new THREE.MeshStandardMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0.32, roughness: 1, depthWrite: false }));
    for (let i = 0; i < this.count(4); i++) {
      const g = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const puff = sphere(0.55 + Math.random() * 0.35, material);
        puff.position.set((j - 1.5) * 0.55, Math.random() * 0.25, Math.random() * 0.3); g.add(puff);
      }
      g.position.set(-11 + i * 7, 8 + Math.random() * 2, -8 - i);
      this.clouds.push(this.add(g, i * 1.2, 0.08 + Math.random() * 0.06));
    }
  }

  private buildFlowers() {
    const stemMat = this.remember(mat(0x397c3b)), petalMat = this.remember(mat(0xffc7d6)), centerMat = this.remember(mat(0xffd35a));
    for (let i = 0; i < this.count(7); i++) {
      const g = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.42, 5), stemMat); stem.position.y = 0.21; g.add(stem);
      for (let p = 0; p < 5; p++) {
        const petal = sphere(0.09, petalMat); const a = p * Math.PI * 2 / 5;
        petal.position.set(Math.cos(a) * 0.1, 0.43, Math.sin(a) * 0.1); petal.scale.set(1, 0.65, 0.75); g.add(petal);
      }
      const center = sphere(0.065, centerMat); center.position.y = 0.45; g.add(center);
      const a = i * Math.PI * 2 / 7; g.position.set(Math.cos(a) * 3.1, 0.35, Math.sin(a) * 3.1);
      this.flowers.push(this.add(g, i * 0.7, 0.7));
    }
  }

  private buildGrass() {
    const material = this.remember(mat(0x477a3c));
    for (let i = 0; i < this.count(20); i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.5 + Math.random() * 0.35, 4), material);
      blade.position.copy(this.randomAround(3.6, 0.45, 0.55));
      blade.userData.baseX = blade.position.x; blade.userData.baseZ = blade.position.z;
      this.grass.push(this.add(blade, i * 0.4, 0.7 + Math.random() * 0.5));
    }
  }

  private buildMushrooms() {
    const stemMat = this.remember(mat(0xf2e7d1)), capMat = this.remember(mat(0xc65b4a, 0x35110a));
    for (let i = 0; i < this.count(5); i++) {
      const g = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.24, 7), stemMat); stem.position.y = 0.12; g.add(stem);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 9, 6), capMat); cap.scale.y = 0.5; cap.position.y = 0.25; g.add(cap);
      const a = i * Math.PI * 2 / 5; g.position.set(Math.cos(a) * 2.55, 0.36, Math.sin(a) * 2.55);
      this.mushrooms.push(this.add(g, i, 0.8));
    }
  }

  private buildDew() {
    const material = this.remember(glow(0xb9ecff));
    for (let i = 0; i < this.count(14); i++) {
      const m = sphere(0.035, material); m.position.copy(this.randomAround(3.4, 0.45, 1.4));
      this.dew.push(this.add(m, i * 0.5, 0.9));
    }
  }

  private buildLantern() {
    const postGroup = new THREE.Group();
    const lamp = new THREE.Group();
    const gold = this.remember(mat(0xd9a84f, 0x7a4b12));
    const glass = this.remember(new THREE.MeshBasicMaterial({ color: 0xffd78a, transparent: true, opacity: 0.55 }));
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.38, 8), glass);
    lamp.add(body);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.06, 8), gold);
    top.position.y = 0.22;
    lamp.add(top);
    const base = top.clone();
    base.position.y = -0.22;
    lamp.add(base);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 12), gold);
    loop.position.y = 0.34;
    lamp.add(loop);

    // The post and hook are stationary; only the lantern body gently sways.
    const postMat = this.remember(mat(0x4a3829));
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 1.22, 7), postMat);
    post.position.set(-0.28, 0.61, 0);
    postGroup.add(post);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 6), postMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(-0.14, 1.18, 0);
    postGroup.add(arm);
    lamp.position.set(0, 1.34, 0);
    postGroup.add(lamp);
    postGroup.position.set(3.8, 0.38, 1.5);
    this.lantern = lamp;
    this.add(postGroup, 0, 0.8);
  }
  private buildGifts() {
    const colors = [0xb83242, 0x2f8c68, 0xd3a53b];
    for (let i = 0; i < this.count(3); i++) {
      const g = new THREE.Group(), boxMat = this.remember(mat(colors[i])), ribbonMat = this.remember(mat(0xffe4a5));
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.25, 0.28), boxMat); g.add(box);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.29), ribbonMat); g.add(band);
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 5, 10), ribbonMat); bow.position.y = 0.16; g.add(bow);
      g.position.set(-2.1 + i * 2.1, 0.55, 2.6); this.gifts.push(this.add(g, i, 0.9));
    }
  }

  private buildCandyCanes() {
    const white = this.remember(mat(0xffffff)), red = this.remember(mat(0xd83c4a));
    for (let i = 0; i < this.count(4); i++) {
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.55, 8), white); g.add(shaft);
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.055, 7, 12, Math.PI), red); hook.position.y = 0.27; hook.rotation.z = Math.PI; g.add(hook);
      const a = i * Math.PI / 2; g.position.set(Math.cos(a) * 3.5, 1.1 + i * 0.35, Math.sin(a) * 3.5);
      this.candyCanes.push(this.add(g, i, 0.55));
    }
  }

  private buildSpiral() {
    const material = this.remember(glow(0x8cebd0));
    for (let i = 0; i < this.count(18); i++) {
      const m = sphere(0.026, material); m.userData.index = i;
      this.spiral.push(this.add(m, i * 0.32, 0.7));
    }
  }

  private buildFrost() {
    const material = this.remember(glow(0xc8e9ff));
    for (let i = 0; i < this.count(12); i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), material);
      m.position.copy(this.randomAround(4, 0.6, 5.5)); this.frost.push(this.add(m, i * 0.6, 0.5));
    }
  }

  private buildRipples() {
    const material = this.remember(new THREE.MeshBasicMaterial({ color: 0x8bdcff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    for (let i = 0; i < this.count(3); i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.16, 32), material);
      m.rotation.x = -Math.PI / 2; m.position.set(-0.5 + i * 0.5, 0.38, 0.4);
      this.ripples.push(this.add(m, i * 1.4, 0.7));
    }
  }

  private buildGlints() {
    const material = this.remember(glow(0xfff1a6));
    for (let i = 0; i < this.count(18); i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.045), material);
      m.position.copy(this.randomAround(1.9, 1.2, 6.4)); this.glints.push(this.add(m, i * 0.8, 0.8));
    }
  }

  private buildWindRibbons() {
    for (let i = 0; i < this.count(4); i++) {
      const points: THREE.Vector3[] = [];
      for (let j = 0; j < 18; j++) points.push(new THREE.Vector3(-4 + j * 0.5, 1.5 + i * 0.75 + Math.sin(j * 0.55 + i) * 0.15, -2.5 - i * 0.3));
      const line = new THREE.Line(this.rememberGeo(new THREE.BufferGeometry().setFromPoints(points)), this.remember(glow(0xb8e7e9)));
      line.visible = false; this.ribbons.push(this.add(line, i, 0.4));
    }
  }

  private burst(target: THREE.Vector3, materialIndex: number, count: number, spread: number) {
    const material = this.burstMaterials[materialIndex];
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.burstGeometry, material);
      mesh.position.copy(target).add(new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * 0.45, (Math.random() - 0.5) * spread));
      const velocity = new THREE.Vector3((Math.random() - 0.5) * 1.7, 0.8 + Math.random() * 1.8, (Math.random() - 0.5) * 1.7);
      this.scene.add(mesh);
      this.actionParticles.push({ mesh, velocity, age: 0, life: 0.8 + Math.random() * 0.7 });
    }
  }

  public playFertilize(target: THREE.Vector3) { this.burst(target, 0, 24, 0.75); }
  public playPestTreatment(target: THREE.Vector3) { this.burst(target, 1, 28, 1.1); }
  public playDecoration(target: THREE.Vector3) { this.burst(target, 2, 14, 0.35); }

  public setEnvironment(weather: WeatherType, hour: number) {
    this.weather = weather; this.hour = hour;
    const night = hour < 6 || hour > 19;
    this.fireflies.forEach((o) => { o.visible = night; });
    this.stars.forEach((o) => { o.visible = night; });
    this.shootingStar.visible = night;
    this.aurora.forEach((o) => { o.visible = night && (weather === 'frost' || weather === 'snow'); });
    this.snowflakes.forEach((o) => { o.visible = weather === 'snow' || weather === 'frost'; });
    this.frost.forEach((o) => { o.visible = weather === 'frost'; });
    this.butterflies.forEach((o) => { o.visible = !night && weather !== 'frost'; });
    this.pollen.forEach((o) => { o.visible = weather === 'sunny'; });
    this.petals.forEach((o) => { o.visible = weather === 'sunny'; });
    this.ribbons.forEach((o) => { o.visible = weather === 'windy'; });
  }

  public animate(delta: number) {
    delta *= this.motionScale;
    this.elapsed += delta;
    const t = this.elapsed;
    for (let i = this.actionParticles.length - 1; i >= 0; i--) {
      const p = this.actionParticles[i]; p.age += delta;
      // Real ballistic motion: gravity, air drag and a soft collision with the garden floor.
      p.velocity.y -= 9.81 * delta;
      p.velocity.x *= Math.pow(0.985, delta * 60);
      p.velocity.z *= Math.pow(0.985, delta * 60);
      p.mesh.position.addScaledVector(p.velocity, delta);
      const floorY = Math.hypot(p.mesh.position.x, p.mesh.position.z) < 2.45 ? 0.39 : 0.055;
      if (p.mesh.position.y < floorY) {
        p.mesh.position.y = floorY;
        if (p.velocity.y < -0.7) p.velocity.y *= -0.24;
        else p.velocity.y = 0;
        p.velocity.x *= 0.72;
        p.velocity.z *= 0.72;
      }
      p.mesh.scale.setScalar(Math.max(0, 1 - p.age / p.life));
      if (p.age >= p.life) { this.scene.remove(p.mesh); this.actionParticles.splice(i, 1); }
    }
    this.butterflies.forEach((g, i) => {
      const cycle = (t * 0.075 + i * 0.31) % 1;
      const a = (g.userData.perchIndex as number) * Math.PI * 2 / 7;
      const perch = new THREE.Vector3(Math.cos(a) * 3.05, 0.92, Math.sin(a) * 3.05);
      const resting = cycle > 0.58 && cycle < 0.82;
      if (resting) {
        g.position.lerp(perch, Math.min(1, delta * 2.2));
        g.userData.perched = true;
      } else {
        const flight = new THREE.Vector3(
          Math.sin(t * 0.55 + i * 2) * 2.5,
          1.7 + Math.sin(t * 1.4 + i) * 0.5,
          Math.cos(t * 0.48 + i * 2) * 2.5
        );
        if (g.userData.perched) g.position.y += delta * 1.1;
        g.position.lerp(flight, Math.min(1, delta * 1.3));
        g.userData.perched = false;
      }
      g.rotation.y = Math.atan2(Math.cos(t * 0.48 + i * 2), Math.cos(t * 0.55 + i * 2));
      g.rotation.z = g.userData.perched ? 0 : Math.sin(t * 0.9 + i) * 0.16;
      g.position.y += Math.sin(t * 5 + (g.userData.flightPhase as number)) * delta * (g.userData.perched ? 0.008 : 0.045);
      g.children.forEach((wing) => {
        if (wing.userData.side) {
          const flap = g.userData.perched ? 0.08 : 0.72;
          wing.rotation.y = (wing.userData.side as number) * Math.sin(t * (g.userData.perched ? 2 : 13) + i) * flap;
        }
      });
    });
    this.fireflies.forEach((m, i) => {
      const a = t * 0.35 + i * 0.8;
      m.position.set(Math.cos(a) * (1.8 + (i % 4) * 0.28), 1.0 + (i % 5) * 0.48 + Math.sin(t * 2 + i) * 0.22, Math.sin(a) * (1.8 + (i % 4) * 0.28));
      (m.material as THREE.MeshBasicMaterial).opacity = 0.35 + (Math.sin(t * 3 + i) + 1) * 0.3;
    });
    this.pollen.forEach((m, i) => { m.position.y += delta * (0.12 + (i % 4) * 0.035); m.position.x += Math.sin(t * 0.5 + i) * delta * 0.08; if (m.position.y > 7) m.position.y = 0.5; });
    this.leaves.forEach((m, i) => {
      // Leaves drift sideways but still fall under gravity and settle before being carried back up.
      m.userData.vy = (m.userData.vy ?? -0.18) - 3.2 * delta;
      m.position.x += delta * (0.3 + Math.sin(t + i) * 0.2);
      m.position.y += m.userData.vy * delta;
      m.rotation.z += delta * (0.8 + i * 0.03);
      const floorY = Math.hypot(m.position.x, m.position.z) < 2.45 ? 0.4 : 0.06;
      if (m.position.y < floorY) { m.position.y = 5.5 + (i % 4) * 0.35; m.position.x = -4.5 + (i % 5) * 1.7; m.userData.vy = -0.12; }
      if (m.position.x > 5) m.position.x = -5;
    });
    this.petals.forEach((m, i) => { m.position.x += Math.sin(t * 0.6 + i) * delta * 0.22; m.position.y += Math.sin(t * 1.3 + i) * delta * 0.1; m.rotation.z += delta * 0.7; });
    this.snowflakes.forEach((g, i) => {
      // Snow accelerates as it falls, with wind drift and a floor reset.
      g.userData.fallSpeed = Math.min(2.2, (g.userData.fallSpeed ?? 0.25) + 0.32 * delta);
      g.position.y -= g.userData.fallSpeed * delta;
      g.position.x += Math.sin(t + i) * delta * 0.18;
      g.rotation.y += delta * (0.5 + i * 0.02);
      if (g.position.y < 0.42) { g.position.y = 6.5 + (i % 5) * 0.3; g.position.x = (Math.random() - 0.5) * 8; g.userData.fallSpeed = 0.2; }
    });
    this.stars.forEach((m, i) => { const pulse = 0.5 + (Math.sin(t * 2 + i) + 1) * 0.25; m.scale.setScalar(pulse); (m.material as THREE.MeshBasicMaterial).opacity = pulse; });
    const starPhase = t % 13;
    this.shootingStar.position.set(5 - starPhase * 1.8, 8 - starPhase * 0.55, -4);
    this.shootingStar.visible = (this.hour < 6 || this.hour > 19) && starPhase < 2.2;
    this.aurora.forEach((line, i) => { line.position.y = Math.sin(t * 0.4 + i) * 0.22; line.rotation.z = Math.sin(t * 0.18 + i) * 0.025; });
    this.clouds.forEach((g, i) => { g.position.x += delta * (0.12 + i * 0.025); if (g.position.x > 13) g.position.x = -13; g.position.y += Math.sin(t * 0.2 + i) * delta * 0.05; });
    this.flowers.forEach((g, i) => { g.rotation.z = Math.sin(t * 1.5 + i) * 0.12; g.rotation.x = Math.cos(t * 1.1 + i) * 0.06; });
    this.grass.forEach((m, i) => { m.rotation.z = Math.sin(t * 2.2 + i) * 0.16; m.rotation.x = Math.cos(t * 1.8 + i) * 0.08; });
    this.mushrooms.forEach((g, i) => { const pulse = 0.96 + Math.sin(t * 2 + i) * 0.07; g.scale.setScalar(pulse); });
    this.dew.forEach((m, i) => { m.scale.setScalar(0.75 + (Math.sin(t * 3 + i) + 1) * 0.35); });
    this.lantern.rotation.z = Math.sin(t * 1.3) * 0.14; this.lantern.rotation.x = Math.cos(t * 0.9) * 0.08;
    this.gifts.forEach((g, i) => { g.position.y = 0.48 + Math.sin(t * 1.8 + i) * 0.08; g.rotation.y = Math.sin(t * 0.7 + i) * 0.12; });
    this.candyCanes.forEach((g, i) => { g.rotation.y += delta * (0.25 + i * 0.06); g.position.y = 1.1 + i * 0.35 + Math.sin(t * 1.3 + i) * 0.08; });
    this.spiral.forEach((m, i) => { const a = t * 0.55 + i * 0.35; m.position.set(Math.cos(a) * (0.65 + i * 0.045), 0.55 + i * 0.31, Math.sin(a) * (0.65 + i * 0.045)); });
    this.frost.forEach((m, i) => { m.rotation.x += delta * 0.3; m.rotation.y += delta * 0.5; m.scale.setScalar(0.75 + Math.sin(t * 2 + i) * 0.2); });
    this.ripples.forEach((m, i) => { const p = (t * 0.35 + i * 0.33) % 1; m.scale.setScalar(0.3 + p * 2.2); (m.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.45; });
    this.glints.forEach((m, i) => { m.position.y += Math.sin(t * 2 + i) * delta * 0.08; m.rotation.y += delta * 0.7; m.scale.setScalar(0.6 + (Math.sin(t * 2.4 + i) + 1) * 0.35); });
    this.ribbons.forEach((line, i) => { line.position.x = Math.sin(t * 0.7 + i) * 0.5; line.rotation.y = Math.sin(t * 0.5 + i) * 0.12; });
  }

  public dispose() {
    const objects = [
      ...this.butterflies, ...this.fireflies, ...this.pollen, ...this.leaves, ...this.petals,
      ...this.snowflakes, ...this.stars, this.shootingStar, ...this.aurora, ...this.clouds,
      ...this.flowers, ...this.grass, ...this.mushrooms, ...this.dew, this.lantern,
      ...this.gifts, ...this.candyCanes, ...this.spiral,
      ...this.frost, ...this.ripples, ...this.glints, ...this.ribbons, ...this.actionParticles.map((p) => p.mesh),
    ];
    objects.forEach((o) => this.scene.remove(o));
    this.geometries.forEach((g) => g.dispose());
    this.shared.forEach((m) => m.dispose());
    this.burstGeometry.dispose();
    this.burstMaterials.forEach((m) => m.dispose());
  }
}
