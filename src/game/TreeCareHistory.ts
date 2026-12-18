import { TreeData } from '../types';

export type CareHistoryAction = 'water' | 'feed' | 'prune' | 'treat' | 'decorate' | 'observe' | 'plant';

export interface CareHistoryEntry {
  id: string;
  action: CareHistoryAction;
  timestamp: number;
  health: number;
  moisture: number;
  nutrients: number;
  pests: number;
  stageIndex: number;
}

export interface CareHistorySummary {
  totalActions: number;
  actionCounts: Record<CareHistoryAction, number>;
  careStreak: number;
  healthTrend: number;
  moistureTrend: number;
  lastWateredAt: number | null;
  lastFedAt: number | null;
  recent: CareHistoryEntry[];
}

export function createCareHistoryEntry(action: CareHistoryAction, tree: TreeData, timestamp = Date.now()): CareHistoryEntry {
  return {
    id: `care-${timestamp}-${action}`,
    action,
    timestamp,
    health: Math.round(tree.health),
    moisture: Math.round(tree.moisture),
    nutrients: Math.round((tree.nutrients.nitrogen + tree.nutrients.phosphorus + tree.nutrients.potassium) / 3),
    pests: Math.round(tree.pests),
    stageIndex: tree.stageIndex ?? 0,
  };
}

export function summarizeCareHistory(entries: CareHistoryEntry[]): CareHistorySummary {
  const ordered = [...entries].sort((a, b) => a.timestamp - b.timestamp);
  const actionCounts: Record<CareHistoryAction, number> = {
    water: 0, feed: 0, prune: 0, treat: 0, decorate: 0, observe: 0, plant: 0,
  };
  ordered.forEach((entry) => { actionCounts[entry.action] += 1; });
  const recent = ordered.slice(-8).reverse();
  const first = ordered[0];
  const last = ordered[ordered.length - 1];
  const midpoint = ordered[Math.max(0, Math.floor(ordered.length / 2))];
  const healthTrend = first && last ? last.health - first.health : 0;
  const moistureTrend = midpoint && last ? last.moisture - midpoint.moisture : 0;
  const dayMs = 24 * 60 * 60 * 1000;
  const days = new Set(ordered.map((entry) => Math.floor(entry.timestamp / dayMs)));
  let careStreak = 0;
  if (days.size) {
    const sortedDays = [...days].sort((a, b) => b - a);
    let expected = sortedDays[0];
    for (const day of sortedDays) {
      if (day !== expected) break;
      careStreak += 1;
      expected -= 1;
    }
  }
  const lastWater = [...ordered].reverse().find((entry) => entry.action === 'water');
  const lastFeed = [...ordered].reverse().find((entry) => entry.action === 'feed');
  return {
    totalActions: ordered.length,
    actionCounts,
    careStreak,
    healthTrend,
    moistureTrend,
    lastWateredAt: lastWater?.timestamp ?? null,
    lastFedAt: lastFeed?.timestamp ?? null,
    recent,
  };
}

export function describeCareAction(action: CareHistoryAction) {
  const labels: Record<CareHistoryAction, string> = {
    water: 'Watered the tree',
    feed: 'Fed the soil',
    prune: 'Pruned a branch',
    treat: 'Applied pest treatment',
    decorate: 'Placed a decoration',
    observe: 'Inspected the tree',
    plant: 'Planted garden flora',
  };
  return labels[action];
}
