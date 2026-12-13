import { beforeEach, expect, test } from 'vitest';

import { createGame, loadGameLibrary } from './game-storage';

beforeEach(() => localStorage.clear());

test('a stale tab cannot replace games saved by another tab', () => {
  const firstTab = loadGameLibrary();
  const secondTab = loadGameLibrary();
  const firstGame = createGame('Boomtown');
  const secondGame = createGame('Harbor');

  expect(firstTab.save?.({ activeId: firstGame.id, games: [firstGame] })).toBe(true);
  expect(secondTab.save?.({ activeId: secondGame.id, games: [secondGame] })).toBe(false);
  expect(loadGameLibrary().library).toEqual({ activeId: firstGame.id, games: [firstGame] });
});
