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

  public static createInstancedNeedleMesh(needles: VoxelData[], suppliedMaterial?: THREE.Material): THREE.InstancedMesh {
    // A custom, gently arched needle with several tapered rings. The broadest
    // section sits just beyond the base; the tip narrows to a fine point.
    const ringCount = 7;
    const radialSegments = 6;
    const vertices: number[] = [];
    const indices: number[] = [];
    for (let ring = 0; ring <= ringCount; ring++) {
      const t = ring / ringCount;
      const radius = 0.0007 + Math.pow(Math.sin(Math.PI * Math.pow(t, 0.82)), 0.72) * 0.014;
      const bend = Math.sin(t * Math.PI * 0.82) * 0.012;
      for (let side = 0; side < radialSegments; side++) {
        const angle = (side / radialSegments) * Math.PI * 2;
        vertices.push(
          Math.cos(angle) * radius + bend,
          t,
          Math.sin(angle) * radius * 0.72,
        );
      }
    }
    for (let ring = 0; ring < ringCount; ring++) {
      for (let side = 0; side < radialSegments; side++) {
        const a = ring * radialSegments + side;
        const b = ring * radialSegments + (side + 1) % radialSegments;
        const c = (ring + 1) * radialSegments + (side + 1) % radialSegments;
        const d = (ring + 1) * radialSegments + side;
        indices.push(a, d, b, b, d, c);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const material = suppliedMaterial ?? new THREE.MeshStandardMaterial({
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
