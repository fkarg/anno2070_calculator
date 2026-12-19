import { islandProductivity, type IslandState } from '../island';
import { BUILDINGS, TYCOON_ECO_BUILDINGS, type BuildingId, type OperatingImpact } from './building-data';
import { applyModifiers, type BuildingModifiers } from './modifiers';
import { PRODUCTION_NODES } from './production-data';
import { buildProductionTrees } from './production-tree';

const nodeById = new Map(PRODUCTION_NODES.map((node) => [node.id, node]));

export const ZERO_OPERATING_IMPACT: OperatingImpact = {
  maintenanceCredits: 0,
  power: 0,
  ecoBalance: 0,
};

export function addOperatingImpacts(
  left: OperatingImpact,
  right: OperatingImpact,
): OperatingImpact {
  return {
    maintenanceCredits: left.maintenanceCredits + right.maintenanceCredits,
    power: left.power + right.power,
    ecoBalance: left.ecoBalance + right.ecoBalance,
  };
}

export function scaleOperatingImpact(impact: OperatingImpact, count: number): OperatingImpact {
  return {
    maintenanceCredits: impact.maintenanceCredits * count,
    power: impact.power * count,
    ecoBalance: impact.ecoBalance * count,
  };
}

export type VariantOperatingImpact = Readonly<{
  id: string;
  label: string;
  roundedBuildings: readonly RoundedBuildingRequirement[] | null;
  impact: OperatingImpact | null;
}>;

export type RoundedBuildingRequirement = Readonly<{
  nodeId: string;
  count: number;
}>;

export type ProductionOperatingImpacts = Readonly<{
  direct: Readonly<Record<string, OperatingImpact | null>>;
  roundedDirect: Readonly<Record<string, OperatingImpact | null>>;
  byRoot: Readonly<Record<string, readonly VariantOperatingImpact[]>>;
}>;

// Every settled island starts with its warehouse: -10 credits, +6 power on
// land; underwater islands settle with a deep sea warehouse (-60, +8). The
// underwater warehouse is the depot equivalent and lives in the catalog.
export const WAREHOUSE_IMPACT: OperatingImpact = { maintenanceCredits: -10, power: 6, ecoBalance: 0 };
export const DEEP_SEA_WAREHOUSE_IMPACT: OperatingImpact = { maintenanceCredits: -60, power: 8, ecoBalance: 0 };

// Changed entries from ARRC 2.11 buildings_arrc.xml, Energy Rebalance and
// Ecobalance Rebalance. Active energy and eco values use 4096 units per point.
const ARRC_IMPACTS: Partial<Record<BuildingId, OperatingImpact>> = {
  windPark: { maintenanceCredits: -20, power: 20, ecoBalance: 0 },
  offshoreWindPark: { maintenanceCredits: -40, power: 40, ecoBalance: 0 },
  thermalPowerStation: { maintenanceCredits: -70, power: 120, ecoBalance: 0 },
  solarTowerGenerator: { maintenanceCredits: -90, power: 250, ecoBalance: 0 },
  coalPowerStation: { maintenanceCredits: -20, power: 60, ecoBalance: -15 },
  nuclearPowerPlant: { maintenanceCredits: -70, power: 750, ecoBalance: -22 },
  marineCurrentPowerPlant: { maintenanceCredits: -36, power: 40, ecoBalance: 0 },
  hydroelectricPowerPlant: { maintenanceCredits: -120, power: 500, ecoBalance: 0 },
  geothermicPowerPlant: { maintenanceCredits: -350, power: 1500, ecoBalance: 0 },
  weatherControlStation: { maintenanceCredits: -25, power: -10, ecoBalance: 25 },
  monitoringStation: { maintenanceCredits: -40, power: -25, ecoBalance: 90 },
  ozoneMakerStation: { maintenanceCredits: -100, power: -60, ecoBalance: 100 },
  riverSewageTreatmentPlant: { maintenanceCredits: -200, power: -150, ecoBalance: 300 },
  wasteCompactor: { maintenanceCredits: -60, power: -15, ecoBalance: 120 },
};

