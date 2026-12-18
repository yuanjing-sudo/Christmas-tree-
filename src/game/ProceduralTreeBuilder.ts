import * as THREE from 'three';
import { TreeData } from '../types';
import { VoxelEngine, VoxelData } from './VoxelEngine';

export interface BranchNode {
  id: string;
  start: THREE.Vector3;
  end: THREE.Vector3;
  radius: number;
  level: number;
  children: BranchNode[];
}

/** Builds a persistent-looking conifer silhouette from real branch geometry and batched voxel foliage. */
export class ProceduralTreeBuilder {
  static generateTreeGroup(treeData: TreeData): THREE.Group {
    const group = new THREE.Group();
    if (treeData.stage === 'seed') {
      group.add(VoxelEngine.createInstancedVoxelMesh(
        VoxelEngine.generatePineNeedleCluster(0, 0.28, 0, 90, 0x6b4428),
      ));
      return group;
    }

    if (treeData.stage === 'germination') {
      const sprout = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.07, 0.55, 5),
        new THREE.MeshStandardMaterial({ color: 0x39834b, roughness: 0.9 }),
      );
      sprout.position.y = 0.45;
      sprout.rotation.z = -0.12;
      group.add(sprout);
      return group;
    }

    const mature = treeData.stage === 'mature_tree';
    const young = treeData.stage === 'young_tree';
    const height = mature ? 6 : young ? 3.5 : 1.5;
    const tiers = mature ? 12 : young ? 7 : 4;
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x654329, roughness: 0.92 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(mature ? 0.18 : 0.09, mature ? 0.38 : 0.18, height, 8), trunkMaterial);
    trunk.position.y = height / 2;
    trunk.castShadow = true;
    group.add(trunk);

    const branchMaterial = new THREE.MeshStandardMaterial({ color: 0x563a25, roughness: 0.95 });
    const foliage: VoxelData[] = [];
    const snow: VoxelData[] = [];
    const branchCount = mature ? 9 : young ? 7 : 5;

    for (let tier = 0; tier < tiers; tier++) {
      const t = (tier + 0.6) / tiers;
      const y = 0.55 + t * (height - 0.75);
      const tierRadius = (mature ? 2.25 : young ? 1.35 : 0.72) * (1 - t * 0.83);
      const count = mature ? 420 : young ? 230 : 110;

      for (let arm = 0; arm < branchCount; arm++) {
        const angle = (arm / branchCount) * Math.PI * 2 + tier * 0.72;
        const length = tierRadius * (0.78 + seeded(tier * 31 + arm * 7) * 0.28);
        const start = new THREE.Vector3(0, y, 0);
        const end = new THREE.Vector3(Math.cos(angle) * length, y - length * 0.24, Math.sin(angle) * length);
        const direction = new THREE.Vector3().subVectors(end, start);
        const branch = new THREE.Mesh(
          new THREE.CylinderGeometry(mature ? 0.035 : 0.018, mature ? 0.085 : 0.035, direction.length(), 5),
          branchMaterial,
        );
        branch.position.copy(start).add(end).multiplyScalar(0.5);
        branch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
        branch.castShadow = true;
        group.add(branch);

        for (let i = 0; i < count / branchCount; i++) {
          const along = seeded(tier * 10000 + arm * 1000 + i * 3);
          const spread = seeded(tier * 20000 + arm * 2000 + i * 5);
          const radial = Math.sqrt(spread) * 0.32;
          const px = end.x * (0.55 + along * 0.55) + Math.cos(angle + 1.1) * radial;
          const pz = end.z * (0.55 + along * 0.55) + Math.sin(angle + 1.1) * radial;
          const py = end.y + (seeded(i * 13 + arm * 29 + tier * 41) - 0.5) * 0.42;
          const color = foliageColor(seeded(i + tier * 200 + arm * 19));
          foliage.push({ x: px, y: py, z: pz, color });
          if (seeded(i * 17 + tier * 53 + arm * 7) > 0.78) {
            snow.push({ x: px, y: py + 0.035, z: pz, color: 0xeaf5ff });
          }
        }
      }
    }

    group.add(VoxelEngine.createInstancedVoxelMesh(foliage));
    if (snow.length) group.add(VoxelEngine.createInstancedVoxelMesh(snow));

    if (mature) {
      const roots: VoxelData[] = [];
      for (let arm = 0; arm < 8; arm++) {
        const angle = (arm / 8) * Math.PI * 2;
        for (let step = 0; step < 18; step++) {
          const radius = 0.25 + step * 0.075;
          roots.push({
            x: Math.cos(angle) * radius,
            y: 0.12 - step * 0.004,
            z: Math.sin(angle) * radius,
            color: 0x654329,
          });
        }
      }
      group.add(VoxelEngine.createInstancedVoxelMesh(roots));
    }
    return group;
  }
}

function seeded(value: number): number {
  const x = Math.sin(value * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function foliageColor(value: number): number {
  if (value > 0.82) return 0x245a36;
  if (value > 0.42) return 0x1c4b2d;
  return 0x143c25;
}
