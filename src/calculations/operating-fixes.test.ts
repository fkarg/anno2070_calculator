import { describe, expect, test } from 'vitest';

import { createIsland } from '../island';
import type { BuildingId } from './building-data';
import { createModifiers } from './modifiers';
import { operatingFixes } from './operating-fixes';

const editable = (value: number) => ({ raw: String(value), value });

function islandWith(owned: Partial<Record<BuildingId, number>>) {
  const island = createIsland('Test');
  island.owned = Object.fromEntries(Object.entries(owned).map(([id, count]) => [id, editable(count)]));
  return island;
}

describe('operatingFixes', () => {
  test('counts the power plants that bring negative power back to 0', () => {
    // Warehouse +6, monitoring station -25: 19 power short.
    const island = islandWith({ monitoringStation: 1 });
    const fixes = operatingFixes(island, createModifiers(), 'power', null);

    expect(fixes.find((fix) => fix.buildingId === 'windPark')).toEqual({
      buildingId: 'windPark', count: 2, change: { maintenanceCredits: -50, power: 30, ecoBalance: 0 },
    });
    expect(fixes.find((fix) => fix.buildingId === 'coalPowerStation')).toMatchObject({
      count: 1, change: { power: 60, ecoBalance: -15 },
    });
    // Cheapest upkeep first; underwater plants never fit a land island.
    expect(fixes[0].buildingId).toBe('coalPowerStation');
    expect(fixes.some((fix) => fix.buildingId === 'marineCurrentPowerPlant')).toBe(false);
    expect(fixes.some((fix) => fix.buildingId === 'energyTransmitter')).toBe(false);
  });

  test('offers only unlocked buildings unless everything counts', () => {
    const island = islandWith({ monitoringStation: 1 });
    expect(operatingFixes(island, createModifiers(), 'power', new Set<BuildingId>(['windPark', 'weatherControlStation'])))
      .toEqual([expect.objectContaining({ buildingId: 'windPark', count: 2 })]);
  });

  test('applies Prod % to population-scaled output', () => {
    const island = islandWith({ monitoringStation: 1 });
    island.productivity.thermalPowerStation = editable(10);
    // 10% of 70 = 7 power each.
    expect(operatingFixes(island, createModifiers(), 'power', null)
      .find((fix) => fix.buildingId === 'thermalPowerStation')?.count).toBe(3);
  });

  test('counts eco buildings for a negative ecobalance, Tycoon ones up to 0', () => {
    // Coal power station: -15 ecobalance.
    const island = islandWith({ coalPowerStation: 1 });
    const fixes = operatingFixes(island, createModifiers(), 'ecoBalance', null);

    expect(fixes.find((fix) => fix.buildingId === 'weatherControlStation')).toEqual({
      buildingId: 'weatherControlStation', count: 1, change: { maintenanceCredits: -20, power: -2, ecoBalance: 15 },
    });
    expect(fixes.find((fix) => fix.buildingId === 'wasteCompactor')?.change.ecoBalance).toBe(15);
  });

  test('offers nothing when the balance is not negative or the island has no ecobalance', () => {
    expect(operatingFixes(islandWith({ windPark: 1 }), createModifiers(), 'power', null)).toEqual([]);
    const underwater = { ...islandWith({ coalPowerStation: 1 }), underwater: true };
    expect(operatingFixes(underwater, createModifiers(), 'ecoBalance', null)).toEqual([]);
  });
});
