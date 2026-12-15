import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';

import { estimatedAvailableBuildings } from '../calculations/building-availability';
import {
  BUILDINGS,
  ISLAND_REQUIREMENTS,
  OPEN_FERTILITY_SLOT,
  type BuildingId,
  type OperatingImpact,
} from '../calculations/building-data';
import {
  aggregateBalances,
  BALANCE_EPSILON,
  DISPLAY_EPSILON,
  calculateIslandBalance,
  empireUtilization,
  transferNeeds,
  type GoodBalance,
  type IslandBalances,
  type TransferNeed,
} from '../calculations/island-balance';
import { goodLabel } from '../calculations/good-labels';
import type { IgnoredDemandSource } from '../calculations/demand-policy';
import { CONSUMERS, CONSUMPTION, FUEL_CONSUMPTION, GOODS, STOCKPILE_GOODS, producedGood, type GoodId } from '../calculations/goods';
import { islandOperatingImpact } from '../calculations/operating-impact';
import type { Faction } from '../calculations/population';
import { formatRequirement } from '../calculations/production';
import { PRODUCTION_NODES } from '../calculations/production-data';
import {
  canBuildOn,
  createIsland,
  islandPopulation,
  ownedCount,
  stepOwnedBuilding,
  sumIslandPopulations,
  type IslandFactionState,
  type IslandState,
} from '../island';
import {
  FACTIONS,
  FACTION_CONFIGS,
  parseNonNegativeInteger,
  resolveHouses,
  type EditableNumber,
} from '../model';
import { IslandCardGrid, type IslandDrop } from './IslandCardGrid';
import { IslandChainDetails } from './IslandChainDetails';
import { FertilityPicker } from './FertilityPicker';
import { NumericInput } from './NumericInput';
import { OperatingImpactValues } from './OperatingImpactValues';
import { PopulationFaction } from './PopulationFaction';
import { RevealEditValue } from './RevealEditValue';

type IslandsSectionProps = {
  islands: readonly IslandState[];
  ignoredDemands: readonly IgnoredDemandSource[];
  onIslandsChange: (updater: (current: readonly IslandState[]) => IslandState[]) => void;
};

type IslandChange = (updater: (current: IslandState) => IslandState) => void;

const ALL_BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];

// Chain/tier ordering: buildings group by the population tier their chain
// first unlocks (fisheries before health food before robots), alphabetical
// within a tier — a stable order that never re-sorts while editing counts.
const nodeById = new Map(PRODUCTION_NODES.map((node) => [node.id, node]));
const BUILDING_TIER: ReadonlyMap<BuildingId, number> = (() => {
  const tiers = new Map<BuildingId, number>();
  for (const node of PRODUCTION_NODES) {
    let root = node;
    while (root.calculation.kind === 'material') root = nodeById.get(root.calculation.parentId)!;
    if (root.calculation.kind !== 'primary') continue;
    const tier = root.calculation.satisfaction.findIndex((value) => value > 0);
    const current = tiers.get(node.buildingId);
    if (current === undefined || tier < current) tiers.set(node.buildingId, tier);
  }
  return tiers;
})();

// Supply chains first; power and ecobalance are tracked like civic and
// logistics, as counts below them.
const CATEGORY_ORDER = { production: 0, material: 1, power: 2, eco: 3, civic: 4, logistics: 5 } as const;
const CATEGORY_LABELS = {
  production: 'Production',
  material: 'Materials',
  power: 'Power',
  eco: 'Ecobalance',
  civic: 'City & civic',
  logistics: 'Harbor & logistics',
} as const;

function compareByChainTier(left: BuildingId, right: BuildingId): number {
  const categoryDifference = CATEGORY_ORDER[BUILDINGS[left].category] - CATEGORY_ORDER[BUILDINGS[right].category];
  if (categoryDifference !== 0) return categoryDifference;
  const tierDifference = (BUILDING_TIER.get(left) ?? 9) - (BUILDING_TIER.get(right) ?? 9);
  if (tierDifference !== 0) return tierDifference;
  return BUILDINGS[left].label.localeCompare(BUILDINGS[right].label);
}

function cell(value: number | null | undefined): string {
  if (value === undefined) return '0';
  if (value === null) return '—';
  return formatRequirement(value);
}

function balanceClass(value: number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return value < 0 ? 'balance--shortfall' : 'balance--surplus';
}

// A deficit good suggests a producer actually buildable on this island —
// an underwater island's chip deficit suggests recyclers, not chip factories.
function orderedProducers(goodId: GoodId): BuildingId[] {
  const producers = (GOODS.get(goodId)?.producers ?? []).map((producer) => producer.buildingId);
  return producers.includes(goodId as BuildingId)
    ? [goodId as BuildingId, ...producers.filter((buildingId) => buildingId !== goodId)]
    : producers;
}

type Suggestion = { buildingId: BuildingId; shortfall: number; reason: string };

const isRunning = (island: IslandState, buildingId: BuildingId) => (ownedCount(island, buildingId) ?? 0) > 0;

