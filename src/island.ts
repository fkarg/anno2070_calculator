import {
  BUILDING_PLACEMENTS,
  isArrcBuilding,
  BUILDING_REQUIREMENTS,
  ISLAND_REQUIREMENTS,
  OPEN_FERTILITY_SLOT,
  type BuildingId,
} from './calculations/building-data';
import type { GoodId } from './calculations/goods';
import { createModifiers, type BuildingModifiers } from './calculations/modifiers';
import type { Faction } from './calculations/population';
import { productionNodes } from './calculations/production-tree';
import {
  createFactionState,
  createInitialState,
  effectivePopulation,
  FACTION_CONFIGS,
  type CalculatorState,
  type EditableNumber,
  type FactionState,
} from './model';

export type IslandFactionState = FactionState & { recyclingCoverage: boolean };

export type IslandState = {
  // Derived from the game for island calculations. Never read from an island save.
  arrc?: boolean;
  id: string;
  // Numeric IslandID from an imported Anno 2070 .sww save, used to match on re-sync.
  saveIslandId?: number;
  name: string;
  preferredColumn?: 'left' | 'right';
  settled: boolean;
  underwater: boolean;
  // Present fertility/deposit ids, plus OPEN_FERTILITY_SLOT when the island
  // still has a free slot a seed item can fill.
  fertilities: string[];
  factions: Record<Faction, IslandFactionState>;
  owned: Record<string, EditableNumber>;
  productivity: Record<string, EditableNumber>;
  // Item/boon effects on this island's buildings, plus a flat ecobalance bonus.
  modifiers: BuildingModifiers;
  ecoBonus: EditableNumber;
  // Goods bought from traders here: whatever the island is short of them
  // counts as covered.
  bought: GoodId[];
};

// New islands start at the first tier (Workers, Lab Assistants) and ascend from there.
const islandFaction = (faction: Faction): IslandFactionState => ({
  ...createFactionState(faction),
  maxTier: 1,
  recyclingCoverage: false,
});

export function createIsland(name: string): IslandState {
  return {
    id: crypto.randomUUID(),
    name,
    settled: true,
    underwater: false,
    // Most islands have most deposits; fertilities are the rarer pick.
    fertilities: ISLAND_REQUIREMENTS.filter((requirement) => requirement.kind === 'deposit').map(({ id }) => id),
    factions: { eco: islandFaction('eco'), tycoon: islandFaction('tycoon'), tech: islandFaction('tech') },
    owned: {},
    productivity: {},
    modifiers: createModifiers(),
    ecoBonus: { raw: '0', value: 0 },
    bought: [],
  };
}

const requirementById = new Map(ISLAND_REQUIREMENTS.map((requirement) => [requirement.id, requirement]));

function buildingRequirement(island: IslandState, buildingId: BuildingId) {
  return island.arrc && buildingId === 'flourMill' ? 'riverSlot' : BUILDING_REQUIREMENTS[buildingId];
}

export function canBuildOn(island: IslandState, buildingId: BuildingId): boolean {
  if (!island.arrc && isArrcBuilding(buildingId)) return false;
  const placement = BUILDING_PLACEMENTS[buildingId];
  if (placement !== 'any'
    && (island.underwater ? placement !== 'underwater' : placement === 'underwater')) return false;
  const requirementId = buildingRequirement(island, buildingId);
  if (requirementId === undefined) return true;
  if (island.fertilities.includes(requirementId)) return true;
  // An open slot can be seeded with any land fertility.
  return requirementById.get(requirementId)!.seedable
    && island.fertilities.includes(OPEN_FERTILITY_SLOT);
}

// Shown wherever a building is offered that seedsOpenSlot.
export const SEEDS_OPEN_SLOT = 'seeds the open slot';

// The building fits only because the open fertility slot would be seeded for
// it. Once the island runs one, the slot already holds that crop.
export function seedsOpenSlot(island: IslandState, buildingId: BuildingId): boolean {
  const requirementId = buildingRequirement(island, buildingId);
  return requirementId !== undefined && !island.fertilities.includes(requirementId)
    && canBuildOn(island, buildingId) && (ownedCount(island, buildingId) ?? 0) === 0;
}

