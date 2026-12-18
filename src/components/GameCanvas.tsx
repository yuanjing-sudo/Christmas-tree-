import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { WorldScene } from '../game/WorldScene';
import { TreeSimulation } from '../game/TreeSimulation';
import { WildlifeSimulation } from '../game/WildlifeSimulation';
import { DecorationSimulation } from '../game/DecorationSimulation';
import { GameSaveData, ToolType, WeatherType } from '../types';
import { soundManager } from '../audio/SoundManager';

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

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const world = new WorldScene(container, () => {
      decoSimRef.current?.animateLights();
    });
    worldRef.current = world;

    const treeSim = new TreeSimulation(world.scene);
    treeSimRef.current = treeSim;
    treeSim.updateTree(saveData.tree);

    const wildlifeSim = new WildlifeSimulation(world.scene);
    wildlifeSimRef.current = wildlifeSim;

    const decoSim = new DecorationSimulation(world.scene);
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

        if (activeTool === 'water') {
          soundManager.playWaterSound();
          onUpdateSave((prev) => {
            const newMoisture = Math.min(100, prev.tree.moisture + 20);
            const newHealth = Math.min(100, prev.tree.health + 5);
            const newProgress = Math.min(100, prev.tree.growthProgress + 10);
            let newStage = prev.tree.stage;

            // Stage progression logic
            if (newProgress >= 100) {
              if (newStage === 'seed') newStage = 'germination';
              else if (newStage === 'germination') newStage = 'seedling';
              else if (newStage === 'seedling') newStage = 'young_tree';
              else if (newStage === 'young_tree') newStage = 'mature_tree';
            }

            return {
              ...prev,
              xp: prev.xp + 15,
              tree: {
                ...prev.tree,
                moisture: newMoisture,
                health: newHealth,
                growthProgress: newProgress >= 100 ? 0 : newProgress,
                stage: newStage,
              },
            };
          });
        } else if (activeTool === 'ornament' || activeTool === 'light') {
          soundManager.playChime(880, 0.4);
          // Place ornament at clicked branch position
          onUpdateSave((prev) => {
            const types: ('red_bauble' | 'gold_bauble' | 'silver_bauble' | 'blue_bauble' | 'bell' | 'star_topper')[] = [
              'red_bauble',
              'gold_bauble',
              'silver_bauble',
              'blue_bauble',
              'bell',
            ];
            const randomType = activeTool === 'light' ? 'gold_bauble' : types[Math.floor(Math.random() * types.length)];
            const newOrnament = {
              id: 'orn_' + Date.now(),
              type: randomType,
              branchId: 'branch_' + Math.floor(Math.random() * 10),
              position: { x: point.x, y: Math.max(1.0, point.y), z: point.z },
            };
            const updatedOrnaments = [...prev.ornaments, newOrnament];
            decoSim.updateOrnaments(updatedOrnaments);
            return {
              ...prev,
              xp: prev.xp + 25,
              ornaments: updatedOrnaments,
              lightsEnabled: activeTool === 'light' ? true : prev.lightsEnabled,
            };
          });
        } else if (activeTool === 'fertilizer') {
          soundManager.playChime(659.25, 0.3);
          onUpdateSave((prev) => ({
            ...prev,
            xp: prev.xp + 20,
            tree: {
              ...prev.tree,
              nutrients: {
                nitrogen: Math.min(100, prev.tree.nutrients.nitrogen + 25),
                phosphorus: Math.min(100, prev.tree.nutrients.phosphorus + 25),
                potassium: Math.min(100, prev.tree.nutrients.potassium + 25),
              },
            },
          }));
        } else if (activeTool === 'prune') {
          soundManager.playSnip();
          onUpdateSave((prev) => ({
            ...prev,
            xp: prev.xp + 10,
            tree: {
              ...prev.tree,
              health: Math.min(100, prev.tree.health + 10),
            },
          }));
        }
      }
    };

    container.addEventListener('click', handleClick);

    return () => {
      container.removeEventListener('click', handleClick);
      world.stopLoop();
      worldRef.current = null;
    };
  }, []);

  // Update simulation when saveData changes
  useEffect(() => {
    if (treeSimRef.current) {
      treeSimRef.current.updateTree(saveData.tree);
    }
    if (worldRef.current) {
      worldRef.current.updateTimeAndWeather(saveData.timeOfDay, saveData.weather);
    }
    if (decoSimRef.current) {
      decoSimRef.current.updateLights(saveData.lightsEnabled, saveData.lightPattern);
    }
  }, [saveData]);

  return <div ref={containerRef} className="absolute inset-0 w-full h-full overflow-hidden" />;
};
