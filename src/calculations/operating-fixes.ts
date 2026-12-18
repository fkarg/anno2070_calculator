import { canBuildOn, ownedCount, type IslandState } from '../island';
import { BUILDINGS, type BuildingId, type OperatingImpact } from './building-data';
import { type BuildingModifiers } from './modifiers';
import { islandOperatingImpact } from './operating-impact';

const EPSILON = 1e-9;
const ALL_BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];

export type OperatingFix = Readonly<{
  buildingId: BuildingId;
  count: number;
  // What adding `count` of them changes on the island, side effects included.
  change: OperatingImpact;
}>;

// Ways to bring an island's negative power or ecobalance back to 0: each
// power plant (or eco building) that fits and is unlocked here, with how many
// it takes. Counts use the island's modifiers, Prod % and the Tycoon eco cap.
// Cheapest upkeep first.
export function operatingFixes(
  island: IslandState,
  global: BuildingModifiers,
  metric: 'power' | 'ecoBalance',
  // null: everything counts as unlocked (Include locked or unverified).
  availableBuildings: ReadonlySet<BuildingId> | null,
): OperatingFix[] {
  const before = islandOperatingImpact(island, global);
  if (before === null || before[metric] >= -EPSILON) return [];
  const category = metric === 'power' ? 'power' : 'eco';
  const withMore = (buildingId: BuildingId, count: number) => {
    const total = (ownedCount(island, buildingId) ?? 0) + count;
    return islandOperatingImpact({
      ...island,
      owned: { ...island.owned, [buildingId]: { raw: String(total), value: total } },
    }, global);
  };
  return ALL_BUILDING_IDS
    .filter((buildingId) => BUILDINGS[buildingId].category === category
      && canBuildOn(island, buildingId)
      && (availableBuildings === null || availableBuildings.has(buildingId)))
    .flatMap((buildingId): OperatingFix[] => {
      const gain = (withMore(buildingId, 1)?.[metric] ?? 0) - before[metric];
      if (gain <= EPSILON) return [];
      const count = Math.ceil(-before[metric] / gain - EPSILON);
      const after = withMore(buildingId, count)!;
      return [{
        buildingId,
        count,
        change: {
          maintenanceCredits: after.maintenanceCredits - before.maintenanceCredits,
          power: after.power - before.power,
          ecoBalance: after.ecoBalance - before.ecoBalance,
        },
      }];
    })
    .sort((left, right) => right.change.maintenanceCredits - left.change.maintenanceCredits);
}
