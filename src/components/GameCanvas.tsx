import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { WorldScene } from '../game/WorldScene';
import { TreeSimulation } from '../game/TreeSimulation';
import { WildlifeSimulation } from '../game/WildlifeSimulation';
import { DecorationSimulation } from '../game/DecorationSimulation';
import { GameSaveData, ToolType, WeatherType, GardenPlantSpecies } from '../types';
import { soundManager } from '../audio/SoundManager';
import { TreeCareEngine } from '../game/TreeCareEngine';
import { TreeCareEffects } from '../game/TreeCareEffects';
import { GardenAnimationDirector } from '../game/GardenAnimationDirector';
import { GardenDetailSystem } from '../game/GardenDetailSystem';
import { SeasonalAtmosphereSystem } from '../game/SeasonalAtmosphereSystem';
import { WildlifeDetailSystem } from '../game/WildlifeDetailSystem';
import { GardenInteractionSystem } from '../game/GardenInteractionSystem';
import { GardenLightingSystem } from '../game/GardenLightingSystem';
import { GardenEcologySystem } from '../game/GardenEcologySystem';
import { SceneQualityController } from '../game/SceneQualityController';
import { ForestFloorSimulation } from '../game/ForestFloorSimulation';
import { TreePhenologySystem } from '../game/TreePhenologySystem';
import { TrunkAnatomySystem } from '../game/TrunkAnatomySystem';
import { GardenMicroclimateSystem } from '../game/GardenMicroclimateSystem';
import { GroundWildlifeSimulation } from '../game/GroundWildlifeSimulation';
import { GardenCameraDirector, CameraPreset } from '../game/GardenCameraDirector';
import { GardenPlantingSystem } from '../game/GardenPlantingSystem';
import { GardenSoilEcologySystem } from '../game/GardenSoilEcologySystem';
import { GardenPollinationSystem } from '../game/GardenPollinationSystem';
import { GardenPhotoMode } from '../game/GardenPhotoMode';
import { GardenSoundscapeSystem } from '../audio/GardenSoundscapeSystem';

