import type { BuildingId } from './building-data';

// Anno 2070 wiki ("Ecobalance"): positive ecobalance boosts farms that plant
// into island soil (excluding livestock/factories like meat, fat, or dairy):
//   -24 ..   0  -> 100%
//    +1 .. +50  -> +1% per +2 eco (up to 125%)
//   +51 .. +500 -> +1% per +9 eco (up to 175%)
//         >=500 -> 175% cap
// Negative ecobalance below -24 reduces Eco/Tech farm productivity down to 50%
// at -500 (-1% per ~9.5 eco).
export function ecoFertilityProductivity(ecoBalance: number): number {
  if (ecoBalance >= 500) return 175;
  if (ecoBalance > 50) return 125 + Math.floor((ecoBalance - 50) / 9);
  if (ecoBalance > 0) return 100 + Math.floor(ecoBalance / 2);
  if (ecoBalance >= -24) return 100;
  if (ecoBalance <= -500) return 50;
  return Math.max(50, 100 - Math.floor((-ecoBalance - 24) / 9.5));
}

// Maps Anno 2070 savegame m_LastFertilityProductivity tag names to the
// calculator buildings whose output scales with that island soil fertility.
export const FERTILITY_PRODUCTIVITY_BUILDINGS: Readonly<Record<string, readonly BuildingId[]>> = {
  Wood: ['treeNursery'],
  Tea: ['teaPlantation'],
  Rice: ['riceFarm', 'distillery'],
  Vegetables: ['farmhouse', 'flavorLab'],
  Fruits: ['fruitPlantation'],
  Grain: ['grainFarm'],
  Corn: ['cornFarm'],
  Coffee: ['coffeePlantation'],
  SugarBeet: ['sugarBeetPlantation'],
  Grapes: ['vineyard'],
  Truffles: ['truffleFarm'],
};
