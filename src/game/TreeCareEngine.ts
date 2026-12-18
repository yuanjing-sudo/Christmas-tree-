import { GrowthStage, TreeData, WeatherType } from '../types';

/**
 * Small deterministic care model. One real second advances 0.006 simulated days,
 * allowing a complete tree lifecycle to unfold over a relaxed play session.
 */
const STAGES: { stage: GrowthStage; at: number; height: number; branches: number }[] = [
  { stage: 'seed', at: 0, height: 0.2, branches: 0 },
  { stage: 'germination', at: 0.1, height: 0.45, branches: 0 },
  { stage: 'seedling', at: 1, height: 1.5, branches: 4 },
  { stage: 'young_tree', at: 5, height: 3.5, branches: 18 },
  { stage: 'mature_tree', at: 20, height: 6, branches: 42 },
];

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));

export class TreeCareEngine {
  static advance(tree: TreeData, deltaSeconds: number, weather: WeatherType): TreeData {
    const dt = Math.max(0, Math.min(deltaSeconds, 5));
    const age = tree.age + dt * 0.006;
    const moisture = clamp(tree.moisture - dt * (weather === 'sunny' ? 0.035 : 0.018));
    const nutrientDrain = dt * 0.003;
    const nutrients = {
      nitrogen: clamp(tree.nutrients.nitrogen - nutrientDrain),
      phosphorus: clamp(tree.nutrients.phosphorus - nutrientDrain * 0.75),
      potassium: clamp(tree.nutrients.potassium - nutrientDrain * 0.85),
    };
    const balance = (moisture + nutrients.nitrogen + nutrients.phosphorus + nutrients.potassium) / 4;
    const stress = moisture < 18 || Math.min(...Object.values(nutrients)) < 12;
    const health = clamp(tree.health + (stress ? -dt * 0.12 : balance > 55 ? dt * 0.012 : -dt * 0.018));
    const stageIndex = Math.max(0, STAGES.findIndex((item, index) => age >= item.at && (STAGES[index + 1] ? age < STAGES[index + 1].at : true)));
    const current = STAGES[stageIndex];
    const next = STAGES[Math.min(stageIndex + 1, STAGES.length - 1)];
    const growthProgress = current.stage === 'mature_tree'
      ? 100
      : clamp(((age - current.at) / Math.max(0.001, next.at - current.at)) * 100);
    return {
      ...tree,
      age,
      moisture,
      nutrients,
      health,
      stage: current.stage,
      growthProgress,
      height: current.height,
      branchesCount: current.branches,
      pests: clamp(tree.pests + (weather === 'sunny' ? dt * 0.002 : dt * 0.001)),
    };
  }

  static water(tree: TreeData): TreeData {
    return { ...tree, moisture: clamp(tree.moisture + 28), health: clamp(tree.health + 2) };
  }

  static fertilize(tree: TreeData): TreeData {
    return {
      ...tree,
      nutrients: {
        nitrogen: clamp(tree.nutrients.nitrogen + 24),
        phosphorus: clamp(tree.nutrients.phosphorus + 24),
        potassium: clamp(tree.nutrients.potassium + 24),
      },
    };
  }

  static prune(tree: TreeData): TreeData {
    return { ...tree, health: clamp(tree.health + 5), pests: clamp(tree.pests - 4) };
  }

  static treatPests(tree: TreeData): TreeData {
    return { ...tree, pests: clamp(tree.pests - 35), health: clamp(tree.health + 3) };
  }
}
