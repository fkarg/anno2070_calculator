import { describe, expect, test } from 'vitest';

import { createIsland } from '../island';
import { PRODUCTION_NODES } from './production-data';
import {
  calculateOperatingImpacts,
  calculateOwnedImpact,
  islandOperatingImpact,
  scaleOperatingImpact,
} from './operating-impact';
import { createModifiers } from './modifiers';

const NO_MODIFIERS = createModifiers();

const editable = (value: number) => ({ raw: String(value), value });

describe('islandOperatingImpact', () => {
  test('ARRC rebalances power and ecobalance buildings only in the active game', () => {
    const island = createIsland('A');
    island.owned = { nuclearPowerPlant: editable(1), monitoringStation: editable(1), fishery: editable(2) };
    // The warehouse and fisheries keep their usual costs in both games.
    expect(islandOperatingImpact({ ...island, arrc: true }, NO_MODIFIERS))
      .toEqual({ maintenanceCredits: -130, power: 729, ecoBalance: 68 });
    expect(islandOperatingImpact(island, NO_MODIFIERS))
      .toEqual({ maintenanceCredits: -160, power: 479, ecoBalance: 30 });
  });

  test('ARRC output is the base for modifiers and productivity', () => {
    const island = createIsland('A');
    island.owned = { thermalPowerStation: editable(1) };
    island.productivity = { thermalPowerStation: editable(50) };
    const global = { ...NO_MODIFIERS, energy: { thermalPowerStation: editable(25) } };
    // 120 × 1.25 × 0.5 plus the warehouse.
    expect(calculateOwnedImpact([{ ...island, arrc: true }], global))
      .toEqual({ maintenanceCredits: -80, power: 81, ecoBalance: 0 });
  });

  test('settled islands include the warehouse base; power plants add on top', () => {
    const island = createIsland('A');
    island.owned = { fishery: editable(2), windPark: editable(1) };
    // Warehouse -10/+6 + 2 fisheries -10/-2 + wind park -25/+15.
    expect(islandOperatingImpact(island, NO_MODIFIERS))
      .toEqual({ maintenanceCredits: -45, power: 19, ecoBalance: 0 });
    expect(islandOperatingImpact({ ...island, settled: false }, NO_MODIFIERS))
      .toEqual({ maintenanceCredits: -35, power: 13, ecoBalance: 0 });
  });

  test('tycoon eco output only fills the balance up to zero', () => {
    const island = createIsland('A');
    // 3 chip factories: eco -12; 1 waste compactor outputs +50 but may only
    // neutralize, never push positive. Its power/maintenance count in full.
    island.owned = { chipFactory: editable(3), wasteCompactor: editable(1) };
    expect(islandOperatingImpact(island, NO_MODIFIERS))
      .toEqual({ maintenanceCredits: -80, power: -5, ecoBalance: 0 });
  });

  test('eco-faction eco buildings can push the balance positive', () => {
    const island = createIsland('A');
    island.owned = { chipFactory: editable(1), weatherControlStation: editable(2) };
    expect(islandOperatingImpact(island, NO_MODIFIERS)!.ecoBalance).toBe(26);
  });

  test('population-scaled buildings follow their productivity percent', () => {
    const island = createIsland('A');
    island.owned = { thermalPowerStation: editable(1), wasteCompactor: editable(1), chipFactory: editable(3) };
    island.productivity = { thermalPowerStation: editable(50), wasteCompactor: editable(60) };
    const impact = islandOperatingImpact(island, NO_MODIFIERS)!;
    // Thermal at 50%: +35 power; maintenance stays -65. Warehouse +6,
    // compactor -5, chips -6 -> power total 30.
    expect(impact.power).toBeCloseTo(30, 9);
    // Warehouse -10, thermal -65, compactor -40, 3 chips -30: unscaled.
    expect(impact.maintenanceCredits).toBe(-145);
    // Compactor at 60% outputs 30 eco, still capped at the chips' -12 -> 0...
    expect(impact.ecoBalance).toBe(0);

    // At 20% the compactor's 10 eco no longer covers the chips' -12.
    island.productivity = { thermalPowerStation: editable(50), wasteCompactor: editable(20) };
    expect(islandOperatingImpact(island, NO_MODIFIERS)!.ecoBalance).toBeCloseTo(-2, 9);
  });

  test('coal-station energy bonuses scale power output only', () => {
    const island = createIsland('A');
    island.owned = { coalPowerStation: editable(1) };
    island.productivity = { coalPowerStation: editable(135) };

    // +20% sector and +15% island energy bonuses add to 135%: 60 -> 81.
    // Warehouse power is +6; maintenance and ecobalance remain flat.
    expect(islandOperatingImpact(island, NO_MODIFIERS)).toEqual({
      maintenanceCredits: -20,
      power: 87,
      ecoBalance: -15,
    });
  });

  test('underwater islands use the deep sea warehouse base and have no ecobalance', () => {
    const island = createIsland('A');
    island.underwater = true;
    island.owned = { electronicsRecycler: editable(1), marineCurrentPowerPlant: editable(1) };
    // Deep sea warehouse -60/+8 + recycler -160/-35 + marine current -40/+25.
    expect(islandOperatingImpact(island, NO_MODIFIERS))
      .toEqual({ maintenanceCredits: -260, power: -2, ecoBalance: 0 });
  });
});

