import { GardenPlantPlacement, TreeData, WildlifeData } from '../types';
import { CareHistoryEntry } from './TreeCareHistory';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: 'care' | 'growth' | 'habitat' | 'collection';
  metric: string;
  target: number;
  rewardXp: number;
}

export interface GardenAchievement extends AchievementDefinition {
  progress: number;
  unlocked: boolean;
}

export interface AchievementEvaluation {
  achievements: GardenAchievement[];
  newlyUnlocked: GardenAchievement[];
  unlockedIds: string[];
}

export const GARDEN_ACHIEVEMENTS: AchievementDefinition[] = [
  { id: 'first-water', title: 'First Rain', description: 'Water your evergreen for the first time.', category: 'care', metric: 'water', target: 1, rewardXp: 10 },
  { id: 'steady-hands', title: 'Steady Hands', description: 'Water the tree ten times.', category: 'care', metric: 'water', target: 10, rewardXp: 35 },
  { id: 'soil-steward', title: 'Soil Steward', description: 'Apply fertilizer five times.', category: 'care', metric: 'feed', target: 5, rewardXp: 35 },
  { id: 'careful-pruner', title: 'Careful Pruner', description: 'Prune five branches.', category: 'care', metric: 'prune', target: 5, rewardXp: 30 },
  { id: 'pest-patrol', title: 'Pest Patrol', description: 'Treat pests three times.', category: 'care', metric: 'treat', target: 3, rewardXp: 25 },
  { id: 'daily-routine', title: 'A Caring Routine', description: 'Complete twenty care actions.', category: 'care', metric: 'careActions', target: 20, rewardXp: 60 },
  { id: 'first-sprout', title: 'First Sprout', description: 'Grow to stage 5.', category: 'growth', metric: 'stage', target: 5, rewardXp: 20 },
  { id: 'young-sapling', title: 'Young Sapling', description: 'Grow to stage 10.', category: 'growth', metric: 'stage', target: 10, rewardXp: 35 },
  { id: 'woodland-juvenile', title: 'Woodland Juvenile', description: 'Grow to stage 15.', category: 'growth', metric: 'stage', target: 15, rewardXp: 50 },
  { id: 'mature-crown', title: 'Mature Crown', description: 'Grow to stage 24.', category: 'growth', metric: 'stage', target: 24, rewardXp: 90 },
  { id: 'evergreen-masterpiece', title: 'Evergreen Masterpiece', description: 'Complete all 31 growth stages.', category: 'growth', metric: 'stage', target: 30, rewardXp: 250 },
  { id: 'first-ornament', title: 'A Festive Touch', description: 'Place your first decoration.', category: 'collection', metric: 'decorate', target: 1, rewardXp: 15 },
  { id: 'decorator', title: 'Garden Decorator', description: 'Place ten decorations.', category: 'collection', metric: 'decorate', target: 10, rewardXp: 45 },
  { id: 'first-plant', title: 'Planting Day', description: 'Plant your first garden flower or shrub.', category: 'habitat', metric: 'plants', target: 1, rewardXp: 15 },
  { id: 'little-meadow', title: 'Little Meadow', description: 'Plant five garden companions.', category: 'habitat', metric: 'plants', target: 5, rewardXp: 35 },
  { id: 'botanical-collector', title: 'Botanical Collector', description: 'Grow six different garden plant species.', category: 'habitat', metric: 'plantSpecies', target: 6, rewardXp: 80 },
  { id: 'pollinator-paradise', title: 'Pollinator Paradise', description: 'Plant four flowering species.', category: 'habitat', metric: 'floweringSpecies', target: 4, rewardXp: 65 },
  { id: 'berry-corner', title: 'Berry Corner', description: 'Plant two berry-bearing shrubs.', category: 'habitat', metric: 'berryPlants', target: 2, rewardXp: 45 },
  { id: 'bird-watcher', title: 'Bird Watcher', description: 'Welcome three visiting birds.', category: 'habitat', metric: 'birds', target: 3, rewardXp: 35 },
  { id: 'nest-builder', title: 'A Safe Place', description: 'Support two bird nests.', category: 'habitat', metric: 'nests', target: 2, rewardXp: 50 },
  { id: 'wildlife-haven', title: 'Wildlife Haven', description: 'Reach 85 ecosystem health.', category: 'habitat', metric: 'ecosystem', target: 85, rewardXp: 80 },
  { id: 'curious-gardener', title: 'Curious Gardener', description: 'Inspect your tree ten times.', category: 'care', metric: 'observe', target: 10, rewardXp: 30 },
  { id: 'experience-keeper', title: 'Experience Keeper', description: 'Earn 500 experience points.', category: 'collection', metric: 'xp', target: 500, rewardXp: 75 },
  { id: 'garden-legend', title: 'Garden Legend', description: 'Complete fifty garden actions.', category: 'collection', metric: 'careActions', target: 50, rewardXp: 150 },
];

