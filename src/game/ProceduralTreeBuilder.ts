import * as THREE from 'three';
import { GrowthStage, TreeData } from '../types';
import { VoxelEngine } from './VoxelEngine';

export interface BranchNode {
  id: string;
  start: THREE.Vector3;
  end: THREE.Vector3;
  radius: number;
  level: number;
  children: BranchNode[];
}

export class ProceduralTreeBuilder {
  public static generateTreeGroup(treeData: TreeData): THREE.Group {
    const group = new THREE.Group();

    if (treeData.stage === 'seed') {
      const voxels = VoxelEngine.generatePineNeedleCluster(0, 0.35, 0, 120, 0x3d2314);
      group.add(VoxelEngine.createInstancedVoxelMesh(voxels));
      return group;
    }

    if (treeData.stage === 'germination') {
      const voxels = [
        ...VoxelEngine.generatePineNeedleCluster(0, 0.5, 0, 200, 0x228b22),
        ...VoxelEngine.generatePineNeedleCluster(0, 0.1, 0, 150, 0x4a3219),
      ];
      group.add(VoxelEngine.createInstancedVoxelMesh(voxels));
      return group;
    }

    // For seedling, young tree, and mature tree, construct multi-tier procedural branching and thousands of voxel needles
    const trunkHeight = treeData.stage === 'seedling' ? 1.5 : treeData.stage === 'young_tree' ? 3.5 : 6.0;
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.4, trunkHeight, 10);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3219, roughness: 0.9 });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = trunkHeight / 2;
    trunk.castShadow = true;
    group.add(trunk);

    // Generate thousands of voxel needle clusters across tiers
    const tiers = treeData.stage === 'seedling' ? 4 : treeData.stage === 'young_tree' ? 7 : 12;
    const totalVoxels = [];

    for (let i = 0; i < tiers; i++) {
      const tierHeight = (trunkHeight / tiers) * i + 1.0;
      const tierRadius = Math.max(0.3, (2.8 - (i / tiers) * 2.2));
      const clusterCount = treeData.stage === 'mature_tree' ? 800 : 300;
      const tierVoxels = VoxelEngine.generatePineNeedleCluster(0, tierHeight, 0, clusterCount, 0x143822);
      totalVoxels.push(...tierVoxels);

      // Snow on tier
      const snowVoxels = VoxelEngine.generatePineNeedleCluster(0, tierHeight + 0.15, 0, Math.floor(clusterCount * 0.3), 0xffffff);
      totalVoxels.push(...snowVoxels);
    }

    group.add(VoxelEngine.createInstancedVoxelMesh(totalVoxels));

    // Add root system for mature tree
    if (treeData.stage === 'mature_tree') {
      const rootVoxels = [];
      for (let r = 0; r < 6; r++) {
        const angle = (r / 6) * Math.PI * 2;
        for (let d = 0; d < 15; d++) {
          rootVoxels.push({
            x: Math.cos(angle) * (0.3 + d * 0.08),
            y: 0.15 - d * 0.01,
            z: Math.sin(angle) * (0.3 + d * 0.08),
            color: 0x3d2817,
          });
        }
      }
      group.add(VoxelEngine.createInstancedVoxelMesh(rootVoxels));
    }

    return group;
  }
}
