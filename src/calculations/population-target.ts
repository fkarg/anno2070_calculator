import { FACTIONS, type FactionHouses, type PlanFactionState, type TargetIntent } from '../model';
import { BASE_UNIT_LIMIT, factionUnitPoints } from './military';
import {
  applyPopulationOverrides,
  calculatePopulation,
  tierCapacities,
  type Faction,
} from './population';
import { populationMeetsAscensionGates } from './progression';

export type ResolvedPopulationTarget = Readonly<{
  intent: TargetIntent;
  houses: number;
  maxTier: number;
  normalPopulations: readonly number[];
  effectivePopulations: readonly number[];
  requested: number | null;
  achieved: number;
  overshoot: number;
  targetMetAfterOverrides: boolean;
}>;

function population(
  faction: Faction,
  state: PlanFactionState,
  houses: number,
  maxTier: number,
): number[] {
  return calculatePopulation({
    faction,
    houses,
    maxTier,
    livingSpace: state.livingSpace,
    senate: state.senate,
  });
}

function minimumHouses(
  faction: Faction,
  state: PlanFactionState,
  tier: number,
  requested: number,
): number | null {
  if (requested === 0) return 0;
  const maximumCapacity = Math.max(...tierCapacities(faction, state.livingSpace));
  const safeLimit = Math.floor(Number.MAX_SAFE_INTEGER / maximumCapacity);
  const at = (houses: number) => population(faction, state, houses, tier)[tier - 1];
  const meets = (houses: number) => at(houses) >= requested
    && populationMeetsAscensionGates(
      faction,
      tier,
      (checkpointTier) => population(faction, state, houses, checkpointTier),
    );

  let high = 1;
  while (high < safeLimit && !meets(high)) high = Math.min(safeLimit, high * 2);
  if (!Number.isSafeInteger(at(high)) || !meets(high)) return null;

  let low = 0;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (meets(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}

function minimumHousesForUnitPoints(
  faction: Faction,
  state: PlanFactionState,
  maxTier: number,
  neededPoints: number,
): number | null {
  if (neededPoints <= 0) return 0;
  const maximumCapacity = Math.max(...tierCapacities(faction, state.livingSpace));
  const safeLimit = Math.floor(Number.MAX_SAFE_INTEGER / maximumCapacity);
  const pointsAt = (houses: number) => factionUnitPoints(faction, population(faction, state, houses, maxTier));
  const meets = (houses: number) => pointsAt(houses) >= neededPoints
    && populationMeetsAscensionGates(
      faction,
      maxTier,
      (checkpointTier) => population(faction, state, houses, checkpointTier),
    );

  let high = 1;
  while (high < safeLimit && !meets(high)) high = Math.min(safeLimit, high * 2);
  if (!Number.isSafeInteger(pointsAt(high)) || !meets(high)) return null;

  let low = 0;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (meets(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}

export function resolvePopulationTarget(
  faction: Faction,
  state: PlanFactionState,
  islandHouses: number | null,
  islandPopulations: readonly number[] | null,
  otherUnitPoints = BASE_UNIT_LIMIT,
): ResolvedPopulationTarget | null {
  if (state.intent.kind === 'follow') {
    if (islandHouses === null || islandPopulations === null) return null;
    if (state.intent.tierMode === 'unrestricted') {
      const maxTier = tierCapacities(faction, state.livingSpace).length;
      const normal = population(faction, state, islandHouses, maxTier);
      return {
        intent: state.intent,
        houses: islandHouses,
        maxTier,
        normalPopulations: normal,
        effectivePopulations: normal,
        requested: null,
        achieved: normal[maxTier - 1],
        overshoot: 0,
        targetMetAfterOverrides: true,
      };
    }
    const maxTier = Math.max(
      1,
      islandPopulations.reduce((top, value, tier) => value > 0 ? tier + 1 : top, 1),
    );
    return {
      intent: state.intent,
      houses: islandHouses,
      maxTier,
      normalPopulations: islandPopulations,
      effectivePopulations: islandPopulations,
      requested: null,
      achieved: islandPopulations[maxTier - 1],
      overshoot: 0,
      targetMetAfterOverrides: true,
    };
  }

  if (state.overrides.some((entry) => entry !== null && entry.value === null)) return null;

  const maxTier = state.intent.kind === 'population' ? state.intent.tier : state.intent.maxTier;
  const houses = state.intent.kind === 'residences'
    ? state.intent.houses.value
    : state.intent.kind === 'population'
      ? state.intent.count.value === null
        ? null
        : minimumHouses(faction, state, maxTier, state.intent.count.value)
      : state.intent.limit.value === null
        ? null
        : minimumHousesForUnitPoints(faction, state, maxTier, Math.max(0, state.intent.limit.value - otherUnitPoints));
  if (houses === null) return null;

  const normal = population(faction, state, houses, maxTier);
  if (normal.some((value) => !Number.isSafeInteger(value))) return null;
  const effective = applyPopulationOverrides({
    faction,
    houses,
    maxTier,
    livingSpace: state.livingSpace,
    senate: state.senate,
  }, state.overrides.map((entry) => entry?.value ?? null));

  if (state.intent.kind === 'unitLimit') {
    const requested = state.intent.limit.value;
    const achieved = otherUnitPoints + factionUnitPoints(faction, normal);
    return {
      intent: state.intent,
      houses,
      maxTier,
      normalPopulations: normal,
      effectivePopulations: effective,
      requested,
      achieved,
      overshoot: requested === null ? 0 : achieved - requested,
      targetMetAfterOverrides: requested === null || otherUnitPoints + factionUnitPoints(faction, effective) >= requested,
    };
  }

  const requested = state.intent.kind === 'population' ? state.intent.count.value : null;
  const achieved = normal[maxTier - 1];

  return {
    intent: state.intent,
    houses,
    maxTier,
    normalPopulations: normal,
    effectivePopulations: effective,
    requested,
    achieved,
    overshoot: requested === null ? 0 : achieved - requested,
    targetMetAfterOverrides: requested === null || effective[maxTier - 1] >= requested,
  };
}

export function resolveAllPopulationTargets(
  factions: Record<Faction, PlanFactionState>,
  islandHouses: FactionHouses,
  islandPopulations: Record<Faction, readonly number[] | null>,
): Record<Faction, ResolvedPopulationTarget | null> {
  const results: Record<Faction, ResolvedPopulationTarget | null> = {
    eco: null,
    tycoon: null,
    tech: null,
  };

  for (const faction of FACTIONS) {
    if (factions[faction].intent.kind !== 'unitLimit') {
      results[faction] = resolvePopulationTarget(
        faction,
        factions[faction],
        islandHouses[faction],
        islandPopulations[faction],
      );
    }
  }

  for (const faction of FACTIONS) {
    if (factions[faction].intent.kind !== 'unitLimit') continue;
    let otherUnitPoints = BASE_UNIT_LIMIT;
    let valid = true;
    for (const other of FACTIONS) {
      if (other === faction) continue;
      const pops = factions[other].intent.kind === 'unitLimit'
        ? islandPopulations[other]
        : results[other]?.effectivePopulations ?? null;
      if (pops === null) {
        valid = false;
        break;
      }
      otherUnitPoints += factionUnitPoints(other, pops);
    }
    results[faction] = valid
      ? resolvePopulationTarget(
        faction,
        factions[faction],
        islandHouses[faction],
        islandPopulations[faction],
        otherUnitPoints,
      )
      : null;
  }

  return results;
}