// One island's summed impact, with the wiki eco rules applied: Tycoon eco
// buildings only fill the balance up to 0, and underwater islands have no
// ecobalance at all (their eco reads 0; the display shows a dash).
// Global modifiers come from the plan; the island's own sit on the island.
export function islandOperatingImpact(island: IslandState, global: BuildingModifiers): OperatingImpact | null {
  let total = island.settled
    ? (island.underwater ? DEEP_SEA_WAREHOUSE_IMPACT : WAREHOUSE_IMPACT)
    : ZERO_OPERATING_IMPACT;
  let tycoonEcoOutput = 0;
  for (const [id, entry] of Object.entries(island.owned)) {
    if (entry.value === null) return null;
    const buildingId = id as BuildingId;
    const definition = BUILDINGS[buildingId];
    const override = island.arrc ? ARRC_IMPACTS[buildingId] : undefined;
    const modified = applyModifiers(override ?? definition.operatingImpact, buildingId, [global, island.modifiers]);
    if (modified === null) return null;
    let scaled = scaleOperatingImpact(modified, entry.value);
    if (definition.scalableOutput) {
      // Population-scaled buildings: the % scales their positive output only;
      // maintenance and their own consumption stay full.
      const productivity = islandProductivity(island, buildingId);
      if (productivity === null) return null;
      scaled = {
        maintenanceCredits: scaled.maintenanceCredits,
        power: scaled.power > 0 ? scaled.power * (productivity / 100) : scaled.power,
        ecoBalance: scaled.ecoBalance > 0 ? scaled.ecoBalance * (productivity / 100) : scaled.ecoBalance,
      };
    }
    if (TYCOON_ECO_BUILDINGS.has(buildingId)) {
      tycoonEcoOutput += scaled.ecoBalance;
      scaled = { ...scaled, ecoBalance: 0 };
    }
    total = addOperatingImpacts(total, scaled);
  }
  if (island.ecoBonus.value === null) return null;
  const ecoBalance = island.underwater
    ? 0
    : total.ecoBalance + Math.min(tycoonEcoOutput, Math.max(0, -total.ecoBalance)) + island.ecoBonus.value;
  return { ...total, ecoBalance };
}

export function calculateOwnedImpact(islands: readonly IslandState[], global: BuildingModifiers): OperatingImpact | null {
  let total = ZERO_OPERATING_IMPACT;
  for (const island of islands) {
    if (!island.settled) continue;
    const impact = islandOperatingImpact(island, global);
    if (impact === null) return null;
    total = addOperatingImpacts(total, impact);
  }
  return total;
}

export function calculateOperatingImpacts(
  requirements: Readonly<Record<string, number | null>>,
): ProductionOperatingImpacts {
  const direct: Record<string, OperatingImpact | null> = {};
  const roundedDirect: Record<string, OperatingImpact | null> = {};
  for (const node of PRODUCTION_NODES) {
    const count = requirements[node.id];
    direct[node.id] = count === null
      ? null
      : scaleOperatingImpact(BUILDINGS[node.buildingId].operatingImpact, count);
    roundedDirect[node.id] = count === null
      ? null
      : scaleOperatingImpact(BUILDINGS[node.buildingId].operatingImpact, Math.ceil(count));
  }

  const byRoot: Record<string, readonly VariantOperatingImpact[]> = {};
  for (const tree of (['eco', 'tycoon', 'tech'] as const).flatMap(buildProductionTrees)) {
    byRoot[tree.rootId] = tree.variants.map((variant) => {
      let impact: OperatingImpact | null = ZERO_OPERATING_IMPACT;
      let roundedBuildings: RoundedBuildingRequirement[] | null = [];
      for (const nodeId of variant.nodeIds) {
        const count = requirements[nodeId];
        if (count === null) {
          impact = null;
          roundedBuildings = null;
          break;
        }
        const node = nodeById.get(nodeId)!;
        const roundedCount = Math.ceil(count);
        if (roundedCount > 0) roundedBuildings.push({ nodeId, count: roundedCount });
        impact = addOperatingImpacts(
          impact,
          scaleOperatingImpact(BUILDINGS[node.buildingId].operatingImpact, roundedCount),
        );
      }
      return { id: variant.id, label: variant.label, roundedBuildings, impact };
    });
  }

  return { direct, roundedDirect, byRoot };
}
