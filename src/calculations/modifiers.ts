import type { EditableNumber } from '../model';
import type { BuildingId, OperatingImpact } from './building-data';

// Item and boon effects on a building type's own operating values, entered by
// the player as % changes: -20 maintenance means 20% less upkeep, +10 energy
// on a power plant means 10% more output. Global and island modifiers for the
// same building add up. Productivity stays the island Prod %.
export const MODIFIER_KINDS = ['maintenance', 'energy', 'ecoBalance'] as const;
export type ModifierKind = typeof MODIFIER_KINDS[number];
export type BuildingModifiers = Readonly<Record<ModifierKind, Readonly<Record<string, EditableNumber>>>>;

export const MODIFIER_LABELS: Record<ModifierKind, string> = {
  maintenance: 'Maintenance',
  energy: 'Energy',
  ecoBalance: 'Ecobalance',
};

export function createModifiers(): BuildingModifiers {
  return { maintenance: {}, energy: {}, ecoBalance: {} };
}

// A % change; below -100 would flip a value's sign.
export function parseModifierPercent(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const value = Number(trimmed);
  return Number.isFinite(value) && value >= -100 ? value : null;
}

// Building types with at least one modifier entered.
export function modifiedBuildings(modifiers: BuildingModifiers): BuildingId[] {
  return [...new Set(MODIFIER_KINDS.flatMap((kind) => Object.keys(modifiers[kind])))] as BuildingId[];
}

// Null when an entered modifier is invalid.
export function applyModifiers(
  impact: OperatingImpact,
  buildingId: BuildingId,
  sets: readonly BuildingModifiers[],
): OperatingImpact | null {
  const factor = (kind: ModifierKind): number | null => {
    let percent = 0;
    for (const set of sets) {
      const entry = set[kind][buildingId];
      if (entry === undefined) continue;
      if (entry.value === null) return null;
      percent += entry.value;
    }
    return 1 + percent / 100;
  };
  const maintenance = factor('maintenance');
  const energy = factor('energy');
  const ecoBalance = factor('ecoBalance');
  if (maintenance === null || energy === null || ecoBalance === null) return null;
  return {
    maintenanceCredits: impact.maintenanceCredits * maintenance,
    power: impact.power * energy,
    ecoBalance: impact.ecoBalance * ecoBalance,
  };
}
