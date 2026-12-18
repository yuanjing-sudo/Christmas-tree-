import * as THREE from 'three';
import { OrnamentPlacement, TreeData } from '../types';

export class DecorationSimulation {
  private decorationGroup = new THREE.Group();
  private lightsGroup = new THREE.Group();
  private lightBulbs: THREE.Mesh[] = [];
  private ornamentGroups: THREE.Group[] = [];
  private readonly anchor: THREE.Object3D;
  private treeHeight = 0.2;
  private stageIndex = 0;
  private canopyRadius = 0.42;
  private lightsEnabled = false;
  private lightPattern = 'warm';

  constructor(scene: THREE.Scene, treeAnchor?: THREE.Object3D) {
    this.anchor = treeAnchor ?? scene; this.anchor.add(this.decorationGroup, this.lightsGroup);
  }

  setTreeShape(tree: TreeData) {
    const nextStage = Math.max(0, Math.min(30, tree.stageIndex ?? (tree.stage === 'mature_tree' ? 24 : tree.stage === 'young_tree' ? 14 : tree.stage === 'seedling' ? 5 : tree.stage === 'germination' ? 1 : 0)));
    const nextHeight = Math.max(0.2, tree.height || 0.2);
    const changed = nextStage !== this.stageIndex || Math.abs(nextHeight - this.treeHeight) > 0.015;
    this.stageIndex = nextStage;
    this.treeHeight = nextHeight;
    const progress = Math.max(0, (nextStage - 2) / 28);
    this.canopyRadius = nextStage < 2 ? 0.08 : 0.42 + progress * 1.9;
    if (changed && this.lightsEnabled) this.updateLights(true, this.lightPattern);
  }

  private fitToCanopy(orn: OrnamentPlacement) {
    const position = new THREE.Vector3(orn.position.x, orn.position.y, orn.position.z);
    if (orn.type === 'present') return position;
    if (orn.type === 'star_topper') return new THREE.Vector3(0, this.treeHeight + 0.08, 0);
    const y = THREE.MathUtils.clamp(position.y, Math.min(0.34, this.treeHeight * 0.3), Math.max(0.38, this.treeHeight - 0.18));
    const t = THREE.MathUtils.clamp((y - 0.32) / Math.max(0.25, this.treeHeight - 0.42), 0, 1);
    const silhouette = this.canopyRadius * (1 - t * 0.84) + 0.17 + Math.max(0, (this.stageIndex - 2) / 28) * 0.17;
    const angle = Math.atan2(position.z, position.x);
    const currentRadius = Math.hypot(position.x, position.z);
    const targetRadius = Math.min(silhouette + 0.13, Math.max(currentRadius, silhouette - 0.025) + 0.105);
    position.set(Math.cos(angle) * targetRadius, y, Math.sin(angle) * targetRadius);
    return position;
  }

  updateOrnaments(ornaments: OrnamentPlacement[]) {
    this.clear(this.decorationGroup);
    this.ornamentGroups = [];
    ornaments.forEach((orn) => {
      const group = this.makeOrnament(orn.type);
      const fittedPosition = this.fitToCanopy(orn);
      group.position.copy(fittedPosition);
      group.rotation.y = Math.atan2(fittedPosition.x, fittedPosition.z);
      group.userData.branchId = orn.branchId; group.userData.ornamentId = orn.id; group.userData.type = orn.type;
      this.decorationGroup.add(group);
      this.ornamentGroups.push(group);
    });
  }

