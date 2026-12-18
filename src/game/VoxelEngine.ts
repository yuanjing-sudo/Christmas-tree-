import * as THREE from 'three';

export interface VoxelData {
  x: number;
  y: number;
  z: number;
  color: number;
}

export class VoxelEngine {
  private static boxGeometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);

  public static createInstancedVoxelMesh(voxels: VoxelData[]): THREE.InstancedMesh {
    const count = voxels.length;
    const material = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.1 });
    const mesh = new THREE.InstancedMesh(this.boxGeometry, material, count);
    
    const matrix = new THREE.Matrix4();
    const colorObj = new THREE.Color();

    voxels.forEach((v, index) => {
      matrix.setPosition(v.x, v.y, v.z);
      mesh.setMatrixAt(index, matrix);
      colorObj.setHex(v.color);
      mesh.setColorAt(index, colorObj);
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    return mesh;
  }

  public static generatePineNeedleCluster(centerX: number, centerY: number, centerZ: number, count: number, baseColor: number): VoxelData[] {
    const voxels: VoxelData[] = [];
    for (let i = 0; i < count; i++) {
      const u = Math.random() * Math.PI * 2;
      const v = Math.acos(Math.random() * 2 - 1);
      const r = Math.random() * 0.8;
      
      const x = centerX + r * Math.sin(v) * Math.cos(u);
      const y = centerY + (Math.random() - 0.5) * 0.6;
      const z = centerZ + r * Math.sin(v) * Math.sin(u);

      // Color variation for natural look
      const shadeVariation = (Math.random() - 0.5) * 0.15;
      const col = new THREE.Color(baseColor);
      col.offsetHSL(0, 0, shadeVariation);

      voxels.push({ x, y, z, color: col.getHex() });
    }
    return voxels;
  }
}