interface GameCanvasProps {
  saveData: GameSaveData;
  activeTool: ToolType;
  onUpdateSave: (updater: (prev: GameSaveData) => GameSaveData) => void;
  onInspect: () => void;
  onGardenAction: (kind: 'water' | 'feed' | 'prune' | 'treat' | 'decorate' | 'observe' | 'plant') => void;
  cameraPreset: CameraPreset;
  plantSpecies: GardenPlantSpecies;
  photoRequest: number;
  ambienceEnabled: boolean;
  muted: boolean;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({ saveData, activeTool, onUpdateSave, onInspect, onGardenAction, cameraPreset, plantSpecies, photoRequest, ambienceEnabled, muted }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<WorldScene | null>(null);
  const treeSimRef = useRef<TreeSimulation | null>(null);
  const wildlifeSimRef = useRef<WildlifeSimulation | null>(null);
  const decoSimRef = useRef<DecorationSimulation | null>(null);
  const careEffectsRef = useRef<TreeCareEffects | null>(null);
  const gardenEffectsRef = useRef<GardenAnimationDirector | null>(null);
  const gardenDetailRef = useRef<GardenDetailSystem | null>(null);
  const atmosphereRef = useRef<SeasonalAtmosphereSystem | null>(null);
  const wildlifeDetailRef = useRef<WildlifeDetailSystem | null>(null);
  const interactionRef = useRef<GardenInteractionSystem | null>(null);
  const lightingRef = useRef<GardenLightingSystem | null>(null);
  const ecologyRef = useRef<GardenEcologySystem | null>(null);
  const qualityRef = useRef<SceneQualityController | null>(null);
  const forestFloorRef = useRef<ForestFloorSimulation | null>(null);
  const phenologyRef = useRef<TreePhenologySystem | null>(null);
  const phenologyStageRef = useRef('');
  const trunkRef = useRef<TrunkAnatomySystem | null>(null);
  const microclimateRef = useRef<GardenMicroclimateSystem | null>(null);
  const groundWildlifeRef = useRef<GroundWildlifeSimulation | null>(null);
  const cameraDirectorRef = useRef<GardenCameraDirector | null>(null);
  const plantingRef = useRef<GardenPlantingSystem | null>(null);
  const soilEcologyRef = useRef<GardenSoilEcologySystem | null>(null);
  const pollinationRef = useRef<GardenPollinationSystem | null>(null);
  const photoModeRef = useRef<GardenPhotoMode | null>(null);
  const soundscapeRef = useRef<GardenSoundscapeSystem | null>(null);
  const activeToolRef = useRef(activeTool);
  const onUpdateSaveRef = useRef(onUpdateSave);
  const onGardenActionRef = useRef(onGardenAction);
  const wildlifeDataRef = useRef(saveData.wildlife);
  activeToolRef.current = activeTool;
  onUpdateSaveRef.current = onUpdateSave;
  onGardenActionRef.current = onGardenAction;
  wildlifeDataRef.current = saveData.wildlife;

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const world = new WorldScene(container, (delta) => {
      decoSimRef.current?.animate();
      wildlifeSimRef.current?.update(delta, wildlifeDataRef.current);
      groundWildlifeRef.current?.update(delta, wildlifeDataRef.current);
      treeSimRef.current?.animate(delta, world.getWindStrength());
      careEffectsRef.current?.animate(delta);
      gardenEffectsRef.current?.animate(delta);
      gardenDetailRef.current?.animate(delta);
      atmosphereRef.current?.animate(delta);
      wildlifeDetailRef.current?.animate(delta);
      interactionRef.current?.animate(delta);
      lightingRef.current?.animate(delta);
      ecologyRef.current?.animate(delta);
      qualityRef.current?.update(delta);
      forestFloorRef.current?.animate(delta);
      phenologyRef.current?.animate(delta, world.getWindStrength());
      trunkRef.current?.animate(delta, world.getWindStrength());
      microclimateRef.current?.animate(delta);
      microclimateRef.current?.setWind(world.getWindStrength());
      cameraDirectorRef.current?.update(delta);
      soundscapeRef.current?.animate(delta);
      plantingRef.current?.animate(delta, world.getWindStrength());
      soilEcologyRef.current?.animate(delta);
      pollinationRef.current?.setWind(world.getWindStrength());
      pollinationRef.current?.animate(delta);
      gardenDetailRef.current?.setWind(world.getWindStrength());
      atmosphereRef.current?.setWindStrength(world.getWindStrength());
      wildlifeDetailRef.current?.setWind(world.getWindStrength());
    });
    worldRef.current = world;
    const lowPower = world.isSoftwareGl || window.matchMedia('(max-width: 700px)').matches;
    const cameraDirector = new GardenCameraDirector(world.camera, world.controls, world.isSoftwareGl);
    const photoMode = new GardenPhotoMode(world.renderer, world.scene, world.camera);
    const soundscape = new GardenSoundscapeSystem({ masterVolume: lowPower ? 0.22 : 0.32, lowPower });
    soundscapeRef.current = soundscape;
    soundscape.setEnvironment(saveData.weather, saveData.timeOfDay, world.getWindStrength());
    photoModeRef.current = photoMode;
    cameraDirectorRef.current = cameraDirector;
    cameraDirector.setTreeHeight(saveData.tree.height);

    const quality = new SceneQualityController(world.renderer, { lowPower });
    qualityRef.current = quality;
    const treeSim = new TreeSimulation(world.scene, lowPower);
    treeSimRef.current = treeSim;
    treeSim.updateTree(saveData.tree);
    treeSim.setWeather(saveData.weather);
    const soilEcology = new GardenSoilEcologySystem(world.scene, { lowPower, density: lowPower ? 0.5 : 1 });
    soilEcologyRef.current = soilEcology;
    soilEcology.setMoisture(saveData.tree.moisture / 100);
    soilEcology.setNutrients((saveData.tree.nutrients.nitrogen + saveData.tree.nutrients.phosphorus + saveData.tree.nutrients.potassium) / 300);
    const pollination = new GardenPollinationSystem(world.scene, lowPower);
    pollinationRef.current = pollination;
    pollination.setPlants(saveData.gardenPlants ?? []);
    pollination.setEnvironment(saveData.weather, saveData.timeOfDay, world.getWindStrength());
    const planting = new GardenPlantingSystem(world.scene, lowPower);
    plantingRef.current = planting;
    planting.setPlants(saveData.gardenPlants ?? []);
    planting.setMoisture(saveData.tree.moisture / 100);
    const forestFloor = new ForestFloorSimulation(world.scene, { lowPower, density: lowPower ? 0.58 : 1 });
    forestFloorRef.current = forestFloor;
    forestFloor.setWeather(saveData.weather);
    forestFloor.setMoisture(saveData.tree.moisture / 100);
    forestFloor.setTime(saveData.timeOfDay);
    const phenology = new TreePhenologySystem(treeSim.getDecorationAnchor(), { lowPower, detailScale: lowPower ? 0.55 : 1 });
    phenologyRef.current = phenology;
    phenology.rebuild(saveData.tree, saveData.weather);
    phenologyStageRef.current = [saveData.tree.stageIndex ?? 0, Math.round(saveData.tree.health / 20), Math.round(saveData.tree.moisture / 20)].join(':');
    const trunk = new TrunkAnatomySystem(treeSim.getDecorationAnchor(), { lowPower, detailScale: lowPower ? 0.5 : 1 });
    trunkRef.current = trunk;
    trunk.rebuild(saveData.tree, saveData.weather);
    const microclimate = new GardenMicroclimateSystem(world.scene, { lowPower, particleScale: lowPower ? 0.5 : 1 });
    microclimateRef.current = microclimate;
    microclimate.setEnvironment(saveData.weather, saveData.timeOfDay);
    microclimate.setMoisture(saveData.tree.moisture / 100);
    const careEffects = new TreeCareEffects(world.scene);
    careEffectsRef.current = careEffects;
    const gardenEffects = new GardenAnimationDirector(world.scene, world.isSoftwareGl || window.matchMedia('(max-width: 700px)').matches);
    gardenEffectsRef.current = gardenEffects;
    gardenEffects.setEnvironment(saveData.weather, saveData.timeOfDay);
    const gardenDetails = new GardenDetailSystem(world.scene, { lowPower, density: lowPower ? 0.62 : 1 });
    gardenDetailRef.current = gardenDetails;
    gardenDetails.setWeather(saveData.weather);
    gardenDetails.setMoisture(saveData.tree.moisture / 100);
    const atmosphere = new SeasonalAtmosphereSystem(world.scene, { lowPower, particleScale: lowPower ? 0.55 : 1 });
    atmosphereRef.current = atmosphere;
    atmosphere.setEnvironment(saveData.weather, saveData.timeOfDay);
    const wildlifeDetails = new WildlifeDetailSystem(world.scene, { lowPower, count: lowPower ? 5 : 10 });
    wildlifeDetailRef.current = wildlifeDetails;
    wildlifeDetails.setEnvironment(saveData.weather, saveData.timeOfDay);
    const interaction = new GardenInteractionSystem(world.scene, { lowPower, maxParticles: lowPower ? 90 : 240 });
    interactionRef.current = interaction;
    const lighting = new GardenLightingSystem(world.scene, { lowPower });
    lightingRef.current = lighting;
    lighting.setEnvironment(saveData.timeOfDay, saveData.weather);
    const ecology = new GardenEcologySystem(world.scene, { lowPower, density: lowPower ? 0.65 : 1 });
    ecologyRef.current = ecology;
    ecology.setWeather(saveData.weather);

    const wildlifeSim = new WildlifeSimulation(world.scene, saveData.wildlife);
    wildlifeSimRef.current = wildlifeSim;
    const groundWildlife = new GroundWildlifeSimulation(world.scene, saveData.wildlife, { lowPower, count: lowPower ? 1 : 3 });
    groundWildlifeRef.current = groundWildlife;
    groundWildlife.setEnvironment(saveData.weather, saveData.timeOfDay, world.getWindStrength());

    const decoSim = new DecorationSimulation(world.scene, treeSim.getDecorationAnchor());
    decoSimRef.current = decoSim;
    decoSim.setTreeShape(saveData.tree);
    decoSim.updateOrnaments(saveData.ornaments);
    decoSim.updateLights(saveData.lightsEnabled, saveData.lightPattern);

    world.updateTimeAndWeather(saveData.timeOfDay, saveData.weather);
    world.startLoop();

    // Raycaster interaction for tools
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const handleClick = (event: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / container.clientWidth) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / container.clientHeight) * 2 + 1;