  private makeOrnament(type: OrnamentPlacement['type']) {
    const group = new THREE.Group();
    const palette: Record<string, number> = { red_bauble: 0xdc2626, gold_bauble: 0xf59e0b, silver_bauble: 0xe2e8f0, blue_bauble: 0x3b82f6, bell: 0xfacc15, candy_cane: 0xf8fafc, snowflake: 0x93c5fd, present: 0x16a34a, star_topper: 0xfde047 };
    const color = palette[type] ?? 0xdc2626;
    const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.24, emissive: color, emissiveIntensity: type === 'star_topper' ? 0.5 : 0.06 });
    const add = (geo: THREE.BufferGeometry, y = 0, material = mat) => { const mesh = new THREE.Mesh(geo, material); mesh.position.y = y; mesh.castShadow = true; group.add(mesh); return mesh; };
    if (type === 'present') { add(new THREE.BoxGeometry(0.22, 0.18, 0.2)); add(new THREE.BoxGeometry(0.035, 0.2, 0.205), 0, new THREE.MeshStandardMaterial({ color: 0xfde68a })); }
    else if (type === 'candy_cane') {
      const path = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.13, 0), new THREE.Vector3(0, 0.08, 0), new THREE.Vector3(0.02, 0.17, 0), new THREE.Vector3(0.08, 0.19, 0), new THREE.Vector3(0.13, 0.15, 0)]);
      add(new THREE.TubeGeometry(path, 18, 0.035, 7, false)); add(new THREE.TubeGeometry(path, 18, 0.012, 5, false), 0, new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
    } else if (type === 'snowflake') { for (let i = 0; i < 6; i++) { const arm = add(new THREE.BoxGeometry(0.025, 0.3, 0.025)); arm.rotation.z = i * Math.PI / 3; } }
    else if (type === 'bell') { add(new THREE.ConeGeometry(0.12, 0.19, 9)); add(new THREE.SphereGeometry(0.03, 7, 6), -0.12, new THREE.MeshStandardMaterial({ color: 0x5b4631 })); }
    else if (type === 'star_topper') {
      add(new THREE.CylinderGeometry(0.025, 0.035, 0.16, 7), -0.16, new THREE.MeshStandardMaterial({ color: 0x9b7a32, metalness: 0.62, roughness: 0.34 }));
      add(new THREE.OctahedronGeometry(0.22, 0));
    }
    else { add(new THREE.SphereGeometry(0.115, 12, 10)); add(new THREE.CylinderGeometry(0.035, 0.035, 0.045, 8), 0.13, new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.8 })); }
    return group;
  }

  updateLights(enabled: boolean, pattern: string) {
    this.lightsEnabled = enabled;
    this.lightPattern = pattern;
    this.clear(this.lightsGroup); this.lightBulbs = []; if (!enabled) return;
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < 64; i++) {
      const t = i / 63;
      const angle = t * Math.PI * 10;
      const baseY = Math.min(0.38, this.treeHeight * 0.16);
      const topY = Math.max(baseY + 0.045, this.treeHeight - 0.06);
      const radius = Math.max(0.045, (this.canopyRadius * (1 - t * 0.88) + 0.045) * 0.86);
      points.push(new THREE.Vector3(Math.cos(angle) * radius, baseY + t * (topY - baseY), Math.sin(angle) * radius));
      let color = 0xffe9a6;
      if (pattern === 'multicolor' || pattern === 'rainbow') color = [0xff5656, 0x64df87, 0x5ba6ff, 0xffdf69, 0xd58cff][i % 5];
      else if (pattern === 'blue_silver') color = i % 2 ? 0x8bd5ff : 0xf1f5f9;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 7, 6), new THREE.MeshBasicMaterial({ color, transparent: true }));
      bulb.position.copy(points[i]); this.lightsGroup.add(bulb); this.lightBulbs.push(bulb);
    }
    this.lightsGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 180, 0.012, 5, false), new THREE.MeshStandardMaterial({ color: 0x25352c, roughness: 0.85 })));
  }

  animate() {
    const time = performance.now() * 0.001;
    this.lightBulbs.forEach((bulb, i) => {
      (bulb.material as THREE.MeshBasicMaterial).opacity = 0.35 + (Math.sin(time * 3 + i * 0.58) * 0.5 + 0.5) * 0.65;
    });
    this.ornamentGroups.forEach((ornament, i) => {
      ornament.rotation.z = Math.sin(time * 1.25 + i * 1.7) * 0.055;
      ornament.rotation.x = Math.cos(time * 0.9 + i) * 0.035;
      if (ornament.userData.branchId && ornament.children.length) {
        const isTopper = ornament.userData.type === 'star_topper';
        if (isTopper) {
          const pulse = 1 + Math.sin(time * 2.6) * 0.07;
          ornament.scale.setScalar(pulse);
        }
      }
    });
  }

  private clear(group: THREE.Group) {
    while (group.children.length) { const child = group.children[0]; child.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()); }); group.remove(child); }
  }
  dispose() { this.ornamentGroups = []; this.clear(this.decorationGroup); this.clear(this.lightsGroup); this.decorationGroup.removeFromParent(); this.lightsGroup.removeFromParent(); }
}
