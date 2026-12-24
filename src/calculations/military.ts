import type { Faction } from './population';

// Military unit limit from inhabitants (Anno 2070 wiki, "Unit Limit"): a base
// of 10 plus, per faction and tier, the population divided by the residents
// needed per unit point, each rounded down before adding.
export const BASE_UNIT_LIMIT = 10;
const RESIDENTS_PER_POINT: Record<Faction, readonly number[]> = {
  eco: [30, 50, 73, 100],
  tycoon: [30, 50, 73, 100],
  tech: [18, 95, 133],
};

export function factionUnitPoints(faction: Faction, population: readonly number[]): number {
  let points = 0;
  population.forEach((inhabitants, tier) => {
    const perPoint = RESIDENTS_PER_POINT[faction][tier];
    if (perPoint !== undefined) {
      points += Math.floor(inhabitants / perPoint);
    }
  });
  return points;
}

export function unitLimit(populations: Record<Faction, readonly number[] | null>): number | null {
  let total = BASE_UNIT_LIMIT;
  for (const faction of ['eco', 'tycoon', 'tech'] as const) {
    const population = populations[faction];
    if (population === null) return null;
    total += factionUnitPoints(faction, population);
  }
  return total;
}
