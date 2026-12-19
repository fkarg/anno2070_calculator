import { isArrcBuilding } from './building-data';
import { sumIslandHouses, sumIslandPopulations, type IslandState } from '../island';
import { FACTIONS, type CalculatorState } from '../model';
import { CONSUMPTION, producedGood, type GoodId } from './goods';
import { calculateGrowthRequirements, type GrowthDemandChain } from './growth-requirements';
import { resolvePopulationTarget, type ResolvedPopulationTarget } from './population-target';
import {
  applyPopulationOverrides,
  calculatePopulation,
  tierCapacities,
  type Faction,
} from './population';
import { PRODUCTION_NODES } from './production-data';
import { ascensionGate, demandUnlocks } from './progression';
import { effectiveCapacities } from './supported-population';

const EPSILON = 1e-9;

export type GrowthGap = Readonly<{
  goodId: GoodId;
  required: number;
  capacity: number;
  remaining: number;
  baselineRequired: number;
  previousRequired: number;
  checkpointRequired: number;
  addedHere: number;
  chains: readonly GrowthGapChain[];
}>;

export type GrowthGapChain = GrowthDemandChain & Readonly<{
  baselineRequired: number;
  previousRequired: number;
  addedHere: number;
}>;

export type GrowthBaseline = Readonly<{
  gaps: readonly GrowthGap[];
  complete: boolean;
  current: boolean;
}>;

export type GrowthMilestone = Readonly<{
  id: string;
  kind: 'expand' | 'ascend';
  faction: Faction;
  tier: number;
  populationBefore: Record<Faction, readonly number[]>;
  populationAfter: Record<Faction, readonly number[]>;
  gate: Readonly<{ required: number; available: number; met: boolean }> | null;
  unlockedGoodIds: readonly GoodId[];
  unlocksAscensionTo: number | null;
  checkpointPopulation: number | null;
  // New houses this step adds over the previous one; ascension only upgrades.
  housesToBuild: number;
  gaps: readonly GrowthGap[];
  complete: boolean;
  current: boolean;
}>;

export type GrowthPlanningResult = Readonly<{
  baseline: GrowthBaseline;
  sequences: Readonly<Record<Faction, readonly GrowthMilestone[]>>;
}>;

export function growthGapIntroducedAmount(gap: GrowthGap): number {
  return gap.chains.reduce((total, chain) => total + chain.addedHere, 0);
}

export function growthGapIntroducedHere(gap: GrowthGap): boolean {
  return gap.chains.some((chain) => chain.addedHere > EPSILON);
}

type Descriptor = Readonly<{
  kind: 'expand' | 'ascend';
  faction: Faction;
  tier: number;
  population: readonly number[];
  unlockedGoodIds: readonly GoodId[];
  unlocksAscensionTo: number | null;
  checkpoint: number | null;
  // Total houses of the faction at this step.
  houses: number;
}>;

const clonePopulations = (
  populations: Record<Faction, readonly number[]>,
): Record<Faction, readonly number[]> => ({
  eco: [...populations.eco],
  tycoon: [...populations.tycoon],
  tech: [...populations.tech],
});

const samePopulation = (left: readonly number[], right: readonly number[]) =>
  left.length === right.length && left.every((value, index) => value === right[index]);

function topOccupiedTier(population: readonly number[]): number {
  for (let index = population.length - 1; index >= 0; index -= 1) {
    if (population[index] > 0) return index + 1;
  }
  return 0;
}

function targetAtTier(
  faction: Faction,
  state: CalculatorState['factions'][Faction],
  target: ResolvedPopulationTarget,
  tier: number,
  houses = target.houses,
): readonly number[] {
  if (state.intent.kind === 'follow' && state.intent.tierMode === 'unrestricted') {
    return calculatePopulation({
      faction,
      houses,
      maxTier: tier,
      livingSpace: state.livingSpace,
      senate: state.senate,
    });
  }
  return applyPopulationOverrides({
    faction,
    houses,
    maxTier: tier,
    livingSpace: state.livingSpace,
    senate: state.senate,
  }, state.overrides.map((override, index) => index < tier ? override?.value ?? null : null));
}

