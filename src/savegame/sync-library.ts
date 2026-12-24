import { createGame, type Game, type GameLibrary } from '../game-storage';
import { createInitialAppState } from '../island';
import { mergeImportedSave, type ParsedSwwSave, type SwwSyncSummary } from './import-sww';

const BLANK_STATE_JSON = JSON.stringify(createInitialAppState());

function uniqueName(desired: string, games: readonly Game[], excludeId?: string): string {
  const taken = new Set(
    games
      .filter((game) => game.id !== excludeId && game.name !== null)
      .map((game) => game.name!.toLowerCase()),
  );
  if (!taken.has(desired.toLowerCase())) return desired;
  let suffix = 2;
  while (taken.has(`${desired} (${suffix})`.toLowerCase())) suffix += 1;
  return `${desired} (${suffix})`;
}

export function applySwwToLibrary(
  library: GameLibrary,
  parsed: ParsedSwwSave,
): { library: GameLibrary; summary: SwwSyncSummary } {
  const matched = library.games.find((game) => game.sessionId === parsed.sessionId);
  if (matched) {
    const merged = mergeImportedSave(matched.state, parsed);
    const name = matched.name ?? uniqueName(parsed.suggestedName, library.games, matched.id);
    const games = library.games.map((game) => (
      game.id === matched.id
        ? { ...game, name, state: merged.state, sessionId: parsed.sessionId }
        : game
    ));
    return {
      library: { activeId: matched.id, games },
      summary: {
        filename: parsed.filename,
        gameName: name,
        createdGame: false,
        islandsUpdated: merged.islandsUpdated,
        islandsAdded: merged.islandsAdded,
        totalResidents: parsed.totalResidents,
      },
    };
  }

  const active = library.games.find((game) => game.id === library.activeId);
  const activeIsBlankDraft = active !== undefined
    && active.name === null
    && JSON.stringify(active.state) === BLANK_STATE_JSON;

  const merged = mergeImportedSave(null, parsed);

  if (activeIsBlankDraft) {
    const name = uniqueName(parsed.suggestedName, library.games, active.id);
    const games = library.games.map((game) => (
      game.id === active.id
        ? { ...game, name, state: merged.state, sessionId: parsed.sessionId }
        : game
    ));
    return {
      library: { activeId: active.id, games },
      summary: {
        filename: parsed.filename,
        gameName: name,
        createdGame: true,
        islandsUpdated: merged.islandsUpdated,
        islandsAdded: merged.islandsAdded,
        totalResidents: parsed.totalResidents,
      },
    };
  }

  // Preserve an unnamed non-blank active draft by giving it a name before switching.
  const preservedGames = library.games.map((game) => (
    game.name === null
      ? { ...game, name: uniqueName('Previous draft', library.games, game.id) }
      : game
  ));
  const name = uniqueName(parsed.suggestedName, preservedGames);
  const created = createGame(name, merged.state, parsed.sessionId);

  return {
    library: {
      activeId: created.id,
      games: [...preservedGames, created],
    },
    summary: {
      filename: parsed.filename,
      gameName: name,
      createdGame: true,
      islandsUpdated: merged.islandsUpdated,
      islandsAdded: merged.islandsAdded,
      totalResidents: parsed.totalResidents,
    },
  };
}
