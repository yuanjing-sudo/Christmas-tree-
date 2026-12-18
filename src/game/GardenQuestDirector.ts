import { TreeData, WeatherType } from '../types';
import { MAX_GROWTH_STAGE, getGrowthStageName } from './TreeCareEngine';

export type GardenObjectiveKind =
  | 'water' | 'feed' | 'prune' | 'treat' | 'decorate' | 'grow'
  | 'wildlife' | 'weather' | 'mature' | 'collect' | 'observe' | 'plant';

export interface GardenObjective {
  id: string;
  title: string;
  description: string;
  kind: GardenObjectiveKind;
  target: number;
  progress: number;
  xpReward: number;
  completed: boolean;
  tier: 'welcome' | 'daily' | 'seasonal' | 'mastery';
  stageRequired: number;
  icon: string;
}

export interface GardenMilestone {
  id: string;
  title: string;
  description: string;
  threshold: number;
  unlocked: boolean;
  reward: number;
}

export interface GardenEvent {
  id: string;
  title: string;
  description: string;
  weather: WeatherType | 'any';
  startHour: number;
  endHour: number;
  stageRequired: number;
  bonusXp: number;
  wildlifeBonus: number;
}

export interface GardenQuestSave {
  progress: Record<string, number>;
  claimed: string[];
  previousStage: number;
  previousWeather: WeatherType;
  lastObservedXp: number;
}

export interface GardenProgressSnapshot {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  completedObjectives: number;
  totalObjectives: number;
  unlockedMilestones: string[];
  currentEvent: GardenEvent | null;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const OBJECTIVE_TEMPLATES: Omit<GardenObjective, 'progress' | 'completed'>[] = [
  { id: 'welcome-water', title: 'A First Drink', description: 'Give your evergreen a careful drink of water.', kind: 'water', target: 1, xpReward: 20, tier: 'welcome', stageRequired: 0, icon: 'droplet' },
  { id: 'welcome-observe', title: 'Meet Your Tree', description: 'Inspect the tree and learn its current condition.', kind: 'observe', target: 1, xpReward: 15, tier: 'welcome', stageRequired: 0, icon: 'eye' },
  { id: 'welcome-feed', title: 'Healthy Foundations', description: 'Restore the nutrients in the soil.', kind: 'feed', target: 1, xpReward: 25, tier: 'welcome', stageRequired: 1, icon: 'sprout' },
  { id: 'welcome-decorate', title: 'A Little Celebration', description: 'Place your first decoration by hand.', kind: 'decorate', target: 1, xpReward: 25, tier: 'welcome', stageRequired: 3, icon: 'gift' },
  { id: 'welcome-plant', title: 'A Garden Takes Root', description: 'Plant your first flower or shrub by hand.', kind: 'plant', target: 1, xpReward: 20, tier: 'welcome', stageRequired: 0, icon: 'flower-2' },
  { id: 'daily-water-3', title: 'Morning Dew', description: 'Water the tree three times.', kind: 'water', target: 3, xpReward: 35, tier: 'daily', stageRequired: 0, icon: 'droplet' },
  { id: 'daily-feed-2', title: 'Nourish the Roots', description: 'Apply fertilizer twice.', kind: 'feed', target: 2, xpReward: 40, tier: 'daily', stageRequired: 4, icon: 'sprout' },
  { id: 'daily-prune-2', title: 'A Neat Silhouette', description: 'Prune two branches to keep the crown balanced.', kind: 'prune', target: 2, xpReward: 35, tier: 'daily', stageRequired: 7, icon: 'scissors' },
  { id: 'daily-treat-1', title: 'Garden Guardian', description: 'Treat the tree when pests are present.', kind: 'treat', target: 1, xpReward: 30, tier: 'daily', stageRequired: 4, icon: 'shield-check' },
  { id: 'daily-decorate-3', title: 'Festive Touches', description: 'Add three decorations yourself.', kind: 'decorate', target: 3, xpReward: 45, tier: 'daily', stageRequired: 8, icon: 'sparkles' },
  { id: 'seasonal-wildlife', title: 'A Welcoming Habitat', description: 'Help the garden support a healthy wildlife community.', kind: 'wildlife', target: 70, xpReward: 55, tier: 'seasonal', stageRequired: 10, icon: 'bird' },
  { id: 'seasonal-growth', title: 'Steady Progress', description: 'Reach the next named growth milestone.', kind: 'grow', target: 1, xpReward: 60, tier: 'seasonal', stageRequired: 4, icon: 'tree-pine' },
  { id: 'seasonal-weather', title: 'Weather Watcher', description: 'Observe the garden through two weather changes.', kind: 'weather', target: 2, xpReward: 45, tier: 'seasonal', stageRequired: 5, icon: 'cloud-snow' },
  { id: 'mastery-mature', title: 'Evergreen Masterpiece', description: 'Raise the tree to its final growth stage.', kind: 'mature', target: 1, xpReward: 250, tier: 'mastery', stageRequired: 20, icon: 'crown' },
  { id: 'mastery-collect', title: 'A Garden Full of Memories', description: 'Earn 500 experience from garden care.', kind: 'collect', target: 500, xpReward: 120, tier: 'mastery', stageRequired: 0, icon: 'trophy' },
];

const MILESTONE_TEMPLATES: Omit<GardenMilestone, 'unlocked'>[] = [
  { id: 'level-2', title: 'Curious Gardener', description: 'Reach gardener level 2.', threshold: 2, reward: 25 },
  { id: 'level-5', title: 'Confident Caretaker', description: 'Reach gardener level 5.', threshold: 5, reward: 60 },
  { id: 'level-10', title: 'Woodland Steward', description: 'Reach gardener level 10.', threshold: 10, reward: 120 },
  { id: 'level-15', title: 'Evergreen Expert', description: 'Reach gardener level 15.', threshold: 15, reward: 200 },
  { id: 'stage-8', title: 'The First Sapling', description: 'Grow through the first major stage.', threshold: 108, reward: 35 },
  { id: 'stage-16', title: 'A Stronger Crown', description: 'Develop a broad, layered canopy.', threshold: 116, reward: 75 },
  { id: 'stage-24', title: 'The Winter Jewel', description: 'Reach the mature tree stages.', threshold: 124, reward: 140 },
  { id: 'stage-30', title: 'The Evergreen Masterpiece', description: 'Complete all 31 growth stages.', threshold: 130, reward: 300 },
];

const EVENTS: GardenEvent[] = [
  { id: 'quiet-snowfall', title: 'Quiet Snowfall', description: 'Snow settles softly; careful watering is especially valuable.', weather: 'snow', startHour: 0, endHour: 24, stageRequired: 0, bonusXp: 12, wildlifeBonus: 0 },
  { id: 'winter-sunbeam', title: 'Winter Sunbeam', description: 'A bright spell brings gentle warmth to the garden.', weather: 'sunny', startHour: 8, endHour: 17, stageRequired: 2, bonusXp: 10, wildlifeBonus: 2 },
  { id: 'crystal-morning', title: 'Crystal Morning', description: 'Frost catches the fine details of the evergreen.', weather: 'frost', startHour: 5, endHour: 10, stageRequired: 5, bonusXp: 18, wildlifeBonus: 0 },
  { id: 'breezy-evening', title: 'Breezy Evening', description: 'The branches sway and airborne seeds drift across the clearing.', weather: 'windy', startHour: 16, endHour: 22, stageRequired: 4, bonusXp: 14, wildlifeBonus: 1 },
];

export class GardenQuestDirector {
  private objectives: GardenObjective[] = OBJECTIVE_TEMPLATES.map((item) => ({ ...item, progress: 0, completed: false }));
  private milestones: GardenMilestone[] = MILESTONE_TEMPLATES.map((item) => ({ ...item, unlocked: false }));
  private previousStage = 0;
  private previousWeather: WeatherType = 'snow';
  private lifetimeXp = 0;
  private lastObservedXp = 0;
  private claimed = new Set<string>();

