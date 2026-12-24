import { BUILDINGS, isArrcBuilding, ISLAND_REQUIREMENTS, OPEN_FERTILITY_SLOT } from './calculations/building-data';
import { GOODS, type GoodId } from './calculations/goods';
import { sameDemandSource, type IgnoredDemandSource } from './calculations/demand-policy';
import { createModifiers, MODIFIER_KINDS, parseModifierPercent, type BuildingModifiers } from './calculations/modifiers';
import type { Faction } from './calculations/population';
import {
  createInitialAppState,
  type AppState,
  type IslandFactionState,
  type IslandState,
  type SaveMilitaryStats,
} from './island';
import {
  createFactionState,
  createInitialState,
  createPlanFactionState,
  FACTIONS,
  FACTION_CONFIGS,
  parseNonNegativeInteger,
  parsePositiveNumber,
  type CalculatorState,
  type EditableNumber,
  type FactionState,
  type PlanFactionState,
  type TargetIntent,
} from './model';

export const STORAGE_KEY = 'anno2070-calculator-state';

// storable: false preserves an unreadable or lossily-read payload in
// localStorage until the user makes a real change or resets.
export type LoadResult = { state: AppState; storable: boolean };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isEditableNumber(value: unknown): value is EditableNumber {
  return isRecord(value)
    && typeof value.raw === 'string'
    && (value.value === null || (typeof value.value === 'number' && Number.isFinite(value.value)));
}

type Parser = (raw: string) => number | null;

// A sanitizer repairs what it can and reports whether anything was lost.
class Loss {
  constructor(readonly arrc: boolean) {}
  lossy = false;
  markUnless(clean: boolean): boolean {
    if (!clean) this.lossy = true;
    return clean;
  }
}

function sanitizeEntry(value: unknown, parse: Parser, loss: Loss): EditableNumber | null {
  const clean = isEditableNumber(value) && value.value === parse(value.raw);
  return loss.markUnless(clean) ? (value as EditableNumber) : null;
}

function sanitizeLegacyFactionState(value: unknown, faction: typeof FACTIONS[number], loss: Loss): FactionState {
  const fallback = { ...createFactionState(faction), houses: null };
  if (!loss.markUnless(isRecord(value))) return fallback;
  const record = value as Record<string, unknown>;
  const tierCount = FACTION_CONFIGS[faction].tierLabels.length;

  const houses = record.houses === null
    ? null
    : sanitizeEntry(record.houses, parseNonNegativeInteger, loss);
  const maxTier = loss.markUnless(
    Number.isInteger(record.maxTier) && Number(record.maxTier) >= 1 && Number(record.maxTier) <= tierCount,
  ) ? Number(record.maxTier) : tierCount;
  const livingSpace = loss.markUnless(typeof record.livingSpace === 'boolean') ? Boolean(record.livingSpace) : false;
  const senate = loss.markUnless(typeof record.senate === 'boolean') ? Boolean(record.senate) : false;
  const storedOverrides = loss.markUnless(Array.isArray(record.overrides) && record.overrides.length === tierCount)
    ? record.overrides as unknown[]
    : Array.from({ length: tierCount }, () => null);
  const overrides = storedOverrides.map((override) => override === null
    ? null
    : sanitizeEntry(override, parseNonNegativeInteger, loss));

  return { houses, maxTier, livingSpace, senate, overrides };
}

function migrateLegacyPlanFaction(
  value: unknown,
  faction: typeof FACTIONS[number],
  loss: Loss,
): PlanFactionState {
  const legacy = sanitizeLegacyFactionState(value, faction, loss);
  return {
    intent: legacy.houses === null
      ? { kind: 'follow', tierMode: 'mirror' }
      : { kind: 'residences', houses: legacy.houses, maxTier: legacy.maxTier },
    livingSpace: legacy.livingSpace,
    senate: legacy.senate,
    overrides: legacy.overrides,
  };
}

