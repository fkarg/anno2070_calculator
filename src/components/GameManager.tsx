import { useEffect, useState } from 'react';

import { createGame, exportGame, importGame, type Game, type GameLibrary } from '../game-storage';
import { createInitialAppState } from '../island';

const BLANK_GAME = JSON.stringify(createInitialAppState());
const SAVE_TIME = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'long' });
const SAVE_AGE = new Intl.RelativeTimeFormat(undefined, { numeric: 'always' });

function formatSaveAge(savedAt: number, now: number): string {
  const seconds = Math.max(0, Math.floor((now - savedAt) / 1_000));
  if (seconds < 60) return SAVE_AGE.format(-seconds, 'second');
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return SAVE_AGE.format(-minutes, 'minute');
  if (minutes < 1_440) return SAVE_AGE.format(-Math.floor(minutes / 60), 'hour');
  return SAVE_AGE.format(-Math.floor(minutes / 1_440), 'day');
}

function LastSaved({ game, label, now }: { game: Game; label: string; now: number }) {
  return <p className="game-manager__last-saved">
    {label} {game.lastSavedAt === null
      ? <span>Unknown</span>
      : <time dateTime={new Date(game.lastSavedAt).toISOString()}>
        {SAVE_TIME.format(game.lastSavedAt)}
        <small>{formatSaveAge(game.lastSavedAt, now)}</small>
      </time>}
  </p>;
}

type GameManagerProps = {
  library: GameLibrary;
  active: Game;
  onChange: (library: GameLibrary) => void;
};

export function GameManager({ library, active, onChange }: GameManagerProps) {
  const [selectedId, setSelectedId] = useState('');
  const [transferText, setTransferText] = useState('');
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);
  const { games } = library;
  const selected = games.find(({ id }) => id === selectedId);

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
        <p className="game-manager__storage">
          Games are saved only in this browser on this device, never on a server.
          Export a game to back it up or to open it in another browser.
        </p>
        <LastSaved game={active} label="Active game last saved" now={now} />
        <div className="game-manager__actions">
          <button type="button" onClick={() => {
            setError('');
            switchGame(createGame(), true);
          }}>New game</button>
          <button type="button" onClick={() => {
            setError('');
            const name = chooseName('Name the saved game.', '');
            if (name !== null && window.confirm(`Save the current game as “${name}” and switch to that copy?`)) {
              switchGame(createGame(name, active.state), false);
            }
          }}>
            <img src="/assets/ui/save-profile.png" alt="" width="18" height="18" />
            Save as…
          </button>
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
          <button type="button" disabled={selected === undefined || selected.id === active.id} onClick={() => {
            setError('');
            if (selected === undefined) return;
            const timestamp = selected.lastSavedAt === null ? 'Last saved: unknown.'
              : `Last saved: ${SAVE_TIME.format(selected.lastSavedAt)} (${formatSaveAge(selected.lastSavedAt, Date.now())}).`;
            if (window.confirm(`Load “${selected.name}”?\n${timestamp}\nThis switches the active game.`)) {
              switchGame(selected, true);
            }
          }}>Load game</button>
        </div>
        {selected && <LastSaved game={selected} label="Selected game last saved" now={now} />}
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
          }}>
            <img src="/assets/ui/export-game.png" alt="" width="18" height="18" />
            Export game
          </button>
          <button type="button" disabled={!transferText.trim()} onClick={() => {
            setError('');
            const imported = importGame(transferText);
            if (imported === null) {
              setError('Paste a valid game export.');
              return;
            }
            const name = chooseName('Name the imported game.', imported.name ?? '');
            if (name !== null && window.confirm(`Import as “${name}” and switch to the new game?`)) {
              switchGame(createGame(name, imported.state), true);
            }
          }}>
            <img src="/assets/ui/import-game.png" alt="" width="18" height="18" />
            Import game
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
    </details>
  );
}
