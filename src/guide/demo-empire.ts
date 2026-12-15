import type { BuildingId } from '../calculations/building-data';
import { createInitialAppState, createIsland, type AppState, type IslandState } from '../island';
import type { EditableNumber } from '../model';

// Small, deterministic empires for the guide's live examples and screenshots.

const value = (amount: number): EditableNumber => ({ raw: String(amount), value: amount });

function island(
  name: string,
  setup: {
    eco?: [houses: number, maxTier: number];
    tycoon?: [houses: number, maxTier: number];
    fertilities?: string[];
    owned?: Partial<Record<BuildingId, number>>;
  },
): IslandState {
  const result = createIsland(name);
  result.id = `guide-${name.toLowerCase().replace(/\W+/g, '-')}`;
  if (setup.eco) {
    result.factions.eco.houses = value(setup.eco[0]);
    result.factions.eco.maxTier = setup.eco[1];
  }
  if (setup.tycoon) {
    result.factions.tycoon.houses = value(setup.tycoon[0]);
    result.factions.tycoon.maxTier = setup.tycoon[1];
  }
  result.fertilities.push(...(setup.fertilities ?? []));
  result.owned = Object.fromEntries(Object.entries(setup.owned ?? {}).map(([id, count]) => [id, value(count!)]));
  return result;
}

// A town short of tea, fed fish by a neighbouring fishing island.
export function tradeExample(): IslandState[] {
  return [
    island('Northbay', { eco: [40, 2], fertilities: ['tea'], owned: { fishery: 1, teaPlantation: 1 } }),
    island('Fishhook', { owned: { fishery: 1 } }),
  ];
}

// Health food factories without their farms: a starved chain.
export function starvedExample(): IslandState[] {
  return [
    island('Greenfield', {
      eco: [50, 2],
      fertilities: ['tea', 'rice', 'vegetable'],
      owned: { fishery: 3, teaPlantation: 2, healthFoodFactory: 2, riceFarm: 1 },
    }),
  ];
}

// A two-island empire mid-game, used for the screenshots.
export function screenshotEmpire(): AppState {
  const state = createInitialAppState();
  state.islands = [
    island('Sunset', {
      eco: [70, 3],
      fertilities: ['tea', 'rice'],
      owned: { fishery: 6, teaPlantation: 3, healthFoodFactory: 1, riceFarm: 2, smelter: 1, windPark: 2 },
    }),
    island('Quant', {
      fertilities: ['vegetable', 'durumWheat'],
      owned: { farmhouse: 4, healthFoodFactory: 2, flourMill: 2, grainFarm: 3, pastaProduction: 3, windPark: 1 },
    }),
  ];
  state.plan.factions.eco.intent = { kind: 'residences', houses: value(110), maxTier: 3 };
  return state;
}
