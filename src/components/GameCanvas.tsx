import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { WorldScene } from '../game/WorldScene';
import { TreeSimulation } from '../game/TreeSimulation';
import { WildlifeSimulation } from '../game/WildlifeSimulation';
import { DecorationSimulation } from '../game/DecorationSimulation';
import { GameSaveData, ToolType, WeatherType } from '../types';
import { soundManager } from '../audio/SoundManager';
import { TreeCareEngine } from '../game/TreeCareEngine';

interface GameCanvasProps {
  saveData: GameSaveData;
  activeTool: ToolType;
  onUpdateSave: (updater: (prev: GameSaveData) => GameSaveData) => void;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({ saveData, activeTool, onUpdateSave }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<WorldScene | null>(null);
  const treeSimRef = useRef<TreeSimulation | null>(null);
  const wildlifeSimRef = useRef<WildlifeSimulation | null>(null);
  const decoSimRef = useRef<DecorationSimulation | null>(null);
  const activeToolRef = useRef(activeTool);
  const onUpdateSaveRef = useRef(onUpdateSave);
  const wildlifeDataRef = useRef(saveData.wildlife);
  activeToolRef.current = activeTool;
  onUpdateSaveRef.current = onUpdateSave;
  wildlifeDataRef.current = saveData.wildlife;

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const world = new WorldScene(container, (delta) => {
      decoSimRef.current?.animateLights();
      wildlifeSimRef.current?.update(delta, wildlifeDataRef.current);
      treeSimRef.current?.animate(delta, world.getWindStrength());
    });
    worldRef.current = world;

    const treeSim = new TreeSimulation(world.scene);
    treeSimRef.current = treeSim;
    treeSim.updateTree(saveData.tree);

    const wildlifeSim = new WildlifeSimulation(world.scene, saveData.wildlife);
    wildlifeSimRef.current = wildlifeSim;

    const decoSim = new DecorationSimulation(world.scene, treeSim.getDecorationAnchor());
    decoSimRef.current = decoSim;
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
      const intersects = raycaster.intersectObjects(world.scene.children, true);

      if (intersects.length > 0) {
        const point = intersects[0].point;

        if (activeToolRef.current === 'water') {
          soundManager.playWaterSound();
          onUpdateSaveRef.current((prev) => ({
            ...prev,
            xp: prev.xp + 15,
            tree: TreeCareEngine.water(prev.tree),
          }));
        } else if (activeToolRef.current === 'ornament' || activeToolRef.current === 'light') {
          soundManager.playChime(880, 0.4);
          // Place ornament at clicked branch position
          onUpdateSaveRef.current((prev) => {
            const types: ('red_bauble' | 'gold_bauble' | 'silver_bauble' | 'blue_bauble' | 'bell' | 'candy_cane' | 'snowflake' | 'present' | 'star_topper')[] = [
              'red_bauble', 'gold_bauble', 'silver_bauble', 'blue_bauble', 'bell', 'candy_cane', 'snowflake', 'present',
            ];
            const randomType = activeToolRef.current === 'light' ? 'gold_bauble' : types[Math.floor(Math.random() * types.length)];
            const newOrnament = {
              id: 'orn_' + Date.now(),
              type: randomType,
              branchId: 'branch_' + Math.floor(point.y) + '_' + Math.round((Math.atan2(point.z, point.x) + Math.PI) / (Math.PI / 4)),
              position: { x: point.x, y: Math.max(1.0, point.y), z: point.z },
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
          soundManager.playChime(659.25, 0.3);
          onUpdateSaveRef.current((prev) => ({
            ...prev,
            xp: prev.xp + 20,
            tree: TreeCareEngine.fertilize(prev.tree),
          }));
        } else if (activeToolRef.current === 'prune') {
          soundManager.playSnip();
          onUpdateSaveRef.current((prev) => ({
            ...prev,
            xp: prev.xp + 10,
            tree: TreeCareEngine.prune(prev.tree),
          }));
        } else if (activeToolRef.current === 'pest') {
          soundManager.playChime(520, 0.25);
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
      decoSim.dispose();
      world.stopLoop();
      worldRef.current = null;
    };
  }, []);

  // Keep each scene subsystem in sync without rebuilding ornaments/lights on every care tick.
  useEffect(() => {
    treeSimRef.current?.updateTree(saveData.tree);
    worldRef.current?.updateTimeAndWeather(saveData.timeOfDay, saveData.weather);
  }, [saveData.tree, saveData.timeOfDay, saveData.weather]);

  useEffect(() => {
    decoSimRef.current?.updateOrnaments(saveData.ornaments);
  }, [saveData.ornaments]);

  useEffect(() => {
    decoSimRef.current?.updateLights(saveData.lightsEnabled, saveData.lightPattern);
  }, [saveData.lightsEnabled, saveData.lightPattern]);

  return <div ref={containerRef} className="absolute inset-0 w-full h-full overflow-hidden" />;
};
