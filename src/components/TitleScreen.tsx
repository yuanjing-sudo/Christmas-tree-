import React from 'react';
import { Sparkles, Play, Volume2, VolumeX } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';

interface TitleScreenProps {
  onStart: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStart, muted, onToggleMute }) => {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white p-6 select-none overflow-hidden">
      {/* Decorative snowflake background elements */}
      <div className="absolute inset-0 opacity-10 pointer-events-none bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:24px_24px]"></div>

      <div className="relative max-w-xl w-full text-center space-y-8 bg-slate-900/80 backdrop-blur-xl p-10 rounded-2xl border border-slate-800 shadow-2xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium tracking-wide">
          <Sparkles className="w-3.5 h-3.5" />
          <span>A Little Christmas World Ecosystem Simulator</span>
        </div>

        <div className="space-y-3">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white font-sans">
            EVERGREEN
          </h1>
          <p className="text-slate-300 text-sm md:text-base leading-relaxed max-w-md mx-auto">
            Nurture a tiny pine seed in a peaceful winter clearing. Water it, provide nutrients, attract wildlife, and adorn your majestic Christmas tree with festive lights and ornaments.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 text-xs text-slate-400 border-t border-slate-800">
          <div className="space-y-1">
            <div className="font-semibold text-slate-200">31 Growth Stages</div>
            <div>Seed to Evergreen Masterpiece</div>
          </div>
          <div className="space-y-1">
            <div className="font-semibold text-slate-200">Ecosystem</div>
            <div>Birds, squirrels & nests</div>
          </div>
          <div className="space-y-1">
            <div className="font-semibold text-slate-200">Decorations</div>
            <div>Animated ornaments & lights</div>
          </div>
          <div className="space-y-1">
            <div className="font-semibold text-slate-200">Living World</div>
            <div>24+ ambient animations</div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-4 pt-4">
          <button
            onClick={() => {
              soundManager.playChime(523.25, 0.5);
              onStart();
            }}
            className="flex items-center justify-center gap-3 w-full sm:w-auto px-8 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg shadow-emerald-900/40 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer text-base"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Enter Winter Clearing</span>
          </button>

          <button
            onClick={onToggleMute}
            className="p-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors cursor-pointer"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>

        <div className="text-xs text-slate-500 pt-2">
          WASD or Drag to Orbit · Scroll to Zoom · Click to Interact
        </div>
      </div>
    </div>
  );
};