export type SaveMilitaryStats = Readonly<{
  pointsUsed: number;
  vehicles?: number;
  warVehicles?: number;
  ships?: number;
  tradingShips?: number;
  airships?: number;
}>;

export type AppState = {
  arrc?: boolean;
  plan: CalculatorState;
  islands: IslandState[];
  military?: SaveMilitaryStats;
};

export function createInitialAppState(): AppState {
  return { plan: createInitialState(), islands: [] };
}

export function ownedCount(island: IslandState, buildingId: BuildingId): number | null {
  const entry = island.owned[buildingId];
  return entry === undefined ? 0 : entry.value;
}

export function stepOwnedBuilding(
  island: IslandState,
  buildingId: BuildingId,
  delta: number,
): IslandState {
  const value = Math.max(0, (island.owned[buildingId]?.value ?? 0) + delta);
  return {
    ...island,
    owned: { ...island.owned, [buildingId]: { raw: String(value), value } },
  };
}

export function islandProductivity(island: IslandState, buildingId: BuildingId): number | null {
  const entry = island.productivity[buildingId];
  return entry === undefined ? 100 : entry.value;
}

export function canHouse(island: IslandState, faction: Faction): boolean {
  return !island.underwater || (island.arrc === true && faction === 'tech');
}

export function islandPopulation(island: IslandState, faction: Faction): number[] | null {
  if (!canHouse(island, faction)) return new Array<number>(FACTION_CONFIGS[faction].tierLabels.length).fill(0);
  return effectivePopulation(faction, island.factions[faction]);
}

// Per-tier effective populations summed over settled islands — this is what
// feeds the plan's Auto values, so island tier limits and overrides propagate
// into global demand. Null per faction when any island's inputs are invalid.
export function sumIslandPopulations(islands: readonly IslandState[]): Record<Faction, number[] | null> {
  const sums: Record<Faction, number[] | null> = {
    eco: new Array<number>(FACTION_CONFIGS.eco.tierLabels.length).fill(0),
    tycoon: new Array<number>(FACTION_CONFIGS.tycoon.tierLabels.length).fill(0),
    tech: new Array<number>(FACTION_CONFIGS.tech.tierLabels.length).fill(0),
  };
  for (const island of islands) {
    if (!island.settled) continue;
    for (const faction of ['eco', 'tycoon', 'tech'] as const) {
      const current = sums[faction];
      if (current === null) continue;
      const population = islandPopulation(island, faction);
      sums[faction] = population === null
        ? null
        : current.map((total, tier) => total + population[tier]);
    }
  }
  return sums;
}

export function sumIslandHouses(islands: readonly IslandState[]): Record<Faction, number | null> {
  const sums: Record<Faction, number | null> = { eco: 0, tycoon: 0, tech: 0 };
  for (const island of islands) {
    if (!island.settled) continue;
    for (const faction of ['eco', 'tycoon', 'tech'] as const) {
      if (!canHouse(island, faction)) continue;
      const value = island.factions[faction].houses?.value ?? null;
      sums[faction] = sums[faction] === null || value === null ? null : sums[faction] + value;
    }
  }
  return sums;
}

// The Prod % each Production chain row runs at: the island Prod % of the
// owned buildings of that type, weighted by count; 100 where none are owned.
// Null when an owned count or Prod % on a settled island is invalid.
export function ownedProductivity(islands: readonly IslandState[], arrc = false): Record<string, number | null> {
  return Object.fromEntries(productionNodes(arrc).map((node) => {
    let count = 0;
    let weighted = 0;
    for (const island of islands) {
      if (!island.settled) continue;
      const owned = ownedCount(island, node.buildingId);
      if (owned === 0) continue;
      const productivity = islandProductivity(island, node.buildingId);
      if (owned === null || productivity === null) return [node.id, null];
      count += owned;
      weighted += owned * productivity;
    }
    return [node.id, count === 0 ? 100 : weighted / count];
  }));
}