function minimumHousesForTierPopulation(
  faction: Faction,
  state: CalculatorState['factions'][Faction],
  target: ResolvedPopulationTarget,
  tier: number,
  population: number,
  minimumHouses: number,
): number {
  let low = Math.min(minimumHouses, target.houses);
  let high = target.houses;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (targetAtTier(faction, state, target, tier, middle)[tier - 1] >= population) high = middle;
    else low = middle + 1;
  }
  return low;
}

function ascensionPopulationAtCheckpoint(
  faction: Faction,
  state: CalculatorState['factions'][Faction],
  previous: readonly number[],
  target: readonly number[],
  tier: number,
  checkpoint: number,
): readonly number[] {
  const capacities = tierCapacities(faction, state.livingSpace);
  const fromTier = tier - 2;
  const toTier = tier - 1;
  const houses = Math.ceil((checkpoint - previous[toTier]) / capacities[toTier]);
  const population = [...previous];
  population[toTier] = Math.min(target[toTier], previous[toTier] + houses * capacities[toTier]);
  population[fromTier] = Math.max(target[fromTier], previous[fromTier] - houses * capacities[fromTier]);
  return population;
}

function buildFactionDescriptors(
  state: CalculatorState,
  targets: Record<Faction, ResolvedPopulationTarget>,
  actual: Record<Faction, readonly number[]>,
  actualHouses: Record<Faction, number>,
  faction: Faction,
): Descriptor[] {
  const result: Descriptor[] = [];
  const actualTop = topOccupiedTier(actual[faction]);
  if ((state.factions[faction].intent.kind === 'follow'
      && state.factions[faction].intent.tierMode === 'mirror')
    || targets[faction].maxTier < actualTop
    || targets[faction].effectivePopulations.reduce((sum, value) => sum + value, 0)
      <= actual[faction].reduce((sum, value) => sum + value, 0)) return result;
  let previous = actual[faction];
  let previousHouses = actualHouses[faction];
  const firstTier = Math.max(1, actualTop);
  const startTier = state.factions[faction].intent.kind === 'follow'
    && state.factions[faction].intent.tierMode === 'unrestricted'
    ? Math.max(1, actualTop + 1)
    : firstTier;
  for (let tier = startTier; tier <= targets[faction].maxTier; tier += 1) {
    const targetPopulation = targetAtTier(faction, state.factions[faction], targets[faction], tier);
    const unlocks = demandUnlocks(faction, tier);
    const nextGate = tier < targets[faction].maxTier ? ascensionGate(faction, tier + 1) : null;
    const checkpoints = [...new Set([
      ...(tier > firstTier ? [1] : []),
      ...unlocks.map((unlock) => unlock.population),
      ...(nextGate === null ? [] : [nextGate.required]),
    ])].filter((checkpoint) => (
      checkpoint > (previous[tier - 1] ?? 0)
      && checkpoint < targetPopulation[tier - 1]
    )).sort((left, right) => left - right);
    const populations: { checkpoint: number | null; houses: number; population: readonly number[] }[] = checkpoints.flatMap((checkpoint) => {
      if (tier > firstTier) return [{
        checkpoint,
        houses: previousHouses,
        population: ascensionPopulationAtCheckpoint(
          faction,
          state.factions[faction],
          previous,
          targetPopulation,
          tier,
          checkpoint,
        ),
      }];
      const houses = minimumHousesForTierPopulation(
        faction,
        state.factions[faction],
        targets[faction],
        tier,
        checkpoint,
        actualHouses[faction],
      );
      return [{ checkpoint, houses, population: targetAtTier(
        faction,
        state.factions[faction],
        targets[faction],
        tier,
        houses,
      ) }];
    });
    populations.push({ checkpoint: null, houses: targets[faction].houses, population: targetPopulation });
    let firstAtTier = true;
    for (const item of populations) {
      if (samePopulation(item.population, previous)) continue;
      const reached = item.population[tier - 1];
      result.push({
        kind: tier === firstTier || !firstAtTier ? 'expand' : 'ascend',
        faction,
        tier,
        population: item.population,
        unlockedGoodIds: unlocks
          .filter((unlock) => unlock.population > (previous[tier - 1] ?? 0)
            && unlock.population <= reached)
          .map((unlock) => unlock.goodId),
        unlocksAscensionTo: nextGate !== null
          && nextGate.required > (previous[tier - 1] ?? 0)
          && nextGate.required <= reached
          ? tier + 1
          : null,
        checkpoint: item.checkpoint,
        houses: item.houses,
      });
      previous = item.population;
      previousHouses = item.houses;
      firstAtTier = false;
    }
  }
  return result;
}

