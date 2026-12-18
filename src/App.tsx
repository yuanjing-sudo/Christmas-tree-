import { useState, useEffect } from 'react';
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

export default function App() {
  const [gameState, setGameState] = useState<GameState>('title');
  const [saveData, setSaveData] = useState<GameSaveData>(DEFAULT_SAVE);
  const [saveReady, setSaveReady] = useState(false);
  const [activeTool, setActiveTool] = useState<ToolType>('water');
  const [muted, setMuted] = useState(false);
  const [xrStatus, setXrStatus] = useState<'idle' | 'starting' | 'ready' | 'error'>('idle');

  // Active modals
  const [activeModal, setActiveModal] = useState<'none' | 'tree' | 'wildlife' | 'inventory'>('none');

  useEffect(() => {
    let active = true;
    StorageService.loadGame().then((data) => {
      if (active) {
        setSaveData(data);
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
          />

          <ControlDock
            activeTool={activeTool}
            onSelectTool={(tool) => setActiveTool(tool)}
            onOpenInventory={() => setActiveModal('inventory')}
            onOpenTreePanel={() => setActiveModal('tree')}
            onOpenWildlifePanel={() => setActiveModal('wildlife')}
          />
        </>
      )}

      {activeModal === 'tree' && (
        <TreePanel tree={saveData.tree} xp={saveData.xp} onClose={() => setActiveModal('none')} />
      )}

      {activeModal === 'wildlife' && (
        <WildlifePanel wildlife={saveData.wildlife} onClose={() => setActiveModal('none')} />
      )}

      {activeModal === 'inventory' && (
        <InventoryModal inventory={saveData.inventory} onClose={() => setActiveModal('none')} />
      )}
    </main>
  );
}
