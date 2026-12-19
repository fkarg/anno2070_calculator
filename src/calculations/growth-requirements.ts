import { maskSatisfaction, type IgnoredDemandSource } from './demand-policy';
import type { IslandState } from '../island';
import type { BuildingId } from './building-data';
import { GOODS, producedGood, type GoodId } from './goods';
import type { Faction } from './population';
import { calculateMaterial, calculatePrimary } from './production';
import { productionNodeById as nodeById, productionNodes } from './production-tree';
import { capacityByBuilding } from './supported-population';

export type GrowthDemandChain = Readonly<{
  source: IgnoredDemandSource;
  faction: Faction;
  rootNodeId: string;
  pathNodeIds: readonly string[];
  required: number;
}>;

export type GrowthRequirementSnapshot = Readonly<{
  required: number;
  chains: readonly GrowthDemandChain[];
}>;

function pathToRoot(nodeId: string): readonly string[] {
  const reversed = [nodeId];
  let node = nodeById.get(nodeId)!;
  while (node.calculation.kind === 'material') {
    reversed.push(node.calculation.parentId);
    node = nodeById.get(node.calculation.parentId)!;
  }
  return reversed.reverse();
}

// Count a good once in its standard producer units. Only its inputs depend
// on which routes supply it. Split those inputs by nominal output (as in
// empireUtilization), defaulting to the standard route for an unbuilt good.
export function growthPaths(islands: readonly IslandState[]) {
  const arrc = islands.some((island) => island.arrc);
  const shares = new Map<BuildingId, number>();
  if (arrc) {
    const capacity = capacityByBuilding(islands);
    for (const { producers } of GOODS.values()) {
      if (producers.length === 1) continue;
      const total = producers.reduce((sum, { buildingId }) => sum + (capacity.get(buildingId) ?? 0), 0);
      if (total > 0) {
        for (const { buildingId } of producers) shares.set(buildingId, (capacity.get(buildingId) ?? 0) / total);
      }
    }
  }

  return productionNodes(arrc).flatMap((node) => {
    const goodId = producedGood(node.buildingId);
    if (goodId !== node.buildingId) return [];
    const pathNodeIds = pathToRoot(node.id);
    let share = 1;
    for (const id of pathNodeIds.slice(0, -1)) {
      const { buildingId } = nodeById.get(id)!;
      share *= shares.get(buildingId) ?? (producedGood(buildingId) === buildingId ? 1 : 0);
    }
    return share > 0 ? [{ goodId, pathNodeIds, share }] : [];
  });
}

function tierContribution(
  pathNodeIds: readonly string[],
  population: Record<Faction, readonly number[]>,
  tier: number,
  recycling: boolean,
): number {
  const root = nodeById.get(pathNodeIds[0])!;
  if (root.calculation.kind !== 'primary') throw new Error('Demand path lacks a primary root');
  const oneTier = root.calculation.satisfaction.map((value, index) => index === tier ? value : 0);
  let required = calculatePrimary(
    oneTier,
    population[root.faction],
    100,
    Boolean(root.calculation.recyclable && recycling),
    false,
  );
  for (const nodeId of pathNodeIds.slice(1)) {
    const node = nodeById.get(nodeId)!;
    if (node.calculation.kind !== 'material') throw new Error('Demand path contains a second primary root');
    required = calculateMaterial(required, node.calculation.multiplier, 100, false);
  }
  return required;
}

export function calculateGrowthRequirements(
  population: Record<Faction, readonly number[]>,
  recycling: boolean,
  ignoredDemands: readonly IgnoredDemandSource[],
  paths = growthPaths([]),
): ReadonlyMap<GoodId, GrowthRequirementSnapshot> {
  const chains = new Map<GoodId, GrowthDemandChain[]>();

  for (const { goodId, pathNodeIds, share } of paths) {
    const root = nodeById.get(pathNodeIds[0])!;
    if (root.calculation.kind !== 'primary') throw new Error('Demand path lacks a primary root');
    const sourceGoodId = producedGood(root.buildingId)!;
    const satisfaction = maskSatisfaction({
      goodId: sourceGoodId,
      faction: root.faction,
      satisfaction: root.calculation.satisfaction,
      unlockAt: root.unlockAt!,
      population: population[root.faction],
      ignored: ignoredDemands,
    });
    satisfaction.forEach((satisfied, tier) => {
      if (satisfied === 0) return;
      const required = tierContribution(pathNodeIds, population, tier, recycling) * share;
      if (required === 0) return;
      const entries = chains.get(goodId) ?? [];
      entries.push({
        source: { faction: root.faction, tier, goodId: sourceGoodId },
        faction: root.faction,
        rootNodeId: root.id,
        pathNodeIds,
        required,
      });
      chains.set(goodId, entries);
    });
  }

  return new Map([...chains].map(([goodId, contributions]) => [goodId, {
    required: contributions.reduce((sum, chain) => sum + chain.required, 0),
    chains: contributions,
  }]));
}
