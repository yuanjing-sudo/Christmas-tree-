import * as THREE from 'three';

type FallingLeaf = { mesh: THREE.Mesh; velocity: THREE.Vector3; spin: THREE.Vector3; age: number };
type WaterDrop = { mesh: THREE.Mesh; start: THREE.Vector3; end: THREE.Vector3; offset: THREE.Vector3; delay: number; age: number };

export class TreeCareEffects {
  private scene: THREE.Scene;
  private waterDrops: WaterDrop[] = [];
  private leaves: FallingLeaf[] = [];
  private scissors: THREE.Group[] = [];
  private scissorTimers: number[] = [];
  private wateringCans: THREE.Group[] = [];
  private wateringTimers: number[] = [];
  private wetPatch: THREE.Mesh;
  private wetness = 0;
  private waterGeometry = new THREE.SphereGeometry(0.045, 7, 6);
  private waterMaterial = new THREE.MeshBasicMaterial({ color: 0x77d9ff, transparent: true, opacity: 0.9 });
  private leafGeometry = new THREE.SphereGeometry(0.075, 5, 4);
  private leafMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x1d6b36, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x2e8741, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x477d38, roughness: 0.9 }),
  ];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    const wetMaterial = new THREE.MeshStandardMaterial({
      color: 0x172d18, roughness: 1, transparent: true, opacity: 0,
      depthWrite: false,
    });
    this.wetPatch = new THREE.Mesh(new THREE.CircleGeometry(1.95, 48), wetMaterial);
    this.wetPatch.rotation.x = -Math.PI / 2;
    this.wetPatch.position.set(0, 0.355, 0);
    this.wetPatch.scale.set(1, 0.72, 1);
    this.scene.add(this.wetPatch);
  }

  public water(target: THREE.Vector3) {
    const start = new THREE.Vector3(-3.1, 3.15, 2.1);
    const end = new THREE.Vector3(
      THREE.MathUtils.clamp(target.x, -1.55, 1.55),
      THREE.MathUtils.clamp(target.y, 0.45, 6.8),
      THREE.MathUtils.clamp(target.z, -1.55, 1.55),
    );
    const can = new THREE.Group();
    const canMaterial = new THREE.MeshStandardMaterial({ color: 0x2f9e83, metalness: 0.28, roughness: 0.42 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xd5a64a, metalness: 0.62, roughness: 0.3 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 9), canMaterial);
    body.scale.set(1.15, 0.82, 0.82); can.add(body);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 16, Math.PI * 1.6), brass);
    handle.position.set(0, 0.2, -0.02); can.add(handle);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.1, 0.72, 8), canMaterial);
    spout.rotation.x = Math.PI / 2; spout.position.set(0.04, 0.02, 0.48); can.add(spout);
    const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.07, 0.1, 10), brass);
    rose.rotation.x = Math.PI / 2; rose.position.set(0.04, 0.02, 0.86); can.add(rose);
    can.position.copy(start); can.lookAt(end); can.scale.setScalar(0.82);
    this.scene.add(can); this.wateringCans.push(can); this.wateringTimers.push(0);
    can.updateMatrixWorld(true);
    const streamStart = new THREE.Vector3(0.04, 0.02, 0.9).applyMatrix4(can.matrixWorld);

    for (let i = 0; i < 34; i++) {
      const mesh = new THREE.Mesh(this.waterGeometry, this.waterMaterial);
      mesh.scale.setScalar(0.55 + Math.random() * 0.8);
      this.scene.add(mesh);
      this.waterDrops.push({
        mesh, start: streamStart.clone(), end: end.clone(),
        offset: new THREE.Vector3((Math.random() - 0.5) * 0.32, (Math.random() - 0.5) * 0.22, (Math.random() - 0.5) * 0.32),
        delay: Math.random() * 0.22, age: 0,
      });
    }
    this.wetness = 1;
    (this.wetPatch.material as THREE.MeshStandardMaterial).opacity = 0.58;
  }

  public shear(target: THREE.Vector3) {
    const group = new THREE.Group();
    group.position.copy(target);
    group.position.y = Math.max(0.9, group.position.y);
    group.scale.setScalar(0.82);
    // Two oversized steel blades and two warm wooden handle loops.
    const steel = new THREE.MeshStandardMaterial({ color: 0xc8d5df, metalness: 0.82, roughness: 0.24 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xb97835, metalness: 0.35, roughness: 0.5 });
    const pivot = new THREE.Group();
    group.add(pivot);
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.rotation.z = side * 0.28;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.55, 0.055), steel);
      blade.position.y = 0.92;
      arm.add(blade);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 4), steel);
      tip.position.set(0, 1.82, 0);
      tip.rotation.z = Math.PI;
      arm.add(tip);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.075, 8, 18), gold);
      handle.position.y = -0.22;
      arm.add(handle);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.48, 8), gold);
      grip.position.y = 0.12;
      arm.add(grip);
      pivot.add(arm);
    }
    group.rotation.x = -0.18;
    group.rotation.y = Math.random() * Math.PI;
    this.scene.add(group);
    this.scissors.push(group);
    this.scissorTimers.push(0);

    for (let i = 0; i < 22; i++) {
      const leaf = new THREE.Mesh(this.leafGeometry, this.leafMaterials[Math.floor(Math.random() * this.leafMaterials.length)]);
      leaf.scale.set(0.55 + Math.random() * 0.6, 0.3, 0.85 + Math.random() * 0.7);
      leaf.position.set(
        target.x + (Math.random() - 0.5) * 1.45,
        target.y + Math.random() * 0.9,
        target.z + (Math.random() - 0.5) * 1.45,
      );
      this.scene.add(leaf);
      this.leaves.push({
        mesh: leaf,
        velocity: new THREE.Vector3((Math.random() - 0.5) * 1.8, 1.2 + Math.random() * 1.5, (Math.random() - 0.5) * 1.8),
        spin: new THREE.Vector3(Math.random() * 5, Math.random() * 5, Math.random() * 5),
        age: 0,
      });
    }
  }

  public animate(delta: number) {
    for (let i = this.waterDrops.length - 1; i >= 0; i--) {
      const drop = this.waterDrops[i];
      drop.age += delta;
      const t = THREE.MathUtils.clamp((drop.age - drop.delay) / 0.78, 0, 1);
      drop.mesh.position.copy(drop.start).lerp(drop.end, t);
      drop.mesh.position.y += Math.sin(t * Math.PI) * 1.05 + drop.offset.y;
      drop.mesh.position.add(drop.offset.clone().multiplyScalar(t));
      if (t >= 1) {
        this.scene.remove(drop.mesh);
        this.waterDrops.splice(i, 1);
      }
    }

    if (this.wetness > 0) {
      this.wetness = Math.max(0, this.wetness - delta * 0.035);
      (this.wetPatch.material as THREE.MeshStandardMaterial).opacity = this.wetness * 0.58;
      this.wetPatch.scale.set(1 + (1 - this.wetness) * 0.08, 0.72 + (1 - this.wetness) * 0.08, 1);
    }

    for (let i = this.wateringCans.length - 1; i >= 0; i--) {
      const can = this.wateringCans[i];
      const timer = this.wateringTimers[i] + delta;
      this.wateringTimers[i] = timer;
      can.rotation.z = -0.12 - Math.min(timer, 0.5) * 0.42;
      can.position.y = 3.15 + Math.sin(timer * 5) * 0.025;
      can.scale.setScalar(0.82 * Math.max(0, 1 - Math.max(0, timer - 1.15) / 0.35));
      if (timer > 1.5) {
        this.scene.remove(can);
        can.traverse((o) => {
          const mesh = o as THREE.Mesh;
          mesh.geometry?.dispose();
          if (mesh.material && !Array.isArray(mesh.material)) mesh.material.dispose();
        });
        this.wateringCans.splice(i, 1);
        this.wateringTimers.splice(i, 1);
      }
    }

    for (let i = this.scissors.length - 1; i >= 0; i--) {
      const group = this.scissors[i];
      const timer = this.scissorTimers[i] + delta;
      this.scissorTimers[i] = timer;
      group.rotation.z = Math.sin(timer * 18) * 0.16;
      group.scale.setScalar(0.82 * Math.max(0, 1 - Math.max(0, timer - 1.7) / 0.35));
      if (timer > 2.05) {
        this.scene.remove(group);
        group.traverse((o) => {
          const mesh = o as THREE.Mesh;
          mesh.geometry?.dispose();
          if (mesh.material && !Array.isArray(mesh.material)) mesh.material.dispose();
        });
        this.scissors.splice(i, 1);
        this.scissorTimers.splice(i, 1);
      }
    }

    for (let i = this.leaves.length - 1; i >= 0; i--) {
      const leaf = this.leaves[i];
      leaf.age += delta;
      leaf.velocity.y -= delta * 2.8;
      leaf.mesh.position.addScaledVector(leaf.velocity, delta);
      leaf.mesh.rotation.x += leaf.spin.x * delta;
      leaf.mesh.rotation.y += leaf.spin.y * delta;
      leaf.mesh.rotation.z += leaf.spin.z * delta;
      leaf.velocity.x *= 0.995;
      leaf.velocity.z *= 0.995;
      if (leaf.age > 3.2 || leaf.mesh.position.y < 0.42) {
        this.scene.remove(leaf.mesh);
        this.leaves.splice(i, 1);
      }
    }
  }

  public dispose() {
    for (const drop of this.waterDrops) this.scene.remove(drop.mesh);
    for (const leaf of this.leaves) this.scene.remove(leaf.mesh);
    for (const group of this.scissors) this.scene.remove(group);
    for (const can of this.wateringCans) this.scene.remove(can);
    this.scene.remove(this.wetPatch);
    this.waterGeometry.dispose();
    this.waterMaterial.dispose();
    this.leafGeometry.dispose();
    this.leafMaterials.forEach((material) => material.dispose());
    this.wetPatch.geometry.dispose();
    (this.wetPatch.material as THREE.Material).dispose();
  }
}
