import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TreeCareEngine, GROWTH_STAGES, MAX_GROWTH_STAGE } from '../TreeCareEngine';
import { TreeCareDiagnostics } from '../TreeCareDiagnostics';
import { GardenQuestDirector } from '../GardenQuestDirector';
import { TREE_SPECIES, getTreeSpeciesProfile } from '../TreeSpeciesCatalog';
import { getGrowthNarrative, getAllGrowthNarratives } from '../TreeGrowthNarrative';
import { getGardenWeatherForecast } from '../GardenWeatherForecast';
import { TreeData, WildlifeData, GardenPlantPlacement } from '../../types';
import { GardenEcosystemAnalytics } from '../GardenEcosystemAnalytics';
import { GardenAchievementDirector } from '../GardenAchievementDirector';
import { createCareHistoryEntry, summarizeCareHistory } from '../TreeCareHistory';

function makeTree(overrides: Partial<TreeData> = {}): TreeData {
  return {
    stage: 'seedling',
    stageIndex: 6,
    age: 2,
    health: 82,
    moisture: 66,
    nutrients: { nitrogen: 72, phosphorus: 68, potassium: 74 },
    pests: 4,
    growthProgress: 25,
    branchesCount: 10,
    height: 1.4,
    speciesId: 'nordmann-fir',
    ...overrides,
  };
}

describe('evergreen growth progression', () => {
  it('keeps the 31 named milestones in a stable order', () => {
    assert.equal(GROWTH_STAGES.length, 31);
    assert.equal(MAX_GROWTH_STAGE, 30);
    assert.equal(GROWTH_STAGES[0], 'A Seed of Promise');
    assert.equal(GROWTH_STAGES[30], 'The Evergreen Masterpiece');
  });

  it('clamps narrative lookup to the supported growth range', () => {
    assert.equal(getGrowthNarrative(-8).stage, 0);
    assert.equal(getGrowthNarrative(500).stage, 30);
    assert.equal(getAllGrowthNarratives().length, 31);
  });

  it('advances age without allowing negative time to reverse growth', () => {
    const tree = makeTree();
    const advanced = TreeCareEngine.advance(tree, 5, 'sunny');
    const unchanged = TreeCareEngine.advance(tree, -10, 'sunny');
    assert.ok(advanced.age > tree.age);
    assert.equal(unchanged.age, tree.age);
    assert.ok(advanced.moisture < tree.moisture);
  });

  it('applies the selected species growth and resilience traits', () => {
    const base = makeTree({ age: 3, moisture: 60 });
    const nordmann = TreeCareEngine.advance({ ...base, speciesId: 'nordmann-fir' }, 5, 'sunny');
    const douglas = TreeCareEngine.advance({ ...base, speciesId: 'douglas-fir' }, 5, 'sunny');
    assert.ok(douglas.age > nordmann.age);
    assert.ok(douglas.moisture > nordmann.moisture);
  });

  it('does not let care meters exceed their bounds', () => {
    const tree = makeTree({
      moisture: 98,
      health: 99,
      nutrients: { nitrogen: 95, phosphorus: 96, potassium: 97 },
      pests: 2,
    });
    const watered = TreeCareEngine.water(tree);
    const fed = TreeCareEngine.fertilize(watered);
    assert.ok(fed.moisture <= 100);
    assert.ok(fed.health <= 100);
    assert.ok(fed.nutrients.nitrogen <= 100);
    assert.ok(fed.nutrients.phosphorus <= 100);
    assert.ok(fed.nutrients.potassium <= 100);
  });
});

describe('tree care diagnostics', () => {
  it('reports a healthy tree as thriving or stable', () => {
    const report = TreeCareDiagnostics.inspect(makeTree(), 'snow');
    assert.ok(report.overallScore >= 56);
    assert.ok(['thriving', 'stable'].includes(report.condition));
  });

  it('prioritizes critical hydration and nutrient issues', () => {
    const report = TreeCareDiagnostics.inspect(makeTree({
      health: 22,
      moisture: 5,
      nutrients: { nitrogen: 8, phosphorus: 12, potassium: 10 },
      pests: 72,
    }), 'sunny');
    assert.equal(report.condition, 'critical');
    assert.ok(report.recommendations.some((item) => item.severity === 'critical'));
    assert.ok(report.recommendations[0].score >= report.recommendations[report.recommendations.length - 1].score);
  });

  it('does not mutate the tree passed into the diagnostic engine', () => {
    const tree = makeTree();
    const before = JSON.stringify(tree);
    TreeCareDiagnostics.inspect(tree, 'windy');
    assert.equal(JSON.stringify(tree), before);
  });
});