const FLOWERING = new Set(['snowdrop', 'winter-heather', 'blue-aster', 'lavender', 'winter-rose', 'camellia', 'primrose', 'hebe']);
const BERRIES = new Set(['holly', 'juniper', 'blueberry', 'snowberry', 'red-berry']);

export class GardenAchievementDirector {
  private unlocked = new Set<string>();

  constructor(unlockedIds: string[] = []) {
    unlockedIds.forEach((id) => this.unlocked.add(id));
  }

  evaluate(
    tree: TreeData,
    wildlife: WildlifeData,
    plants: GardenPlantPlacement[],
    history: CareHistoryEntry[],
    xp: number,
  ): AchievementEvaluation {
    const counts = new Map<string, number>();
    history.forEach((entry) => counts.set(entry.action, (counts.get(entry.action) ?? 0) + 1));
    const plantSpecies = new Set(plants.map((plant) => plant.species));
    const floweringSpecies = new Set(plants.filter((plant) => FLOWERING.has(plant.species)).map((plant) => plant.species));
    const berryPlants = plants.filter((plant) => BERRIES.has(plant.species)).length;
    const metrics: Record<string, number> = {
      water: counts.get('water') ?? 0,
      feed: counts.get('feed') ?? 0,
      prune: counts.get('prune') ?? 0,
      treat: counts.get('treat') ?? 0,
      decorate: counts.get('decorate') ?? 0,
      observe: counts.get('observe') ?? 0,
      careActions: history.length,
      stage: tree.stageIndex ?? 0,
      plants: plants.length,
      plantSpecies: plantSpecies.size,
      floweringSpecies: floweringSpecies.size,
      berryPlants,
      birds: wildlife.birdsCount,
      nests: wildlife.nestsCount,
      ecosystem: wildlife.ecosystemHealth,
      xp,
    };
    const achievements = GARDEN_ACHIEVEMENTS.map((definition) => {
      const progress = Math.min(definition.target, Math.max(0, metrics[definition.metric] ?? 0));
      const unlocked = this.unlocked.has(definition.id) || progress >= definition.target;
      if (unlocked) this.unlocked.add(definition.id);
      return { ...definition, progress, unlocked };
    });
    const newlyUnlocked = achievements.filter((achievement) => achievement.unlocked && !unlockedIdsIncludes(achievement.id, this.unlocked, achievements));
    return {
      achievements,
      newlyUnlocked,
      unlockedIds: Array.from(this.unlocked),
    };
  }

  hydrate(ids: string[]) {
    ids.forEach((id) => this.unlocked.add(id));
  }

  getUnlockedIds() {
    return Array.from(this.unlocked);
  }
}

function unlockedIdsIncludes(id: string, unlocked: Set<string>, achievements: GardenAchievement[]) {
  const item = achievements.find((achievement) => achievement.id === id);
  return unlocked.has(id) && !!item?.unlocked && item.progress < item.target;
}
