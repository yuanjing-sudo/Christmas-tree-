import React, { useState } from 'react';
import { Droplets, Sparkles, Scissors, Shield, Gift, Sun, Package, Trees, ChevronUp, ChevronDown, BookOpen, Camera, Flower2, ImageDown, Music2 } from 'lucide-react';
import { ToolType, GardenPlantSpecies } from '../types';
import { GARDEN_PLANT_CATALOG } from '../game/GardenPlantingSystem';

interface ControlDockProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  onOpenInventory: () => void;
  onOpenTreePanel: () => void;
  onOpenWildlifePanel: () => void;
  onOpenQuests: () => void;
  onCycleCamera: () => void;
  plantSpecies: GardenPlantSpecies;
  onSelectPlantSpecies: (species: GardenPlantSpecies) => void;
  onCapturePhoto: () => void;
  ambienceEnabled: boolean;
  onToggleAmbience: () => void;
}

export const ControlDock: React.FC<ControlDockProps> = ({
  activeTool,
  onSelectTool,
  onOpenInventory,
  onOpenTreePanel,
  onOpenWildlifePanel,
  onOpenQuests,
  onCycleCamera,
  plantSpecies,
  onSelectPlantSpecies,
  onCapturePhoto,
  ambienceEnabled,
  onToggleAmbience,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  const tools: { id: ToolType; name: string; icon: React.ReactNode }[] = [
    { id: 'inspect', name: 'Inspect', icon: <Trees className="w-5 h-5" /> },
    { id: 'water', name: 'Water', icon: <Droplets className="w-5 h-5" /> },
    { id: 'fertilizer', name: 'Fertilize', icon: <Sparkles className="w-5 h-5" /> },
    { id: 'prune', name: 'Prune', icon: <Scissors className="w-5 h-5" /> },
    { id: 'pest', name: 'Pest Care', icon: <Shield className="w-5 h-5" /> },
    { id: 'ornament', name: 'Ornaments', icon: <Gift className="w-5 h-5" /> },
    { id: 'present', name: 'Place Present', icon: <Gift className="w-5 h-5 text-pink-300" /> },
    { id: 'light', name: 'Fairy Lights', icon: <Sun className="w-5 h-5" /> },
    { id: 'plant', name: 'Plant Flora', icon: <Flower2 className="w-5 h-5 text-pink-300" /> },
  ];

  return (
    <div className="absolute bottom-2 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none safe-area-bottom">
      {/* Collapse Toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Show garden controls' : 'Hide garden controls'}
        className="pointer-events-auto mb-2 px-3 py-1 bg-slate-900/80 hover:bg-slate-800 text-slate-300 rounded-t-lg border-t border-x border-slate-800 text-xs font-medium flex items-center gap-1.5 shadow-lg transition-colors cursor-pointer"
      >
        <span>{collapsed ? 'Show Controls' : 'Hide Controls'}</span>
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {/* Dock Body */}
      <div
        className={`pointer-events-auto transition-all duration-300 ease-in-out bg-slate-900/85 backdrop-blur-xl p-2 sm:p-3 rounded-2xl border border-slate-800 shadow-2xl flex items-center gap-2 md:gap-3 flex-nowrap justify-start sm:justify-center max-w-[calc(100vw-1rem)] overflow-x-auto overscroll-x-contain ${
          collapsed ? 'opacity-0 translate-y-10 pointer-events-none h-0 p-0 overflow-hidden' : 'opacity-100 translate-y-0'
        }`}
      >
        {activeTool === 'plant' && (
          <div className="flex min-w-[132px] flex-col gap-1 px-2">
            <span className="text-[10px] font-medium text-slate-400">Plant species</span>
            <select
              value={plantSpecies}
              onChange={(event) => onSelectPlantSpecies(event.target.value as GardenPlantSpecies)}
              aria-label="Choose plant species"
              className="max-w-[150px] rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-[11px] text-white"
            >
              {GARDEN_PLANT_CATALOG.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
            </select>
          </div>
        )}
        {tools.map((tool) => {
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              onClick={() => onSelectTool(tool.id)}
              aria-pressed={isActive}
              aria-label={`${tool.name} tool`}
              className={`flex flex-col items-center gap-1 px-3 py-3 sm:py-2 rounded-xl transition-all cursor-pointer min-w-[68px] touch-manipulation ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/50 scale-105'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
              title={tool.name}
            >
              {tool.icon}
              <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">{tool.name}</span>
            </button>
          );
        })}

        <div className="w-px h-8 bg-slate-700 mx-1"></div>

        <button
          onClick={onOpenInventory}
          aria-label="Open inventory"
          className="flex flex-col items-center gap-1 px-3 py-2 rounded-xl bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white transition-all cursor-pointer"
          title="Inventory"
        >
          <Package className="w-5 h-5 text-amber-400" />
          <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">Inventory</span>
        </button>

        <button
          onClick={onOpenTreePanel}
          aria-label="Open tree status"
          className="flex flex-col items-center gap-1 px-3 py-2 rounded-xl bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white transition-all cursor-pointer"
          title="Tree Status"
        >
          <Trees className="w-5 h-5 text-emerald-400" />
          <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">Tree Specs</span>
        </button>

        <button
          onClick={onOpenWildlifePanel}
          aria-label="Open ecosystem status"
          className="flex flex-col items-center gap-1 px-3 py-2 rounded-xl bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white transition-all cursor-pointer"
          title="Ecosystem"
        >
          <Sparkles className="w-5 h-5 text-sky-400" />
          <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">Ecosystem</span>
        </button>

        <button
          onClick={onOpenQuests}
          aria-label="Open garden journal"
          className="flex flex-col items-center gap-1 px-3 py-2 rounded-xl bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white transition-all cursor-pointer"
          title="Garden Journal"
        >
          <BookOpen className="w-5 h-5 text-amber-300" />
          <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">Journal</span>
        </button>

        <button
          onClick={onCycleCamera}
          aria-label="Cycle camera view"
          className="flex flex-col items-center gap-1 px-3 py-2 rounded-xl bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white transition-all cursor-pointer"
          title="Camera Views"
        >
          <Camera className="w-5 h-5 text-sky-300" />
          <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">Views</span>
        </button>

        <button
          onClick={onCapturePhoto}
          aria-label="Save a garden screenshot"
          className="flex flex-col items-center gap-1 px-3 py-2 rounded-xl bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white transition-all cursor-pointer"
          title="Save Photo"
        >
          <ImageDown className="w-5 h-5 text-emerald-300" />
          <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">Photo</span>
        </button>

        <button
          onClick={onToggleAmbience}
          aria-label={ambienceEnabled ? "Turn garden ambience off" : "Turn garden ambience on"}
          className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-all cursor-pointer ${ambienceEnabled ? 'bg-emerald-900/70 text-emerald-100' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'}`}
          title="Natural Ambience"
        >
          <Music2 className="w-5 h-5 text-emerald-300" />
          <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">Ambience</span>
        </button>
      </div>
    </div>
  );
};