function sanitizeTargetIntent(
  value: unknown,
  faction: typeof FACTIONS[number],
  loss: Loss,
): TargetIntent {
  if (
    !isRecord(value)
    || (value.kind !== 'follow' && value.kind !== 'residences' && value.kind !== 'population' && value.kind !== 'unitLimit')
  ) {
    loss.markUnless(false);
    return { kind: 'follow', tierMode: 'mirror' };
  }
  if (value.kind === 'follow') return {
    kind: 'follow',
    tierMode: value.tierMode === 'unrestricted' ? 'unrestricted' : 'mirror',
  };

  const tierCount = FACTION_CONFIGS[faction].tierLabels.length;
  const tierKey = value.kind === 'population' ? 'tier' : 'maxTier';
  const storedTier = value[tierKey];
  const tier = loss.markUnless(
    Number.isInteger(storedTier) && Number(storedTier) >= 1 && Number(storedTier) <= tierCount,
  ) ? Number(storedTier) : tierCount;
  const entryKey = value.kind === 'residences' ? 'houses' : value.kind === 'population' ? 'count' : 'limit';
  const entry = sanitizeEntry(value[entryKey], parseNonNegativeInteger, loss);
  if (entry === null) return { kind: 'follow', tierMode: 'mirror' };
  if (value.kind === 'residences') return { kind: 'residences', houses: entry, maxTier: tier };
  if (value.kind === 'population') return { kind: 'population', count: entry, tier };
  return { kind: 'unitLimit', limit: entry, maxTier: tier };
}

function sanitizePlanFaction(
  value: unknown,
  faction: typeof FACTIONS[number],
  loss: Loss,
): PlanFactionState {
  const fallback = createPlanFactionState(faction);
  if (!isRecord(value)) {
    loss.markUnless(false);
    return fallback;
  }
  const tierCount = FACTION_CONFIGS[faction].tierLabels.length;
  const storedOverrides = loss.markUnless(Array.isArray(value.overrides) && value.overrides.length === tierCount)
    ? value.overrides as unknown[]
    : Array.from({ length: tierCount }, () => null);
  return {
    intent: sanitizeTargetIntent(value.intent, faction, loss),
    livingSpace: loss.markUnless(typeof value.livingSpace === 'boolean') ? value.livingSpace === true : false,
    senate: loss.markUnless(typeof value.senate === 'boolean') ? value.senate === true : false,
    overrides: storedOverrides.map((entry) => entry === null
      ? null
      : sanitizeEntry(entry, parseNonNegativeInteger, loss)),
  };
}

function sanitizeSparseMap(value: unknown, knownIds: ReadonlySet<string>, parse: Parser, loss: Loss): Record<string, EditableNumber> {
  if (!isRecord(value)) {
    loss.markUnless(value === undefined);
    return {};
  }
  const entries: [string, EditableNumber][] = [];
  for (const [id, entry] of Object.entries(value)) {
    if (!loss.markUnless(loss.arrc || !isArrcBuilding(id))) continue;
    if (!knownIds.has(id)) continue; // dropped catalog entries are not user data loss
    const sanitized = sanitizeEntry(entry, parse, loss);
    if (sanitized !== null) entries.push([id, sanitized]);
  }
  return Object.fromEntries(entries);
}

function sanitizePlan(value: unknown, loss: Loss, legacy: boolean): CalculatorState {
  if (!loss.markUnless(isRecord(value))) return createInitialState();
  const record = value as Record<string, unknown>;
  const factions = isRecord(record.factions) ? record.factions : {};
  return {
    factions: {
      eco: legacy ? migrateLegacyPlanFaction(factions.eco, 'eco', loss) : sanitizePlanFaction(factions.eco, 'eco', loss),
      tycoon: legacy ? migrateLegacyPlanFaction(factions.tycoon, 'tycoon', loss) : sanitizePlanFaction(factions.tycoon, 'tycoon', loss),
      tech: legacy ? migrateLegacyPlanFaction(factions.tech, 'tech', loss) : sanitizePlanFaction(factions.tech, 'tech', loss),
    },
    ignoredDemands: sanitizeIgnoredDemands(record.ignoredDemands, loss),
    // Plan-level productivity was retired: Production follows the islands.
    recycling: loss.markUnless(typeof record.recycling === 'boolean') ? Boolean(record.recycling) : false,
    wholeBuildings: loss.markUnless(typeof record.wholeBuildings === 'boolean') ? Boolean(record.wholeBuildings) : false,
    modifiers: sanitizeModifiers(record.modifiers, loss),
  };
}