  constructor(initial?: Partial<GardenProgressSnapshot> & Partial<GardenQuestSave>) {
    if (initial?.unlockedMilestones) {
      this.milestones.forEach((milestone) => { milestone.unlocked = initial.unlockedMilestones!.includes(milestone.id); });
    }
    if (initial?.progress) {
      this.objectives.forEach((objective) => {
        objective.progress = clamp(initial.progress?.[objective.id] ?? 0, 0, objective.target);
        objective.completed = objective.progress >= objective.target;
      });
    }
    (initial?.claimed ?? []).forEach((id) => this.claimed.add(id));
    this.previousStage = initial?.previousStage ?? 0;
    this.previousWeather = initial?.previousWeather ?? 'snow';
    this.lastObservedXp = initial?.lastObservedXp ?? 0;
  }

  serialize(): GardenQuestSave {
    const progress: Record<string, number> = {};
    this.objectives.forEach((objective) => { progress[objective.id] = objective.progress; });
    return {
      progress,
      claimed: Array.from(this.claimed),
      previousStage: this.previousStage,
      previousWeather: this.previousWeather,
      lastObservedXp: this.lastObservedXp,
    };
  }

  recordAction(kind: GardenObjectiveKind, amount = 1): number {
    let reward = 0;
    for (const objective of this.objectives) {
      if (objective.completed || objective.kind !== kind) continue;
      objective.progress = clamp(objective.progress + amount, 0, objective.target);
      if (objective.progress >= objective.target) {
        objective.completed = true;
        if (!this.claimed.has(objective.id)) {
          reward += objective.xpReward;
          this.claimed.add(objective.id);
        }
      }
    }
    if (kind === 'collect') this.lifetimeXp += amount;
    return reward;
  }

