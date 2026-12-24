import { useEffect, useState } from 'react';

import { createGame, exportGame, importGame, type Game, type GameLibrary } from '../game-storage';
import { createInitialAppState, type AppState, type IslandState } from '../island';
import { ARRC_BUILDINGS, BUILDINGS, isArrcBuilding } from '../calculations/building-data';
import { modifiedBuildings } from '../calculations/modifiers';
import { supportsFolderWatch } from '../savegame/folder-watcher';
import { useGameLanguage } from '../i18n/GameLanguageContext';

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

function underwaterSteps({ underwater, factions, name }: IslandState): string[] {
  if (!underwater) return [];
  const steps = [];
  if (factions.tech.houses?.value !== 0) steps.push(`Clear underwater Tech residences on ${name}.`);
  if (factions.tech.overrides.some((entry) => entry !== null)) steps.push(`Clear Tech population overrides on ${name}.`);
  return steps;
}

function arrcBlockers(state: AppState): string[] {
  const steps: string[] = [];
  for (const id of modifiedBuildings(state.plan.modifiers).filter(isArrcBuilding)) {
    steps.push(`Remove global modifiers for ${BUILDINGS[id].label}.`);
  }
  for (const island of state.islands) {
    steps.push(...underwaterSteps(island));
    if (island.bought.includes('sawmill')) steps.push(`Stop buying wood on ${island.name}.`);
    for (const id of modifiedBuildings(island.modifiers).filter(isArrcBuilding)) {
      steps.push(`Remove modifiers for ${BUILDINGS[id].label} on ${island.name}.`);
    }
    for (const [id, building] of Object.entries(ARRC_BUILDINGS)) {
      const owned = island.owned[id] && island.owned[id].value !== 0;
      if (island.productivity[id] && island.productivity[id].value !== 100) {
        steps.push(`Reset ${building.label} to 100% on ${island.name}.` + (owned ? '' : ' Add it back temporarily if needed.'));
      }
      if (owned) steps.push(`Remove ${building.label} on ${island.name}.`);
    }
  }
  return steps;
}

type GameManagerProps = {
  library: GameLibrary;
  active: Game;
  onChange: (library: GameLibrary) => void;
  onImportSww?: (file: File) => void;
  watchingFolderName?: string | null;
  onStartFolderWatch?: () => void;
  onStopFolderWatch?: () => void;
};