// A good short somewhere and not covered empire-wide gets its next producer
// on every island already running one — that is where its chain stands. The
// short island itself gets the shortcut too when it already produces the good,
// when nobody does yet, or when the producer needs no inputs (a fishery or a
// mine has no chain to join).
function buildSuggestions(
  island: IslandState,
  islands: readonly IslandState[],
  islandBalances: ReadonlyMap<string, IslandBalances>,
  empire: IslandBalances,
): Suggestion[] {
  const shortGoods = new Set<GoodId>();
  for (const balances of islandBalances.values()) {
    for (const [goodId, balance] of Object.entries(balances) as [GoodId, GoodBalance][]) {
      const empireBalance = empire[goodId]?.balance;
      // Imported goods (empire-covered) need a route, not another building.
      const empireShort = empireBalance === null || empireBalance === undefined || empireBalance < -DISPLAY_EPSILON;
      if (balance.balance !== null && balance.balance < -BALANCE_EPSILON && empireShort) shortGoods.add(goodId);
    }
  }
  return [...shortGoods].flatMap((goodId): Suggestion[] => {
    const producers = orderedProducers(goodId);
    const runningHere = producers.find((candidate) => isRunning(island, candidate));
    const runningAnywhere = islands.some((candidate) => producers.some((buildingId) => isRunning(candidate, buildingId)));
    const localProducer = runningHere ?? producers.find((candidate) => canBuildOn(island, candidate));
    const localBalance = islandBalances.get(island.id)?.[goodId]?.balance;
    if (typeof localBalance === 'number' && localBalance < -BALANCE_EPSILON && localProducer !== undefined
      && (runningHere !== undefined || !runningAnywhere || !CONSUMPTION.has(localProducer))) {
      return [{ buildingId: localProducer, shortfall: -localBalance, reason: `current full demand ${formatRequirement(-localBalance)} short` }];
    }
    if (runningHere === undefined) return [];
    const empireBalance = empire[goodId]?.balance;
    const shortfall = typeof empireBalance === 'number' ? -empireBalance : null;
    return [{
      buildingId: runningHere,
      shortfall: shortfall ?? 0,
      reason: `current full demand ${shortfall === null ? '' : `${formatRequirement(shortfall)} `}short empire-wide`,
    }];
  })
    .sort((left, right) => right.shortfall - left.shortfall)
    .slice(0, 4);
}

