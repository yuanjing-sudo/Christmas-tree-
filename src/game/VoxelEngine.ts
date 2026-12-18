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

  public static createInstancedNeedleMesh(needles: VoxelData[]): THREE.InstancedMesh {
    const geometry = new THREE.ConeGeometry(0.035, 0.17, 5, 1);
    geometry.translate(0, 0.085, 0);
    const material = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.02 });
    const mesh = new THREE.InstancedMesh(geometry, material, needles.length);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    needles.forEach((needle, index) => {
      const angle = index * 2.399;
      dummy.position.set(needle.x, needle.y, needle.z);
      dummy.rotation.set(
        0.35 + Math.sin(angle * 1.7) * 0.75,
        angle,
        Math.cos(angle * 0.8) * 0.85
      );
      const scale = 0.72 + ((index * 37) % 11) / 20;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      color.setHex(needle.color);
      mesh.setColorAt(index, color);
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
