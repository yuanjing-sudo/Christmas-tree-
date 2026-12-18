import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ForestFloorSimulation } from '../ForestFloorSimulation';
import { TreePhenologySystem } from '../TreePhenologySystem';
import { TrunkAnatomySystem } from '../TrunkAnatomySystem';
import { GardenMicroclimateSystem } from '../GardenMicroclimateSystem';
import { GardenSoilEcologySystem } from '../GardenSoilEcologySystem';
import { GardenPlantingSystem } from '../GardenPlantingSystem';
import { GardenPollinationSystem } from '../GardenPollinationSystem';
import { GroundWildlifeSimulation } from '../GroundWildlifeSimulation';
import { TreeBranchFlexSystem } from '../TreeBranchFlexSystem';
import { ProceduralTreeBuilder } from '../ProceduralTreeBuilder';
import { TreeData, WildlifeData } from '../../types';

const matureTree: TreeData = {
  stage: 'mature_tree',
  stageIndex: 25,
  age: 18,
  health: 86,
  moisture: 64,
  nutrients: { nitrogen: 72, phosphorus: 68, potassium: 74 },
  pests: 3,
  growthProgress: 40,
  branchesCount: 54,
  height: 6.2,
  speciesId: 'blue-spruce',
};

const wildlife: WildlifeData = {
  birdsCount: 3,
  squirrelsCount: 1,
  nestsCount: 1,
  squirrelHomesCount: 0,
  ecosystemHealth: 82,
};

describe('procedural scene systems', () => {
  it('builds and disposes a responsive forest floor', () => {
    const scene = new THREE.Scene();
    const floor = new ForestFloorSimulation(scene, { lowPower: true, density: 0.3 });
    floor.setWeather('frost');
    floor.setMoisture(0.8);
    floor.setTime(7);
    floor.setWind(0.6);
    floor.animate(0.016);
    assert.equal(scene.children.length, 1);
    floor.dispose();
    assert.equal(scene.children.length, 0);
  });

  it('rebuilds tree phenology and trunk details across weather states', () => {
    const anchor = new THREE.Group();
    const phenology = new TreePhenologySystem(anchor, { lowPower: true });
    const trunk = new TrunkAnatomySystem(anchor, { lowPower: true });
    phenology.rebuild(matureTree, 'snow');
    trunk.rebuild(matureTree, 'snow');
    phenology.setWeather('frost');
    trunk.setWeather('frost');
    phenology.animate(0.016, 0.4);
    trunk.animate(0.016, 0.4);
    assert.ok(anchor.children.length >= 2);
    phenology.dispose();
    trunk.dispose();
    assert.equal(anchor.children.length, 0);
  });

  it('runs the microclimate and soil ecology without a browser renderer', () => {
    const scene = new THREE.Scene();
    const microclimate = new GardenMicroclimateSystem(scene, { lowPower: true });
    const soil = new GardenSoilEcologySystem(scene, { lowPower: true, density: 0.3 });
    microclimate.setEnvironment('frost', 6);
    microclimate.setMoisture(0.72);
    microclimate.setWind(0.5);
    soil.setMoisture(0.7);
    soil.setNutrients(0.8);
    microclimate.animate(0.016);
    soil.animate(0.016);
    microclimate.dispose();
    soil.dispose();
    assert.equal(scene.children.length, 0);
  });

  it('places flora and attracts pollinators only in suitable conditions', () => {
    const scene = new THREE.Scene();
    const plants = new GardenPlantingSystem(scene, true);
    const pollination = new GardenPollinationSystem(scene, true);
    const placements = [{
      id: 'flower-test',
      species: 'blue-aster' as const,
      position: { x: 2.4, y: 0.42, z: 1.2 },
      scale: 1,
      rotation: 0.3,
    }];
    plants.setPlants(placements);
    plants.setMoisture(0.75);
    pollination.setPlants(placements);
    pollination.setEnvironment('sunny', 12);
    pollination.setWind(0.3);
    plants.animate(0.016, 0.3);
    pollination.animate(0.016);
    pollination.setEnvironment('snow', 2);
    pollination.animate(0.016);
    pollination.dispose();
    plants.dispose();
    assert.equal(scene.children.length, 0);
  });

  it('updates small wildlife and branch flex safely', () => {
    const scene = new THREE.Scene();
    const visitors = new GroundWildlifeSimulation(scene, wildlife, { lowPower: true });
    visitors.setEnvironment('sunny', 13, 0.25);
    visitors.update(0.016, wildlife);
    const tree = ProceduralTreeBuilder.generateTreeGroup(matureTree);
    const flex = new TreeBranchFlexSystem(true);
    flex.rebuild(tree);
    flex.animate(0.016, 0.6);
    assert.ok(tree.children.length > 0);
    flex.dispose();
    visitors.dispose();
    assert.equal(scene.children.length, 0);
  });
});