const catalogOrder = new Map<GoodId, number>();
for (const [index, node] of PRODUCTION_NODES.entries()) {
  const goodId = producedGood(node.buildingId);
  if (goodId === node.buildingId && !catalogOrder.has(goodId)) catalogOrder.set(goodId, index);
}

const consumers = new Map<GoodId, Set<GoodId>>();
for (const [buildingId, inputs] of CONSUMPTION) {
  // Growth orders the standard chain rows, independently of optional sources.
  if (isArrcBuilding(buildingId)) continue;
  const consumerGood = producedGood(buildingId);
  if (consumerGood === null) continue;
  for (const input of inputs) {
    const entries = consumers.get(input.goodId) ?? new Set<GoodId>();
    entries.add(consumerGood);
    consumers.set(input.goodId, entries);
  }
}

const depthMemo = new Map<GoodId, number>();
function inputDepth(goodId: GoodId, visiting = new Set<GoodId>()): number {
  const memoized = depthMemo.get(goodId);
  if (memoized !== undefined) return memoized;
  if (visiting.has(goodId)) return 0;
  const nextVisiting = new Set(visiting).add(goodId);
  const depth = Math.max(0, ...[...(consumers.get(goodId) ?? [])]
    .map((consumer) => 1 + inputDepth(consumer, nextVisiting)));
  depthMemo.set(goodId, depth);
  return depth;
}

function compareGaps(left: GrowthGap, right: GrowthGap): number {
  return inputDepth(right.goodId) - inputDepth(left.goodId)
    || (catalogOrder.get(left.goodId) ?? Number.MAX_SAFE_INTEGER)
      - (catalogOrder.get(right.goodId) ?? Number.MAX_SAFE_INTEGER);
}

type Requirements = ReturnType<typeof calculateGrowthRequirements>;

function demandChainKey(chain: GrowthDemandChain): string {
  return `${chain.source.faction}:${chain.source.tier}:${chain.source.goodId}:${chain.rootNodeId}:${chain.pathNodeIds.join('>')}`;
}

function buildGaps(
  requirements: Requirements,
  previous: Requirements,
  baseline: Requirements,
  capacities: Partial<Record<GoodId, number | null>>,
): GrowthGap[] {
  return [...requirements].map(([goodId, snapshot]) => {
    const capacity = capacities[goodId] ?? 0;
    const previousRequired = previous.get(goodId)?.required ?? 0;
    const previousChains = new Map(
      (previous.get(goodId)?.chains ?? []).map((chain) => [demandChainKey(chain), chain.required]),
    );
    const baselineChains = new Map(
      (baseline.get(goodId)?.chains ?? []).map((chain) => [demandChainKey(chain), chain.required]),
    );
    const chains = snapshot.chains.map((chain): GrowthGapChain => {
      const previousChainRequired = previousChains.get(demandChainKey(chain)) ?? 0;
      return {
        ...chain,
        baselineRequired: baselineChains.get(demandChainKey(chain)) ?? 0,
        previousRequired: previousChainRequired,
        addedHere: Math.max(0, chain.required - previousChainRequired),
      };
    });
    return {
      goodId,
      required: snapshot.required,
      capacity,
      remaining: Math.max(0, snapshot.required - capacity),
      baselineRequired: baseline.get(goodId)?.required ?? 0,
      previousRequired,
      checkpointRequired: snapshot.required,
      addedHere: Math.max(0, snapshot.required - previousRequired),
      chains,
    };
  }).filter((gap) => gap.remaining > EPSILON).sort(compareGaps);
}

