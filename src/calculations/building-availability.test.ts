import { describe, expect, test } from 'vitest';

import { estimatedAvailableBuildings, UNGATED_BUILDINGS } from './building-availability';
import type { BuildingId } from './building-data';
import { PRODUCTION_NODES } from './production-data';

const populations = (eco: number[] | null = null, tycoon: number[] | null = null, tech: number[] | null = null) => (
  { eco, tycoon, tech }
);
const everyone = estimatedAvailableBuildings(populations(
  [100000, 100000, 100000, 100000],
  [100000, 100000, 100000, 100000],
  [100000, 100000, 100000],
));

describe('estimatedAvailableBuildings', () => {
  test('every building in a resident need chain unlocks through population', () => {
    // Late-tier chains once went missing from the gate table entirely and
    // could only be added through "Include locked or unverified".
    const chainBuildings = new Set(PRODUCTION_NODES.map((node) => node.buildingId));
    const missing = [...chainBuildings].filter((id) => !everyone.has(id) && !UNGATED_BUILDINGS.has(id));
    expect(missing).toEqual([]);
  });

  test('research- and event-locked buildings stay behind the full catalog', () => {
    for (const id of UNGATED_BUILDINGS) expect(everyone.has(id)).toBe(false);
  });

  test('1200 Eco executives open the service bot chain, not before', () => {
    const chain: BuildingId[] = ['robotFactory', 'biopolymerFactory', 'cornFarm'];
    const before = estimatedAvailableBuildings(populations([500, 500, 500, 1199]));
    const after = estimatedAvailableBuildings(populations([500, 500, 500, 1200]));
    for (const id of chain) {
      expect(before.has(id)).toBe(false);
      expect(after.has(id)).toBe(true);
    }
  });

  test('Tech geniuses alone do not open the Eco corn and biopolymer buildings', () => {
    const geniuses = estimatedAvailableBuildings(populations(null, null, [500, 1500, 5000]));
    expect(geniuses.has('bionicsFactory')).toBe(true);
    expect(geniuses.has('biopolymerFactory')).toBe(false);
    expect(geniuses.has('cornFarm')).toBe(false);
  });

  test('both Eco and Tycoon players get the shared harbor, fire and clearance buildings', () => {
    // The port authority was once gated for Eco Employees only.
    for (const faction of ['eco', 'tycoon'] as const) {
      const employees = estimatedAvailableBuildings({ ...populations(), [faction]: [0, 1, 0, 0] });
      const executives = estimatedAvailableBuildings({ ...populations(), [faction]: [0, 0, 0, 1] });
      expect(employees.has('portAuthority')).toBe(true);
      expect(employees.has('repairDock')).toBe(true);
      expect(employees.has('fireStation')).toBe(false);
      expect(estimatedAvailableBuildings({ ...populations(), [faction]: [0, 600, 0, 0] }).has('fireStation')).toBe(true);
      expect(employees.has('clearanceTerminal')).toBe(false);
      expect(executives.has('clearanceTerminal')).toBe(true);
    }
  });

  test('950 Tycoon Engineers open the sugar beet plantation for champagne, not before', () => {
    // Sugar beets were once gated for Tech only, leaving champagne without them.
    const before = estimatedAvailableBuildings(populations(null, [0, 0, 949, 0]));
    const after = estimatedAvailableBuildings(populations(null, [0, 0, 950, 0]));
    expect(before.has('sugarBeetPlantation')).toBe(false);
    expect(after.has('sugarBeetPlantation')).toBe(true);
    expect(after.has('champagneCellar')).toBe(true);
  });
});

test('ARRC variants are excluded by default and use Deep Ocean unlock levels when enabled', () => {
  expect(everyone.has('fishFarm')).toBe(false);
  expect(everyone.has('deepFishery')).toBe(false);
  const employees = populations([0, 1, 0, 0]);
  expect(estimatedAvailableBuildings(employees, true).has('sandProcessingPlant')).toBe(true);
  expect(estimatedAvailableBuildings(employees, true).has('fishFarm')).toBe(false);
  const technicians = populations(null, null, [1, 0, 0]);
  expect(estimatedAvailableBuildings(technicians, true).has('fishFarm')).toBe(true);
  expect(estimatedAvailableBuildings(technicians, true).has('landAquafarm')).toBe(false);
});
