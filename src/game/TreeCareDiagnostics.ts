import { TreeData, WeatherType } from '../types';

export type CareSeverity = 'critical' | 'warning' | 'good' | 'info';
export type CareDomain = 'water' | 'nutrients' | 'pests' | 'health' | 'growth' | 'weather';

export interface CareRecommendation {
  id: string;
  title: string;
  message: string;
  action: string;
  severity: CareSeverity;
  domain: CareDomain;
  score: number;
}

export interface TreeDiagnosticReport {
  overallScore: number;
  condition: 'thriving' | 'stable' | 'stressed' | 'critical';
  recommendations: CareRecommendation[];
  strengths: string[];
  nutrientBalance: number;
  moistureReserve: number;
  pestPressure: number;
  growthReadiness: number;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

/**
 * Converts the raw care meters into readable, actionable horticultural
 * feedback. The engine never changes the save: it only explains the current
 * state and ranks the next useful action.
 */
export class TreeCareDiagnostics {
  static inspect(tree: TreeData, weather: WeatherType): TreeDiagnosticReport {
    const npk = tree.nutrients;
    const nutrientValues = [npk.nitrogen, npk.phosphorus, npk.potassium];
    const nutrientBalance = average(nutrientValues);
    const nutrientSpread = Math.max(...nutrientValues) - Math.min(...nutrientValues);
    const moistureReserve = clamp(tree.moisture, 0, 100);
    const pestPressure = clamp(tree.pests, 0, 100);
    const growthReadiness = clamp((moistureReserve * 0.28 + nutrientBalance * 0.42 + tree.health * 0.3), 0, 100);
    const recommendations: CareRecommendation[] = [];
    const strengths: string[] = [];

    if (moistureReserve < 16) {
      recommendations.push({
        id: 'water-critical', title: 'Roots are very dry',
        message: 'The soil moisture reserve is critically low. Hydration is the most important next step.',
        action: 'Water the root zone', severity: 'critical', domain: 'water', score: 100 - moistureReserve,
      });
    } else if (moistureReserve < 34) {
      recommendations.push({
        id: 'water-low', title: 'Moisture is running low',
        message: 'The root zone is drying out. A measured drink will help the tree maintain healthy needles.',
        action: 'Water the tree', severity: 'warning', domain: 'water', score: 76 - moistureReserve * 0.4,
      });
    } else if (moistureReserve > 92) {
      recommendations.push({
        id: 'water-high', title: 'Soil is very wet',
        message: 'Moisture is already high. Let the soil breathe before watering again.',
        action: 'Pause watering', severity: 'warning', domain: 'water', score: 58,
      });
    } else {
      strengths.push('Soil moisture is in a comfortable range.');
    }

    const lowestNutrient = nutrientValues.indexOf(Math.min(...nutrientValues));
    const nutrientNames = ['Nitrogen', 'Phosphorus', 'Potassium'];
    if (Math.min(...nutrientValues) < 14) {
      recommendations.push({
        id: 'nutrient-critical', title: 'A nutrient is depleted',
        message: `${nutrientNames[lowestNutrient]} is the limiting nutrient. The tree may struggle to sustain new growth.`,
        action: 'Restore soil nutrients', severity: 'critical', domain: 'nutrients', score: 95 - Math.min(...nutrientValues),
      });
    } else if (nutrientBalance < 38 || nutrientSpread > 42) {
      recommendations.push({
        id: 'nutrient-low', title: 'Nutrient balance needs attention',
        message: nutrientSpread > 42
          ? `The NPK levels are uneven; ${nutrientNames[lowestNutrient]} is currently the lowest.`
          : 'The overall nutrient reserve is modest. A balanced feed can support steady growth.',
        action: 'Apply balanced fertilizer', severity: 'warning', domain: 'nutrients', score: 70 - nutrientBalance * 0.35,
      });
    } else {
      strengths.push('The main soil nutrients are reasonably balanced.');
    }

    if (pestPressure > 62) {
      recommendations.push({
        id: 'pests-high', title: 'Pest pressure is high',
        message: 'The infestation level is elevated. Treat the affected canopy and keep checking new shoots.',
        action: 'Use pest treatment', severity: 'critical', domain: 'pests', score: pestPressure,
      });
    } else if (pestPressure > 28) {
      recommendations.push({
        id: 'pests-watch', title: 'Watch for pests',
        message: 'Some pest activity is present. Early treatment can prevent it from spreading.',
        action: 'Inspect and treat pests', severity: 'warning', domain: 'pests', score: pestPressure * 0.8,
      });
    } else {
      strengths.push('Pest pressure is low.');
    }

    if (tree.health < 28) {
      recommendations.push({
        id: 'health-critical', title: 'Tree health is fragile',
        message: 'Several care factors may be under strain. Address the highest-ranked issue before expecting new growth.',
        action: 'Follow the top care recommendation', severity: 'critical', domain: 'health', score: 98 - tree.health,
      });
    } else if (tree.health < 58) {
      recommendations.push({
        id: 'health-recover', title: 'The tree is recovering',
        message: 'Health is below its comfortable range. Consistent care matters more than rapid growth.',
        action: 'Keep moisture and nutrients steady', severity: 'warning', domain: 'health', score: 72 - tree.health * 0.35,
      });
    } else {
      strengths.push('Overall tree health is holding up well.');
    }

    if (tree.stageIndex !== undefined && tree.stageIndex < 30 && growthReadiness > 76) {
      recommendations.push({
        id: 'growth-ready', title: 'Good conditions for growth',
        message: 'Moisture, nutrients and health are aligned. Keep the routine steady as the next milestone approaches.',
        action: 'Continue regular care', severity: 'good', domain: 'growth', score: 18,
      });
    }

    if (weather === 'sunny' && moistureReserve < 42) {
      recommendations.push({
        id: 'weather-dry-spell', title: 'Sunny weather increases drying',
        message: 'Warm, bright conditions can draw moisture from the root zone more quickly.',
        action: 'Check moisture again soon', severity: 'info', domain: 'weather', score: 44,
      });
    } else if (weather === 'snow' || weather === 'frost') {
      recommendations.push({
        id: 'weather-cold', title: 'Cold-weather care',
        message: 'Avoid unnecessary watering while the root zone is very cold; check the moisture meter first.',
        action: 'Inspect before watering', severity: 'info', domain: 'weather', score: 22,
      });
    }

    recommendations.sort((a, b) => {
      const severityOrder: Record<CareSeverity, number> = { critical: 0, warning: 1, good: 2, info: 3 };
      return severityOrder[a.severity] - severityOrder[b.severity] || b.score - a.score;
    });

    const overallScore = clamp(
      tree.health * 0.38 + moistureReserve * 0.22 + nutrientBalance * 0.25 + (100 - pestPressure) * 0.15,
      0, 100,
    );
    const condition = overallScore >= 78 ? 'thriving' : overallScore >= 56 ? 'stable' : overallScore >= 32 ? 'stressed' : 'critical';

    return {
      overallScore: Math.round(overallScore),
      condition,
      recommendations: recommendations.slice(0, 6),
      strengths,
      nutrientBalance: Math.round(nutrientBalance),
      moistureReserve: Math.round(moistureReserve),
      pestPressure: Math.round(pestPressure),
      growthReadiness: Math.round(growthReadiness),
    };
  }
}
