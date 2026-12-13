import { beforeEach, expect, test, vi } from 'vitest';

import { createGame, loadGameLibrary } from './game-storage';

beforeEach(() => localStorage.clear());

test('a stale tab cannot replace games saved by another tab', () => {
  const firstTab = loadGameLibrary();
  const secondTab = loadGameLibrary();
  const firstGame = createGame('Boomtown');
  const secondGame = createGame('Harbor');

  const saved = firstTab.save?.({ activeId: firstGame.id, games: [firstGame] });
  expect(saved).toMatchObject({ activeId: firstGame.id });
  expect(secondTab.save?.({ activeId: secondGame.id, games: [secondGame] })).toBeNull();
  expect(loadGameLibrary().library).toEqual(saved);
});

test('only changed games receive a new last-saved timestamp', () => {
  const { save } = loadGameLibrary();
  const first = createGame('Boomtown');
  const second = createGame('Harbor');
  const firstWrite = Date.parse('2026-12-13T19:00:00Z');
  const clock = vi.spyOn(Date, 'now').mockReturnValue(firstWrite);
  try {
    const saved = save!({ activeId: first.id, games: [first, second] })!;
    expect(saved.games.map(({ lastSavedAt }) => lastSavedAt)).toEqual([firstWrite, firstWrite]);
    clock.mockReturnValue(firstWrite + 1_000);
    const switched = save!({ ...saved, activeId: second.id })!;
    expect(switched.games.map(({ lastSavedAt }) => lastSavedAt)).toEqual([firstWrite, firstWrite]);

    const edited = { ...second, state: { ...second.state, islands: [] } };
    const updated = save!({ ...switched, games: [switched.games[0], edited] })!;
    expect(updated.games.map(({ lastSavedAt }) => lastSavedAt)).toEqual([firstWrite, firstWrite + 1_000]);
    expect(loadGameLibrary().library).toEqual(updated);
  } finally {
    clock.mockRestore();
  }
});
