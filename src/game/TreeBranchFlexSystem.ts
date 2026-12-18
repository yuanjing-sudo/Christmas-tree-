import * as THREE from 'three';

interface FlexibleBranch {
  mesh: THREE.Mesh;
  baseQuaternion: THREE.Quaternion;
  phase: number;
  weight: number;
  tier: number;
  kind: 'branch' | 'twig';
}

/**
 * Secondary branch motion. Each woody branch receives a slightly different
 * phase and amplitude, producing a travelling canopy response instead of a
 * single rigid-tree wobble.
 */
export class TreeBranchFlexSystem {
  private readonly lowPower: boolean;
  private readonly branches: FlexibleBranch[] = [];
  private elapsed = 0;
  private disposed = false;

  constructor(lowPower = false) {
    this.lowPower = lowPower;
  }

  rebuild(treeRoot: THREE.Object3D) {
    this.branches.length = 0;
    treeRoot.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh || (mesh.name !== 'branch-flex' && mesh.name !== 'twig-flex')) return;
      const kind = mesh.name === 'branch-flex' ? 'branch' : 'twig';
      this.branches.push({
        mesh,
        baseQuaternion: mesh.quaternion.clone(),
        phase: Number(mesh.userData.windPhase ?? this.branches.length * 0.71),
        weight: Number(mesh.userData.windWeight ?? (kind === 'branch' ? 0.7 : 1)),
        tier: Number(mesh.userData.windTier ?? 0),
        kind,
      });
    });
  }

  animate(delta: number, windStrength = 0.2) {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, delta));
    this.elapsed += dt;
    const wind = Math.max(0, Math.min(1.5, windStrength));
    const densityLimit = this.lowPower ? Math.min(120, this.branches.length) : this.branches.length;
    for (let i = 0; i < densityLimit; i++) {
      const branch = this.branches[i];
      const gust = Math.sin(this.elapsed * (0.8 + wind * 0.6) + branch.phase + branch.tier * 0.16);
      const flutter = Math.sin(this.elapsed * 2.1 + branch.phase * 1.7) * 0.18;
      const scale = (0.008 + wind * 0.035) * branch.weight;
      const bend = gust * scale + flutter * scale * 0.22;
      const twist = Math.cos(this.elapsed * 0.72 + branch.phase * 0.8) * scale * 0.36;
      const flex = new THREE.Quaternion().setFromEuler(new THREE.Euler(
        branch.kind === 'twig' ? twist * 1.5 : twist,
        bend * 0.6,
        branch.kind === 'twig' ? bend * 1.35 : bend,
      ));
      branch.mesh.quaternion.copy(branch.baseQuaternion).multiply(flex);
    }
  }

  dispose() {
    this.disposed = true;
    this.branches.length = 0;
  }
}