describe('scaleOperatingImpact', () => {
  test('scales fractional requirements without rounding again', () => {
    expect(scaleOperatingImpact(
      { maintenanceCredits: -10, power: -2, ecoBalance: -4 },
      1.25,
    )).toEqual({ maintenanceCredits: -12.5, power: -2.5, ecoBalance: -5 });
  });
});

describe('calculateOperatingImpacts', () => {
  test('rounds every required stage up for buildable full-chain totals', () => {
    const requirements: Record<string, number | null> = Object.fromEntries(
      PRODUCTION_NODES.map(({ id }) => [id, 0]),
    );
    requirements.ecoCommunicators = 0.1;
    requirements.ecoMicrochipsCommunicators = 0.1;
    requirements.ecoCopperCommunicators = 0.1;
    requirements.ecoSandCommunicators = 0.1;
    requirements.ecoElectronicsRecyclerCommunicators = 0.1;

    const result = calculateOperatingImpacts(requirements);

    expect(result.direct.ecoCommunicators).toEqual({
      maintenanceCredits: -2,
      power: -0.4,
      ecoBalance: -0.4,
    });
    expect(result.roundedDirect.ecoCommunicators).toEqual({
      maintenanceCredits: -20,
      power: -4,
      ecoBalance: -4,
    });
    expect(result.byRoot.ecoCommunicators.map(({ impact }) => impact)).toEqual([
      { maintenanceCredits: -65, power: -10, ecoBalance: -12 },
      { maintenanceCredits: -180, power: -39, ecoBalance: -4 },
    ]);
  });

  test('keeps rounded variant counts scoped to their root chain', () => {
    const requirements: Record<string, number | null> = Object.fromEntries(
      PRODUCTION_NODES.map(({ id }) => [id, 0]),
    );
    requirements.ecoCommunicators = 1.1;
    requirements.ecoMicrochipsCommunicators = 1.1;
    requirements.ecoMicrochipsServiceBots = 9.1;

    const full = calculateOperatingImpacts(requirements)
      .byRoot.ecoCommunicators.find((variant) => variant.id === 'ecoMicrochipsCommunicators')!;

    expect(full.roundedBuildings).toContainEqual({
      nodeId: 'ecoMicrochipsCommunicators',
      count: 2,
    });
    expect(full.roundedBuildings).not.toContainEqual({
      nodeId: 'ecoMicrochipsServiceBots',
      count: 10,
    });
  });

  test('pins one-choice, mandatory-plus-choice, and two-choice totals', () => {
    const requirements = Object.fromEntries(PRODUCTION_NODES.map(({ id }) => [id, 1]));
    const result = calculateOperatingImpacts(requirements);

    expect(result.byRoot.ecoCommunicators.map(({ impact }) => impact)).toEqual([
      { maintenanceCredits: -65, power: -10, ecoBalance: -12 },
      { maintenanceCredits: -180, power: -39, ecoBalance: -4 },
    ]);
    expect(result.byRoot.ecoServiceBots.map(({ impact }) => impact)).toEqual([
      { maintenanceCredits: -295, power: -53, ecoBalance: -26 },
      { maintenanceCredits: -410, power: -82, ecoBalance: -18 },
    ]);
    expect(result.byRoot.tycoonJewelry.map(({ impact }) => impact)).toEqual([
      { maintenanceCredits: -175, power: -28, ecoBalance: -18 },
      { maintenanceCredits: -170, power: -26, ecoBalance: -21 },
      { maintenanceCredits: -295, power: -49, ecoBalance: -12 },
      { maintenanceCredits: -290, power: -47, ecoBalance: -15 },
    ]);
    expect(result.byRoot.techLaboratoryInstruments.map(({ impact }) => impact)).toEqual([
      { maintenanceCredits: -195, power: -61, ecoBalance: -7 },
      { maintenanceCredits: -190, power: -59, ecoBalance: -10 },
      { maintenanceCredits: -285, power: -84, ecoBalance: -5 },
      { maintenanceCredits: -280, power: -82, ecoBalance: -8 },
    ]);
  });

  test('an invalid option affects only variants which include it', () => {
    const requirements: Record<string, number | null> = Object.fromEntries(
      PRODUCTION_NODES.map(({ id }) => [id, 1]),
    );
    requirements.ecoElectronicsRecyclerCommunicators = null;

    const variants = calculateOperatingImpacts(requirements).byRoot.ecoCommunicators;
    expect(variants[0].impact).not.toBeNull();
    expect(variants[1].impact).toBeNull();
  });

  test('an invalid mandatory node affects every local variant but no unrelated root', () => {
    const requirements: Record<string, number | null> = Object.fromEntries(
      PRODUCTION_NODES.map(({ id }) => [id, 1]),
    );
    requirements.ecoCommunicators = null;

    const result = calculateOperatingImpacts(requirements);
    expect(result.byRoot.ecoCommunicators.every(({ impact }) => impact === null)).toBe(true);
    expect(result.byRoot.ecoServiceBots.every(({ impact }) => impact !== null)).toBe(true);
    expect(result.byRoot.tycoonFish[0].impact).not.toBeNull();
  });
});

