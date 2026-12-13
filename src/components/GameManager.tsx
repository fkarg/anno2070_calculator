import { useState } from 'react';

import { createGame, exportGame, importGame, type Game, type GameLibrary } from '../game-storage';
import { createInitialAppState } from '../island';

const BLANK_GAME = JSON.stringify(createInitialAppState());

type GameManagerProps = {
  library: GameLibrary;
  active: Game;
  onChange: (library: GameLibrary) => void;
};

export function GameManager({ library, active, onChange }: GameManagerProps) {
  const [selectedId, setSelectedId] = useState('');
  const [transferText, setTransferText] = useState('');
  const [error, setError] = useState('');
  const { games } = library;

  function chooseName(message: string, suggested: string, reservedName?: string): string | null {
    const name = window.prompt(message, suggested)?.trim();
    if (name === undefined) return null;
    if (name === '') {
      setError('Enter a game name.');
      return null;
    }
    const normalized = name.toLowerCase();
    if (reservedName?.toLowerCase() === normalized || games.some((game) => game.name?.toLowerCase() === normalized)) {
      setError('That game name is already in use. Choose a different name.');
      return null;
    }
    return name;
  }

  function switchGame(next: Game, preserveDraft: boolean) {
    let saved = games;
    if (active.name === null) {
      saved = games.filter(({ id }) => id !== active.id);
      if (preserveDraft && JSON.stringify(active.state) !== BLANK_GAME) {
        const name = chooseName('Name the current game before switching.', '', next.name ?? undefined);
        if (name === null) return;
        saved = [...saved, { ...active, name }];
      }
    }
    setSelectedId('');
    setTransferText('');
    onChange({
      activeId: next.id,
      games: saved.some(({ id }) => id === next.id) ? saved : [...saved, next],
    });
  }

  return (
    <details className="game-manager">
      <summary><span>Games</span> <small>{active.name ?? 'Unnamed game'}</small></summary>
      <div className="game-manager__panel">
        <div className="game-manager__actions">
          <button type="button" onClick={() => {
            setError('');
            switchGame(createGame(), true);
          }}>New game</button>
          <button type="button" onClick={() => {
            setError('');
            const name = chooseName('Name the saved game.', '');
            if (name !== null) switchGame(createGame(name, active.state), false);
          }}>Save as…</button>
        </div>
        <div className="game-manager__actions">
          <label>
            Saved games
            <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
              <option value="">Choose a game…</option>
              {games.filter(({ name }) => name !== null).map(({ id, name }) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </label>
          <button type="button" disabled={selectedId === '' || selectedId === active.id} onClick={() => {
            setError('');
            const next = games.find(({ id }) => id === selectedId);
            if (next !== undefined) switchGame(next, true);
          }}>Load game</button>
        </div>
        <label>
          Game export / import text
          <textarea
            rows={4}
            placeholder="Export to copy text, or paste a game export here."
            value={transferText}
            onChange={(event) => setTransferText(event.target.value)}
          />
        </label>
        <div className="game-manager__actions">
          <button type="button" onClick={() => {
            setError('');
            setTransferText(exportGame(active));
          }}>Export game</button>
          <button type="button" disabled={!transferText.trim()} onClick={() => {
            setError('');
            const imported = importGame(transferText);
            if (imported === null) {
              setError('Paste a valid game export.');
              return;
            }
            const name = chooseName('Name the imported game.', imported.name ?? '');
            if (name !== null) switchGame(createGame(name, imported.state), true);
          }}>Import game</button>
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
    </details>
  );
}
