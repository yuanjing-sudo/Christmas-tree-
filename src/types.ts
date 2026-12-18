export type GameState = 'title' | 'playing' | 'paused' | 'victory';

export type ToolType = 'inspect' | 'water' | 'fertilizer' | 'prune' | 'pest' | 'ornament' | 'present' | 'light' | 'plant';

export type GardenPlantSpecies = 'snowdrop' | 'winter-heather' | 'blue-aster' | 'fern' | 'mushroom' | 'juniper' | 'holly' | 'lavender' | 'blueberry' | 'snowberry' | 'winter-rose' | 'camellia' | 'primrose' | 'dwarf-pine' | 'hebe' | 'red-berry';

export interface GardenPlantPlacement {
  id: string;
  species: GardenPlantSpecies;
  position: { x: number; y: number; z: number };
  scale: number;
  rotation: number;
}

export type GrowthStage = 'seed' | 'germination' | 'seedling' | 'young_tree' | 'mature_tree';

export type WeatherType = 'snow' | 'sunny' | 'windy' | 'frost';

export interface TreeData {
  stage: GrowthStage;
  /** Selected conifer cultivar; older saves default to Nordmann fir. */
  speciesId?: string;
  /** Fine-grained visual growth milestone, from 0 (seed) to 30 (evergreen masterpiece). */
  stageIndex?: number;
  age: number; // in simulated days / minutes
  health: number; // 0 - 100
  moisture: number; // 0 - 100
  nutrients: {
    nitrogen: number; // 0 - 100
    phosphorus: number; // 0 - 100
    potassium: number; // 0 - 100
  };
  pests: number; // 0 - 100 infestation level
  growthProgress: number; // 0 - 100 towards next stage
  branchesCount: number;
  height: number;
}

export interface WildlifeData {
  birdsCount: number;
  squirrelsCount: number;
  nestsCount: number;
  squirrelHomesCount: number;
  ecosystemHealth: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: 'tools' | 'fertilizer' | 'seeds' | 'ornaments' | 'lights' | 'food';
  count: number;
  icon: string;
  description: string;
}

export interface OrnamentPlacement {
  id: string;
  type: 'red_bauble' | 'gold_bauble' | 'silver_bauble' | 'blue_bauble' | 'bell' | 'candy_cane' | 'snowflake' | 'present' | 'star_topper';
  branchId: string;
  position: { x: number; y: number; z: number };
}

export interface GameSaveData {
  version: number;
  timestamp: number;
  tree: TreeData;
  wildlife: WildlifeData;
  inventory: InventoryItem[];
  ornaments: OrnamentPlacement[];
  lightsEnabled: boolean;
  lightPattern: 'warm' | 'multicolor' | 'blue_silver' | 'rainbow';
  weather: WeatherType;
  timeOfDay: number; // 0 to 24
  xp: number;
  /** Optional saved progression for the garden objective system. */
  questProgress?: Record<string, number>;
  questClaimed?: string[];
  questMilestones?: string[];
  /** Player-planted decorative flora; kept separate from ambient procedural plants. */
  gardenPlants?: GardenPlantPlacement[];
  achievementIds?: string[];
  careHistory?: { id: string; action: 'water' | 'feed' | 'prune' | 'treat' | 'decorate' | 'observe' | 'plant'; timestamp: number; health: number; moisture: number; nutrients: number; pests: number; stageIndex: number }[];
}
