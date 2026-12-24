import { useCallback, useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';

import licenseUrl from '../LICENSE.txt?url&no-inline';
import type { Faction } from './calculations/population';
import { resolveAllPopulationTargets } from './calculations/population-target';
import { calculateAvailableProduction } from './calculations/calculate-production';
import { calculateGrowthPlanning } from './calculations/planning';
import type { BuildingId } from './calculations/building-data';
import { sameDemandSource, type IgnoredDemandSource } from './calculations/demand-policy';
import { aggregateBalances, transferNeeds } from './calculations/island-balance';
import { modifiedBuildings } from './calculations/modifiers';
import { calculateOperatingImpacts, calculateOwnedImpact } from './calculations/operating-impact';
import { CoverageSection } from './components/CoverageSection';
import { GameManager } from './components/GameManager';
import { ModifiersDialog } from './components/ModifiersDialog';
import { GrowthSection } from './components/GrowthSection';
import { IslandsSection } from './components/IslandsSection';
import { PopulationSection } from './components/PopulationSection';
import { ProductionSection } from './components/ProductionSection';
import { ownedProductivity, stepOwnedBuilding, sumIslandHouses, sumIslandPopulations, type AppState } from './island';
import { type CalculatorState, type PlanFactionState } from './model';
import { loadGameLibrary, type GameLibrary } from './game-storage';
import { GameLanguageProvider, GameLanguageSelect, useGameLanguage } from './i18n/GameLanguageContext';
import type { UiStringKey } from './i18n/ui-strings';
import { isSwwFile, parseSwwSave, type SwwSyncSummary } from './savegame/import-sww';
import { applySwwToLibrary } from './savegame/sync-library';
import {
  fileVersionKey,
  findLatestSwwFile,
  pickSavegamesFolder,
  type DirectoryHandleLike,
} from './savegame/folder-watcher';

function AutosaveToast() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds((elapsed) => elapsed + 1), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  return <span className="autosave-toast">
    Autosaved in this browser only
    <small aria-hidden="true">{seconds === 0 ? 'just now' : `${seconds} sec ago`}</small>
  </span>;
}

export function App() {
  return (
    <GameLanguageProvider>
      <AppContent />
    </GameLanguageProvider>
  );
}

