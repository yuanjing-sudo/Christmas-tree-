import * as THREE from 'three';

export interface VoxelData {
  x: number;
  y: number;
  z: number;
  color: number;
  dx?: number;
  dy?: number;
  dz?: number;
  length?: number;
  width?: number;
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
    // A slender, tapered needle with a slightly curved silhouette and a soft green surface.
    const geometry = new THREE.ConeGeometry(0.012, 0.2, 5, 2);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const y = positions.getY(i);
      positions.setX(i, positions.getX(i) + Math.sin(y * 13) * 0.004);
      positions.setZ(i, positions.getZ(i) + Math.sin(y * 9) * 0.003);
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.translate(0, 0.1, 0);
    const material = new THREE.MeshStandardMaterial({
      roughness: 0.72, metalness: 0.01, vertexColors: false,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, needles.length);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    needles.forEach((needle, index) => {
      const angle = index * 2.399;
      const direction = new THREE.Vector3(
        needle.dx ?? Math.cos(angle),
        needle.dy ?? -0.22 + Math.sin(angle * 1.7) * 0.2,
        needle.dz ?? Math.sin(angle),
      ).normalize();
      dummy.position.set(needle.x, needle.y, needle.z);
      dummy.quaternion.setFromUnitVectors(up, direction);
      const length = needle.length ?? (0.82 + ((index * 37) % 11) / 20);
      const width = needle.width ?? (0.82 + ((index * 19) % 7) / 18);
      dummy.scale.set(width, length, width);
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
