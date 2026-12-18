import { useState, useEffect, useRef } from 'react';
import { GameState, GameSaveData, ToolType } from './types';
import { StorageService, DEFAULT_SAVE } from './services/StorageService';
import { soundManager } from './audio/SoundManager';
import { TreeCareEngine } from './game/TreeCareEngine';
import { TitleScreen } from './components/TitleScreen';
import { HUD } from './components/HUD';
import { ControlDock } from './components/ControlDock';
import { GameCanvas } from './components/GameCanvas';
import { TreePanel } from './components/TreePanel';
import { WildlifePanel } from './components/WildlifePanel';
import { InventoryModal } from './components/InventoryModal';
import { GardenQuestDirector, GardenObjective, GardenProgressSnapshot, GardenObjectiveKind } from './game/GardenQuestDirector';
import { GardenQuestPanel } from './components/GardenQuestPanel';
import { CameraPreset } from './game/GardenCameraDirector';
import { GardenPlantSpecies } from './types';
import { getGardenWeatherForecast } from './game/GardenWeatherForecast';
import { createCareHistoryEntry } from './game/TreeCareHistory';
import { GardenAchievementDirector, GardenAchievement } from './game/GardenAchievementDirector';

export default function App() {
  const [gameState, setGameState] = useState<GameState>('title');
  const [saveData, setSaveData] = useState<GameSaveData>(DEFAULT_SAVE);
  const [saveReady, setSaveReady] = useState(false);
  const [activeTool, setActiveTool] = useState<ToolType>('water');
  const [muted, setMuted] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [plantSpecies, setPlantSpecies] = useState<GardenPlantSpecies>('snowdrop');
  const [photoRequest, setPhotoRequest] = useState(0);
  const [ambienceEnabled, setAmbienceEnabled] = useState(false);
  const [xrStatus, setXrStatus] = useState<'idle' | 'starting' | 'ready' | 'error'>('idle');
  const questDirectorRef = useRef(new GardenQuestDirector());
  const achievementDirectorRef = useRef(new GardenAchievementDirector());
  const [gardenAchievements, setGardenAchievements] = useState<GardenAchievement[]>([]);
  const [questObjectives, setQuestObjectives] = useState<GardenObjective[]>(() => questDirectorRef.current.getObjectives(0));
  const [questSnapshot, setQuestSnapshot] = useState<GardenProgressSnapshot>(() => questDirectorRef.current.snapshot(0, 'snow', 14, DEFAULT_SAVE.tree));

  // Active modals
  const [activeModal, setActiveModal] = useState<'none' | 'tree' | 'wildlife' | 'inventory' | 'quests'>('none');

  useEffect(() => {
    let active = true;
    StorageService.loadGame().then((data) => {
      if (active) {
        setSaveData(data);
        achievementDirectorRef.current = new GardenAchievementDirector(data.achievementIds ?? []);
        const achievementResult = achievementDirectorRef.current.evaluate(data.tree, data.wildlife, data.gardenPlants ?? [], data.careHistory ?? [], data.xp);
        setGardenAchievements(achievementResult.achievements);
        questDirectorRef.current = new GardenQuestDirector({
          progress: data.questProgress,
          claimed: data.questClaimed,
          unlockedMilestones: data.questMilestones,
          previousStage: data.tree.stageIndex ?? 0,
          previousWeather: data.weather,
          lastObservedXp: data.xp,
        });
        setSaveData((prev) => ({ ...prev, xp: prev.xp + achievementResult.newlyUnlocked.reduce((sum, item) => sum + item.rewardXp, 0), achievementIds: achievementResult.unlockedIds }));
        setQuestObjectives(questDirectorRef.current.getObjectives(data.tree.stageIndex ?? 0));
        setQuestSnapshot(questDirectorRef.current.snapshot(data.xp, data.weather, data.timeOfDay, data.tree));
        setSaveReady(true);
      }
    }).catch((error) => {
      console.error('Could not load the saved garden:', error);
      if (active) setSaveReady(true);
    });
    return () => { active = false; };
  }, []);

  // Advance the living tree while the garden is open. The simulation uses a fixed, capped timestep.
  useEffect(() => {
    if (gameState !== 'playing') return;
    const timer = window.setInterval(() => {
      setSaveData((prev) => ({
        ...prev,
        timestamp: Date.now(),
        tree: TreeCareEngine.advance(prev.tree, 5, prev.weather),
        timeOfDay: (prev.timeOfDay + 1 / 24) % 24,
        weather: (['snow', 'sunny', 'windy', 'frost'] as const)[Math.floor(Date.now() / 180000) % 4],
      }));
    }, 5000);
    return () => window.clearInterval(timer);
  }, [gameState]);

  // Auto-save periodically
  useEffect(() => {
    // Never write the initial default state over an existing save while IndexedDB
    // is still loading. This also keeps first-run and returning-player paths safe.
    if (!saveReady) return;
    const timer = window.setTimeout(() => {
      StorageService.saveGame(saveData).catch((error) => console.error('Garden auto-save failed:', error));
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [saveData, saveReady]);

  const handleGardenAction = (kind: 'water' | 'feed' | 'prune' | 'treat' | 'decorate' | 'observe' | 'plant') => {
    const reward = questDirectorRef.current.recordAction(kind, 1);
    const state = questDirectorRef.current.serialize();
    const nextXp = saveData.xp + reward;
    const stage = saveData.tree.stageIndex ?? 0;
    setSaveData((prev) => ({
      ...prev,
      xp: prev.xp + reward,
      questProgress: state.progress,
      questClaimed: state.claimed,
      questMilestones: prev.questMilestones ?? [],
      careHistory: [...(prev.careHistory ?? []), createCareHistoryEntry(kind, prev.tree)].slice(-80),
    }));
    setQuestObjectives(questDirectorRef.current.getObjectives(stage));
    setQuestSnapshot(questDirectorRef.current.snapshot(nextXp, saveData.weather, saveData.timeOfDay, saveData.tree));
  };

  useEffect(() => {
    const evaluation = achievementDirectorRef.current.evaluate(
      saveData.tree,
      saveData.wildlife,
      saveData.gardenPlants ?? [],
      saveData.careHistory ?? [],
      saveData.xp,
    );
    const achievementReward = evaluation.newlyUnlocked.reduce((sum, item) => sum + item.rewardXp, 0);
    setGardenAchievements(evaluation.achievements);
    if (achievementReward > 0 || evaluation.unlockedIds.length !== (saveData.achievementIds ?? []).length) {
      setSaveData((prev) => ({ ...prev, xp: prev.xp + achievementReward, achievementIds: evaluation.unlockedIds }));
    }
  }, [saveData.tree.stageIndex, saveData.wildlife, saveData.gardenPlants, saveData.careHistory, saveData.xp]);

  useEffect(() => {
    const director = questDirectorRef.current;
    let reward = director.syncTree(saveData.tree);
    reward += director.syncWeather(saveData.weather);
    reward += director.syncExperience(saveData.xp);
    const state = director.serialize();
    const milestones = director.getMilestones(
      Math.max(1, Math.floor(Math.sqrt(Math.max(0, saveData.xp) / 40)) + 1),
      saveData.tree.stageIndex ?? 0,
    ).filter((item) => item.unlocked).map((item) => item.id);
    setSaveData((prev) => ({
      ...prev,
      xp: prev.xp + reward,
      questProgress: state.progress,
      questClaimed: state.claimed,
      questMilestones: milestones,
    }));
    setQuestObjectives(director.getObjectives(saveData.tree.stageIndex ?? 0));
    setQuestSnapshot(director.snapshot(saveData.xp + reward, saveData.weather, saveData.timeOfDay, saveData.tree));
  }, [saveData.tree.stageIndex, saveData.weather, saveData.xp]);

  const handleEnterXR = async () => {
    if (xrStatus === 'starting' || xrStatus === 'ready') return;
    setXrStatus('starting');
    try {
      // Load XR Blocks only when the player explicitly enters XR. Importing the
      // XR runtime during normal page startup can fail on browsers without WebXR.
      const { startXRExperience } = await import('./game/XRExperience');
      await startXRExperience(saveData);
      setXrStatus('ready');
    }
    catch (error) { console.error('XR Blocks could not start:', error); setXrStatus('error'); }
  };

  const handleToggleMute = () => {
    const newMuted = !muted;
    setMuted(newMuted);
    soundManager.setMuted(newMuted);
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans select-none">
      {gameState === 'title' && (
        <TitleScreen
          onStart={() => setGameState('playing')}
          muted={muted}
          onToggleMute={handleToggleMute}
        />
      )}

      {gameState === 'playing' && (
        <>
          <GameCanvas
            saveData={saveData}
            activeTool={activeTool}
            onUpdateSave={(updater) => setSaveData(updater)}
            onInspect={() => setActiveModal('tree')}
            onGardenAction={handleGardenAction}
            cameraPreset={cameraPreset}
            plantSpecies={plantSpecies}
            photoRequest={photoRequest}
            ambienceEnabled={ambienceEnabled}
            muted={muted}
          />

          <HUD
            tree={saveData.tree}
            timeOfDay={saveData.timeOfDay}
            weather={saveData.weather}
            xp={saveData.xp}
            muted={muted}
            onToggleMute={handleToggleMute}
            onEnterXR={handleEnterXR}
            xrStatus={xrStatus}
            forecast={getGardenWeatherForecast(saveData.weather, saveData.timeOfDay, saveData.tree.age)}
          />

          <ControlDock
            activeTool={activeTool}
            onSelectTool={(tool) => setActiveTool(tool)}
            onOpenInventory={() => setActiveModal('inventory')}
            onOpenTreePanel={() => setActiveModal('tree')}
            onOpenWildlifePanel={() => setActiveModal('wildlife')}
            onOpenQuests={() => setActiveModal('quests')}
            plantSpecies={plantSpecies}
            onSelectPlantSpecies={setPlantSpecies}
            onCapturePhoto={() => setPhotoRequest((value) => value + 1)}
            ambienceEnabled={ambienceEnabled}
            onToggleAmbience={() => setAmbienceEnabled((value) => !value)}
            onCycleCamera={() => setCameraPreset((current) => {
              const presets: CameraPreset[] = ['overview', 'portrait', 'canopy', 'forest-floor', 'cinematic'];
              return presets[(presets.indexOf(current) + 1) % presets.length];
            })}
          />
        </>
      )}

      {activeModal === 'tree' && (
        <TreePanel tree={saveData.tree} xp={saveData.xp} weather={saveData.weather} careHistory={saveData.careHistory ?? []} onSelectSpecies={(speciesId) => setSaveData((prev) => ({ ...prev, tree: { ...prev.tree, speciesId } }))} onClose={() => setActiveModal('none')} />
      )}

      {activeModal === 'wildlife' && (
        <WildlifePanel wildlife={saveData.wildlife} tree={saveData.tree} plants={saveData.gardenPlants ?? []} weather={saveData.weather} onClose={() => setActiveModal('none')} />
      )}

      {activeModal === 'quests' && (
        <GardenQuestPanel objectives={questObjectives} progress={questSnapshot} achievements={gardenAchievements} onClose={() => setActiveModal('none')} />
      )}

      {activeModal === 'inventory' && (
        <InventoryModal inventory={saveData.inventory} onClose={() => setActiveModal('none')} />
      )}
    </main>
  );
}
