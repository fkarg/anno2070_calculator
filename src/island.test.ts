import { describe, expect, test } from 'vitest';

import { OPEN_FERTILITY_SLOT } from './calculations/building-data';
import { canBuildOn, createIsland, islandPopulation, islandProductivity, ownedCount, seedsOpenSlot, stepOwnedBuilding } from './island';

describe('island model', () => {
  test('creates a settled land island with empty sparse records', () => {
    const island = createIsland('Walbruck');
    expect(island.name).toBe('Walbruck');
    expect(island.settled).toBe(true);
    expect(island.underwater).toBe(false);
    expect(island.owned).toEqual({});
    expect(island.productivity).toEqual({});
    // Deposits start present (most islands have most), fertilities absent.
    expect(island.fertilities).toContain('copperDeposit');
    expect(island.fertilities).toContain('rubbleHeap');
    expect(island.fertilities).not.toContain('tea');
    expect(island.id).not.toBe(createIsland('Walbruck').id);
  });

  test('placement gates buildings by island type', () => {
    const land = createIsland('Land');
    expect(canBuildOn(land, 'fishery')).toBe(true);        // coastal on land islands
    expect(canBuildOn(land, 'chipFactory')).toBe(true);
    expect(canBuildOn(land, 'functionalFoodFactory')).toBe(false);

    const underwater = { ...createIsland('Deep'), underwater: true };
    expect(canBuildOn(underwater, 'functionalFoodFactory')).toBe(true);
    expect(canBuildOn(underwater, 'fishery')).toBe(false);
    expect(canBuildOn(underwater, 'chipFactory')).toBe(false);
  });

  test('only a building the open slot would newly hold seeds it', () => {
    const open = { ...createIsland('Quant'), fertilities: [OPEN_FERTILITY_SLOT] };
    expect(seedsOpenSlot(open, 'truffleFarm')).toBe(true);
    expect(seedsOpenSlot({ ...open, fertilities: [OPEN_FERTILITY_SLOT, 'truffle'] }, 'truffleFarm')).toBe(false);
    // Already running truffle farms there: the slot holds truffles.
    expect(seedsOpenSlot({ ...open, owned: { truffleFarm: { raw: '2', value: 2 } } }, 'truffleFarm')).toBe(false);
    expect(seedsOpenSlot(open, 'fishery')).toBe(false);
  });

  test('fertility requirements gate buildings until present or seedable via the open slot', () => {
    const island = createIsland('Land');
    expect(canBuildOn(island, 'teaPlantation')).toBe(false);
    expect(canBuildOn({ ...island, fertilities: ['tea'] }, 'teaPlantation')).toBe(true);
    // An open slot satisfies any land fertility, but never a deposit.
    expect(canBuildOn({ ...island, fertilities: [OPEN_FERTILITY_SLOT] }, 'teaPlantation')).toBe(true);
    expect(canBuildOn({ ...island, fertilities: [OPEN_FERTILITY_SLOT] }, 'copperMine')).toBe(false);
    expect(canBuildOn({ ...island, fertilities: ['copperDeposit'] }, 'copperMine')).toBe(true);
    // Underwater fertilities are not seedable.
    const underwater = { ...createIsland('Deep'), underwater: true };
    expect(canBuildOn(underwater, 'aquafarm')).toBe(false);
    expect(canBuildOn({ ...underwater, fertilities: ['algae'] }, 'aquafarm')).toBe(true);
  });

  test('missing owned and productivity entries default to 0 and 100', () => {
    const island = createIsland('A');
    expect(ownedCount(island, 'chipFactory')).toBe(0);
    expect(islandProductivity(island, 'chipFactory')).toBe(100);
    const edited = {
      ...island,
      owned: { chipFactory: { raw: '3', value: 3 } },
      productivity: { chipFactory: { raw: '50', value: 50 } },
    };
    expect(ownedCount(edited, 'chipFactory')).toBe(3);
    expect(islandProductivity(edited, 'chipFactory')).toBe(50);
  });

  test('invalid entries resolve to null', () => {
    const island = {
      ...createIsland('A'),
      owned: { chipFactory: { raw: 'x', value: null } },
      productivity: { fishery: { raw: '-1', value: null } },
    };
    expect(ownedCount(island, 'chipFactory')).toBeNull();
    expect(islandProductivity(island, 'fishery')).toBeNull();
  });

  test('steps an owned building count with the same zero-clamped editable value', () => {
    const island = createIsland('A');
    const one = stepOwnedBuilding(island, 'fishery', 1);
    expect(one.owned.fishery).toEqual({ raw: '1', value: 1 });
    expect(stepOwnedBuilding(one, 'fishery', -2).owned.fishery)
      .toEqual({ raw: '0', value: 0 });
  });

  test('island population uses the shared ascension model per faction', () => {
    const island = createIsland('A');
    const withHouses = {
      ...island,
      factions: {
        ...island.factions,
        eco: { ...island.factions.eco, houses: { raw: '10', value: 10 } },
      },
    };
    const population = islandPopulation(withHouses, 'eco');
    expect(population).not.toBeNull();
    expect(population!.reduce((total, tier) => total + tier, 0)).toBeGreaterThan(0);
  });
});

test('only the ARRC land mill can replace a river mill on an ARRC island without a river', () => {
  const land = { ...createIsland('Dry'), fertilities: [] };
  expect(canBuildOn(land, 'flourMill')).toBe(true);
  expect(canBuildOn(land, 'landFlourMill')).toBe(false);
  expect(canBuildOn({ ...land, arrc: true }, 'flourMill')).toBe(false);
  expect(canBuildOn({ ...land, arrc: true }, 'landFlourMill')).toBe(true);
});