      raycaster.setFromCamera(mouse, world.camera);
      // Ignore decorative particles, distant scenery and UI overlays. Prefer a
      // real tree hit; allow the soil bed around the trunk as a fallback target.
      const treeHits = raycaster.intersectObjects([treeSim.group], true);
      const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.36);
      const groundPoint = new THREE.Vector3();
      const hitGround = raycaster.ray.intersectPlane(groundPlane, groundPoint);
      const point = treeHits[0]?.point ?? (hitGround && groundPoint.x * groundPoint.x + groundPoint.z * groundPoint.z < 5.8 ? groundPoint : null);
      const insideGarden = !!hitGround && groundPoint.x * groundPoint.x + groundPoint.z * groundPoint.z < 5.8;
      if (activeToolRef.current === 'plant' && insideGarden) {
        const plantPosition = groundPoint.clone();
        onUpdateSaveRef.current((prev) => {
          const index = prev.gardenPlants?.length ?? 0;
          const species = plantSpecies;
          const placement = {
            id: 'garden-plant-' + Date.now(),
            species,
            position: { x: plantPosition.x, y: 0.42, z: plantPosition.z },
            scale: 0.78 + (index % 4) * 0.12,
            rotation: index * 1.73,
          };
          return { ...prev, xp: prev.xp + 5, gardenPlants: [...(prev.gardenPlants ?? []), placement] };
        });
        soundManager.playChime(740, 0.22);
        onGardenActionRef.current('plant');
        return;
      }

      if (point) {
        if (activeToolRef.current === 'inspect') {
          onInspect();
          onGardenActionRef.current('observe');
          return;
        }

        if (activeToolRef.current === 'water') {
          // A visible stream arcs from the watering spout to the selected tree area,
          // then leaves a dark, damp patch around the roots.
          careEffectsRef.current?.water(new THREE.Vector3(point.x, Math.max(0.55, point.y), point.z));
          interactionRef.current?.water(point.clone(), 1.15);
          soundManager.playWaterSound();
          onGardenActionRef.current('water');
          onUpdateSaveRef.current((prev) => ({
            ...prev,
            xp: prev.xp + 15,
            tree: TreeCareEngine.water(prev.tree),
          }));
        } else if (activeToolRef.current === 'ornament' || activeToolRef.current === 'present' || activeToolRef.current === 'light') {
          soundManager.playChime(880, 0.4);
          // Place ornament at clicked branch position
          onUpdateSaveRef.current((prev) => {
            const types: ('red_bauble' | 'gold_bauble' | 'silver_bauble' | 'blue_bauble' | 'bell' | 'candy_cane' | 'snowflake' | 'present' | 'star_topper')[] = [
              'red_bauble', 'gold_bauble', 'silver_bauble', 'blue_bauble', 'bell', 'candy_cane', 'snowflake', 'present',
            ];
            const randomType = activeToolRef.current === 'present' ? 'present' : activeToolRef.current === 'light' ? 'gold_bauble' : types[Math.floor(Math.random() * (types.length - 1))];
            gardenEffectsRef.current?.playDecoration(point.clone());
            onGardenActionRef.current('decorate');
            interactionRef.current?.placeDecoration(point.clone());
          const newOrnament = {
              id: 'orn_' + Date.now(),
              type: randomType,
              branchId: 'branch_' + Math.floor(point.y) + '_' + Math.round((Math.atan2(point.z, point.x) + Math.PI) / (Math.PI / 4)),
              position: { x: point.x, y: randomType === 'present' ? 0.48 : Math.max(1.0, point.y), z: point.z },
            };
            const updatedOrnaments = [...prev.ornaments, newOrnament];
            return {
              ...prev,
              xp: prev.xp + 25,
              ornaments: updatedOrnaments,
              lightsEnabled: activeToolRef.current === 'light' ? true : prev.lightsEnabled,
            };
          });
        } else if (activeToolRef.current === 'fertilizer') {
          gardenEffectsRef.current?.playFertilize(point.clone());
          interactionRef.current?.fertilize(point.clone());
          gardenDetailRef.current?.spawnPollen(point.clone(), 18);
          soundManager.playChime(659.25, 0.3);
          onGardenActionRef.current('feed');
          onUpdateSaveRef.current((prev) => ({
            ...prev,
            xp: prev.xp + 20,
            tree: TreeCareEngine.fertilize(prev.tree),
          }));
        } else if (activeToolRef.current === 'prune') {
          // Show oversized garden shears closing at the selected branch and
          // scatter small needles/leaves that flutter down to the ground.
          careEffectsRef.current?.shear(point.clone());
          interactionRef.current?.prune(point.clone());
          atmosphereRef.current?.spawnLeafBurst(point.clone(), 16);
          soundManager.playSnip();
          onGardenActionRef.current('prune');
          onUpdateSaveRef.current((prev) => ({
            ...prev,
            xp: prev.xp + 10,
            tree: TreeCareEngine.prune(prev.tree),
          }));
        } else if (activeToolRef.current === 'pest') {
          gardenEffectsRef.current?.playPestTreatment(point.clone());
          soundManager.playChime(520, 0.25);
          onGardenActionRef.current('treat');
          onUpdateSaveRef.current((prev) => ({
            ...prev,
            xp: prev.xp + 12,
            tree: TreeCareEngine.treatPests(prev.tree),
          }));
        }
      }
    };

    container.addEventListener('click', handleClick);

    return () => {
      container.removeEventListener('click', handleClick);
      wildlifeSim.dispose();
      groundWildlife.dispose();
      cameraDirector.dispose();
      photoMode.dispose();
      soundscape.dispose();
      planting.dispose();
      pollination.dispose();
      soilEcology.dispose();
      decoSim.dispose();
      careEffects.dispose();
      gardenEffects.dispose();
      gardenDetails.dispose();
      atmosphere.dispose();
      wildlifeDetails.dispose();
      interaction.dispose();
      lighting.dispose();
      ecology.dispose();
      quality.dispose();
      forestFloor.dispose();
      phenology.dispose();
      trunk.dispose();
      microclimate.dispose();
      careEffectsRef.current = null;
      gardenEffectsRef.current = null;
      gardenDetailRef.current = null;
      atmosphereRef.current = null;
      wildlifeDetailRef.current = null;
      interactionRef.current = null;
      lightingRef.current = null;
      ecologyRef.current = null;
      qualityRef.current = null;
      forestFloorRef.current = null;
      phenologyRef.current = null;
      phenologyStageRef.current = '';
      trunkRef.current = null;
      microclimateRef.current = null;
      groundWildlifeRef.current = null;
      cameraDirectorRef.current = null;
      plantingRef.current = null;
      pollinationRef.current = null;
      photoModeRef.current = null;
      soundscapeRef.current = null;
      soilEcologyRef.current = null;
      world.stopLoop();
      worldRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (photoRequest > 0) photoModeRef.current?.capture();
  }, [photoRequest]);

  useEffect(() => {
    if (ambienceEnabled) soundscapeRef.current?.start();
    else soundscapeRef.current?.stop();
  }, [ambienceEnabled]);

  useEffect(() => {
    soundscapeRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    cameraDirectorRef.current?.setPreset(cameraPreset);
  }, [cameraPreset]);

  useEffect(() => {
    gardenEffectsRef.current?.setEnvironment(saveData.weather, saveData.timeOfDay);
    gardenDetailRef.current?.setWeather(saveData.weather);
    atmosphereRef.current?.setEnvironment(saveData.weather, saveData.timeOfDay);
    wildlifeDetailRef.current?.setEnvironment(saveData.weather, saveData.timeOfDay);
    lightingRef.current?.setEnvironment(saveData.timeOfDay, saveData.weather);
    ecologyRef.current?.setWeather(saveData.weather);
    forestFloorRef.current?.setWeather(saveData.weather);
    phenologyRef.current?.setWeather(saveData.weather);
    forestFloorRef.current?.setTime(saveData.timeOfDay);
    microclimateRef.current?.setEnvironment(saveData.weather, saveData.timeOfDay);
    pollinationRef.current?.setEnvironment(saveData.weather, saveData.timeOfDay);
    soundscapeRef.current?.setEnvironment(saveData.weather, saveData.timeOfDay, worldRef.current?.getWindStrength() ?? 0.2);
    groundWildlifeRef.current?.setEnvironment(saveData.weather, saveData.timeOfDay);
    phenologyRef.current?.setWeather(saveData.weather);
    trunkRef.current?.setWeather(saveData.weather);
  }, [saveData.weather, saveData.timeOfDay]);

  useEffect(() => {
    if (containerRef.current) containerRef.current.style.cursor = activeTool === 'inspect' ? 'help' : 'crosshair';
  }, [activeTool]);

  // Keep each scene subsystem in sync without rebuilding ornaments/lights on every care tick.
  useEffect(() => {
    treeSimRef.current?.updateTree(saveData.tree);
    cameraDirectorRef.current?.setTreeHeight(saveData.tree.height);
    treeSimRef.current?.setWeather(saveData.weather);
    decoSimRef.current?.setTreeShape(saveData.tree);
    gardenDetailRef.current?.setMoisture(saveData.tree.moisture / 100);
    soilEcologyRef.current?.setMoisture(saveData.tree.moisture / 100);
    soilEcologyRef.current?.setNutrients((saveData.tree.nutrients.nitrogen + saveData.tree.nutrients.phosphorus + saveData.tree.nutrients.potassium) / 300);
    forestFloorRef.current?.setMoisture(saveData.tree.moisture / 100);
    microclimateRef.current?.setMoisture(saveData.tree.moisture / 100);
    const nextPhenologyStage = [saveData.tree.stageIndex ?? 0, Math.round(saveData.tree.health / 20), Math.round(saveData.tree.moisture / 20)].join(':');
    if (nextPhenologyStage !== phenologyStageRef.current) {
      phenologyRef.current?.rebuild(saveData.tree, saveData.weather);
      trunkRef.current?.rebuild(saveData.tree, saveData.weather);
      phenologyStageRef.current = nextPhenologyStage;
    }
    worldRef.current?.updateTimeAndWeather(saveData.timeOfDay, saveData.weather);
  }, [saveData.tree, saveData.timeOfDay, saveData.weather]);

  useEffect(() => {
    plantingRef.current?.setPlants(saveData.gardenPlants ?? []);
    plantingRef.current?.setMoisture(saveData.tree.moisture / 100);
    pollinationRef.current?.setPlants(saveData.gardenPlants ?? []);
  }, [saveData.gardenPlants]);

  useEffect(() => {
    decoSimRef.current?.updateOrnaments(saveData.ornaments);
  }, [saveData.ornaments]);

  useEffect(() => {
    decoSimRef.current?.updateLights(saveData.lightsEnabled, saveData.lightPattern);
  }, [saveData.lightsEnabled, saveData.lightPattern]);

  return <div ref={containerRef} className="absolute inset-0 w-full h-full overflow-hidden" />;
};