describe('evergreen species catalogue', () => {
  it('provides unique identifiers and complete visual profiles', () => {
    const ids = TREE_SPECIES.map((species) => species.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(TREE_SPECIES.length >= 16);
    TREE_SPECIES.forEach((species) => {
      assert.ok(species.commonName.length > 2);
      assert.ok(species.scientificName.length > 2);
      assert.equal(species.needlePalette.length, 3);
      assert.ok(species.canopySpread > 0);
      assert.ok(species.branchDensity > 0);
      assert.ok(species.needleDensity > 0);
    });
  });

  it('falls back to Nordmann fir for missing or unknown IDs', () => {
    assert.equal(getTreeSpeciesProfile().id, 'nordmann-fir');
    assert.equal(getTreeSpeciesProfile('not-a-real-tree').id, 'nordmann-fir');
  });
});

describe('garden quest progression', () => {
  it('rewards a completed objective once and only once', () => {
    const quests = new GardenQuestDirector();
    assert.equal(quests.recordAction('water'), 20);
    assert.equal(quests.recordAction('water'), 0);
    assert.equal(quests.getAllObjectives().find((item) => item.id === 'welcome-water')?.completed, true);
  });

  it('persists objective progress and claimed rewards', () => {
    const first = new GardenQuestDirector();
    first.recordAction('decorate');
    const saved = first.serialize();
    const restored = new GardenQuestDirector(saved);
    assert.equal(restored.getAllObjectives().find((item) => item.id === 'welcome-decorate')?.progress, 1);
    assert.equal(restored.recordAction('decorate'), 0);
  });

  it('tracks weather changes and only awards progress for actual changes', () => {
    const quests = new GardenQuestDirector();
    assert.equal(quests.syncWeather('snow'), 0);
    assert.equal(quests.syncWeather('sunny'), 0);
    assert.equal(quests.syncWeather('windy'), 45);
    assert.equal(quests.syncWeather('windy'), 0);
  });

  it('returns an active event only when weather, time and stage match', () => {
    const quests = new GardenQuestDirector();
    const tree = makeTree({ stageIndex: 10 });
    assert.equal(quests.currentEvent('frost', 7, tree)?.id, 'crystal-morning');
    assert.equal(quests.currentEvent('windy', 12, tree), null);
  });
});


describe('garden weather outlook', () => {
  it('returns a bounded forecast with actionable care notes', () => {
    const forecast = getGardenWeatherForecast('snow', 14, 2.4, 4);
    assert.equal(forecast.length, 4);
    forecast.forEach((entry) => {
      assert.ok(['snow', 'sunny', 'windy', 'frost'].includes(entry.weather));
      assert.ok(entry.description.length > 8);
      assert.ok(entry.careHint.length > 8);
    });
  });

  it('remains stable for repeated reads within the same hour', () => {
    const first = getGardenWeatherForecast('sunny', 10.2, 2.4);
    const second = getGardenWeatherForecast('sunny', 10.8, 2.4);
    assert.deepEqual(first.map((entry) => entry.weather), second.map((entry) => entry.weather));
  });
});


describe('garden biodiversity analytics', () => {
  it('recognizes diverse flowering and berry-bearing plantings', () => {
    const wildlife: WildlifeData = {
      birdsCount: 3,
      squirrelsCount: 1,
      nestsCount: 1,
      squirrelHomesCount: 1,
      ecosystemHealth: 84,
    };
    const plants: GardenPlantPlacement[] = [
      { id: 'a', species: 'snowdrop', position: { x: 2, y: 0.42, z: 1 }, scale: 1, rotation: 0 },
      { id: 'b', species: 'blue-aster', position: { x: -2, y: 0.42, z: 1 }, scale: 1, rotation: 1 },
      { id: 'c', species: 'holly', position: { x: 1, y: 0.42, z: -2 }, scale: 1, rotation: 2 },
      { id: 'd', species: 'juniper', position: { x: -1, y: 0.42, z: -2 }, scale: 1, rotation: 3 },
    ];
    const rich = GardenEcosystemAnalytics.inspect(makeTree({ stageIndex: 24 }), wildlife, plants, 'sunny');
    const sparse = GardenEcosystemAnalytics.inspect(makeTree({ stageIndex: 24 }), wildlife, [], 'sunny');
    assert.ok(rich.biodiversityScore > sparse.biodiversityScore);
    assert.ok(rich.pollinatorSupport > sparse.pollinatorSupport);
    assert.ok(rich.factors.reduce((sum, factor) => sum + factor.weight, 0) > 0.99);
  });
});


describe('garden achievements and care history', () => {
  it('unlocks achievements from measurable player progress only once', () => {
    const director = new GardenAchievementDirector();
    const tree = makeTree({ stageIndex: 5 });
    const wildlife: WildlifeData = { birdsCount: 0, squirrelsCount: 0, nestsCount: 0, squirrelHomesCount: 0, ecosystemHealth: 30 };
    const history = [createCareHistoryEntry('water', tree, 1000)];
    const first = director.evaluate(tree, wildlife, [], history, 10);
    assert.ok(first.achievements.find((item) => item.id === 'first-water')?.unlocked);
    assert.ok(first.newlyUnlocked.some((item) => item.id === 'first-water'));
    const second = director.evaluate(tree, wildlife, [], history, 10);
    assert.equal(second.newlyUnlocked.length, 0);
  });

  it('restores previously unlocked achievements without rewarding them again', () => {
    const wildlife: WildlifeData = { birdsCount: 0, squirrelsCount: 0, nestsCount: 0, squirrelHomesCount: 0, ecosystemHealth: 30 };
    const history = [createCareHistoryEntry('water', makeTree(), 1000)];
    const firstDirector = new GardenAchievementDirector();
    const firstResult = firstDirector.evaluate(makeTree(), wildlife, [], history, 10);
    const restored = new GardenAchievementDirector(firstResult.unlockedIds);
    const result = restored.evaluate(makeTree(), wildlife, [], history, 10);
    assert.equal(result.newlyUnlocked.length, 0);
    assert.ok(result.unlockedIds.includes('first-water'));
  });

  it('summarizes recent care actions and consecutive care days', () => {
    const tree = makeTree();
    const day = 24 * 60 * 60 * 1000;
    const history = [
      createCareHistoryEntry('water', tree, day),
      createCareHistoryEntry('feed', tree, day * 2),
      createCareHistoryEntry('water', tree, day * 3),
    ];
    const summary = summarizeCareHistory(history);
    assert.equal(summary.totalActions, 3);
    assert.equal(summary.actionCounts.water, 2);
    assert.equal(summary.actionCounts.feed, 1);
    assert.equal(summary.careStreak, 3);
    assert.equal(summary.recent.length, 3);
  });
});


describe('progression summaries and edge cases', () => {
  it('returns a useful empty care-history summary', () => {
    const summary = summarizeCareHistory([]);
    assert.equal(summary.totalActions, 0);
    assert.equal(summary.careStreak, 0);
    assert.equal(summary.lastWateredAt, null);
    assert.equal(summary.lastFedAt, null);
    assert.equal(summary.recent.length, 0);
  });

  it('keeps the most recent care events in reverse chronological order', () => {
    const day = 24 * 60 * 60 * 1000;
    const tree = makeTree();
    const entries = Array.from({ length: 12 }, (_, index) =>
      createCareHistoryEntry(index % 2 ? 'feed' : 'water', tree, day + index * 1000),
    );
    const summary = summarizeCareHistory(entries);
    assert.equal(summary.recent.length, 8);
    assert.ok(summary.recent[0].timestamp > summary.recent[7].timestamp);
  });

  it('computes gardener levels and active event context', () => {
    const director = new GardenQuestDirector();
    const tree = makeTree({ stageIndex: 10 });
    const snapshot = director.snapshot(360, 'sunny', 12, tree);
    assert.ok(snapshot.level >= 2);
    assert.ok(snapshot.xpForNextLevel > 0);
    assert.equal(snapshot.totalObjectives, director.getAllObjectives().length);
    assert.equal(snapshot.currentEvent?.id, 'winter-sunbeam');
  });

  it('preserves objective completion through serialization', () => {
    const director = new GardenQuestDirector();
    director.recordAction('water');
    const restored = new GardenQuestDirector(director.serialize());
    const objective = restored.getAllObjectives().find((item) => item.id === 'welcome-water');
    assert.equal(objective?.completed, true);
    assert.equal(restored.recordAction('water'), 0);
  });
});
