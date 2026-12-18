import { GardenPlantPlacement, TreeData, WeatherType, WildlifeData } from '../types';

export interface EcosystemFactor {
  id: string;
  label: string;
  score: number;
  weight: number;
  explanation: string;
}

export interface EcosystemRecommendation {
  id: string;
  title: string;
  detail: string;
  action: string;
  priority: 'high' | 'medium' | 'low';
}

export interface EcosystemReport {
  biodiversityScore: number;
  habitatGrade: 'flourishing' | 'healthy' | 'developing' | 'fragile';
  pollinatorSupport: number;
  shelterScore: number;
  foodScore: number;
  factors: EcosystemFactor[];
  recommendations: EcosystemRecommendation[];
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const FLOWERING = new Set(['snowdrop', 'winter-heather', 'blue-aster', 'lavender', 'winter-rose', 'camellia', 'primrose', 'hebe']);
const BERRY_BEARING = new Set(['holly', 'juniper', 'blueberry', 'snowberry', 'red-berry']);

export class GardenEcosystemAnalytics {
  static inspect(
    tree: TreeData,
    wildlife: WildlifeData,
    plants: GardenPlantPlacement[] = [],
    weather: WeatherType = 'snow',
  ): EcosystemReport {
    const stage = tree.stageIndex ?? 0;
    const canopy = clamp(stage / 24 * 100, 0, 100);
    const plantSpecies = new Set(plants.map((plant) => plant.species));
    const flowers = plants.filter((plant) => FLOWERING.has(plant.species)).length;
    const berries = plants.filter((plant) => BERRY_BEARING.has(plant.species)).length;
    const flowerRatio = plants.length ? flowers / plants.length : 0;
    const plantDiversity = clamp(plantSpecies.size / 6 * 100, 0, 100);
    const pollinatorSupport = clamp(flowerRatio * 72 + plantDiversity * 0.28, 0, 100);
    const wildlifePresence = clamp(
      wildlife.birdsCount * 12 + wildlife.squirrelsCount * 14 + wildlife.nestsCount * 18 + wildlife.squirrelHomesCount * 12,
      0, 100,
    );
    const shelterScore = clamp(canopy * 0.68 + wildlife.nestsCount * 9 + wildlife.squirrelHomesCount * 8, 0, 100);
    const foodScore = clamp(flowers * 12 + berries * 18 + wildlife.birdsCount * 5, 0, 100);
    const soilScore = clamp(tree.health * 0.42 + tree.moisture * 0.24 + (
      tree.nutrients.nitrogen + tree.nutrients.phosphorus + tree.nutrients.potassium
    ) / 3 * 0.34, 0, 100);
    const weatherScore = weather === 'sunny' ? 86 : weather === 'windy' ? 70 : weather === 'snow' ? 62 : 66;

    const factors: EcosystemFactor[] = [
      { id: 'canopy', label: 'Canopy shelter', score: shelterScore, weight: 0.22, explanation: 'Mature branches provide perches and sheltered nesting space.' },
      { id: 'plants', label: 'Plant diversity', score: plantDiversity, weight: 0.18, explanation: 'Different ground plants create varied habitat and seasonal resources.' },
      { id: 'pollinators', label: 'Pollinator food', score: pollinatorSupport, weight: 0.17, explanation: 'Flowering plants provide nectar and pollen for visiting insects.' },
      { id: 'food', label: 'Food resources', score: foodScore, weight: 0.15, explanation: 'Flowers, berries and seed-bearing growth support small visitors.' },
      { id: 'soil', label: 'Soil condition', score: soilScore, weight: 0.14, explanation: 'Healthy soil and balanced moisture support the whole garden.' },
      { id: 'wildlife', label: 'Wildlife activity', score: wildlifePresence, weight: 0.08, explanation: 'Birds, nests and small mammals indicate habitat use.' },
      { id: 'weather', label: 'Weather conditions', score: weatherScore, weight: 0.06, explanation: 'Weather affects how comfortable the garden is for visiting wildlife.' },
    ];
    const biodiversityScore = Math.round(factors.reduce((sum, factor) => sum + factor.score * factor.weight, 0));
    const recommendations: EcosystemRecommendation[] = [];
    if (stage < 12) recommendations.push({ id: 'grow-canopy', title: 'Grow more shelter', detail: 'A larger canopy creates more safe perches and sheltered spaces.', action: 'Continue balanced tree care', priority: 'medium' });
    if (flowers < 2) recommendations.push({ id: 'add-flowers', title: 'Add flowering plants', detail: 'More blooms make the garden more welcoming to bees and butterflies.', action: 'Plant snowdrops, asters or heather', priority: 'high' });
    if (berries === 0) recommendations.push({ id: 'add-berries', title: 'Add a food source', detail: 'Berry-bearing shrubs add another seasonal food resource.', action: 'Plant holly or juniper', priority: 'low' });
    if (wildlife.nestsCount === 0 && stage > 10) recommendations.push({ id: 'nesting', title: 'Support nesting habitat', detail: 'A mature canopy can support more nesting activity.', action: 'Keep mature branches healthy', priority: 'medium' });
    if (soilScore < 48) recommendations.push({ id: 'soil-care', title: 'Improve soil conditions', detail: 'Tree health, moisture and nutrient balance all contribute to soil habitat.', action: 'Check the tree care report', priority: 'high' });
    if (plantDiversity < 35 && plants.length > 0) recommendations.push({ id: 'diversify', title: 'Increase plant variety', detail: 'A mix of ground flora creates more niches than a single-species planting.', action: 'Try a different plant species', priority: 'medium' });

    const habitatGrade = biodiversityScore >= 78 ? 'flourishing' : biodiversityScore >= 58 ? 'healthy' : biodiversityScore >= 36 ? 'developing' : 'fragile';
    return {
      biodiversityScore,
      habitatGrade,
      pollinatorSupport: Math.round(pollinatorSupport),
      shelterScore: Math.round(shelterScore),
      foodScore: Math.round(foodScore),
      factors,
      recommendations: recommendations.sort((a, b) => ({ high: 0, medium: 1, low: 2 }[a.priority] - ({ high: 0, medium: 1, low: 2 }[b.priority]))).slice(0, 5),
    };
  }
}