function sanitizeIgnoredDemands(value: unknown, loss: Loss): readonly IgnoredDemandSource[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    loss.markUnless(false);
    return [];
  }
  const result: IgnoredDemandSource[] = [];
  for (const entry of value) {
    if (!isRecord(entry)
      || !FACTIONS.includes(entry.faction as Faction)
      || !Number.isInteger(entry.tier)
      || typeof entry.goodId !== 'string') {
      loss.markUnless(false);
      continue;
    }
    const faction = entry.faction as Faction;
    const tier = Number(entry.tier);
    const goodId = entry.goodId as GoodId;
    const known = GOODS.get(goodId)?.finalDemands.some((demand) => (
      demand.faction === faction && demand.satisfaction[tier] > 0
    )) === true;
    if (!known) {
      loss.markUnless(false);
      continue;
    }
    const source: IgnoredDemandSource = { faction, tier, goodId };
    if (!result.some((candidate) => sameDemandSource(candidate, source))) result.push(source);
  }
  return result;
}

const BUILDING_IDS = new Set(Object.keys(BUILDINGS));

function sanitizeIsland(value: unknown, loss: Loss): IslandState | null {
  if (!isRecord(value)
    || typeof value.id !== 'string' || value.id === ''
    || typeof value.name !== 'string'
    || typeof value.settled !== 'boolean'
    || !isRecord(value.factions)) {
    loss.markUnless(false);
    return null;
  }
  const factions = value.factions;
  const islandFaction = (faction: typeof FACTIONS[number]): IslandFactionState => {
    const base = sanitizeLegacyFactionState(factions[faction], faction, loss);
    const stored = factions[faction];
    const hasCoverage = isRecord(stored) && typeof stored.recyclingCoverage === 'boolean';
    const recyclingCoverage = loss.markUnless(hasCoverage) && isRecord(stored)
      ? stored.recyclingCoverage === true
      : false;
    // Island houses are always concrete; Auto only exists on the plan.
    return { ...base, houses: base.houses ?? { raw: '0', value: 0 }, recyclingCoverage };
  };

  const knownFertilityIds = new Set([...ISLAND_REQUIREMENTS.map((requirement) => requirement.id), OPEN_FERTILITY_SLOT]);
  // Renamed requirement ids from earlier catalogs.
  const legacyFertilityIds: Record<string, string> = { coalMountain: 'coalDeposit', coalGround: 'coalDeposit' };
  const fertilities: string[] = [];
  const addFertility = (stored: string) => {
    const id = legacyFertilityIds[stored] ?? stored;
    if (knownFertilityIds.has(id) && !fertilities.includes(id)) fertilities.push(id);
  };
  if (Array.isArray(value.fertilities)) {
    for (const id of value.fertilities) {
      if (loss.markUnless(typeof id === 'string')) addFertility(id as string);
    }
  } else if (isRecord(value.fertilities)) {
    // Legacy tri-state record: keep the present ids, drop the rest.
    for (const [id, state] of Object.entries(value.fertilities)) {
      if (state === 'present') addFertility(id);
    }
  } else {
    loss.markUnless(value.fertilities === undefined);
  }

  return {
    id: value.id,
    ...(typeof value.saveIslandId === 'number' && Number.isInteger(value.saveIslandId) && value.saveIslandId >= 0
      ? { saveIslandId: value.saveIslandId }
      : {}),
    name: value.name,
    ...(value.preferredColumn === 'left' || value.preferredColumn === 'right'
      ? { preferredColumn: value.preferredColumn }
      : {}),
    settled: value.settled,
    underwater: typeof value.underwater === 'boolean'
      ? value.underwater
      : (loss.markUnless(value.underwater === undefined), false),
    fertilities,
    factions: { eco: islandFaction('eco'), tycoon: islandFaction('tycoon'), tech: islandFaction('tech') },
    owned: sanitizeSparseMap(value.owned, BUILDING_IDS, parseNonNegativeInteger, loss),
    productivity: sanitizeSparseMap(value.productivity, BUILDING_IDS, parsePositiveNumber, loss),
    modifiers: sanitizeModifiers(value.modifiers, loss),
    ecoBonus: value.ecoBonus === undefined
      ? { raw: '0', value: 0 }
      : sanitizeEntry(value.ecoBonus, parseSignedNumber, loss) ?? { raw: '0', value: 0 },
    bought: sanitizeBought(value.bought, loss),
  };
}

