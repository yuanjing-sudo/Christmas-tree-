import * as THREE from 'three';
import { GrowthStage, TreeData } from '../types';
import { ProceduralTreeBuilder } from './ProceduralTreeBuilder';
import { TreeMicroDetailSystem } from './TreeMicroDetailSystem';
import { TreeSnowAccumulationSystem } from './TreeSnowAccumulationSystem';
import { WeatherType } from '../types';
import { TreeHealthVisualSystem } from './TreeHealthVisualSystem';
import { TreeBranchFlexSystem } from './TreeBranchFlexSystem';

export class TreeSimulation {
  public group: THREE.Group;
  private scene: THREE.Scene;
  private currentStage: GrowthStage = 'seed';
  private currentStageIndex = -1;
  private currentSpeciesId = 'nordmann-fir';
  private treeMeshGroup: THREE.Group;
  private modelRoot: THREE.Group;
  private microDetail: TreeMicroDetailSystem;
  private snowSystem: TreeSnowAccumulationSystem;
  private healthVisuals: TreeHealthVisualSystem;
  private branchFlex: TreeBranchFlexSystem;
  private sparkleParticles!: THREE.Points;
  private elapsed = 0;

  constructor(scene: THREE.Scene, lowPower = false) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.treeMeshGroup = new THREE.Group();
    this.modelRoot = new THREE.Group();
    this.treeMeshGroup.add(this.modelRoot);
    this.group.add(this.treeMeshGroup);
    this.microDetail = new TreeMicroDetailSystem(this.treeMeshGroup, { lowPower, detailMultiplier: lowPower ? 0.45 : 0.8 });
    this.snowSystem = new TreeSnowAccumulationSystem(this.treeMeshGroup, { lowPower, clumpDensity: lowPower ? 0.55 : 0.85 });
    this.healthVisuals = new TreeHealthVisualSystem(this.treeMeshGroup, { lowPower });
    this.branchFlex = new TreeBranchFlexSystem(lowPower);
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

  public getDecorationAnchor(): THREE.Group { return this.treeMeshGroup; }

  public updateTree(treeData: TreeData) {
    const stageIndex = treeData.stageIndex ?? -1;
    const speciesId = treeData.speciesId ?? 'nordmann-fir';
    if (this.currentStage !== treeData.stage || this.currentStageIndex !== stageIndex || this.currentSpeciesId !== speciesId || this.treeMeshGroup.children.length === 0) {
      this.currentStage = treeData.stage;
      this.currentStageIndex = stageIndex;
      this.currentSpeciesId = speciesId;
      this.rebuildTreeModel(treeData);
    }
    this.sparkleParticles.visible = treeData.stage === 'mature_tree';
    this.healthVisuals.update(treeData);


  }

  public animate(delta: number, windStrength = 0.2) {
    this.elapsed += delta;
    const sway = Math.sin(this.elapsed * 0.75) * (0.006 + windStrength * 0.025);
    this.treeMeshGroup.rotation.z = sway;
    this.treeMeshGroup.rotation.x = Math.cos(this.elapsed * 0.55) * (0.003 + windStrength * 0.012);
    this.microDetail.setWind(windStrength);
    this.microDetail.animate(delta);
    this.snowSystem.setWind(windStrength);
    this.snowSystem.animate(delta);
    this.healthVisuals.animate(delta);
    this.branchFlex.animate(delta, windStrength);
    if (this.sparkleParticles.visible) this.sparkleParticles.rotation.y += delta * 0.08;
  }

  public setWeather(weather: WeatherType) {
    this.snowSystem.setWeather(weather);
  }

  public rebuildTreeModel(treeData: TreeData) {
    while (this.modelRoot.children.length > 0) {
      const child = this.modelRoot.children[0];
      this.modelRoot.remove(child);
      child.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          materials.forEach((material) => material.dispose());
        }
      });
    }
    const builtGroup = ProceduralTreeBuilder.generateTreeGroup(treeData);
    this.modelRoot.add(builtGroup);
    this.branchFlex.rebuild(builtGroup);
    this.microDetail.rebuild(treeData);
    this.snowSystem.rebuild(treeData);
  }
}
