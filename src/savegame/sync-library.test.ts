import { describe, expect, it } from 'vitest';

import { createGame, type GameLibrary } from '../game-storage';
import { createInitialAppState, createIsland } from '../island';
import type { ParsedSwwSave } from './import-sww';
import { applySwwToLibrary } from './sync-library';

function sampleParsed(overrides?: Partial<ParsedSwwSave>): ParsedSwwSave {
  return {
    filename: 'autosave 1.sww',
    suggestedName: 'autosave 1',
    sessionId: 'anno2070:session-A',
    humanPlayerId: 0,
    playingTimeMs: 60_000,
    totalResidents: 120,
    arrc: false,
    globalModifiers: { maintenance: {}, energy: {}, ecoBalance: {} },
    islands: [
      {
        saveIslandId: 4,
        name: 'Eden Prime',
        underwater: false,
        fertilities: ['tea'],
        houses: { eco: 10, tycoon: 0, tech: 0 },
        residents: { eco: [80, 0, 0, 0], tycoon: [0, 0, 0, 0], tech: [0, 0, 0] },
        owned: { fishery: 2 },
        productivity: {},
        modifiers: { maintenance: {}, energy: {}, ecoBalance: {} },
      },
    ],
    ...overrides,
  };
}

describe('applySwwToLibrary', () => {
  it('replaces a blank unnamed active game on first import', () => {
    const blank = createGame(null, createInitialAppState());
    const lib: GameLibrary = { activeId: blank.id, games: [blank] };

    const { library, summary } = applySwwToLibrary(lib, sampleParsed());
    expect(library.games).toHaveLength(1);
    expect(library.activeId).toBe(blank.id);
    expect(library.games[0]!.name).toBe('autosave 1');
    expect(library.games[0]!.sessionId).toBe('anno2070:session-A');
    expect(summary.createdGame).toBe(true);
    expect(summary.islandsAdded).toBe(1);
  });

  it('updates an existing game in place when sessionId matches, preserving its name and plan', () => {
    const blank = createGame(null, createInitialAppState());
    const first = applySwwToLibrary({ activeId: blank.id, games: [blank] }, sampleParsed());
    const renamed: GameLibrary = {
      activeId: first.library.activeId,
      games: first.library.games.map((g) => ({
        ...g,
        name: 'My Eco Empire',
        state: { ...g.state, plan: { ...g.state.plan, wholeBuildings: true } },
      })),
    };

    const second = applySwwToLibrary(
      renamed,
      sampleParsed({
        filename: 'quicksave.sww',
        suggestedName: 'quicksave',
        islands: [{ ...sampleParsed().islands[0]!, owned: { fishery: 4 } }],
      }),
    );

    expect(second.library.games).toHaveLength(1);
    expect(second.library.games[0]!.name).toBe('My Eco Empire');
    expect(second.library.games[0]!.state.plan.wholeBuildings).toBe(true);
    expect(second.library.games[0]!.state.islands[0]!.owned.fishery?.value).toBe(4);
    expect(second.summary.createdGame).toBe(false);
    expect(second.summary.islandsUpdated).toBe(1);
  });

  it('creates a new game and preserves previous work when a different session is imported', () => {
    const existing = createGame(null, { ...createInitialAppState(), islands: [createIsland('Manual Island')] });
    const lib: GameLibrary = { activeId: existing.id, games: [existing] };

    const { library, summary } = applySwwToLibrary(lib, sampleParsed({ sessionId: 'anno2070:session-B' }));
    expect(library.games).toHaveLength(2);
    expect(library.games[0]!.name).toBe('Previous draft');
    expect(library.games[1]!.sessionId).toBe('anno2070:session-B');
    expect(library.activeId).toBe(library.games[1]!.id);
    expect(summary.createdGame).toBe(true);
  });
});