// Missing in older saves: nothing bought, not a loss.
function sanitizeBought(value: unknown, loss: Loss): GoodId[] {
  if (!Array.isArray(value)) {
    loss.markUnless(value === undefined);
    return [];
  }
  const bought: GoodId[] = [];
  for (const id of value) {
    if (loss.markUnless(typeof id === 'string' && GOODS.has(id as GoodId) && (loss.arrc || id !== 'sawmill')) && !bought.includes(id as GoodId)) {
      bought.push(id as GoodId);
    }
  }
  return bought;
}

// Missing in older saves: no modifiers, not a loss.
function sanitizeModifiers(value: unknown, loss: Loss): BuildingModifiers {
  if (!isRecord(value)) {
    loss.markUnless(value === undefined);
    return createModifiers();
  }
  return Object.fromEntries(MODIFIER_KINDS.map((kind) => [
    kind,
    sanitizeSparseMap(value[kind], BUILDING_IDS, parseModifierPercent, loss),
  ])) as BuildingModifiers;
}

function parseSignedNumber(raw: string): number | null {
  const value = Number(raw.trim());
  return raw.trim() !== '' && Number.isFinite(value) ? value : null;
}

export function loadAppState(): LoadResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return { state: createInitialAppState(), storable: false };
  }
  if (raw === null) return { state: createInitialAppState(), storable: true };

  try {
    return decodeAppState(JSON.parse(raw));
  } catch {
    return { state: createInitialAppState(), storable: false };
  }
}

function sanitizeMilitary(value: unknown, loss: Loss): SaveMilitaryStats | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value) || typeof value.pointsUsed !== 'number' || !Number.isInteger(value.pointsUsed) || value.pointsUsed < 0) {
    loss.markUnless(false);
    return undefined;
  }
  const optionalInt = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : undefined);
  const vehicles = optionalInt(value.vehicles);
  const warVehicles = optionalInt(value.warVehicles);
  const ships = optionalInt(value.ships);
  const tradingShips = optionalInt(value.tradingShips);
  const airships = optionalInt(value.airships);
  return {
    pointsUsed: value.pointsUsed,
    ...(vehicles !== undefined ? { vehicles } : {}),
    ...(warVehicles !== undefined ? { warVehicles } : {}),
    ...(ships !== undefined ? { ships } : {}),
    ...(tradingShips !== undefined ? { tradingShips } : {}),
    ...(airships !== undefined ? { airships } : {}),
  };
}

export function encodeAppState(state: AppState) {
  // Older calculators must reject modded saves instead of silently dropping the mod.
  const format = state.arrc ? { version: 5, ruleset: 'arrc-2.11' } : { version: 4 };
  return {
    ...format,
    plan: state.plan,
    islands: state.islands,
    ...(state.military !== undefined ? { military: state.military } : {}),
  };
}

export function decodeAppState(saved: unknown): LoadResult {
  if (!isRecord(saved)) return { state: createInitialAppState(), storable: false };

  const arrc = saved.version === 5 && saved.ruleset === 'arrc-2.11';
  if (!arrc && saved.ruleset !== undefined) return { state: createInitialAppState(), storable: false };
  const loss = new Loss(arrc);
  if (saved.version === 1) {
    const plan = sanitizePlan(saved.state, loss, true);
    return { state: { plan, islands: [] }, storable: !loss.lossy };
  }
  if (saved.version === 2) {
    const plan = sanitizePlan(saved.plan, loss, true);
    const islands = Array.isArray(saved.islands)
      ? saved.islands.map((island) => sanitizeIsland(island, loss)).filter((island): island is IslandState => island !== null)
      : (loss.markUnless(false), []);
    return { state: { plan, islands }, storable: !loss.lossy };
  }
  if (saved.version === 3 || saved.version === 4 || arrc) {
    const plan = sanitizePlan(saved.plan, loss, false);
    const islands = Array.isArray(saved.islands)
      ? saved.islands.map((island) => sanitizeIsland(island, loss)).filter((island): island is IslandState => island !== null)
      : (loss.markUnless(false), []);
    const military = sanitizeMilitary(saved.military, loss);
    return {
      state: {
        plan,
        islands,
        ...(arrc && { arrc }),
        ...(military !== undefined && { military }),
      },
      storable: !loss.lossy,
    };
  }
  return { state: createInitialAppState(), storable: false };
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(encodeAppState(state)));
  } catch {
    // Storage can be disabled or full; the calculator remains usable in memory.
  }
}
