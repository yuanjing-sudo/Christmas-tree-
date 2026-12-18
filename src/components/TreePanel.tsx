import React from 'react';
import { X, Trees, Shield, Droplets, Sparkles, Award } from 'lucide-react';
import { TreeData } from '../types';
import { getGrowthStageName } from '../game/TreeCareEngine';

interface TreePanelProps {
  tree: TreeData;
  xp: number;
  onClose: () => void;
}

export const TreePanel: React.FC<TreePanelProps> = ({ tree, xp, onClose }) => {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 select-none">
      <div className="relative max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl text-white space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <Trees className="w-6 h-6 text-emerald-400" />
            <h2 className="text-lg font-bold">Tree Inspection & Status</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="flex justify-between items-center bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50">
            <span className="text-slate-400 text-sm">Growth Stage</span>
            <span className="font-semibold text-emerald-400 capitalize">{getGrowthStageName(tree.stageIndex ?? 0)}</span>
          </div>

          <div className="flex justify-between items-center bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50">
            <span className="text-slate-400 text-sm">Milestone</span>
            <span className="font-semibold text-emerald-300">{Math.min(31, (tree.stageIndex ?? 0) + 1)} / 31</span>
          </div>

          <div className="flex justify-between items-center bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50">
            <span className="text-slate-400 text-sm">Tree Height</span>
            <span className="font-semibold text-slate-200">{tree.height.toFixed(1)} meters</span>
          </div>

          <div className="space-y-1.5 bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50">
            <div className="flex justify-between text-sm">
              <span className="text-slate-400 flex items-center gap-1.5"><Shield className="w-4 h-4 text-emerald-400" /> Health</span>
              <span className="font-semibold">{Math.round(tree.health)}%</span>
            </div>
            <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-full transition-all duration-300" style={{ width: `${tree.health}%` }}></div>
            </div>
          </div>

          <div className="space-y-1.5 bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50">
            <div className="flex justify-between text-sm">
              <span className="text-slate-400 flex items-center gap-1.5"><Droplets className="w-4 h-4 text-blue-400" /> Soil Moisture</span>
              <span className="font-semibold">{Math.round(tree.moisture)}%</span>
            </div>
            <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
              <div className="bg-blue-500 h-full transition-all duration-300" style={{ width: `${tree.moisture}%` }}></div>
            </div>
          </div>

          <div className="space-y-2 bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50">
            <div className="flex items-center gap-1.5 text-sm text-slate-400 mb-1">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Nutrient Levels (NPK)</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="bg-slate-900 p-2 rounded-lg">
                <div className="text-slate-400">Nitrogen</div>
                <div className="font-bold text-slate-200 mt-1">{Math.round(tree.nutrients.nitrogen)}%</div>
              </div>
              <div className="bg-slate-900 p-2 rounded-lg">
                <div className="text-slate-400">Phosphorus</div>
                <div className="font-bold text-slate-200 mt-1">{Math.round(tree.nutrients.phosphorus)}%</div>
              </div>
              <div className="bg-slate-900 p-2 rounded-lg">
                <div className="text-slate-400">Potassium</div>
                <div className="font-bold text-slate-200 mt-1">{Math.round(tree.nutrients.potassium)}%</div>
              </div>
            </div>
          </div>

          <div className="flex justify-between items-center bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50">
            <span className="text-slate-400 text-sm flex items-center gap-1.5"><Award className="w-4 h-4 text-amber-400" /> Total XP Earned</span>
            <span className="font-bold text-amber-400">{xp} XP</span>
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl transition-colors cursor-pointer text-sm"
        >
          Close
        </button>
      </div>
    </div>
  );
};
