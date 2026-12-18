import * as THREE from 'three';
import { TreeData } from '../types';
import { VoxelEngine, VoxelData } from './VoxelEngine';
import { getTreeSpeciesProfile } from './TreeSpeciesCatalog';
import { TreeMaterialFactory } from './TreeMaterialFactory';

export class ProceduralTreeBuilder {
  static generateTreeGroup(treeData: TreeData): THREE.Group {
    const group = new THREE.Group();
    const stage = Math.max(0, Math.min(30, treeData.stageIndex ?? fallbackStageIndex(treeData.stage)));
    const species = getTreeSpeciesProfile(treeData.speciesId);
    const height = Math.max(0.2, treeData.height || 0.2);
    if (stage === 0) {
      group.add(VoxelEngine.createInstancedVoxelMesh(VoxelEngine.generatePineNeedleCluster(0, 0.16, 0, 64, 0x6b4428)));
      return group;
    }
    if (stage === 1) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, height, 6), new THREE.MeshStandardMaterial({ color: 0x4d9b54, roughness: 0.86 }));
      stem.position.y = height / 2; stem.rotation.z = -0.12; group.add(stem);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 6), new THREE.MeshStandardMaterial({ color: 0x78c86c }));
      tip.position.set(-0.035, height, 0); group.add(tip);
      return group;
    }
    const progress = (stage - 2) / 28;
    const trunkRadius = 0.055 + progress * 0.22;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(trunkRadius * 0.62, trunkRadius * 1.8, height, 9),
      TreeMaterialFactory.createBarkMaterial(species.barkColor)
    );
    trunk.position.y = height / 2; trunk.castShadow = true; group.add(trunk);
    const tiers = Math.max(2, Math.round(2 + progress * 13));
    const branchCount = Math.max(3, Math.round((3 + progress * 6) * species.branchDensity));
    const canopyRadius = (0.42 + progress * 1.9) * species.canopySpread;
    const branchMaterial = TreeMaterialFactory.createBranchMaterial(species.branchColor);
    const foliage: VoxelData[] = [];
    const coneAnchors: { position: THREE.Vector3; direction: THREE.Vector3 }[] = [];
    const needlesPerBranch = Math.round((42 + progress * 76) * species.needleDensity);
    for (let tier = 0; tier < tiers; tier++) {
      const t = (tier + 0.55) / tiers, y = Math.max(0.35, 0.32 + t * (height - 0.42));
      const tierRadius = canopyRadius * (1 - t * 0.84);
      for (let arm = 0; arm < branchCount; arm++) {
        const angle = (arm / branchCount) * Math.PI * 2 + tier * 0.68;
        const length = tierRadius * (0.76 + seeded(tier * 31 + arm * 7 + stage) * 0.26);
        const start = new THREE.Vector3(0, y, 0);
        const end = new THREE.Vector3(Math.cos(angle) * length, y - length * (0.16 + progress * 0.12) * species.branchDroop, Math.sin(angle) * length);
        const direction = end.clone().sub(start);
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.012 + progress * 0.026, 0.025 + progress * 0.055, direction.length(), 5), branchMaterial);
        branch.position.copy(start).add(end).multiplyScalar(0.5);
        branch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
        branch.castShadow = true;
        branch.name = 'branch-flex';
        branch.userData.windPhase = seeded(tier * 17 + arm * 31 + stage * 3) * Math.PI * 2;
        branch.userData.windWeight = 0.72 + progress * 0.34;
        branch.userData.windTier = t;
        group.add(branch);
        if (stage >= 9) {
          const twigCount = Math.min(5, Math.floor((stage - 7) / 5) + 1);
          for (let twig = 0; twig < twigCount; twig++) {
            const point = start.clone().lerp(end, 0.38 + twig / Math.max(1, twigCount) * 0.48);
            const twigEnd = point.clone().add(new THREE.Vector3(Math.cos(angle + (twig % 2 ? 0.8 : -0.8)) * length * 0.22, 0.06 + progress * 0.08, Math.sin(angle + (twig % 2 ? 0.8 : -0.8)) * length * 0.22));
            const twigDirection = twigEnd.clone().sub(point);
            const twigMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.018, twigDirection.length(), 4), branchMaterial);
            twigMesh.position.copy(point).add(twigEnd).multiplyScalar(0.5);
            twigMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), twigDirection.normalize());
            twigMesh.name = 'twig-flex';
            twigMesh.userData.windPhase = seeded(tier * 37 + arm * 19 + twig * 13 + stage) * Math.PI * 2;
            twigMesh.userData.windWeight = 0.9 + progress * 0.5;
            twigMesh.userData.windTier = t;
            group.add(twigMesh);
          }
        }
        for (let i = 0; i < needlesPerBranch; i++) {
          const along = seeded(tier * 10000 + arm * 1000 + i * 3 + stage * 13);
          const spread = seeded(tier * 20000 + arm * 2000 + i * 5 + stage * 17);
          const radial = Math.sqrt(spread) * (0.075 + progress * 0.17);
          const px = end.x * (0.48 + along * 0.58) + Math.cos(angle + 1.1) * radial;
          const pz = end.z * (0.48 + along * 0.58) + Math.sin(angle + 1.1) * radial;
          const py = end.y + (seeded(i * 13 + arm * 29 + tier * 41 + stage) - 0.5) * (0.18 + progress * 0.38) + Math.sin(along * Math.PI) * (0.025 + progress * 0.035);
          const needleAngle = angle + (seeded(i * 23 + tier * 7 + arm) - 0.5) * 1.35;
          const needleTilt = -0.12 - seeded(i * 31 + arm * 11 + tier) * 0.48;
          foliage.push({
            x: px, y: py, z: pz,
            dx: Math.cos(needleAngle) * (0.78 + along * 0.18),
            dy: needleTilt - along * 0.08,
            dz: Math.sin(needleAngle) * (0.78 + along * 0.18),
            length: (0.82 + seeded(i * 43 + arm * 5 + tier * 17) * 0.48) * species.needleLength,
            width: 0.78 + seeded(i * 59 + arm * 13 + tier * 3) * 0.34,
            color: foliageColor(seeded(i + tier * 200 + arm * 19 + stage), species.needlePalette),
          });
          if (stage >= 24 && coneAnchors.length < 28 && i % 19 === 0 && seeded(i + arm * 7 + tier * 11) > 0.74) {
            coneAnchors.push({
              position: new THREE.Vector3(px * 0.94, py - 0.025, pz * 0.94),
              direction: new THREE.Vector3(Math.cos(angle) * 0.2, 1, Math.sin(angle) * 0.2).normalize(),
            });
          }
        }
      }
    }
    group.add(VoxelEngine.createInstancedNeedleMesh(foliage, TreeMaterialFactory.createNeedleMaterial(species.needlePalette)));
    // Seed-bearing growth appears only on mature trees and stays attached to branches.
    if (stage >= 24) {
      const seedMaterial = new THREE.MeshStandardMaterial({ color: 0x9a6135, roughness: 0.86 });
      const capMaterial = new THREE.MeshStandardMaterial({ color: 0x59402b, roughness: 0.95 });
      const seedCount = Math.min(18, 4 + Math.floor((stage - 24) * 1.2));
      for (let i = 0; i < seedCount; i++) {
        const tier = i % tiers, arm = (i * 3) % branchCount;
        const t = (tier + 0.55) / tiers;
        const angle = (arm / branchCount) * Math.PI * 2 + tier * 0.68;
        const branchLength = canopyRadius * (1 - t * 0.84) * 0.82;
        const seed = new THREE.Group();
        const nut = new THREE.Mesh(new THREE.SphereGeometry(0.075, 9, 7), seedMaterial);
        nut.scale.y = 1.2; seed.add(nut);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.079, 9, 6), capMaterial);
        cap.scale.y = 0.42; cap.position.y = 0.075; seed.add(cap);
        seed.position.set(Math.cos(angle) * branchLength, 0.32 + t * (height - 0.42) - 0.08, Math.sin(angle) * branchLength);
        seed.rotation.z = -0.25 + seeded(i * 17) * 0.5;
        seed.castShadow = true; group.add(seed);
      }
    }
    if (coneAnchors.length) {
      const coneGeometry = new THREE.ConeGeometry(0.058, 0.19, 9, 3);
      const coneMaterial = new THREE.MeshStandardMaterial({ color: 0x80502f, roughness: 0.9 });
      const scaleGeometry = new THREE.SphereGeometry(0.017, 6, 5);
      const scaleMaterial = new THREE.MeshStandardMaterial({ color: 0xa06a3d, roughness: 0.94 });
      const up = new THREE.Vector3(0, 1, 0);
      coneAnchors.forEach((anchor) => {
        const coneGroup = new THREE.Group();
        coneGroup.position.copy(anchor.position);
        coneGroup.quaternion.setFromUnitVectors(up, anchor.direction);
        const body = new THREE.Mesh(coneGeometry, coneMaterial);
        body.position.y = -0.095;
        body.castShadow = true;
        coneGroup.add(body);
        for (let row = 0; row < 4; row++) {
          const ringRadius = 0.043 * (1 - row * 0.19);
          for (let scale = 0; scale < 6; scale++) {
            const a = scale * Math.PI / 3 + row * 0.38;
            const bract = new THREE.Mesh(scaleGeometry, scaleMaterial);
            bract.position.set(Math.cos(a) * ringRadius, -0.035 - row * 0.034, Math.sin(a) * ringRadius);
            bract.scale.set(1, 0.72, 0.85);
            coneGroup.add(bract);
          }
        }
        group.add(coneGroup);
      });
    }
    if (stage >= 8) {
      const roots: VoxelData[] = [], rootCount = Math.round(3 + progress * 9);
      for (let arm = 0; arm < rootCount; arm++) {
        const angle = (arm / rootCount) * Math.PI * 2, length = 0.3 + progress * 0.9;
        const steps = 7 + Math.floor(progress * 12);
        for (let step = 0; step < steps; step++) {
          const radius = 0.12 + step * (length / steps);
          roots.push({ x: Math.cos(angle) * radius, y: 0.08 - step * 0.002, z: Math.sin(angle) * radius, color: 0x654329 });
        }
      }
      group.add(VoxelEngine.createInstancedVoxelMesh(roots));
    }
    if (stage >= 26) {
      const glints: VoxelData[] = [], count = 8 + (stage - 26) * 5;
      for (let i = 0; i < count; i++) {
        const a = i * 2.399, y = 0.5 + seeded(i * 19 + stage) * Math.max(0.5, height - 0.6);
        const radius = canopyRadius * (1 - y / height * 0.78);
        glints.push({ x: Math.cos(a) * radius, y, z: Math.sin(a) * radius, color: i % 2 ? 0xe8f5ff : 0xffe7a1 });
      }
      group.add(VoxelEngine.createInstancedVoxelMesh(glints));
    }
    if (stage >= 30) {
      const topper = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: 0xffd45d, emissive: 0xffb52e, emissiveIntensity: 0.75, metalness: 0.65, roughness: 0.2 }));
      topper.position.y = height + 0.08;
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0x9b7a32, metalness: 0.62, roughness: 0.34 }));
      socket.position.y = height - 0.015;
      group.add(socket, topper);
    }
    return group;
  }
}
function fallbackStageIndex(stage: string): number {
  if (stage === 'germination') return 1;
  if (stage === 'seedling') return 5;
  if (stage === 'young_tree') return 14;
  if (stage === 'mature_tree') return 24;
  return 0;
}
function seeded(value: number): number {
  const x = Math.sin(value * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function foliageColor(value: number, palette: [number, number, number] = [0x17472c, 0x245f38, 0x347747]): number {
  // Blend continuously through the species palette rather than using only
  // three flat colour bands. This produces many distinct greens in each bough.
  const color = new THREE.Color();
  if (value < 0.58) {
    color.setHex(palette[0]).lerp(new THREE.Color(palette[1]), value / 0.58);
  } else {
    color.setHex(palette[1]).lerp(new THREE.Color(palette[2]), (value - 0.58) / 0.42);
  }

  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);
  const greenHue = 0.335;
  let hueDelta = greenHue - hsl.h;
  if (hueDelta > 0.5) hueDelta -= 1;
  if (hueDelta < -0.5) hueDelta += 1;

  // Richer emerald midtones, fresh lighter tips and occasional deep shaded
  // needles. Small hue shifts keep clusters from looking uniformly painted.
  const hueVariation = (seeded(value * 918.7 + palette[0]) - 0.5) * 0.025;
  const saturationLift = 0.045 + seeded(value * 417.3 + palette[1]) * 0.055;
  const lightVariation = (seeded(value * 1291.1 + palette[2]) - 0.5) * 0.12;
  const freshGrowthLift = value > 0.86 ? 0.035 : 0;
  color.offsetHSL(hueDelta * 0.13 + hueVariation, saturationLift, 0.045 + lightVariation + freshGrowthLift);
  return color.getHex();
}
