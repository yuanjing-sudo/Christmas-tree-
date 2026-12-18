import * as THREE from 'three';
import { GrowthStage, TreeData } from '../types';
import { ProceduralTreeBuilder } from './ProceduralTreeBuilder';

export class TreeSimulation {
  public group: THREE.Group;
  private scene: THREE.Scene;
  private currentStage: GrowthStage = 'seed';
  private treeMeshGroup: THREE.Group;
  private sparkleParticles!: THREE.Points;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.treeMeshGroup = new THREE.Group();
    this.group.add(this.treeMeshGroup);
    this.scene.add(this.group);

    this.setupSparkleParticles();
  }

  private setupSparkleParticles() {
    const count = 400;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count * 3; i += 3) {
      pos[i] = (Math.random() - 0.5) * 5;
      pos[i + 1] = Math.random() * 7;
      pos[i + 2] = (Math.random() - 0.5) * 5;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffea75,
      size: 0.08,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });
    this.sparkleParticles = new THREE.Points(geo, mat);
    this.sparkleParticles.visible = false;
    this.group.add(this.sparkleParticles);
  }

  public updateTree(treeData: TreeData) {
    if (this.currentStage !== treeData.stage || this.treeMeshGroup.children.length === 0) {
      this.currentStage = treeData.stage;
      this.rebuildTreeModel(treeData);
    }
    this.sparkleParticles.visible = treeData.stage === 'mature_tree';

    // Wind animation sway
    const time = Date.now() * 0.002;
    this.treeMeshGroup.rotation.z = Math.sin(time) * 0.012;
  }

  public rebuildTreeModel(treeData: TreeData) {
    while (this.treeMeshGroup.children.length > 0) {
      this.treeMeshGroup.remove(this.treeMeshGroup.children[0]);
    }

    const builtGroup = ProceduralTreeBuilder.generateTreeGroup(treeData);
    this.treeMeshGroup.add(builtGroup);
  }
}
