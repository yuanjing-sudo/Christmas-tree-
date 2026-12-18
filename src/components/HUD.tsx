import React from 'react';
import { Sparkles, Sun, CloudSnow, Wind, Droplets, Shield, Volume2, VolumeX, Award, Glasses } from 'lucide-react';
import { TreeData, WeatherType } from '../types';
import { WeatherForecastEntry } from '../game/GardenWeatherForecast';

interface HUDProps {
  tree: TreeData;
  timeOfDay: number;
  weather: WeatherType;
  xp: number;
  muted: boolean;
  onToggleMute: () => void;
  onEnterXR: () => void;
  xrStatus: 'idle' | 'starting' | 'ready' | 'error';
  forecast: WeatherForecastEntry[];
}

export const HUD: React.FC<HUDProps> = ({ tree, timeOfDay, weather, xp, muted, onToggleMute, onEnterXR, xrStatus, forecast }) => {
  const formatTime = (time: number) => {
    const hours = Math.floor(time);
    const mins = Math.floor((time - hours) * 60);
    const hStr = hours.toString().padStart(2, '0');
    const mStr = mins.toString().padStart(2, '0');
    return `${hStr}:${mStr}`;
  };

  return (
    <header className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between gap-4 px-6 py-4 pointer-events-none">
      {/* Zone 1: Wordmark */}
      <div className="flex items-center gap-3 pointer-events-auto bg-slate-900/80 backdrop-blur-md px-4 py-2 rounded-xl border border-slate-800 shadow-lg">
        <Sparkles className="w-5 h-5 text-emerald-400" />
        <span className="font-bold tracking-tight text-white text-sm md:text-base">
          Evergreen
        </span>
        <span className="text-xs text-slate-400 border-l border-slate-700 pl-3 hidden sm:inline">
          <span className="text-emerald-400">{Math.min(31, (tree.stageIndex ?? 0) + 1)} / 31</span>
          <span className="text-slate-400 capitalize">{tree.stage.replace('_', ' ')}</span>
          <span className="inline-block w-14 h-1.5 rounded-full bg-slate-700 overflow-hidden align-middle ml-1" aria-label={`Growth progress ${Math.round(tree.growthProgress)} percent`}>
            <span className="block h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${Math.max(0, Math.min(100, tree.growthProgress))}%` }} />
          </span>
        </span>
      </div>

      {/* Zone 2: Status Badges (Health, Moisture, Time, Weather) */}
      <div className="hidden lg:flex items-center gap-4 pointer-events-auto bg-slate-900/80 backdrop-blur-md px-5 py-2 rounded-xl border border-slate-800 shadow-lg text-xs font-medium text-slate-300">
        <div className="flex items-center gap-1.5" title="Tree Health">
          <Shield className="w-4 h-4 text-emerald-400" />
          <span>{Math.round(tree.health)}% Health</span>
        </div>
        <span className="text-slate-600">·</span>
        <div className="flex items-center gap-1.5" title="Soil Moisture">
          <Droplets className="w-4 h-4 text-blue-400" />
          <span>{Math.round(tree.moisture)}% Moisture</span>
        </div>
        <span className="text-slate-600">·</span>
        <div className="flex items-center gap-1.5" title="Weather">
          {weather === 'snow' && <CloudSnow className="w-4 h-4 text-sky-300" />}
          {weather === 'sunny' && <Sun className="w-4 h-4 text-amber-300" />}
          {weather === 'windy' && <Wind className="w-4 h-4 text-teal-300" />}
          <span className="capitalize">{weather}</span>
        </div>
        <span className="text-slate-600">·</span>
        <div className="flex items-center gap-1.5" title="Time of Day">
          <span>{formatTime(timeOfDay)}</span>
        </div>
        <span className="text-slate-600">·</span>
        <div className="flex items-center gap-2" title="Short-range weather outlook">
          <span className="text-slate-500">Next</span>
          {forecast.slice(0, 2).map((entry) => (
            <span key={entry.label} className="flex items-center gap-1 text-slate-300" title={`${entry.label}: ${entry.description} ${entry.careHint}`}>
              <span>{entry.symbol}</span>
              <span className="text-[10px]">{entry.label}</span>
            </span>
          ))}
        </div>
        <span className="text-slate-600">·</span>
        <div className="flex items-center gap-1.5 text-amber-400" title="Experience Points">
          <Award className="w-4 h-4" />
          <span>{xp} XP</span>
        </div>
      </div>

      {/* Zone 3: Audio toggle */}
      <div className="flex items-center gap-2 pointer-events-auto">
        <button onClick={onEnterXR} disabled={xrStatus === 'starting' || xrStatus === 'ready'} className="flex items-center gap-2 px-3 py-2.5 bg-emerald-700/90 hover:bg-emerald-600 disabled:opacity-70 text-white rounded-xl border border-emerald-500/40 shadow-lg transition-colors cursor-pointer text-xs font-semibold" title="Open immersive XR garden">
          <Glasses className="w-4 h-4" />
          <span className="hidden sm:inline">{xrStatus === 'starting' ? 'Starting XR…' : xrStatus === 'ready' ? 'XR Ready' : xrStatus === 'error' ? 'Retry XR' : 'Enter XR'}</span>
        </button>
        <button
          onClick={onToggleMute}
          className="p-2.5 bg-slate-900/80 backdrop-blur-md hover:bg-slate-800 text-slate-300 rounded-xl border border-slate-800 shadow-lg transition-colors cursor-pointer"
          title={muted ? 'Unmute Audio' : 'Mute Audio'}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
