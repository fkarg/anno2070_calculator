import { createInitialAppState, type AppState } from './island';
import { decodeAppState, encodeAppState, loadAppState } from './storage';

const GAMES_KEY = 'anno2070-calculator-games';

export type Game = {
  id: string;
  name: string | null;
  state: AppState;
  lastSavedAt: number | null;
  // Session fingerprint from an imported Anno 2070 .sww save, used to match updates.
  sessionId?: string;
};
export type GameLibrary = { activeId: string; games: Game[] };

export function createGame(
  name: Game['name'] = null,
  state = createInitialAppState(),
  sessionId?: string,
): Game {
  return {
    id: crypto.randomUUID(),
    name,
    state,
    lastSavedAt: null,
    ...(sessionId ? { sessionId } : {}),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readGameState(value: unknown): AppState {
  const { state, storable } = decodeAppState(value);
  if (!storable || new Set(state.islands.map(({ id }) => id)).size !== state.islands.length) {
    throw new Error('Invalid game state');
  }
  return state;
}

function readLibrary(value: unknown): GameLibrary {
  if (!isRecord(value) || value.version !== 1 || typeof value.activeId !== 'string' || !Array.isArray(value.games)) {
    throw new Error('Invalid game library');
  }
  const games = value.games.map((game: unknown): Game => {
    if (!isRecord(game) || typeof game.id !== 'string'
      || (game.name !== null && (typeof game.name !== 'string' || !game.name.trim()))) {
      throw new Error('Invalid saved game');
    }
    const lastSavedAt = typeof game.lastSavedAt === 'number' && Number.isFinite(game.lastSavedAt)
      && Math.abs(game.lastSavedAt) <= 8.64e15 ? game.lastSavedAt : null;
    const sessionId = typeof game.sessionId === 'string' && game.sessionId.trim()
      ? game.sessionId : undefined;
    return {
      id: game.id,
      name: game.name,
      state: readGameState(game.state),
      lastSavedAt,
      ...(sessionId ? { sessionId } : {}),
    };
  });
  const activeId = value.activeId;
  if (new Set(games.map(({ id }) => id)).size !== games.length
    || !games.some(({ id }) => id === activeId)
    || games.some(({ id, name }) => name === null && id !== activeId)) {
    throw new Error('Invalid saved game selection');
  }
  return { games, activeId };
}

export function loadGameLibrary(): { library: GameLibrary; save: ((library: GameLibrary) => GameLibrary | null) | null } {
  let raw: string | null = null;
  let stored: GameLibrary | null = null;
  let writable = true;
  try {
    raw = localStorage.getItem(GAMES_KEY);
    if (raw !== null) stored = readLibrary(JSON.parse(raw));
  } catch {
    // Preserve an unreadable library so a later repair can recover it.
    writable = false;
  }

  const save = (library: GameLibrary): GameLibrary | null => {
    try {
      // A stale tab must not overwrite edits saved by another instance.
      if (localStorage.getItem(GAMES_KEY) !== raw) return null;
      const previousGames = new Map(stored?.games.map((game) => [game.id, game]));
      const now = Date.now();
      const games = library.games.map((game) => {
        const previous = previousGames.get(game.id);
        const lastSavedAt = previous?.state === game.state && previous.name === game.name
          ? previous.lastSavedAt : now;
        return { ...game, lastSavedAt };
      });
      const next = JSON.stringify({
        version: 1,
        activeId: library.activeId,
        games: games.map((game) => ({ ...game, state: encodeAppState(game.state) })),
      });
      localStorage.setItem(GAMES_KEY, next);
      raw = next;
      stored = { activeId: library.activeId, games };
      return stored;
    } catch {
      return null;
    }
  };

  if (stored === null) {
    const game = createGame(null, loadAppState().state);
    stored = { activeId: game.id, games: [game] };
  }
  return { library: stored, save: writable ? save : null };
}

export function exportGame(game: Game): string {
  return JSON.stringify({ format: 'anno2070-calculator-game', version: 1, name: game.name, state: encodeAppState(game.state) });
}

export function importGame(text: string): Pick<Game, 'name' | 'state'> | null {
  try {
    const value: unknown = JSON.parse(text);
    if (!isRecord(value) || value.format !== 'anno2070-calculator-game' || value.version !== 1
      || (value.name !== null && typeof value.name !== 'string')) return null;
    return { name: value.name, state: readGameState(value.state) };
  } catch {
    return null;
  }
}
