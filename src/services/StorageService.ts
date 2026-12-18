import { GameSaveData, InventoryItem } from '../types';

const DB_NAME = 'EvergreenChristmasWorldDB';
const STORE_NAME = 'saves';
const CURRENT_VERSION = 1;

const DEFAULT_INVENTORY: InventoryItem[] = [
  { id: 'water_can', name: 'Watering Can', category: 'tools', count: 1, icon: 'Droplets', description: 'Nourishes the soil and hydrates roots.' },
  { id: 'npk_fertilizer', name: 'NPK Fertilizer', category: 'fertilizer', count: 5, icon: 'Sparkles', description: 'Boosts nitrogen, phosphorus, and potassium.' },
  { id: 'pruning_shears', name: 'Pruning Shears', category: 'tools', count: 1, icon: 'Scissors', description: 'Trims overgrown branches to encourage strength.' },
  { id: 'pest_spray', name: 'Organic Pest Spray', category: 'tools', count: 3, icon: 'Shield', description: 'Safely removes aphids and beetles.' },
  { id: 'pine_seed', name: 'Pine Seed', category: 'seeds', count: 1, icon: 'Sprout', description: 'A tiny pine seed ready to grow into a majestic Christmas tree.' },
  { id: 'ornament_red', name: 'Ruby Bauble', category: 'ornaments', count: 8, icon: 'Circle', description: 'A classic shiny red Christmas bauble.' },
  { id: 'ornament_gold', name: 'Golden Star Bauble', category: 'ornaments', count: 6, icon: 'Star', description: 'Gleaming gold ornament for festive cheer.' },
  { id: 'ornament_silver', name: 'Silver Bell', category: 'ornaments', count: 6, icon: 'Bell', description: 'Charming silver bell that chimes softly in the wind.' },
  { id: 'ornament_blue', name: 'Frosty Blue Snowflake', category: 'ornaments', count: 6, icon: 'Snowflake', description: 'Delicate crystal blue snowflake ornament.' },
  { id: 'tree_topper', name: 'Golden Christmas Star', category: 'ornaments', count: 1, icon: 'Award', description: 'The majestic crowning star for the top of the tree.' },
  { id: 'christmas_lights', name: 'Twinkling Fairy Lights', category: 'lights', count: 1, icon: 'Sun', description: 'Warm glowing LED string lights for the branches.' },
  { id: 'bird_seeds', name: 'Wild Bird Seeds', category: 'food', count: 10, icon: 'Heart', description: 'Attracts robins, blue tits, and sparrows.' },
];

export const DEFAULT_SAVE: GameSaveData = {
  version: CURRENT_VERSION,
  timestamp: Date.now(),
  tree: {
    stage: 'seed',
    speciesId: 'nordmann-fir',
    stageIndex: 0,
    age: 0,
    health: 100,
    moisture: 75,
    nutrients: { nitrogen: 70, phosphorus: 70, potassium: 70 },
    pests: 0,
    growthProgress: 0,
    branchesCount: 0,
    height: 0.2,
  },
  wildlife: {
    birdsCount: 2,
    squirrelsCount: 1,
    nestsCount: 0,
    squirrelHomesCount: 0,
    ecosystemHealth: 80,
  },
  inventory: DEFAULT_INVENTORY,
  ornaments: [],
  lightsEnabled: false,
  lightPattern: 'warm',
  weather: 'snow',
  timeOfDay: 14, // 2 PM start
  xp: 0,
};

export class StorageService {
  private static db: IDBDatabase | null = null;

  static async initDB(): Promise<void> {
    if (this.db) return;
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, CURRENT_VERSION);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
    });
  }

  static async saveGame(data: GameSaveData): Promise<void> {
    try {
      await this.initDB();
      return new Promise((resolve, reject) => {
        if (!this.db) {
          reject(new Error('DB not initialized'));
          return;
        }
        const transaction = this.db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.put(data, 'current_save');
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });
    } catch (e) {
      console.warn('IndexedDB save failed, falling back to localStorage', e);
      localStorage.setItem('evergreen_save', JSON.stringify(data));
    }
  }

  static async loadGame(): Promise<GameSaveData> {
    try {
      await this.initDB();
      return new Promise((resolve, reject) => {
        if (!this.db) {
          reject(new Error('DB not initialized'));
          return;
        }
        const transaction = this.db.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.get('current_save');
        request.onsuccess = () => {
          if (request.result) {
            resolve(request.result);
          } else {
            // Check localstorage fallback
            const local = localStorage.getItem('evergreen_save');
            if (local) {
              resolve(JSON.parse(local));
            } else {
              resolve(DEFAULT_SAVE);
            }
          }
        };
        request.onerror = () => reject(request.error);
      });
    } catch (e) {
      console.warn('IndexedDB load failed, falling back to localStorage', e);
      const local = localStorage.getItem('evergreen_save');
      if (local) {
        return JSON.parse(local);
      }
      return DEFAULT_SAVE;
    }
  }
}
