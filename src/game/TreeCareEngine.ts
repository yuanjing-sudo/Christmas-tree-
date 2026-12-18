import { GrowthStage, TreeData, WeatherType } from '../types';
import { getTreeSpeciesProfile } from './TreeSpeciesCatalog';

export const GROWTH_STAGES = [
  'A Seed of Promise', 'The First Crack', 'Root Awakening', 'A Green Whisper',
  'Two Tender Needles', 'The First Sprig', 'Tiny Evergreen', 'A Little Pine',
  'The Young Sapling', 'First Branchlets', 'A Fuller Crown', 'The Layered Sprout',
  'The Woodland Juvenile', 'Branching Out', 'The Little Fir', 'A Stronger Trunk',
  'The Shaping Evergreen', 'The Forest Wanderer', 'The Rising Pine', 'The Budding Conifer',
  'The Woodland Guardian', 'The Broadening Crown', 'The Deep-Rooted Pine',
  'The Graceful Evergreen', 'The Snow-Kissed Fir', 'The Majestic Conifer',
  'The Emerald Sentinel', 'The Winter Jewel', 'The Grand Christmas Pine',
  'The Radiant Evergreen', 'The Evergreen Masterpiece',
] as const;

export const MAX_GROWTH_STAGE = GROWTH_STAGES.length - 1;
export function getGrowthStageName(index = 0): string {
  return GROWTH_STAGES[Math.max(0, Math.min(MAX_GROWTH_STAGE, Math.round(index)))];
}
const STAGE_AGES = Array.from({ length: GROWTH_STAGES.length }, (_, index) =>
  index === 0 ? 0 : Math.pow(index / MAX_GROWTH_STAGE, 1.65) * 20
);
function getBroadStage(index: number): GrowthStage {
  if (index === 0) return 'seed';
  if (index === 1) return 'germination';
  if (index <= 8) return 'seedling';
  if (index <= 19) return 'young_tree';
  return 'mature_tree';
}
const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));

export class TreeCareEngine {
  static advance(tree: TreeData, deltaSeconds: number, weather: WeatherType): TreeData {
    const dt = Math.max(0, Math.min(deltaSeconds, 5));
    const species = getTreeSpeciesProfile(tree.speciesId);
    const age = tree.age + dt * 0.006 * species.growthRate;
    const dryingFactor = weather === 'sunny' ? 0.035 : 0.018;
    const moisture = clamp(tree.moisture - dt * dryingFactor * (1 - species.droughtTolerance * 0.32));
    const nutrientDrain = dt * 0.003;
    const nutrients = {
      nitrogen: clamp(tree.nutrients.nitrogen - nutrientDrain),
      phosphorus: clamp(tree.nutrients.phosphorus - nutrientDrain * 0.75),
      potassium: clamp(tree.nutrients.potassium - nutrientDrain * 0.85),
    };
    const balance = (moisture + nutrients.nitrogen + nutrients.phosphorus + nutrients.potassium) / 4;
    const moistureStressThreshold = 18 - species.droughtTolerance * 5;
    const stress = moisture < moistureStressThreshold || Math.min(...Object.values(nutrients)) < 12;
    const coldProtection = weather === 'frost' || weather === 'snow' ? species.frostTolerance : 0;
    const stressLoss = dt * 0.12 * (1 - coldProtection * 0.3);
    const health = clamp(tree.health + (stress ? -stressLoss : balance > 55 ? dt * 0.012 : -dt * 0.018));
    let stageIndex = 0;
    for (let i = 1; i < STAGE_AGES.length; i++) {
      if (age >= STAGE_AGES[i]) stageIndex = i;
      else break;
    }
    const currentAge = STAGE_AGES[stageIndex];
    const nextAge = STAGE_AGES[Math.min(stageIndex + 1, MAX_GROWTH_STAGE)];
    const growthProgress = stageIndex === MAX_GROWTH_STAGE ? 100 : clamp(((age - currentAge) / Math.max(0.001, nextAge - currentAge)) * 100);
    const heightProgress = Math.pow(stageIndex / MAX_GROWTH_STAGE, 1.12);
    const height = stageIndex === 0 ? 0.2 : stageIndex === 1 ? 0.42 : 0.55 + heightProgress * 7.25;
    const branchesCount = stageIndex < 2 ? 0 : Math.round(3 + (stageIndex - 2) * 2.15);
    return {
      ...tree, age, moisture, nutrients, health, stage: getBroadStage(stageIndex),
      stageIndex, growthProgress, height, branchesCount,
      pests: clamp(tree.pests + (weather === 'sunny' ? dt * 0.002 : dt * 0.001)),
    };
  }
  static water(tree: TreeData): TreeData {
    return { ...tree, moisture: clamp(tree.moisture + 28), health: clamp(tree.health + 2) };
  }
  static fertilize(tree: TreeData): TreeData {
    return { ...tree, nutrients: {
      nitrogen: clamp(tree.nutrients.nitrogen + 24),
      phosphorus: clamp(tree.nutrients.phosphorus + 24),
      potassium: clamp(tree.nutrients.potassium + 24),
    }};
  }
  static prune(tree: TreeData): TreeData {
    return { ...tree, health: clamp(tree.health + 5), pests: clamp(tree.pests - 4) };
  }
  static treatPests(tree: TreeData): TreeData {
    return { ...tree, pests: clamp(tree.pests - 35), health: clamp(tree.health + 3) };
  }
}
