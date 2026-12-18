import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GardenPlantingSystem, GARDEN_PLANT_CATALOG } from '../GardenPlantingSystem';
import { GardenCameraDirector } from '../GardenCameraDirector';
import { GardenSoundscapeSystem } from '../../audio/GardenSoundscapeSystem';
import { GardenQuestDirector } from '../GardenQuestDirector';
import { getGardenWeatherForecast } from '../GardenWeatherForecast';
import { GardenEcosystemAnalytics } from '../GardenEcosystemAnalytics';
import { TreeData, WildlifeData } from '../../types';
import { TreeSnowAccumulationSystem } from '../TreeSnowAccumulationSystem';
import { TreeMaterialFactory } from '../TreeMaterialFactory';
import { GardenSurfaceDetailSystem } from '../GardenSurfaceDetailSystem';

const tree: TreeData = {
  stage: 'mature_tree',
  stageIndex: 30,
  age: 20,
  health: 90,
  moisture: 72,
  nutrients: { nitrogen: 80, phosphorus: 76, potassium: 82 },
  pests: 2,
  growthProgress: 100,
  branchesCount: 90,
  height: 8,
  speciesId: 'nordmann-fir',
};

const wildlife: WildlifeData = {
  birdsCount: 4,
  squirrelsCount: 2,
  nestsCount: 2,
  squirrelHomesCount: 1,
  ecosystemHealth: 91,
};

