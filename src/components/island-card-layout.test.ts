import { expect, test } from 'vitest';

import { packIslandCards } from './island-card-layout';

test('keeps preferred sides when possible and uses the shorter column beside a tall card', () => {
  const cards = [
    { rows: 60, preferredColumn: 'right' },
    { rows: 12, preferredColumn: 'right' },
    { rows: 12, preferredColumn: 'left' },
    { rows: 12, preferredColumn: 'right' },
  ] as const;

  expect(packIslandCards(cards, 12)).toEqual([
    { column: 2, row: 1 },
    { column: 1, row: 1 },
    { column: 1, row: 13 },
    { column: 1, row: 25 },
  ]);
  expect(packIslandCards(cards.map((card) => ({ ...card, rows: 12 })), 12)).toEqual([
    { column: 2, row: 1 },
    { column: 2, row: 13 },
    { column: 1, row: 1 },
    { column: 2, row: 25 },
  ]);
});
