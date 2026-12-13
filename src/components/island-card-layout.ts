import type { IslandState } from '../island';

type Card = { rows: number; preferredColumn?: IslandState['preferredColumn'] };

export function packIslandCards(cards: readonly Card[], slack: number) {
  const nextRow = [1, 1];
  return cards.map(({ rows, preferredColumn }) => {
    const shorter = nextRow[0] <= nextRow[1] ? 0 : 1;
    const preferred = preferredColumn === 'left' ? 0 : preferredColumn === 'right' ? 1 : shorter;
    const index = nextRow[preferred] - nextRow[shorter] <= slack ? preferred : shorter;
    const row = nextRow[index];
    nextRow[index] += rows;
    return { column: index + 1, row };
  });
}