export function calculateGrowthPlanning(
  state: CalculatorState,
  islands: readonly IslandState[],
): GrowthPlanningResult | null {
  const islandHouses = sumIslandHouses(islands);
  const islandPopulations = sumIslandPopulations(islands);
  if (FACTIONS.some((faction) => islandPopulations[faction] === null)) return null;

  const resolved = FACTIONS.map((faction) => [
    faction,
    resolvePopulationTarget(
      faction,
      state.factions[faction],
      islandHouses[faction],
      islandPopulations[faction],
    ),
  ] as const);
  if (resolved.some(([, target]) => target === null)) return null;
  const targets = Object.fromEntries(resolved) as Record<Faction, ResolvedPopulationTarget>;
  const actual = islandPopulations as Record<Faction, readonly number[]>;
  const actualHouses = islandHouses as Record<Faction, number>;
  const capacities = effectiveCapacities(islands, state.ignoredDemands);
  if (Object.values(capacities).some((capacity) => capacity === null)) return null;

  const baselineRequirements = calculateGrowthRequirements(actual, state.recycling, state.ignoredDemands);
  const baselineGaps = buildGaps(
    baselineRequirements,
    new Map(),
    baselineRequirements,
    capacities,
  );
  const sequences: Record<Faction, readonly GrowthMilestone[]> = {
    eco: [],
    tycoon: [],
    tech: [],
  };
  for (const faction of FACTIONS) {
    let previousPopulation = clonePopulations(actual);
    let previousRequirements = baselineRequirements;
    let previousHouses = actualHouses[faction];
    const milestones: Omit<GrowthMilestone, 'current'>[] = [];
    const descriptors = buildFactionDescriptors(
      state,
      targets,
      actual,
      actualHouses,
      faction,
    );
    for (const descriptor of descriptors) {
      const populationBefore = clonePopulations(previousPopulation);
      const intendedPopulationAfter = {
        ...clonePopulations(actual),
        [faction]: [...descriptor.population],
      };
      const requiredGate = descriptor.kind === 'ascend'
        ? ascensionGate(faction, descriptor.tier)
        : null;
      const available = requiredGate === null
        ? 0
        : populationBefore[faction][requiredGate.fromTier - 1];
      const gate = requiredGate === null ? null : {
        required: requiredGate.required,
        available,
        met: available >= requiredGate.required,
      };
      const populationAfter = gate?.met === false
        ? clonePopulations(populationBefore)
        : intendedPopulationAfter;
      const requirements = calculateGrowthRequirements(populationAfter, state.recycling, state.ignoredDemands);
      const gaps = buildGaps(requirements, previousRequirements, baselineRequirements, capacities);
      const housesToBuild = gate?.met === false ? 0 : Math.max(0, descriptor.houses - previousHouses);
      previousPopulation = populationAfter;
      previousRequirements = requirements;
      previousHouses += housesToBuild;
      milestones.push({
        id: `${faction}-${descriptor.tier}-${descriptor.kind}${descriptor.checkpoint === null ? '' : `-at-${descriptor.checkpoint}`}`,
        kind: descriptor.kind,
        faction,
        tier: descriptor.tier,
        populationBefore,
        populationAfter,
        gate,
        unlockedGoodIds: descriptor.unlockedGoodIds,
        unlocksAscensionTo: descriptor.unlocksAscensionTo,
        checkpointPopulation: descriptor.checkpoint,
        housesToBuild,
        gaps,
        complete: gate?.met !== false
          && gaps.every((gap) => !growthGapIntroducedHere(gap)),
      });
      if (gate?.met === false) break;
    }
    const currentIndex = milestones.findIndex((milestone) => !milestone.complete);
    sequences[faction] = milestones.map((milestone, index) => ({
      ...milestone,
      current: index === currentIndex,
    }));
  }
  return {
    baseline: {
      gaps: baselineGaps,
      complete: baselineGaps.length === 0,
      current: baselineGaps.length > 0,
    },
    sequences,
  };
}