function AppContent() {
  const { t } = useGameLanguage();
  const [initial] = useState(loadGameLibrary);
  const [library, setLibrary] = useState(initial.library);
  const currentLibrary = useRef(library);
  const [saved, setSaved] = useState(initial.save !== null);
  const [saveNotice, setSaveNotice] = useState(0);
  const [workspace, setWorkspace] = useState<'islands' | 'production' | 'growth'>('islands');
  const [modifiersOpen, setModifiersOpen] = useState(false);
  const [lastSwwSync, setLastSwwSync] = useState<{
    summary: SwwSyncSummary;
    previousLibrary: GameLibrary;
  } | null>(null);
  const [swwError, setSwwError] = useState('');
  const [watchingDir, setWatchingDir] = useState<DirectoryHandleLike | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const lastWatchedKey = useRef<string | null>(null);
  const dragDepth = useRef(0);
  const active = library.games.find(({ id }) => id === library.activeId)!;
  const state = active.state;
  const islands = state.arrc ? state.islands.map((island) => ({ ...island, arrc: true })) : state.islands;

  useEffect(() => {
    if (saveNotice === 0) return;
    const timer = window.setTimeout(() => setSaveNotice(0), 3_000);
    return () => window.clearTimeout(timer);
  }, [saveNotice]);

  const changeLibrary = useCallback((next: GameLibrary, source: 'manual' | 'autosave' = 'manual') => {
    const persisted = initial.save?.(next) ?? null;
    currentLibrary.current = persisted ?? next;
    setLibrary(currentLibrary.current);
    setSaved(persisted !== null);
    if (source === 'autosave' && persisted !== null) {
      console.info('[Anno 2070] Autosave succeeded.');
      setSaveNotice((count) => count + 1);
    } else {
      setSaveNotice(0);
      if (source === 'autosave') console.warn('[Anno 2070] Autosave failed.');
    }
  }, [initial]);

  const importSwwFile = useCallback(async (file: File) => {
    setSwwError('');
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const parsed = parseSwwSave(bytes, file.name);
      const previousLibrary = currentLibrary.current;
      const { library: nextLibrary, summary } = applySwwToLibrary(previousLibrary, parsed);
      changeLibrary(nextLibrary, 'manual');
      setLastSwwSync({ summary, previousLibrary });
    } catch (error) {
      setSwwError(error instanceof Error ? error.message : 'Could not import that .sww savegame.');
    }
  }, [changeLibrary]);

  const startFolderWatch = useCallback(async () => {
    setSwwError('');
    try {
      const dir = await pickSavegamesFolder();
      if (!dir) return;
      lastWatchedKey.current = null;
      setWatchingDir(dir);
    } catch (error) {
      setSwwError(error instanceof Error ? error.message : 'Could not open that savegames folder.');
    }
  }, []);

  const stopFolderWatch = useCallback(() => {
    lastWatchedKey.current = null;
    setWatchingDir(null);
  }, []);

  useEffect(() => {
    if (!watchingDir) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const latest = await findLatestSwwFile(watchingDir);
        if (cancelled || !latest) return;
        const key = fileVersionKey(latest);
        if (lastWatchedKey.current === key) return;
        lastWatchedKey.current = key;
        await importSwwFile(latest);
      } catch (error) {
        if (!cancelled) {
          setSwwError(error instanceof Error ? error.message : 'Stopped watching savegames folder.');
          setWatchingDir(null);
        }
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 3_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [watchingDir, importSwwFile]);

  const hasFileTransfer = (event: DragEvent<HTMLElement>) =>
    Boolean(event.dataTransfer?.types && Array.from(event.dataTransfer.types).includes('Files'));

  const onDragEnter = (event: DragEvent<HTMLElement>) => {
    if (!hasFileTransfer(event)) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragActive(true);
  };
  const onDragOver = (event: DragEvent<HTMLElement>) => {
    if (!hasFileTransfer(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };
  const onDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!hasFileTransfer(event)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragActive(false);
  };
  const onDrop = (event: DragEvent<HTMLElement>) => {
    dragDepth.current = 0;
    setDragActive(false);
    const files = event.dataTransfer?.files ? Array.from(event.dataTransfer.files) : [];
    if (files.length === 0) return;
    event.preventDefault();
    const sww = files.find(isSwwFile);
    if (!sww) {
      setSwwError('Drop an Anno 2070 .sww savegame file to import it.');
      return;
    }
    void importSwwFile(sww);
  };

  const update = (updater: (current: AppState) => AppState) => {
    const current = currentLibrary.current;
    changeLibrary({
      ...current,
      games: current.games.map((game) => game.id === current.activeId
        ? { ...game, state: updater(game.state) }
        : game),
    }, 'autosave');
  };
  const updatePlan = (updater: (current: CalculatorState) => CalculatorState) =>
    update((current) => ({ ...current, plan: updater(current.plan) }));

  const islandHouses = sumIslandHouses(islands);
  const islandPopulations = sumIslandPopulations(islands);
  const targets = resolveAllPopulationTargets(state.plan.factions, islandHouses, islandPopulations);
  const planning = calculateGrowthPlanning(state.plan, islands);
  // Production runs at what the owned buildings run at; it is not edited there.
  const arrc = state.arrc ?? false;
  const productivity = ownedProductivity(islands, arrc);
  const production = calculateAvailableProduction({
    arrc,
    population: islandPopulations,
    productivity,
    recycling: state.plan.recycling,
    wholeBuildings: state.plan.wholeBuildings,
    ignoredDemands: state.plan.ignoredDemands,
  });
  const targetProduction = calculateAvailableProduction({
    arrc,
    population: {
      eco: targets.eco?.effectivePopulations ?? null,
      tycoon: targets.tycoon?.effectivePopulations ?? null,
      tech: targets.tech?.effectivePopulations ?? null,
    },
    productivity,
    recycling: state.plan.recycling,
    wholeBuildings: state.plan.wholeBuildings,
    ignoredDemands: state.plan.ignoredDemands,
  });
  const fractionalProduction = calculateAvailableProduction({
    arrc,
    population: islandPopulations,
    productivity,
    recycling: state.plan.recycling,
    wholeBuildings: false,
    ignoredDemands: state.plan.ignoredDemands,
  });
  const operatingImpacts = calculateOperatingImpacts(fractionalProduction, arrc);
  const empireBalances = aggregateBalances(islands, state.plan.ignoredDemands);
  const needs = transferNeeds(islands, state.plan.ignoredDemands);
  const ownedImpact = calculateOwnedImpact(islands, state.plan.modifiers);
  const globalModifierCount = modifiedBuildings(state.plan.modifiers).length;

  const updateFaction = (faction: Faction, next: PlanFactionState) => {
    updatePlan((current) => ({
      ...current,
      factions: {
        ...current.factions,
        [faction]: next,
      },
    }));
  };
  const updateBonus = (faction: Faction, bonus: 'livingSpace' | 'senate', checked: boolean) => update((current) => ({
    ...current,
    plan: { ...current.plan, factions: { ...current.plan.factions, [faction]: { ...current.plan.factions[faction], [bonus]: checked } } },
    islands: current.islands.map((island) => ({ ...island, factions: { ...island.factions, [faction]: { ...island.factions[faction], [bonus]: checked } } })),
  }));
  const applyBuilding = (islandId: string, buildingId: BuildingId) => update((current) => ({
    ...current,
    islands: current.islands.map((island) => island.id === islandId
      ? stepOwnedBuilding(island, buildingId, 1)
      : island),
  }));
  const ignoreDemand = (source: IgnoredDemandSource) => updatePlan((current) => (
    current.ignoredDemands.some((entry) => sameDemandSource(entry, source))
      ? current
      : { ...current, ignoredDemands: [...current.ignoredDemands, source] }
  ));
  const restoreDemand = (source: IgnoredDemandSource) => updatePlan((current) => ({
    ...current,
    ignoredDemands: current.ignoredDemands.filter((entry) => !sameDemandSource(entry, source)),
  }));
  const restoreAllDemands = () => updatePlan((current) => ({ ...current, ignoredDemands: [] }));
  const manageIgnoredDemands = () => {
    setWorkspace('growth');
    window.setTimeout(() => document.querySelector<HTMLElement>('#ignored-demands > summary')?.focus(), 0);
  };

  const workspaces = ['islands', 'production', 'growth'] as const;
  const onWorkspaceKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    current: typeof workspaces[number],
  ) => {
    const index = workspaces.indexOf(current);
    const nextIndex = event.key === 'Home' ? 0
      : event.key === 'End' ? workspaces.length - 1
        : event.key === 'ArrowRight' ? (index + 1) % workspaces.length
          : event.key === 'ArrowLeft' ? (index - 1 + workspaces.length) % workspaces.length
            : null;
    if (nextIndex === null) return;
    event.preventDefault();
    const next = workspaces[nextIndex];
    setWorkspace(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  const workspaceLabelKey: Record<typeof workspaces[number], UiStringKey> = {
    islands: 'tabIslands',
    production: 'tabProduction',
    growth: 'tabGrowth',
  };

  return (
    <main
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {dragActive && (
        <div className="sww-drop-overlay" aria-hidden="true">
          <div>
            <strong>Drop Anno 2070 .sww savegame to import</strong>
            <p>Islands, houses, buildings, and productivity update locally in your browser.</p>
          </div>
        </div>
      )}
      <header>
        <div>
          <h1>Anno 2070 Deep Ocean{state.arrc && ' · ARRC 2.11'}</h1>
          <p>{t('appSubtitle')}</p>
        </div>
        <div className="app-header__actions">
          <GameLanguageSelect className="app-header__language" />
          <a className="app-header__guide" href="/guide.html" target="_blank" rel="noopener">{t('guide')}</a>
          <button
            type="button"
            className={`app-header__modifiers${globalModifierCount > 0 ? ' app-header__modifiers--set' : ''}`}
            title="Item and boon modifiers that apply on every island"
            onClick={() => setModifiersOpen(true)}
          >{t('modifiers')}{globalModifierCount > 0 && <span className="app-header__modifiers-count">{globalModifierCount}</span>}</button>
          <GameManager
            library={library}
            active={active}
            onChange={changeLibrary}
            onImportSww={(file) => void importSwwFile(file)}
            watchingFolderName={watchingDir?.name ?? null}
            onStartFolderWatch={() => void startFolderWatch()}
            onStopFolderWatch={stopFolderWatch}
          />
        </div>
      </header>
      {(lastSwwSync || watchingDir || swwError) && (
        <div className="sww-sync-bar" role="status" data-testid="sww-sync-bar">
          {lastSwwSync && (
            <div className="sww-sync-bar__item">
              <span>
                Synced <strong>{lastSwwSync.summary.filename}</strong> into <strong>{lastSwwSync.summary.gameName}</strong>
                {' · '}
                {lastSwwSync.summary.createdGame
                  ? `${lastSwwSync.summary.islandsAdded} ${lastSwwSync.summary.islandsAdded === 1 ? 'island' : 'islands'} imported`
                  : `${lastSwwSync.summary.islandsUpdated} updated${lastSwwSync.summary.islandsAdded > 0 ? `, ${lastSwwSync.summary.islandsAdded} added` : ''}`}
                {` · ${lastSwwSync.summary.totalResidents.toLocaleString('en-US')} residents`}
              </span>
              <div className="sww-sync-bar__actions">
                <button
                  type="button"
                  onClick={() => {
                    changeLibrary(lastSwwSync.previousLibrary, 'manual');
                    setLastSwwSync(null);
                  }}
                >{t('undoSync')}</button>
                <button type="button" aria-label="Dismiss sync notice" onClick={() => setLastSwwSync(null)}>×</button>
              </div>
            </div>
          )}
          {watchingDir && (
            <div className="sww-sync-bar__item">
              <span>Watching savegames folder <strong>{watchingDir.name}</strong> (checks every 3 s)</span>
              <button type="button" onClick={stopFolderWatch}>{t('stopWatching')}</button>
            </div>
          )}
          {swwError && <p className="sww-sync-bar__error" role="alert">{swwError}</p>}
        </div>
      )}
      {modifiersOpen && <ModifiersDialog
        arrc={state.arrc}
        title="Global modifiers · every island"
        idPrefix="global-"
        modifiers={state.plan.modifiers}
        onChange={(modifiers) => updatePlan((current) => ({ ...current, modifiers }))}
        onClose={() => setModifiersOpen(false)}
      />}
      {!saved && <p role="status">Changes could not be saved in this browser. Export your work before leaving this page.</p>}
      <div role="status">
        {saveNotice > 0 && <AutosaveToast key={saveNotice} />}
      </div>

      <PopulationSection
        actualHouses={islandHouses}
        actualPopulations={islandPopulations}
        targets={targets}
        factionStates={state.plan.factions}
        ignoredDemands={state.plan.ignoredDemands}
        islands={islands}
        military={state.military}
        onBonusChange={updateBonus}
        onManageIgnoredDemands={manageIgnoredDemands}
      />
      <nav className="workspace-tabs" role="tablist" aria-label="Calculator workspace">
        {workspaces.map((item) => (
          <button
            key={item}
            id={`tab-${item}`}
            type="button"
            role="tab"
            aria-selected={workspace === item}
            aria-controls={`workspace-${item}`}
            tabIndex={workspace === item ? 0 : -1}
            onClick={() => setWorkspace(item)}
            onKeyDown={(event) => onWorkspaceKeyDown(event, item)}
          >{t(workspaceLabelKey[item])}</button>
        ))}
      </nav>

      {/* One shared instance on top of Islands and Production keeps its tab state. */}
      <div className="workspace-coverage" hidden={workspace === 'growth'}>
        <CoverageSection
          islands={islands}
          planning={planning}
          ignoredDemands={state.plan.ignoredDemands}
          onIgnoreDemand={ignoreDemand}
          onApplyBuilding={applyBuilding}
        />
      </div>
      <div id="workspace-islands" className="workspace-panel" role="tabpanel" aria-labelledby="tab-islands" hidden={workspace !== 'islands'}>
        <IslandsSection
          key={active.id}
            islands={islands}
            ignoredDemands={state.plan.ignoredDemands}
            globalModifiers={state.plan.modifiers}
            onIslandsChange={(updater) => update((current) => ({
              ...current,
              // New or edited islands inherit the global per-faction bonuses.
              islands: updater(current.islands).map((island) => ({
                ...island,
                factions: {
                  eco: { ...island.factions.eco, livingSpace: current.plan.factions.eco.livingSpace, senate: current.plan.factions.eco.senate },
                  tycoon: { ...island.factions.tycoon, livingSpace: current.plan.factions.tycoon.livingSpace, senate: current.plan.factions.tycoon.senate },
                  tech: { ...island.factions.tech, livingSpace: current.plan.factions.tech.livingSpace, senate: current.plan.factions.tech.senate },
                },
              })),
            }))}
        />
      </div>
      <div id="workspace-production" className="workspace-panel" role="tabpanel" aria-labelledby="tab-production" hidden={workspace !== 'production'}>
        <ProductionSection
              arrc={arrc}
              state={state.plan}
              results={production}
              targetResults={targetProduction}
              operatingImpacts={operatingImpacts}
              islands={islands}
              empireBalances={empireBalances}
              needs={needs}
              ownedImpact={ownedImpact}
              productivity={productivity}
              onRecyclingChange={(recycling) => updatePlan((current) => ({ ...current, recycling }))}
              onWholeBuildingsChange={(wholeBuildings) => updatePlan((current) => ({ ...current, wholeBuildings }))}
        />
      </div>
      <div id="workspace-growth" className="workspace-panel" role="tabpanel" aria-labelledby="tab-growth" hidden={workspace !== 'growth'}>
        <GrowthSection state={state.plan} targets={targets} planning={planning} islands={islands} actualPopulations={islandPopulations} onFactionChange={updateFaction} onApplyBuilding={applyBuilding} onIgnoreDemand={ignoreDemand} onRestoreDemand={restoreDemand} onRestoreAllDemands={restoreAllDemands} />
      </div>

      <aside className="calculator-section page-notes" aria-label="Calculator guidance">
        <details open>
          <summary>How to use it</summary>
          <ul>
            <li>Record residences and owned buildings on Islands; the overview and what is needed update immediately.</li>
            <li>Use Production to inspect current supply chains, productivity, what is made, bottlenecks, and transfers.</li>
            <li>Use Growth to set residence or population targets, then apply its cumulative full-supply building steps to eligible islands.</li>
            <li>Everything is saved only in this browser on this device, never on a server. Use Games → Export game for backups or to switch browsers.</li>
          </ul>
        </details>
        <section>
          <h2>Copper tip</h2>
          <div className="copper-tip">
            <figure><img src="/assets/Copper_Qoor.png" alt="" /><figcaption>1 Copper mine</figcaption></figure>
            <strong>=</strong>
            <figure><img src="/assets/copper_converter_Qoor.png" alt="" /><figcaption>1 Copper converter</figcaption></figure>
          </div>
        </section>
      </aside>

      <footer>
        <div>
          Fan project by Felix Karg, built on the original{' '}
          <a href="http://anno2070.atspace.eu/">Anno 2070 Deep Ocean Supply &amp; Demand Calculator</a>{' '}
          (<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>).
          Game artwork belongs to Ubisoft and the respective rights holders.
        </div>
        <div>
          <a href={licenseUrl}>MIT license and exclusions</a>
          {' · '}Copyright concerns{' '}<a href="mailto:f.karg10@gmail.com">f.karg10@gmail.com</a>
        </div>
      </footer>
    </main>
  );
}