  syncTree(tree: TreeData): number {
    const stage = tree.stageIndex ?? 0;
    let reward = 0;
    if (stage > this.previousStage) {
      reward += this.recordAction('grow', 1);
      this.previousStage = stage;
    }
    if (stage >= MAX_GROWTH_STAGE) reward += this.recordAction('mature', 1);
    return reward;
  }

  syncWildlife(ecosystemHealth: number): number {
    const target = clamp(ecosystemHealth, 0, 100);
    for (const objective of this.objectives) {
      if (objective.kind === 'wildlife' && !objective.completed) {
        objective.progress = Math.max(objective.progress, target);
        if (objective.progress >= objective.target) {
          objective.completed = true;
          if (!this.claimed.has(objective.id)) {
            this.claimed.add(objective.id);
            return objective.xpReward;
          }
        }
      }
    }
    return 0;
  }

  syncWeather(weather: WeatherType): number {
    if (weather === this.previousWeather) return 0;
    this.previousWeather = weather;
    return this.recordAction('weather', 1);
  }

  syncExperience(totalXp: number): number {
    const earned = Math.max(0, totalXp - this.lastObservedXp);
    this.lastObservedXp = Math.max(this.lastObservedXp, totalXp);
    this.lifetimeXp = Math.max(this.lifetimeXp, totalXp);
    return this.recordAction('collect', earned);
  }

  currentEvent(weather: WeatherType, hour: number, tree: TreeData): GardenEvent | null {
    const stage = tree.stageIndex ?? 0;
    const normalizedHour = ((hour % 24) + 24) % 24;
    return EVENTS.find((event) => {
      const weatherMatches = event.weather === 'any' || event.weather === weather;
      const hourMatches = event.startHour <= event.endHour
        ? normalizedHour >= event.startHour && normalizedHour <= event.endHour
        : normalizedHour >= event.startHour || normalizedHour <= event.endHour;
      return weatherMatches && hourMatches && stage >= event.stageRequired;
    }) ?? null;
  }

  getObjectives(stageIndex: number, tier?: GardenObjective['tier']) {
    return this.objectives.filter((objective) => objective.stageRequired <= stageIndex && (!tier || objective.tier === tier)).map((objective) => ({ ...objective }));
  }

  claimObjective(id: string): number {
    const objective = this.objectives.find((item) => item.id === id);
    if (!objective || !objective.completed || this.claimed.has('claimed:' + id)) return 0;
    this.claimed.add('claimed:' + id);
    return objective.xpReward;
  }

  getMilestones(level: number, stageIndex: number) {
    return this.milestones.map((milestone) => {
      const levelMilestone = milestone.id.startsWith('level-');
      const stageMilestone = milestone.id.startsWith('stage-');
      const unlocked = levelMilestone
        ? level >= milestone.threshold
        : stageMilestone
          ? stageIndex >= milestone.threshold - 100
          : false;
      return { ...milestone, unlocked: milestone.unlocked || unlocked };
    });
  }

  snapshot(xp: number, weather: WeatherType, hour: number, tree: TreeData): GardenProgressSnapshot {
    const level = Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 40)) + 1);
    const xpFloor = Math.pow(level - 1, 2) * 40;
    const xpCeiling = Math.pow(level, 2) * 40;
    const milestones = this.getMilestones(level, tree.stageIndex ?? 0);
    return {
      level,
      xpIntoLevel: Math.max(0, xp - xpFloor),
      xpForNextLevel: Math.max(1, xpCeiling - xpFloor),
      completedObjectives: this.objectives.filter((objective) => objective.completed).length,
      totalObjectives: this.objectives.length,
      unlockedMilestones: milestones.filter((item) => item.unlocked).map((item) => item.id),
      currentEvent: this.currentEvent(weather, hour, tree),
    };
  }

  getAllObjectives() {
    return this.objectives.map((objective) => ({ ...objective }));
  }

  getAllMilestones() {
    return this.milestones.map((milestone) => ({ ...milestone }));
  }

  resetDailyObjectives() {
    this.objectives.forEach((objective) => {
      if (objective.tier === 'daily') {
        objective.progress = 0;
        objective.completed = false;
        this.claimed.delete(objective.id);
        this.claimed.delete('claimed:' + objective.id);
      }
    });
  }

  getStageLabel(tree: TreeData) {
    return getGrowthStageName(tree.stageIndex ?? 0);
  }
}
