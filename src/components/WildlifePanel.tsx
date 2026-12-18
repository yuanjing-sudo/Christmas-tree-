import React from 'react';
import { X, Sparkles, Feather, Squirrel, Home } from 'lucide-react';
import { WildlifeData } from '../types';

interface WildlifePanelProps {
  wildlife: WildlifeData;
  onClose: () => void;
}

export const WildlifePanel: React.FC<WildlifePanelProps> = ({ wildlife, onClose }) => {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 select-none">
      <div className="relative max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl text-white space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-sky-400" />
            <h2 className="text-lg font-bold">Ecosystem & Wildlife Habitat</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5 bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50">
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Ecosystem Health</span>
              <span className="font-semibold text-emerald-400">{Math.round(wildlife.ecosystemHealth)}%</span>
            </div>
            <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-full transition-all duration-300" style={{ width: `${wildlife.ecosystemHealth}%` }}></div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50 flex items-center gap-3">
              <Feather className="w-8 h-8 text-sky-400 p-1.5 bg-sky-500/10 rounded-lg" />
              <div>
                <div className="text-xs text-slate-400">Birds Visiting</div>
                <div className="text-lg font-bold text-white mt-0.5">{wildlife.birdsCount}</div>
              </div>
            </div>

            <div className="bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50 flex items-center gap-3">
              <Squirrel className="w-8 h-8 text-amber-400 p-1.5 bg-amber-500/10 rounded-lg" />
              <div>
                <div className="text-xs text-slate-400">Squirrels</div>
                <div className="text-lg font-bold text-white mt-0.5">{wildlife.squirrelsCount}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50 flex items-center gap-3">
              <Home className="w-8 h-8 text-emerald-400 p-1.5 bg-emerald-500/10 rounded-lg" />
              <div>
                <div className="text-xs text-slate-400">Bird Nests</div>
                <div className="text-lg font-bold text-white mt-0.5">{wildlife.nestsCount}</div>
              </div>
            </div>

            <div className="bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50 flex items-center gap-3">
              <Home className="w-8 h-8 text-amber-500 p-1.5 bg-amber-500/10 rounded-lg" />
              <div>
                <div className="text-xs text-slate-400">Squirrel Homes</div>
                <div className="text-lg font-bold text-white mt-0.5">{wildlife.squirrelHomesCount}</div>
              </div>
            </div>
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
