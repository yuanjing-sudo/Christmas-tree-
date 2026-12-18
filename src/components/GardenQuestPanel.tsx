import React from 'react';
import { X, Sparkles, CheckCircle2, Circle, Trophy, Leaf, CalendarDays } from 'lucide-react';
import { GardenObjective, GardenProgressSnapshot } from '../game/GardenQuestDirector';
import { GardenAchievement } from '../game/GardenAchievementDirector';

interface GardenQuestPanelProps {
  objectives: GardenObjective[];
  progress: GardenProgressSnapshot;
  achievements: GardenAchievement[];
  onClose: () => void;
}

const tierLabel: Record<GardenObjective['tier'], string> = {
  welcome: 'Getting started',
  daily: 'Garden care',
  seasonal: 'Seasonal goals',
  mastery: 'Long-term mastery',
};

export const GardenQuestPanel: React.FC<GardenQuestPanelProps> = ({ objectives, progress, achievements, onClose }) => {
  const groups = (['welcome', 'daily', 'seasonal', 'mastery'] as const).map((tier) => ({
    tier,
    items: objectives.filter((objective) => objective.tier === tier),
  }));

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-5">
      <section className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 text-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-500/15 p-2 text-emerald-300"><Trophy className="h-5 w-5" /></div>
            <div>
              <h2 className="text-lg font-bold">Garden Journal</h2>
              <p className="text-xs text-slate-400">Small acts of care make a thriving evergreen world.</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close garden journal" className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"><X className="h-5 w-5" /></button>
        </header>

        <div className="grid grid-cols-3 gap-2 border-b border-slate-800 bg-slate-900/70 px-5 py-3">
          <div className="rounded-xl bg-slate-800/70 p-3">
            <div className="text-[11px] text-slate-400">Gardener level</div>
            <div className="mt-1 text-xl font-bold text-emerald-300">{progress.level}</div>
          </div>
          <div className="rounded-xl bg-slate-800/70 p-3">
            <div className="text-[11px] text-slate-400">Completed</div>
            <div className="mt-1 text-xl font-bold">{progress.completedObjectives}<span className="text-sm text-slate-500"> / {progress.totalObjectives}</span></div>
          </div>
          <div className="rounded-xl bg-slate-800/70 p-3">
            <div className="text-[11px] text-slate-400">Next level</div>
            <div className="mt-1 text-xl font-bold text-amber-300">{progress.xpIntoLevel}<span className="text-xs text-slate-500"> / {progress.xpForNextLevel}</span></div>
          </div>
        </div>

        {progress.currentEvent && (
          <div className="mx-5 mt-4 flex items-start gap-3 rounded-xl border border-sky-800/60 bg-sky-950/40 p-3">
            <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" />
            <div>
              <div className="text-sm font-semibold text-sky-100">{progress.currentEvent.title}</div>
              <p className="mt-1 text-xs leading-relaxed text-sky-200/75">{progress.currentEvent.description}</p>
              <div className="mt-2 text-[11px] text-sky-300">Active event · +{progress.currentEvent.bonusXp} bonus XP on qualifying care</div>
            </div>
          </div>
        )}

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {groups.map(({ tier, items }) => items.length > 0 && (
            <section key={tier}>
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-300">
                <Leaf className="h-4 w-4 text-emerald-400" />
                {tierLabel[tier]}
              </div>
              <div className="space-y-2">
                {items.map((objective) => {
                  const percent = Math.min(100, objective.progress / objective.target * 100);
                  return (
                    <article key={objective.id} className={`rounded-xl border p-3 transition-colors ${objective.completed ? 'border-emerald-800/60 bg-emerald-950/25' : 'border-slate-800 bg-slate-900/70'}`}>
                      <div className="flex items-start gap-3">
                        <div className={`mt-0.5 ${objective.completed ? 'text-emerald-300' : 'text-slate-500'}`}>
                          {objective.completed ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold">{objective.title}</h3>
                            <span className="text-xs font-semibold text-amber-300">+{objective.xpReward} XP</span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-400">{objective.description}</p>
                          <div className="mt-3 flex items-center gap-3">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                              <div className={`h-full rounded-full transition-all ${objective.completed ? 'bg-emerald-400' : 'bg-sky-400'}`} style={{ width: `${percent}%` }} />
                            </div>
                            <span className="w-14 text-right text-[11px] tabular-nums text-slate-400">{Math.floor(objective.progress)} / {objective.target}</span>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-200">Garden achievements</div>
              <div className="text-xs text-slate-400">{achievements.filter((item) => item.unlocked).length} / {achievements.length} unlocked</div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {achievements.map((achievement) => (
                <article key={achievement.id} className={`rounded-xl border p-3 ${achievement.unlocked ? 'border-amber-800/50 bg-amber-950/20' : 'border-slate-800 bg-slate-900/60'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-200">{achievement.title}</div>
                    <span className={`text-[10px] ${achievement.unlocked ? 'text-amber-300' : 'text-slate-500'}`}>{achievement.unlocked ? 'Unlocked' : `${Math.floor(achievement.progress)}/${achievement.target}`}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{achievement.description}</p>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, achievement.progress / achievement.target * 100)}%` }} /></div>
                </article>
              ))}
            </div>
          </section>

          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">
            <div className="mb-1 flex items-center gap-2 font-semibold text-slate-300"><Sparkles className="h-4 w-4 text-amber-300" /> Milestones</div>
            {progress.unlockedMilestones.length
              ? `${progress.unlockedMilestones.length} milestone${progress.unlockedMilestones.length === 1 ? '' : 's'} discovered`
              : 'Your first milestone is waiting just ahead.'}
          </div>
        </div>
      </section>
    </div>
  );
};