describe('expanded garden interactions', () => {
  it('places branch snow toward the exposed outer canopy rather than the trunk core', () => {
    const treeScene = new THREE.Group();
    const snow = new TreeSnowAccumulationSystem(treeScene, { seed: 42, clumpDensity: 1 });
    snow.rebuild(tree);
    const mesh = snow.root.children.find((child) => (child as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh;
    assert.ok(mesh);
    assert.ok(mesh.count > 300);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    let radiusTotal = 0;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      matrix.decompose(position, quaternion, scale);
      radiusTotal += Math.hypot(position.x, position.z);
    }
    assert.ok(radiusTotal / mesh.count > 0.55);
    snow.setWeather('snow');
    for (let i = 0; i < 80; i++) snow.animate(0.05);
    snow.dispose();
  });

  it('builds reusable procedural PBR maps for tree surfaces', () => {
    const bark = TreeMaterialFactory.createBarkMaterial(0x654b38);
    const needles = TreeMaterialFactory.createNeedleMaterial();
    const snow = TreeMaterialFactory.createSnowMaterial();
    for (const material of [bark, needles, snow]) {
      assert.ok(material.map?.isTexture);
      assert.ok(material.normalMap?.isTexture);
      assert.ok(material.roughnessMap?.isTexture);
      material.dispose();
    }
  });

  it('provides visibly distinct powder, packed and frost snow material profiles', () => {
    const powder = TreeMaterialFactory.createSnowMaterial('fresh');
    const packed = TreeMaterialFactory.createSnowMaterial('packed');
    const frost = TreeMaterialFactory.createSnowMaterial('frost');
    assert.ok(powder.map && packed.map && frost.map);
    assert.notEqual(powder.map, packed.map);
    assert.notEqual(packed.map, frost.map);
    assert.ok(powder.roughness > packed.roughness);
    assert.ok(packed.roughness > frost.roughness);
    for (const material of [powder, packed, frost]) material.dispose();
  });

  it('creates and disposes a weather-responsive textured forest floor', () => {
    const scene = new THREE.Scene();
    const floor = new GardenSurfaceDetailSystem(scene, { seed: 17, lowPower: true });
    assert.equal(scene.children.length, 1);
    assert.equal(floor.root.children.length, 4);
    floor.setWeather('frost');
    floor.animate(0.016);
    floor.setWeather('sunny');
    floor.animate(0.016);
    floor.dispose();
    assert.equal(scene.children.length, 0);
  });

  it('constructs all catalogue plants and releases their resources', () => {
    const scene = new THREE.Scene();
    const planting = new GardenPlantingSystem(scene, true);
    const placements = GARDEN_PLANT_CATALOG.map((plant, index) => ({
      id: `catalog-${plant.id}`,
      species: plant.id,
      position: { x: Math.cos(index) * 2.4, y: 0.42, z: Math.sin(index) * 2.4 },
      scale: 0.9 + (index % 3) * 0.1,
      rotation: index * 0.2,
    }));
    planting.setPlants(placements);
    planting.setMoisture(0.7);
    planting.animate(0.016, 0.45);
    assert.equal(scene.children.length, 1);
    assert.equal(placements.length, 16);
    assert.equal(planting.getPlantCount(), 16);
    assert.equal(planting.getSpeciesCount(), 16);
    planting.dispose();
    assert.equal(scene.children.length, 0);
  });

  it('keeps the expanded planting catalogue unique and fully described', () => {
    const ids = GARDEN_PLANT_CATALOG.map((plant) => plant.id);
    assert.equal(GARDEN_PLANT_CATALOG.length, 16);
    assert.equal(new Set(ids).size, ids.length);
    GARDEN_PLANT_CATALOG.forEach((plant) => {
      assert.ok(plant.name.length > 2);
      assert.ok(plant.description.length > 12);
      assert.ok(plant.color > 0);
    });
  });

  it('moves the camera smoothly between named views', () => {
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 5, 10);
    const controls = {
      target: new THREE.Vector3(0, 2, 0),
      update: () => undefined,
    } as unknown as import('three/examples/jsm/controls/OrbitControls.js').OrbitControls;
    const director = new GardenCameraDirector(camera, controls, true);
    director.setTreeHeight(7.5);
    director.setPreset('canopy');
    for (let i = 0; i < 20; i++) director.update(0.08);
    assert.ok(camera.position.y > 3);
    assert.equal(director.preset, 'canopy');
    assert.equal(director.cycle(), 'forest-floor');
    director.focusAt(new THREE.Vector3(0, 0.5, 0), 3);
    for (let i = 0; i < 20; i++) director.update(0.08);
    assert.ok(controls.target.distanceTo(new THREE.Vector3(0, 0.5, 0)) < 0.01);
    director.dispose();
  });

  it('keeps optional ambience safe when no browser audio context exists', () => {
    const soundscape = new GardenSoundscapeSystem({ masterVolume: 0.25, lowPower: true });
    soundscape.setEnvironment('windy', 18, 0.8);
    soundscape.setMuted(true);
    soundscape.animate(0.016);
    assert.equal(soundscape.start(), false);
    soundscape.stop();
    soundscape.dispose();
  });

  it('caps forecast length and produces valid time labels', () => {
    const forecast = getGardenWeatherForecast('sunny', 22.5, 8, 20);
    assert.equal(forecast.length, 6);
    forecast.forEach((entry) => {
      assert.match(entry.label, /^\d{2}:00$/);
      assert.ok(entry.hour >= 0 && entry.hour < 24);
    });
  });

  it('keeps ecosystem factor weights normalized', () => {
    const report = GardenEcosystemAnalytics.inspect(tree, wildlife, [], 'sunny');
    const totalWeight = report.factors.reduce((sum, factor) => sum + factor.weight, 0);
    assert.ok(Math.abs(totalWeight - 1) < 0.001);
    assert.ok(report.biodiversityScore >= 0 && report.biodiversityScore <= 100);
    assert.ok(['flourishing', 'healthy', 'developing', 'fragile'].includes(report.habitatGrade));
  });

  it('resets daily objectives without resetting welcome or mastery goals', () => {
    const director = new GardenQuestDirector();
    director.recordAction('water', 3);
    director.recordAction('decorate', 1);
    director.resetDailyObjectives();
    const objectives = director.getAllObjectives();
    assert.equal(objectives.find((item) => item.id === 'daily-water-3')?.progress, 0);
    assert.equal(objectives.find((item) => item.id === 'welcome-water')?.completed, true);
    assert.equal(objectives.find((item) => item.id === 'welcome-decorate')?.completed, true);
  });
});