export function GameManager({
  library,
  active,
  onChange,
  onImportSww,
  watchingFolderName = null,
  onStartFolderWatch,
  onStopFolderWatch,
}: GameManagerProps) {
  const { t } = useGameLanguage();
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
  const arrc = active.state.arrc;
  const blockers = arrc ? arrcBlockers(active.state) : [];
  const blocked = blockers.length > 0;

  function changeArrc() {
    if (blocked) return;
    const action = arrc ? 'Disable' : 'Enable';
    const message = `${action} ARRC 2.11 for “${active.name ?? 'Unnamed game'}”?\n`
      + 'This changes available producers, power and ecobalance for this game only.'
      + (active.state.islands.some((island) => underwaterSteps(island).length > 0) ? '\nSaved underwater Tech residences will count toward population and needs.' : '');
    if (!window.confirm(message)) return;
    setError('');
    setTransferText('');
    // A removed building can leave a zero count and default productivity behind.
    const state: AppState = arrc ? {
      plan: active.state.plan,
      islands: active.state.islands.map((island) => ({
        ...island,
        owned: Object.fromEntries(Object.entries(island.owned).filter(([id]) => !isArrcBuilding(id))),
        productivity: Object.fromEntries(Object.entries(island.productivity).filter(([id]) => !isArrcBuilding(id))),
      })),
    } : { ...active.state, arrc: true };
    onChange({
      ...library,
      games: games.map((game) => game.id === active.id
        ? { ...game, state }
        : game),
    });
  }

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

  const importText = (text: string, invalidMessage: string) => {
    setError('');
    const imported = importGame(text);
    if (imported === null) {
      setError(invalidMessage);
      return;
    }
    const name = chooseName('Name the imported game.', imported.name ?? '');
    if (name !== null && window.confirm(`Import as “${name}” and switch to the new game?\nARRC 2.11 ${imported.state.arrc ? 'enabled' : 'disabled'}.`)) {
      switchGame(createGame(name, imported.state), true);
    }
  };

  return (
    <details className="game-manager">
      <summary>
        <span>{t('games')}</span>{' '}
        <small>{active.name ?? t('unnamedGame')}{watchingFolderName ? ` · ${t('watchingBadge')}` : ''}</small>
      </summary>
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
          }}>{t('newGame')}</button>
          <button type="button" onClick={() => {
            setError('');
            const name = chooseName('Name the saved game.', '');
            if (name !== null && window.confirm(`Save the current game as “${name}” and switch to that copy?`)) {
              switchGame(createGame(name, active.state), false);
            }
          }}>
            <img src="/assets/ui/save-profile.png" alt="" width="18" height="18" />
            {t('saveAs')}
          </button>
        </div>
        <div className="game-manager__actions">
          <label>
            {t('savedGames')}
            <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
              <option value="">{t('chooseAGame')}</option>
              {games.filter(({ name }) => name !== null).map(({ id, name, state }) => (
                <option key={id} value={id}>{name}{state.arrc && ' · ARRC 2.11'}</option>
              ))}
            </select>
          </label>
          <button type="button" disabled={selected === undefined || selected.id === active.id} onClick={() => {
            setError('');
            if (selected === undefined) return;
            const timestamp = selected.lastSavedAt === null ? 'Last saved: unknown.'
              : `Last saved: ${SAVE_TIME.format(selected.lastSavedAt)} (${formatSaveAge(selected.lastSavedAt, Date.now())}).`;
            if (window.confirm(`Load “${selected.name}”?\n${timestamp}\nThis switches the active game. ARRC 2.11 ${selected.state.arrc ? 'enabled' : 'disabled'}.`)) {
              switchGame(selected, true);
            }
          }}>{t('loadGame')}</button>
        </div>
        {selected && <LastSaved game={selected} label="Selected game last saved" now={now} />}
        {onImportSww && <div className="game-manager__storage game-manager__sww">
          <div className="game-manager__sww-block">
            <strong>Anno 2070 save (.sww)</strong>
            <p>Import a save file or drag &amp; drop one onto the page; your plan is kept on re-import.</p>
            <div className="game-manager__actions">
              <label className="game-manager__file">
                <span>{t('importSww')}</span>
                <input
                  type="file"
                  accept=".sww"
                  aria-label="Import an Anno 2070 .sww savegame"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) onImportSww(file);
                  }}
                />
              </label>
            </div>
          </div>
          <div className="game-manager__sww-block game-manager__sww-watch">
            <strong>Auto-update from folder</strong>
            {watchingFolderName ? (
              <>
                <p>Checking <strong>{watchingFolderName}</strong> every 3 s for newer <code>.sww</code> saves.</p>
                <div className="game-manager__actions">
                  <button type="button" onClick={onStopFolderWatch}>{t('stopWatching')}</button>
                </div>
              </>
            ) : supportsFolderWatch() && onStartFolderWatch ? (
              <>
                <p>Pick your Anno 2070 <code>savegames</code> folder once to re-import automatically on quicksave or autosave.</p>
                <div className="game-manager__actions">
                  <button type="button" onClick={onStartFolderWatch}>{t('watchFolder')}</button>
                </div>
              </>
            ) : (
              <p className="game-manager__hint">
                Automatic game-state updates from your savegames folder are available in Chromium browsers (Chrome, Edge, Brave).
              </p>
            )}
          </div>
        </div>}
        <div className="game-manager__storage game-manager__arrc">
          <div className="game-manager__arrc-row">
            <strong>ARRC 2.11 · {arrc ? 'Enabled' : 'Disabled'}</strong>
            <button type="button" disabled={blocked} onClick={changeArrc}
              aria-describedby={blocked ? 'arrc-blockers' : undefined}>
              {arrc ? 'Disable ARRC…' : 'Enable ARRC…'}
            </button>
          </div>
          <p>Adds 20 producers and underwater Tech residences. Changes power and ecobalance buildings.</p>
          {blocked && <details key={active.id} id="arrc-blockers" className="game-manager__blockers"
            open={blockers.length <= 3}>
            <summary><strong>{blockers.length > 3
              ? `${blockers.length} steps before you can disable ARRC`
              : 'Before you can disable ARRC'}</strong></summary>
            <ul>{blockers.map((step, index) => <li key={index}>{step}</li>)}</ul>
          </details>}
        </div>
        <label>
          Game export / import text
          <textarea
            rows={2}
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
            {t('exportGame')}
          </button>
          <button type="button" disabled={!transferText.trim()} onClick={() => importText(transferText, 'Paste a valid game export.')}>
            <img src="/assets/ui/import-game.png" alt="" width="18" height="18" />
            {t('importGame')}
          </button>
          <button type="button" onClick={() => {
            setError('');
            // The export text is JSON; a file is the same text, saved by the browser.
            const url = URL.createObjectURL(new Blob([exportGame(active)], { type: 'application/json' }));
            const link = document.createElement('a');
            link.href = url;
            link.download = `${(active.name ?? 'anno2070-game').replace(/[\\/:*?"<>|]+/g, '-')}.anno2070.json`;
            link.click();
            URL.revokeObjectURL(url);
          }}>{t('downloadFile')}</button>
          <label className="game-manager__file">
            <span>{t('openFile')}</span>
            <input
              type="file"
              accept=".json,application/json"
              aria-label="Open a game file"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void file.text().then((text) => importText(text, 'That file is not a game export.'));
              }}
            />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
    </details>
  );
}