function IslandPlaque({ island, index, editing, collapsed, operatingLoad, transfers, reorderControl, onToggleEdit, onToggleCollapse }: {
  island: IslandState;
  index: number;
  editing: boolean;
  collapsed: boolean;
  operatingLoad: OperatingImpact | null;
  transfers: ReadonlyMap<GoodId, TransferNeed>;
  reorderControl: ReactNode;
  onToggleEdit: () => void;
  onToggleCollapse: () => void;
}) {
  const residentFactions = island.settled
    ? FACTIONS.filter((faction) => (island.factions[faction].houses?.value ?? 0) > 0)
    : [];
  const editAction = editing ? 'Finish configuring' : 'Configure';
  const collapseAction = collapsed ? 'Expand' : 'Collapse';
  // Shipments are what surpluses and deficits can actually match: exporters
  // share the total wanted, importers share the total spare, in proportion.
  const trade = [...transfers.values()].flatMap(({ goodId, surpluses, deficits }) => {
    if (STOCKPILE_GOODS.has(goodId) || surpluses.length === 0) return [];
    const spare = surpluses.reduce((total, { amount }) => total + amount, 0);
    const wanted = deficits.reduce((total, { amount }) => total + amount, 0);
    const surplus = surpluses.find(({ islandId }) => islandId === island.id);
    if (surplus) {
      const shipped = surplus.amount * Math.min(1, wanted / spare);
      return [{ goodId, direction: 'Export', amount: shipped, rest: surplus.amount - shipped }];
    }
    const deficit = deficits.find(({ islandId }) => islandId === island.id);
    if (!deficit) return [];
    const received = deficit.amount * Math.min(1, spare / wanted);
    return [{ goodId, direction: 'Import', amount: received, rest: deficit.amount - received }];
  }).sort((left, right) => left.direction.localeCompare(right.direction)
    || goodLabel(left.goodId).localeCompare(goodLabel(right.goodId)));

  return (
    <header className="island-card__plaque">
      {reorderControl}
      <div className="island-card__plaque-name">
        <h3>{island.name}</h3>
        {island.underwater && <span className="island-card__badge">underwater</span>}
        {!island.settled && <span className="island-card__badge island-card__badge--unsettled">unsettled</span>}
      </div>
      <div className="island-card__plaque-fertilities" data-testid={`island-${index}-fertilities`}>
        {(['fertility', 'deposit'] as const).map((kind) => {
          // Catalog order, not click order; only what fits the island type.
          const icons = ISLAND_REQUIREMENTS
            .filter((requirement) => requirement.kind === kind
              && requirement.placement === (island.underwater ? 'underwater' : 'land')
              && island.fertilities.includes(requirement.id))
            .map((requirement) => (
              <img
                key={requirement.id}
                src={`/assets/${requirement.image}`}
                alt={requirement.label}
                title={requirement.label}
                width="22"
                height="22"
              />
            ));
          if (kind === 'fertility') {
            return (
              <span key={kind} className="island-card__plaque-group">
                {icons}
                {island.fertilities.includes(OPEN_FERTILITY_SLOT) && (
                  <img src="/assets/ui/open-fertility.png" alt="Open fertility slot" title="Open fertility slot" width="22" height="22" />
                )}
              </span>
            );
          }
          return icons.length === 0 ? null : (
            <span key={kind} className="island-card__plaque-group island-card__plaque-group--deposits">
              {icons}
            </span>
          );
        })}
      </div>
      {residentFactions.length > 0 && (
        <div className="island-card__plaque-residences">
          {residentFactions.map((faction) => {
            const { label, houseImage } = FACTION_CONFIGS[faction];
            return (
              <img key={faction} src={houseImage} alt={`${label} residences`} title={`${label} residences`} width="22" height="22" />
            );
          })}
        </div>
      )}
      <div className="island-card__plaque-load" data-testid={`island-${index}-operating-load`}>
        {operatingLoad === null
          ? <span>—</span>
          : (
            <OperatingImpactValues
              impact={operatingLoad}
              ecoUnavailable={island.underwater}
              highlightDeficits
            />
          )}
      </div>
      <button
        type="button"
        aria-label={`${editAction} island ${island.name}`}
        title={`${editAction} island`}
        onClick={onToggleEdit}
      >
        <img src={editing ? "/assets/ui/confirm.png" : "/assets/ui/settings.png"} alt="" width="22" height="22" />
      </button>
      <button
        type="button"
        aria-label={`${collapseAction} island ${island.name}`}
        title={`${collapseAction} island`}
        aria-expanded={!collapsed}
        onClick={onToggleCollapse}
      >
        <img src={collapsed ? "/assets/ui/expand.png" : "/assets/ui/collapse.png"} alt="" width="18" height="18" />
      </button>
      {trade.length > 0 && (
        <ul className="island-card__plaque-trade" role="list" aria-label="Island trade balances">
          {trade.map(({ goodId, direction, amount, rest }) => (
            <li key={goodId} className={direction === 'Export' ? 'balance--surplus' : 'balance--import'}>
              <img src={`/assets/${BUILDINGS[goodId].image}`} alt="" width="20" height="20" />
              <span>{direction} {goodLabel(goodId)} <strong>{direction === 'Export' ? '+' : '−'}{cell(amount)}</strong>
                {rest > DISPLAY_EPSILON && (direction === 'Export'
                  ? <small> · {cell(rest)} spare</small>
                  : <small className="balance--shortfall"> · {cell(rest)} short</small>)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}

function FactionSummaryRow({ island, faction, idPrefix, onChange }: {
  island: IslandState;
  faction: Faction;
  idPrefix: string;
  onChange: IslandChange;
}) {
  const config = FACTION_CONFIGS[faction];
  const state = island.factions[faction];
  const houses = resolveHouses(state, 0);
  const population = islandPopulation(island, faction);
  const updateFactionState = (updateState: (current: typeof state) => typeof state) =>
    onChange((current) => ({
      ...current,
      factions: { ...current.factions, [faction]: updateState(current.factions[faction] as typeof state) },
    }));

  return (
    <li className={`island-card__faction-row island-card__faction-row--${faction}`} data-testid={`${idPrefix}summary-${faction}`}>
      <img src={config.houseImage} alt="" width="28" height="28" />
      <NumericInput
        id={`${idPrefix}${faction}-houses`}
        label={`${island.name} ${config.label} houses`}
        raw={houses.raw}
        valid={houses.value !== null}
        onChange={(raw) => updateFactionState((current) => ({
          ...current,
          houses: { raw, value: parseNonNegativeInteger(raw) },
        }))}
      />
      <span className="island-card__faction-populations">
        {config.tierLabels.map((tierLabel, index) => {
          const override = state.overrides[index];
          const manual = override !== null;
          const raw = manual ? override.raw : population?.[index]?.toString() ?? '';
          const valid = manual ? override.value !== null : population !== null;
          return (
            <span
              key={tierLabel}
              className="island-card__tier-mini"
              data-mode={manual ? 'manual' : 'auto'}
            >
              <RevealEditValue
                id={`${idPrefix}${faction}-population-${index}`}
                label={`${island.name} ${config.label} ${tierLabel} population`}
                raw={raw}
                valid={valid}
                manual={manual}
                onChange={(newRaw) => updateFactionState((current) => ({
                  ...current,
                  overrides: current.overrides.map((entry, entryIndex) =>
                    entryIndex === index ? { raw: newRaw, value: parseNonNegativeInteger(newRaw) } : entry),
                }))}
              />
              {manual && (
                <>
                  <span className="island-card__tier-status" aria-hidden="true">manual</span>
                  <button
                    type="button"
                    className="island-card__tier-reset"
                    aria-label={`Use automatic ${island.name} ${config.label} ${tierLabel} population`}
                    onClick={() => updateFactionState((current) => ({
                      ...current,
                      overrides: current.overrides.map((entry, entryIndex) =>
                        entryIndex === index ? null : entry),
                    }))}
                  >
                    ↺
                  </button>
                </>
              )}
            </span>
          );
        })}
      </span>
    </li>
  );
}

function AddBuildingPicker({ islandName, id, buildings, empire, onAdd }: {
  islandName: string;
  id: string;
  buildings: readonly BuildingId[];
  empire: IslandBalances;
  onAdd: (buildingId: BuildingId) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const search = useRef<HTMLInputElement>(null);
  const filter = query.trim().toLowerCase();
  const matches = buildings.filter((buildingId) => BUILDINGS[buildingId].label.toLowerCase().includes(filter));
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  const closeAndFocus = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const pick = (event: MouseEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element)) return;
    const id = event.target.closest('button')?.dataset.buildingId;
    const buildingId = buildings.find((building) => building === id);
    if (buildingId === undefined) return;
    closeAndFocus();
    onAdd(buildingId);
  };

  const navigate = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!open || event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeAndFocus();
      return;
    }

    const { key } = event;
    const fromSearch = event.target === search.current;
    if (key === 'Enter' && fromSearch) {
      event.preventDefault();
      panel.current?.querySelector('button')?.click();
      return;
    }
    if (key !== 'ArrowDown' && key !== 'ArrowUp' && (fromSearch || (key !== 'Home' && key !== 'End'))) return;
    event.preventDefault();
    const options = Array.from(panel.current?.querySelectorAll('button') ?? []);
    const current = options.findIndex((option) => option === event.target);
    if (key === 'Home') options[0]?.focus();
    else if (key === 'End') options.at(-1)?.focus();
    else if (key === 'ArrowDown') options[Math.min(current + 1, options.length - 1)]?.focus();
    else if (current === 0) search.current?.focus();
    else options[current < 0 ? options.length - 1 : current - 1]?.focus();
  };

  return (
    <div
      className="building-picker"
      ref={root}
      onKeyDown={navigate}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        ref={trigger}
        className="building-picker__trigger"
        aria-label={`Add new building type to ${islandName}`}
        aria-expanded={open}
        aria-controls={id}
        aria-disabled={buildings.length === 0}
        onClick={() => {
          if (buildings.length === 0) return;
          setQuery('');
          setOpen(!open);
        }}
      >
        Add new building type…
        <img src="/assets/ui/expand.png" alt="" width="16" height="16" />
      </button>
      <div id={id} ref={panel} className="building-picker__panel" hidden={!open} onClick={pick}>
        {open && (
          <div className="building-picker__search">
            <input
              ref={search}
              type="search"
              aria-label="Filter buildings"
              placeholder="Filter buildings…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                if (panel.current) panel.current.scrollTop = 0;
              }}
              autoFocus
            />
          </div>
        )}
        {open && matches.length === 0 && <p className="building-picker__empty" role="status">No matching buildings.</p>}
        {open && (Object.keys(CATEGORY_ORDER) as (keyof typeof CATEGORY_ORDER)[]).map((category) => {
          const ids = matches.filter((buildingId) => BUILDINGS[buildingId].category === category);
          if (ids.length === 0) return null;
          return (
            <div key={category} role="group" aria-labelledby={`${id}-${category}`}>
              <div id={`${id}-${category}`} className="building-picker__category">{CATEGORY_LABELS[category]}</div>
              {ids.map((buildingId) => {
                const building = BUILDINGS[buildingId];
                const goodId = producedGood(buildingId);
                const balance = goodId === null ? undefined : empire[goodId]?.balance;
                const suffix = balance === undefined ? '' : balance === null ? ' · empire —'
                  : ` · empire ${balance > 0 ? '+' : ''}${formatRequirement(balance)}`;
                return (
                  <button
                    key={buildingId}
                    type="button"
                    className="building-picker__option"
                    data-building-id={buildingId}
                  >
                    <img src={`/assets/${building.image}`} alt="" width="18" height="18" />
                    <span>{building.label}{suffix}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BuildingLedger({
  island,
  islands,
  islandBalances,
  idPrefix,
  balances,
  empire,
  availableBuildings,
  onChange,
}: {
  island: IslandState;
  islands: readonly IslandState[];
  islandBalances: ReadonlyMap<string, IslandBalances>;
  idPrefix: string;
  balances: IslandBalances;
  empire: IslandBalances;
  availableBuildings: ReadonlySet<BuildingId>;
  onChange: IslandChange;
}) {
  const [showAllBuildings, setShowAllBuildings] = useState(false);
  const [expandedChain, setExpandedChain] = useState<BuildingId | null>(null);
  // Only buildings physically on this island; the chips and the add-list are
  // the entry points for everything else. Stable chain/tier order: no jumping.
  const rows = (Object.keys(island.owned) as BuildingId[])
    .filter((buildingId) => {
      const entry = island.owned[buildingId];
      return entry.value === null || entry.value > 0;
    })
    .sort(compareByChainTier);

  const addable = ALL_BUILDING_IDS
    .filter((buildingId) => canBuildOn(island, buildingId))
    .filter((buildingId) => showAllBuildings || availableBuildings.has(buildingId))
    .filter((buildingId) => !rows.includes(buildingId))
    .sort(compareByChainTier);

  const setOwned = (buildingId: BuildingId, entry: EditableNumber) => onChange((current) => ({
    ...current,
    owned: { ...current.owned, [buildingId]: entry },
  }));
  const step = (buildingId: BuildingId, delta: number) => {
    onChange((current) => stepOwnedBuilding(current, buildingId, delta));
  };

  const suggestions = buildSuggestions(island, islands, islandBalances, empire);
  const mixedCategories = new Set(rows.map((buildingId) => BUILDINGS[buildingId].category)).size > 1;

  return (
    <div className="island-card__ledger">
      <div className="island-card__ledger-heading">
        <h4>Owned buildings</h4>
        <AddBuildingPicker
          islandName={island.name}
          id={`${idPrefix}add-building`}
          buildings={addable}
          empire={empire}
          onAdd={(buildingId) => step(buildingId, 1)}
        />
        <button
          type="button"
          aria-pressed={showAllBuildings}
          onClick={() => setShowAllBuildings((current) => !current)}
        >
          Include locked or unverified
        </button>
      </div>
      {addable.length === 0 && (
        <p className="island-card__ledger-empty">No new building types to add. Use + on an existing row or check deposits and build sites in Configure.</p>
      )}

      {suggestions.length > 0 && (
        <div className="island-card__suggestions" data-testid={`${idPrefix}suggestions`}>
          <span>Build next:</span>
          {suggestions.map(({ buildingId, reason }) => (
            <button
              key={buildingId}
              type="button"
              aria-label={`Build one ${BUILDINGS[buildingId].label} on ${island.name}`}
              onClick={() => step(buildingId, 1)}
            >
              <img src={`/assets/${BUILDINGS[buildingId].image}`} alt="" width="20" height="20" />
              <span>+1 {BUILDINGS[buildingId].label}</span>
              <small>{reason}</small>
            </button>
          ))}
        </div>
      )}

      {rows.length === 0 && (
        <p className="island-card__ledger-empty">
          No buildings recorded yet.
        </p>
      )}
      {rows.length > 0 && (
        <div className="island-card__ledger-table">
          <table>
            <thead>
              <tr>
                <th>Building</th>
                <th>Owned here</th>
                <th title="Productivity on this island">Prod %</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((buildingId, index) => {
                const building = BUILDINGS[buildingId];
                const entry = island.owned[buildingId];
                const goodId = producedGood(buildingId);
                const productivity = island.productivity[buildingId];
                const hasChain = CONSUMPTION.has(buildingId) || FUEL_CONSUMPTION[buildingId] !== undefined
                  || (goodId !== null && CONSUMERS.has(goodId));
                const chainOpen = expandedChain === buildingId;
                const chainId = `${idPrefix}chain-${buildingId}`;
                // Category divider rows keep supply-chain buildings visually
                // separate from power/eco/material support once both appear.
                const startsGroup = mixedCategories
                  && (index === 0 || BUILDINGS[rows[index - 1]].category !== building.category);
                return (
                  <Fragment key={buildingId}>
                    {startsGroup && (
                      <tr className="island-card__ledger-group" aria-hidden="true">
                        <th colSpan={3}>{CATEGORY_LABELS[building.category]}</th>
                      </tr>
                    )}
                    <tr data-testid={`${idPrefix}ledger-${buildingId}`}>
                      <th scope="row">
                        <span className="island-card__building-cell" title={building.note}>
                          <img src={`/assets/${building.image}`} alt="" width="22" height="22" />
                          <span>{building.label}{building.note !== undefined && '*'}</span>
                        </span>
                        {hasChain && <button
                          type="button"
                          className="island-chain__toggle"
                          aria-label={`${chainOpen ? 'Hide' : 'Show'} chain for ${building.label}`}
                          aria-expanded={chainOpen}
                          aria-controls={chainOpen ? chainId : undefined}
                          onClick={() => setExpandedChain(chainOpen ? null : buildingId)}
                        >Chain</button>}
                      </th>
                      <td className="island-card__stepper">
                        <button
                          type="button"
                          aria-label={`One less ${building.label} on ${island.name}`}
                          onClick={() => step(buildingId, -1)}
                        >−</button>
                        <NumericInput
                          id={`${idPrefix}owned-${buildingId}`}
                          label={`${island.name} owned ${building.label}`}
                          raw={entry?.raw ?? '0'}
                          valid={entry === undefined || entry.value !== null}
                          onChange={(raw) => setOwned(buildingId, { raw, value: parseNonNegativeInteger(raw) })}
                        />
                        <button
                          type="button"
                          aria-label={`One more ${building.label} on ${island.name}`}
                          onClick={() => step(buildingId, 1)}
                        >+</button>
                      </td>
                      <td className="island-card__prod-cell">
                        {goodId === null && building.scalableOutput === undefined ? '·' : (
                          <NumericInput
                            id={`${idPrefix}productivity-${buildingId}`}
                            label={`${island.name} ${building.label} productivity`}
                            raw={productivity?.raw ?? '100'}
                            valid={productivity === undefined || productivity.value !== null}
                            inputMode="decimal"
                            hideLabel
                            onChange={(raw) => onChange((current) => ({
                              ...current,
                              productivity: {
                                ...current.productivity,
                                [buildingId]: { raw, value: raw.trim() === '' ? null : Number(raw) },
                              },
                            }))}
                          />
                        )}
                      </td>
                    </tr>
                    {chainOpen && <tr className="island-card__ledger-expansion" id={chainId} data-testid={chainId}>
                      <td colSpan={3}>
                        <IslandChainDetails
                          island={island}
                          buildingId={buildingId}
                          balances={balances}
                          empire={empire}
                          availableBuildings={showAllBuildings ? null : availableBuildings}
                          onAdd={(id) => step(id, 1)}
                        />
                      </td>
                    </tr>}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function coverageCell(
  balance: GoodBalance,
  empire: GoodBalance | undefined,
  transfer: TransferNeed | undefined,
  islandId: string,
): { text: string; ratio: number | null; imported: boolean } {
  if (balance.capacity === null || balance.demand === null) return { text: '—', ratio: null, imported: false };
  if (balance.demand === 0) {
    if (balance.capacity <= BALANCE_EPSILON) return { text: '—', ratio: null, imported: false };
    return {
      text: transfer?.surpluses.some((surplus) => surplus.islandId === islandId) ? 'export' : 'available',
      ratio: null,
      imported: false,
    };
  }
  const ratio = balance.capacity / balance.demand;
  if (transfer?.surpluses.length && transfer.deficits.some((deficit) => deficit.islandId === islandId)
    && empire?.capacity != null && empire.demand != null && empire.demand > 0) {
    // A sole importer can use all other islands' surplus. With more than one,
    // the empire ratio describes shared supply without assuming a route.
    const shared = transfer.deficits.length > 1;
    const covered = shared
      ? empire.capacity / empire.demand
      : (balance.capacity + transfer.surpluses.reduce((sum, surplus) => sum + surplus.amount, 0)) / balance.demand;
    const importRatio = Math.min(1, covered);
    const label = shared ? 'empire coverage' : 'covered via imports';
    return { text: `${Math.round(importRatio * 100)}% ${label}`, ratio: importRatio, imported: true };
  }
  return { text: `${Math.round(Math.min(1, ratio) * 100)}%${ratio > 1 ? ' +' : ''}`, ratio, imported: false };
}

function LocalBalanceTable({ balances: islandBalances, idPrefix, islandId, empire, transfers }: {
  balances: IslandBalances;
  idPrefix: string;
  islandId: string;
  empire: IslandBalances;
  transfers: ReadonlyMap<GoodId, TransferNeed>;
}) {
  const balances = (Object.entries(islandBalances) as [GoodId, GoodBalance][])
    // Owned-at-zero entries create all-zero rows; only goods this island
    // actually produces or demands are worth a line.
    .filter(([, balance]) => balance.capacity === null || balance.demand === null
      || Math.abs(balance.capacity) > BALANCE_EPSILON || Math.abs(balance.demand) > BALANCE_EPSILON)
    .sort(([left], [right]) => goodLabel(left).localeCompare(goodLabel(right)));
  if (balances.length === 0) return <p>No production or demand yet.</p>;

  return (
    <table className="island-card__balance-table">
      <thead>
        <tr><th>Good</th><th>Local balance</th><th>Coverage</th></tr>
      </thead>
      <tbody>
        {balances.map(([goodId, balance]) => {
          const stockpile = STOCKPILE_GOODS.has(goodId);
          const coverage = stockpile
            ? { text: 'stockpile', ratio: null, imported: false }
            : coverageCell(balance, empire[goodId], transfers.get(goodId), islandId);
          return (
            <tr key={goodId} data-testid={`${idPrefix}balance-${goodId}`}>
              <th scope="row">
                <span className="island-card__coverage-good">
                  <img src={`/assets/${BUILDINGS[goodId].image}`} alt="" width="20" height="20" />
                  <span>
                    <strong>{goodLabel(goodId)}</strong>
                    <small>
                      <span className="island-card__coverage-capacity">{cell(balance.capacity)}</span> made here
                      {!stockpile && <> · <span className="island-card__coverage-demand">{cell(balance.demand)}</span> needed</>}
                    </small>
                  </span>
                </span>
              </th>
              {/* A deficit fully covered from elsewhere is routine, not an alarm. */}
              <td className={`island-card__coverage-balance ${stockpile ? '' : coverage.imported && coverage.ratio === 1 ? 'balance--import' : balanceClass(balance.balance)}`}>
                {stockpile ? '—' : cell(balance.balance)}
              </td>
              <td className={`island-card__coverage-cell island-card__coverage-result${coverage.imported ? ' island-card__coverage-cell--import' : ''}`}>
                {coverage.ratio !== null && (
                  <span className="coverage-bar" aria-hidden="true">
                    <span
                      className={`coverage-bar__fill${coverage.imported
                        ? ' coverage-bar__fill--import'
                        : coverage.ratio < 1 ? ' coverage-bar__fill--short' : ''}`}
                      style={{ width: `${Math.round(Math.min(1, coverage.ratio) * 100)}%` }}
                    />
                  </span>
                )}
                <span className={coverage.imported
                  ? 'balance--import'
                  : coverage.ratio !== null && coverage.ratio < 1 ? 'balance--shortfall' : 'balance--surplus'}>
                  {coverage.text}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

// Rarely-changed configuration: identity, flags, fertilities, and the full
// population distribution. Everything that changes often lives on the card.
function IslandConfiguration({ island, index, idPrefix, onChange, onRemove }: {
  island: IslandState;
  index: number;
  idPrefix: string;
  onChange: IslandChange;
  onRemove: () => void;
}) {
  const updateFaction = (faction: Faction, update: (current: IslandFactionState) => IslandFactionState) =>
    onChange((current) => ({
      ...current,
      factions: { ...current.factions, [faction]: update(current.factions[faction]) },
    }));

  return (
    <div className="island-card__configuration">
      <div className="island-card__flags">
        <label>
          <span className="visually-hidden">Island name</span>
          <input
            type="text"
            value={island.name}
            aria-label={`Island ${index + 1} name`}
            onChange={(event) => onChange((current) => ({ ...current, name: event.target.value }))}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={island.settled}
            onChange={(event) => onChange((current) => ({ ...current, settled: event.target.checked }))}
          />
          <span>Settled (counts toward actual population and totals)</span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={island.underwater}
            onChange={(event) => onChange((current) => ({ ...current, underwater: event.target.checked }))}
          />
          <span>Underwater island</span>
        </label>
        <button
          type="button"
          aria-label={`Remove island ${island.name}`}
          onClick={() => {
            if (window.confirm(`Remove island ${island.name}?`)) onRemove();
          }}
        >
          Remove island
        </button>
      </div>

      <FertilityPicker
        islandName={island.name}
        underwater={island.underwater}
        fertilities={island.fertilities}
        onToggle={(requirementId) => onChange((current) => ({
          ...current,
          fertilities: current.fertilities.includes(requirementId)
            ? current.fertilities.filter((id) => id !== requirementId)
            : [...current.fertilities, requirementId],
        }))}
      />

      <div className="island-card__factions">
        {FACTIONS.map((faction) => (
          <div key={faction} className="island-card__faction">
            <PopulationFaction
              config={FACTION_CONFIGS[faction]}
              state={island.factions[faction]}
              islandHouses={0}
              idPrefix={`${idPrefix}config-`}
              variant="island"
              onHousesChange={(houses) => updateFaction(faction, (current) => ({ ...current, houses }))}
              onMaxTierChange={(maxTier) => updateFaction(faction, (current) => ({ ...current, maxTier }))}
              onOverrideChange={(tierIndex, value) => updateFaction(faction, (current) => ({
                ...current,
                overrides: current.overrides.map((override, overrideIndex) =>
                  overrideIndex === tierIndex ? value : override),
              }))}
              onOverrideClear={(tierIndex) => updateFaction(faction, (current) => ({
                ...current,
                overrides: current.overrides.map((override, overrideIndex) =>
                  overrideIndex === tierIndex ? null : override),
              }))}
            />
            <label className="island-card__coverage">
              <input
                type="checkbox"
                checked={island.factions[faction].recyclingCoverage}
                onChange={(event) => updateFaction(faction, (current) => ({
                  ...current,
                  recyclingCoverage: event.target.checked,
                }))}
              />
              <span>Recycling coverage (assumes all {FACTION_CONFIGS[faction].label} residences covered)</span>
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}

export function IslandsSection({ islands, ignoredDemands, onIslandsChange }: IslandsSectionProps) {
  const [configuring, setConfiguring] = useState<ReadonlySet<string>>(new Set());
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const moveIsland = (id: string, placement: IslandDrop) => onIslandsChange((current) => {
    const from = current.findIndex((island) => island.id === id);
    if (from === -1) return [...current];
    const moved = [...current];
    const [island] = moved.splice(from, 1);
    const target = moved.findIndex((candidate) => candidate.id === placement.targetId);
    const to = target === -1 ? from : target + (placement.position === 'after' ? 1 : 0);
    moved.splice(to, 0, placement.preferredColumn === undefined
      ? island
      : { ...island, preferredColumn: placement.preferredColumn ?? undefined });
    return moved;
  });
  const empire = aggregateBalances(islands, ignoredDemands);
  const unlockPopulations = sumIslandPopulations(islands);
  const availableBuildings = estimatedAvailableBuildings(unlockPopulations);
  const utilization = empireUtilization(islands, ignoredDemands);
  const islandBalances = new Map(islands.map((island) =>
    [island.id, calculateIslandBalance(island, unlockPopulations, ignoredDemands, utilization)]));
  const transfers = new Map(transferNeeds(islands, ignoredDemands).map((need) => [need.goodId, need]));

  const toggleConfigure = (islandId: string) => {
    const opening = !configuring.has(islandId);
    setConfiguring((current) => {
      const next = new Set(current);
      if (opening) next.add(islandId);
      else next.delete(islandId);
      return next;
    });
    if (opening) setCollapsed((current) => {
      const next = new Set(current);
      next.delete(islandId);
      return next;
    });
  };

  const toggleCollapsed = (islandId: string) => {
    const collapsing = !collapsed.has(islandId);
    setCollapsed((current) => {
      const next = new Set(current);
      if (collapsing) next.add(islandId);
      else next.delete(islandId);
      return next;
    });
    if (collapsing) setConfiguring((current) => {
      const next = new Set(current);
      next.delete(islandId);
      return next;
    });
  };

  return (
    <section className="calculator-section islands-section">
      <div className="calculator-section__heading">
        <div>
          <h2>Islands (actuals)</h2>
        </div>
        <p>Record what you actually own and compare it with current full demand</p>
        <div>
          <button
            type="button"
            onClick={() => onIslandsChange((current) => [...current, createIsland(`Island ${current.length + 1}`)])}
          >
            Add island
          </button>
        </div>
      </div>

      <IslandCardGrid islands={islands} onMove={moveIsland}>
        {islands.map((island, index) => {
          const idPrefix = `island-${index}-`;
          const balances = islandBalances.get(island.id)!;
          // The island's own operating load, settled or not.
          const operatingLoad = islandOperatingImpact(island);
          const onChange: IslandChange = (updater) => onIslandsChange((current) =>
            current.map((candidate) => candidate.id === island.id ? updater(candidate) : candidate));
          const isCollapsed = collapsed.has(island.id);
          const moveFromMenu = (event: MouseEvent<HTMLButtonElement>, placement: IslandDrop) => {
            const handle = event.currentTarget.closest('details')?.querySelector('summary');
            moveIsland(island.id, placement);
            requestAnimationFrame(() => handle?.focus());
          };
          return (
            <section
              key={island.id}
              className={`island-card${configuring.has(island.id) ? ' island-card--configuring' : ''}${isCollapsed ? ' island-card--collapsed' : ''}`}
              data-island-id={island.id}
              data-preferred-column={island.preferredColumn}
              data-testid={`island-${index}`}
            >
              <IslandPlaque
                island={island}
                index={index}
                editing={configuring.has(island.id)}
                collapsed={isCollapsed}
                operatingLoad={operatingLoad}
                transfers={transfers}
                reorderControl={<details className="island-card__reorder">
                  <summary draggable data-island-drag-handle aria-label={`Move ${island.name}`} title="Drag to move or click for move options">⠿</summary>
                  <div>
                    <button type="button" disabled={index === 0} onClick={(event) => moveFromMenu(event, {
                      targetId: islands[index - 1].id, position: 'before',
                    })}>Move earlier</button>
                    <button type="button" disabled={index === islands.length - 1} onClick={(event) => moveFromMenu(event, {
                      targetId: islands[index + 1].id, position: 'after',
                    })}>Move later</button>
                    {(['left', 'right', null] as const).map((side) => <button
                      key={side ?? 'automatic'}
                      type="button"
                      aria-pressed={side === (island.preferredColumn ?? null)}
                      onClick={(event) => moveFromMenu(event, {
                        targetId: null, position: 'before', preferredColumn: side,
                      })}
                    >{side === null ? 'Automatic side' : `Prefer ${side}`}</button>)}
                  </div>
                </details>}
                onToggleEdit={() => toggleConfigure(island.id)}
                onToggleCollapse={() => toggleCollapsed(island.id)}
              />

              {!isCollapsed && configuring.has(island.id) && (
                <IslandConfiguration
                  island={island}
                  index={index}
                  idPrefix={idPrefix}
                  onChange={onChange}
                  onRemove={() => onIslandsChange((current) =>
                    current.filter((candidate) => candidate.id !== island.id))}
                />
              )}

              {!isCollapsed && (() => {
                // Zero-resident factions are hidden on the card; the Configure
                // panel keeps all three for initial entry.
                const populated = FACTIONS.filter((faction) => {
                  const houses = island.factions[faction].houses;
                  return houses === null || houses.value === null || houses.value > 0;
                });
                return populated.length === 0 ? null : (
                  <div>
                    <p className="island-card__population-note">Automatic population · Estimated at full occupancy</p>
                    <ul className="island-card__faction-rows">
                      {populated.map((faction) => (
                        <FactionSummaryRow
                          key={faction}
                          island={island}
                          faction={faction}
                          idPrefix={idPrefix}
                          onChange={onChange}
                        />
                      ))}
                    </ul>
                  </div>
                );
              })()}

              {!isCollapsed && <div className="island-card__operations">
                <BuildingLedger
                  island={island}
                  islands={islands}
                  islandBalances={islandBalances}
                  idPrefix={idPrefix}
                  balances={balances}
                  empire={empire}
                  availableBuildings={availableBuildings}
                  onChange={onChange}
                />

                <details className="island-card__balances" open>
                  <summary>Local coverage</summary>
                  <LocalBalanceTable
                    balances={balances}
                    idPrefix={idPrefix}
                    islandId={island.id}
                    empire={empire}
                    transfers={transfers}
                  />
                </details>
              </div>}
            </section>
          );
        })}
      </IslandCardGrid>
    </section>
  );
}
