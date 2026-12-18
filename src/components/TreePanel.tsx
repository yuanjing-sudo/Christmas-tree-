import React from 'react';
import { X, Trees, Shield, Droplets, Sparkles, Award } from 'lucide-react';
import { TreeData, WeatherType } from '../types';
import { TreeCareDiagnostics } from '../game/TreeCareDiagnostics';
import { TREE_SPECIES, getTreeSpeciesProfile } from '../game/TreeSpeciesCatalog';
import { getGrowthNarrative } from '../game/TreeGrowthNarrative';
import { CareHistoryEntry, summarizeCareHistory, describeCareAction } from '../game/TreeCareHistory';
import { getGrowthStageName } from '../game/TreeCareEngine';

interface TreePanelProps {
  tree: TreeData;
  xp: number;
  weather: WeatherType;
  careHistory: CareHistoryEntry[];
  onSelectSpecies: (speciesId: string) => void;
  onClose: () => void;
}

export const TreePanel: React.FC<TreePanelProps> = ({ tree, xp, weather, careHistory, onSelectSpecies, onClose }) => {
  const report = TreeCareDiagnostics.inspect(tree, weather);
  const species = getTreeSpeciesProfile(tree.speciesId);
  const narrative = getGrowthNarrative(tree.stageIndex ?? 0);
  const careSummary = summarizeCareHistory(careHistory);
  const severityClass = { critical: 'border-rose-800/60 bg-rose-950/25 text-rose-200', warning: 'border-amber-800/60 bg-amber-950/20 text-amber-100', good: 'border-emerald-800/60 bg-emerald-950/20 text-emerald-100', info: 'border-sky-800/60 bg-sky-950/20 text-sky-100' };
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

          <div className="space-y-3 rounded-xl border border-slate-700/60 bg-slate-800/50 p-3.5">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-200">Care history</div>
              <div className="text-xs text-slate-400">{careSummary.totalActions} actions · {careSummary.careStreak} day streak</div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-slate-900/70 p-2"><div className="text-[10px] text-slate-500">Watered</div><div className="text-sm font-bold text-sky-300">{careSummary.actionCounts.water}</div></div>
              <div className="rounded-lg bg-slate-900/70 p-2"><div className="text-[10px] text-slate-500">Fed</div><div className="text-sm font-bold text-emerald-300">{careSummary.actionCounts.feed}</div></div>
              <div className="rounded-lg bg-slate-900/70 p-2"><div className="text-[10px] text-slate-500">Treated</div><div className="text-sm font-bold text-amber-300">{careSummary.actionCounts.treat}</div></div>
            </div>
            {careSummary.recent.length > 0 ? (
              <div className="space-y-1.5">
                {careSummary.recent.slice(0, 5).map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-slate-300">{describeCareAction(entry.action)}</span>
                    <span className="shrink-0 text-[10px] text-slate-500">{new Date(entry.timestamp).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            ) : <p className="text-xs text-slate-500">Your care actions will appear here as you tend the garden.</p>}
          </div>

          <div className="space-y-2 rounded-xl border border-emerald-900/50 bg-emerald-950/20 p-3.5">
            <div className="text-sm font-semibold text-emerald-200">{narrative.title}</div>
            <p className="text-xs leading-relaxed text-slate-300">{narrative.description}</p>
            <div className="border-t border-emerald-900/50 pt-2">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300">Botanical development</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{narrative.botanicalChange}</p>
              <div className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-amber-300">Care note</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{narrative.careHint}</p>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-700/50 bg-slate-800/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-slate-400">Evergreen species</span>
              <span className="text-[10px] uppercase tracking-wide text-emerald-300">16 cultivars</span>
            </div>
            <select
              value={species.id}
              onChange={(event) => onSelectSpecies(event.target.value)}
              aria-label="Choose evergreen species"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            >
              {TREE_SPECIES.map((option) => <option key={option.id} value={option.id}>{option.commonName}</option>)}
            </select>
            <p className="text-xs leading-relaxed text-slate-400">{species.description}</p>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400">
              <span>Growth rate <b className="text-slate-200">{Math.round(species.growthRate * 100)}%</b></span>
              <span>Cold tolerance <b className="text-slate-200">{Math.round(species.frostTolerance * 100)}%</b></span>
              <span>Drought tolerance <b className="text-slate-200">{Math.round(species.droughtTolerance * 100)}%</b></span>
              <span>Canopy spread <b className="text-slate-200">{Math.round(species.canopySpread * 100)}%</b></span>
            </div>
            <p className="text-[10px] italic text-slate-500">{species.scientificName}</p>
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

          <div className="space-y-3 rounded-xl border border-slate-700/60 bg-slate-800/50 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-white">Tree condition</div>
                <div className="mt-0.5 text-xs capitalize text-slate-400">{report.condition} · {report.overallScore}/100</div>
              </div>
              <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-700">
                <div className="h-full rounded-full bg-emerald-400" style={{ width: `${report.overallScore}%` }} />
              </div>
            </div>
            {report.recommendations.length > 0 ? (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Care recommendations</div>
                {report.recommendations.map((item) => (
                  <div key={item.id} className={`rounded-lg border p-2.5 ${severityClass[item.severity]}`}>
                    <div className="text-xs font-semibold">{item.title}</div>
                    <p className="mt-1 text-[11px] leading-relaxed opacity-80">{item.message}</p>
                    <div className="mt-1.5 text-[11px] font-semibold">Next: {item.action}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-emerald-200">No urgent care issues detected. Keep up the steady routine.</p>
            )}
            {report.strengths.length > 0 && <p className="text-[11px] text-slate-400">{report.strengths.join(' ')}</p>}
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