describe('calculateOwnedImpact', () => {
  test('sums per-building impacts and warehouse bases across settled islands', () => {
    const a = createIsland('A');
    a.owned = { fishery: { raw: '2', value: 2 } }; // -5 credits, -1 power each
    const b = createIsland('B');
    b.owned = { chipFactory: { raw: '1', value: 1 } }; // -10, -2, -4
    const unsettled = { ...createIsland('C'), settled: false, owned: { fishery: { raw: '9', value: 9 } } };
    // Two settled warehouses contribute -20 credits and +12 power.
    expect(calculateOwnedImpact([a, b, unsettled], NO_MODIFIERS)).toEqual({
      maintenanceCredits: -40, power: 8, ecoBalance: -4,
    });
  });

  test('productivity does not affect owned impacts', () => {
    const island = createIsland('A');
    island.owned = { fishery: { raw: '2', value: 2 } };
    island.productivity = { fishery: { raw: '250', value: 250 } };
    expect(calculateOwnedImpact([island], NO_MODIFIERS)!.maintenanceCredits).toBe(-20);
  });

  test('an invalid owned count makes the total unavailable', () => {
    const island = createIsland('A');
    island.owned = { fishery: { raw: 'x', value: null } };
    expect(calculateOwnedImpact([island], NO_MODIFIERS)).toBeNull();
  });
});

describe('modifiers', () => {
  test('global and island % changes add up per building, and the island ecobalance bonus applies once', () => {
    const island = createIsland('Modded');
    island.owned.fishery = editable(2); // 2 × (-5 credits, -1 power, 0 eco) → plus warehouse base
    const base = islandOperatingImpact(island, NO_MODIFIERS)!;
    const global = { ...createModifiers(), maintenance: { fishery: editable(-20) } };
    island.modifiers = { ...createModifiers(), maintenance: { fishery: editable(-30) }, energy: { fishery: editable(50) } };
    island.ecoBonus = editable(7);
    const modded = islandOperatingImpact(island, global)!;
    // -50% upkeep and +50% energy draw on the two fisheries only.
    expect(modded.maintenanceCredits).toBeCloseTo(base.maintenanceCredits + 5, 9);
    expect(modded.power).toBeCloseTo(base.power - 1, 9);
    expect(modded.ecoBalance).toBeCloseTo(base.ecoBalance + 7, 9);
  });

  test('an invalid modifier makes the load unknown instead of guessing', () => {
    const island = createIsland('Broken');
    island.owned.fishery = editable(1);
    island.modifiers = { ...createModifiers(), energy: { fishery: { raw: '-150', value: null } } };
    expect(islandOperatingImpact(island, NO_MODIFIERS)).toBeNull();
  });
});
