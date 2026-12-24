import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';

import { estimatedAvailableBuildings } from '../calculations/building-availability';
import {
  BUILDINGS,
  isArrcBuilding,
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
  islandShipment,
  islandTrade,
  type GoodBalance,
  type IslandBalances,
  type UnlockPopulations,
  type TransferNeed,
} from '../calculations/island-balance';
import { goodLabel } from '../calculations/good-labels';
import type { IgnoredDemandSource } from '../calculations/demand-policy';
import { CONSUMERS, CONSUMPTION, FUEL_CONSUMPTION, GOODS, producedGood, type GoodId } from '../calculations/goods';
import { modifiedBuildings, type BuildingModifiers } from '../calculations/modifiers';
import { operatingFixes } from '../calculations/operating-fixes';
import { islandOperatingImpact } from '../calculations/operating-impact';
import { ascensionGate } from '../calculations/progression';
import { calculateSupportedPopulation } from '../calculations/supported-population';
import type { Faction } from '../calculations/population';
import { formatRequirement } from '../calculations/production';
import { PRODUCTION_NODES } from '../calculations/production-data';
import {
  canBuildOn,
  canHouse,
  seedsOpenSlot,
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
import { HelpTip } from './HelpTip';
import { IslandChainDetails } from './IslandChainDetails';
import { LocalCoverageTable } from './LocalCoverageTable';
import { FertilityPicker } from './FertilityPicker';
import { ModifiersDialog } from './ModifiersDialog';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import { localizedBuildingLabel, localizedGoodLabel, localizedRequirementLabel, localizedTierLabel, type GameLanguage } from '../i18n/game-terms';
import { uiFormat, type UiTemplateKey } from '../i18n/ui-templates';
import { NumericInput } from './NumericInput';
import { OperatingFixes } from './OperatingFixes';
import { OperatingImpactValues } from './OperatingImpactValues';
import { PopulationFaction } from './PopulationFaction';
import { RevealEditValue } from './RevealEditValue';

type IslandsSectionProps = {
  islands: readonly IslandState[];
  ignoredDemands: readonly IgnoredDemandSource[];
  globalModifiers: BuildingModifiers;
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
const CATEGORY_LABEL_KEYS: Record<keyof typeof CATEGORY_ORDER, UiTemplateKey> = {
  production: 'catProduction',
  material: 'catMaterial',
  power: 'catPower',
  eco: 'catEco',
  civic: 'catCivic',
  logistics: 'catLogistics',
};

function compareByChainTier(left: BuildingId, right: BuildingId): number {
  const categoryDifference = CATEGORY_ORDER[BUILDINGS[left].category] - CATEGORY_ORDER[BUILDINGS[right].category];
  if (categoryDifference !== 0) return categoryDifference;
  const tierDifference = (BUILDING_TIER.get(left) ?? 9) - (BUILDING_TIER.get(right) ?? 9);
  if (tierDifference !== 0) return tierDifference;
  return BUILDINGS[left].label.localeCompare(BUILDINGS[right].label);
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

// A good short somewhere and not covered overall gets its next producer
// on every island already running one — that is where its chain stands. The
// short island itself gets the shortcut too when it already produces the good,
// when nobody does yet, or when the producer needs no inputs (a fishery or a
// mine has no chain to join).
function buildSuggestions(
  island: IslandState,
  islands: readonly IslandState[],
  islandBalances: ReadonlyMap<string, IslandBalances>,
  empire: IslandBalances,
  // null: everything counts as unlocked (Include locked or unverified).
  availableBuildings: ReadonlySet<BuildingId> | null,
  shortWord: string,
  shortOverallWord: string,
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
    const localProducer = runningHere ?? producers.find((candidate) => canBuildOn(island, candidate)
      && (availableBuildings === null || availableBuildings.has(candidate)));
    const localBalance = islandBalances.get(island.id)?.[goodId]?.balance;
    if (typeof localBalance === 'number' && localBalance < -BALANCE_EPSILON && localProducer !== undefined
      && (runningHere !== undefined || !runningAnywhere || !CONSUMPTION.has(localProducer))) {
      return [{ buildingId: localProducer, shortfall: -localBalance, reason: `${formatRequirement(-localBalance)} ${shortWord}` }];
    }
    if (runningHere === undefined) return [];
    const empireBalance = empire[goodId]?.balance;
    const shortfall = typeof empireBalance === 'number' ? -empireBalance : null;
    return [{
      buildingId: runningHere,
      shortfall: shortfall ?? 0,
      reason: `${shortfall === null ? '' : `${formatRequirement(shortfall)} `}${shortOverallWord}`,
    }];
  })
    .sort((left, right) => right.shortfall - left.shortfall)
    .slice(0, 4);
}

// Building types with modifiers on this island, plus its ecobalance bonus.
function islandModifierCount(island: IslandState): number {
  return modifiedBuildings(island.modifiers).length + (island.ecoBonus.value === 0 ? 0 : 1);
}

function IslandPlaque({ island, index, editing, collapsed, operatingLoad, loadModified, transfers, reorderControl, onToggleEdit, onToggleCollapse, onOpenModifiers }: {
  island: IslandState;
  index: number;
  editing: boolean;
  collapsed: boolean;
  operatingLoad: OperatingImpact | null;
  // Any global or island modifier touches this island's buildings or ecobalance.
  loadModified: boolean;
  onOpenModifiers: () => void;
  transfers: ReadonlyMap<GoodId, TransferNeed>;
  reorderControl: ReactNode;
  onToggleEdit: () => void;
  onToggleCollapse: () => void;
}) {
  const { language, t } = useGameLanguage();
  const residentFactions = island.settled
    ? FACTIONS.filter((faction) => canHouse(island, faction) && (island.factions[faction].houses?.value ?? 0) > 0)
    : [];
  const editAction = editing ? t('finishConfiguring') : t('configure');
  const collapseAction = collapsed ? t('expand') : t('collapse');
  const trade = [...transfers.values()].flatMap((need) => {
    if (need.surpluses.length === 0) return [];
    const shipment = islandShipment(need, island.id);
    return shipment === null ? [] : [{
      goodId: need.goodId,
      direction: shipment.direction === 'export' ? 'Export' : 'Import',
      amount: shipment.shipped,
      rest: shipment.rest,
    }];
  }).sort((left, right) => left.direction.localeCompare(right.direction)
    || goodLabel(left.goodId).localeCompare(goodLabel(right.goodId)));

  return (
    <header className="island-card__plaque">
      {reorderControl}
      <div className="island-card__plaque-name">
        <h3>{island.name}</h3>
        {island.underwater && <span className="island-card__badge">{t('underwater')}</span>}
        {!island.settled && <span className="island-card__badge island-card__badge--unsettled">{t('unsettled')}</span>}
      </div>
      <div className="island-card__plaque-fertilities" data-testid={`island-${index}-fertilities`}>
        {(['fertility', 'deposit'] as const).map((kind) => {
          // Catalog order, not click order; only what fits the island type.
          const icons = ISLAND_REQUIREMENTS
            .filter((requirement) => requirement.kind === kind
              && requirement.placement === (island.underwater ? 'underwater' : 'land')
              && island.fertilities.includes(requirement.id))
            .map((requirement) => {
              const displayLabel = localizedRequirementLabel(requirement.id, language);
              return (
                <img
                  key={requirement.id}
                  src={`/assets/${requirement.image}`}
                  alt={requirement.label}
                  title={displayLabel}
                  width="22"
                  height="22"
                />
              );
            });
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
        {loadModified && <span className="island-card__modified" title="Includes item or boon modifiers" aria-label="Includes modifiers">±</span>}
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
        className="island-card__modifiers-toggle"
        aria-label={`Modifiers for island ${island.name}${islandModifierCount(island) > 0 ? ` (${islandModifierCount(island)} set)` : ''}`}
        title="Item and boon modifiers for this island"
        onClick={onOpenModifiers}
      >
        ±%{islandModifierCount(island) > 0 && <span className="island-card__modifiers-count">{islandModifierCount(island)}</span>}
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
            // Colour and sign carry the direction; the label keeps the word for screen readers.
            <li
              key={goodId}
              className={`island-card__trade island-card__trade--${direction === 'Export' ? 'export' : 'import'}`}
              aria-label={`${direction} ${goodLabel(goodId)} ${formatRequirement(amount)}${rest > DISPLAY_EPSILON
                ? `, ${formatRequirement(rest)} ${direction === 'Export' ? 'spare' : 'short'}` : ''}`}
              title={`${direction} — ${direction === 'Export' ? 'shipped to islands that are short' : 'received from islands with spare'}`}
            >
              <img src={`/assets/${BUILDINGS[goodId].image}`} alt="" width="20" height="20" />
              <span aria-hidden="true">{localizedGoodLabel(goodId, language)} <strong>{direction === 'Export' ? '+' : '−'}{formatRequirement(amount)}</strong>
                {rest > DISPLAY_EPSILON && (direction === 'Export'
                  ? <small> · {formatRequirement(rest)} {t('spare')}</small>
                  : <small className="balance--shortfall"> · {formatRequirement(rest)} {t('short')}</small>)}
              </span>
            </li>
          ))}
          <li className="island-card__trade-help"><HelpTip topic="islandTrade" /></li>
        </ul>
      )}
    </header>
  );
}

type AscensionContext = Readonly<{
  populations: UnlockPopulations;
  // Goods residents need that no island makes yet.
  unbuilt: ReadonlySet<GoodId>;
}>;

// Why the faction cannot ascend on this island yet, or null when it can.
function ascensionBlock(faction: Faction, tier: number, context: AscensionContext, language: GameLanguage): string | null {
  const gate = ascensionGate(faction, tier + 1);
  const have = context.populations[faction]?.[tier - 1] ?? 0;
  if (gate !== null && have < gate.required) {
    return uiFormat('ascensionNeedsPopulation', language, {
      required: gate.required.toLocaleString('en-US'),
      tier: localizedTierLabel(faction, tier - 1, language),
      have: have.toLocaleString('en-US'),
    });
  }
  const missing = [...context.unbuilt].filter((goodId) => GOODS.get(goodId)!.finalDemands
    .some((demand) => demand.faction === faction && demand.satisfaction[tier - 1] > 0));
  return missing.length === 0 ? null : uiFormat('ascensionBuildFirst', language, {
    chains: missing.map((goodId) => localizedBuildingLabel(goodId, language)).join(', '),
  });
}

function FactionSummaryRow({ island, faction, idPrefix, ascension, onChange }: {
  island: IslandState;
  faction: Faction;
  idPrefix: string;
  ascension: AscensionContext;
  onChange: IslandChange;
}) {
  const { language, tf } = useGameLanguage();
  const config = FACTION_CONFIGS[faction];
  const state = island.factions[faction];
  const nextTier = state.maxTier < config.tierLabels.length ? config.tierLabels[state.maxTier] : null;
  const nextTierDisplay = state.maxTier < config.tierLabels.length
    ? localizedTierLabel(faction, state.maxTier, language)
    : null;
  const prevTierDisplay = state.maxTier > 1
    ? localizedTierLabel(faction, state.maxTier - 2, language)
    : null;
  const blocked = nextTier === null ? null : ascensionBlock(faction, state.maxTier, ascension, language);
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
                  <span className="island-card__tier-status" aria-hidden="true">{tf('manualLabel')}</span>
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
      <span className="island-card__ascension">
        {state.maxTier > 1 && <button
          type="button"
          aria-label={`Lower ${island.name} ${config.label} to ${config.tierLabels[state.maxTier - 2]}`}
          title={`Back to ${prevTierDisplay}`}
          onClick={() => updateFactionState((current) => ({ ...current, maxTier: current.maxTier - 1 }))}
        >▼</button>}
        {nextTier !== null && <button
          type="button"
          className="island-card__ascend"
          aria-label={`Ascend ${island.name} ${config.label} to ${nextTier}`}
          aria-disabled={blocked !== null}
          title={blocked ?? `Raise the highest tier to ${nextTierDisplay}`}
          onClick={() => {
            if (blocked === null) updateFactionState((current) => ({ ...current, maxTier: current.maxTier + 1 }));
          }}
        >▲ {nextTierDisplay}</button>}
      </span>
    </li>
  );
}

function AddBuildingPicker({ island, id, buildings, empire, onAdd }: {
  island: IslandState;
  id: string;
  buildings: readonly BuildingId[];
  empire: IslandBalances;
  onAdd: (buildingId: BuildingId) => void;
}) {
  const { language, t, tf } = useGameLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const search = useRef<HTMLInputElement>(null);
  const filter = query.trim().toLowerCase();
  const matches = buildings.filter((buildingId) => (
    BUILDINGS[buildingId].label.toLowerCase().includes(filter)
    || localizedBuildingLabel(buildingId, language).toLowerCase().includes(filter)
  ));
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
        aria-label={`Add new building type to ${island.name}`}
        aria-expanded={open}
        aria-controls={id}
        aria-disabled={buildings.length === 0}
        onClick={() => {
          if (buildings.length === 0) return;
          setQuery('');
          setOpen(!open);
        }}
      >
        {t('addNewBuilding')}
        <img src="/assets/ui/expand.png" alt="" width="16" height="16" />
      </button>
      <div id={id} ref={panel} className="building-picker__panel" hidden={!open} onClick={pick}>
        {open && (
          <div className="building-picker__search">
            <input
              ref={search}
              type="search"
              aria-label="Filter buildings"
              placeholder={tf('filterBuildingsPlaceholder')}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                if (panel.current) panel.current.scrollTop = 0;
              }}
              autoFocus
            />
          </div>
        )}
        {open && matches.length === 0 && <p className="building-picker__empty" role="status">{tf('noMatchingBuildings')}</p>}
        {open && (Object.keys(CATEGORY_ORDER) as (keyof typeof CATEGORY_ORDER)[]).map((category) => {
          const ids = matches.filter((buildingId) => BUILDINGS[buildingId].category === category);
          if (ids.length === 0) return null;
          return (
            <div key={category} role="group" aria-labelledby={`${id}-${category}`}>
              <div id={`${id}-${category}`} className="building-picker__category">{tf(CATEGORY_LABEL_KEYS[category])}</div>
              {ids.map((buildingId) => {
                const building = BUILDINGS[buildingId];
                const goodId = producedGood(buildingId);
                const balance = goodId === null ? undefined : empire[goodId]?.balance;
                const suffix = (balance === undefined ? '' : balance === null ? ' · empire —'
                  : ` · ${t('overall')} ${balance > 0 ? '+' : ''}${formatRequirement(balance)}`)
                  + (seedsOpenSlot(island, buildingId) ? ` · ${tf('seedsOpenSlot')}` : '');
                return (
                  <button
                    key={buildingId}
                    type="button"
                    className="building-picker__option"
                    data-building-id={buildingId}
                  >
                    <img src={`/assets/${building.image}`} alt="" width="18" height="18" />
                    <span>{localizedBuildingLabel(buildingId, language)}{suffix}</span>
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
  globalModifiers,
  operatingLoad,
  onChange,
}: {
  island: IslandState;
  islands: readonly IslandState[];
  islandBalances: ReadonlyMap<string, IslandBalances>;
  idPrefix: string;
  balances: IslandBalances;
  empire: IslandBalances;
  availableBuildings: ReadonlySet<BuildingId>;
  globalModifiers: BuildingModifiers;
  operatingLoad: OperatingImpact | null;
  onChange: IslandChange;
}) {
  const [showAllBuildings, setShowAllBuildings] = useState(false);
  const [expandedChain, setExpandedChain] = useState<BuildingId | null>(null);
  // Only buildings physically on this island; the chips and the add-list are
  // the entry points for everything else. Stable chain/tier order: no jumping.
  const { language, t, tf } = useGameLanguage();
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
  const unlocked = showAllBuildings ? null : availableBuildings;

  const suggestions = buildSuggestions(island, islands, islandBalances, empire, unlocked, t('short'), tf('shortOverall'));
  const mixedCategories = new Set(rows.map((buildingId) => BUILDINGS[buildingId].category)).size > 1;

  return (
    <div className="island-card__ledger">
      <div className="island-card__ledger-heading">
        <h4>{t('ownedBuildings')}</h4>
        <AddBuildingPicker
          island={island}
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
          {t('includeLocked')}
        </button>
        <HelpTip topic="includeLocked" />
      </div>
      {addable.length === 0 && (
        <p className="island-card__ledger-empty">{tf('noNewBuildingTypes')}</p>
      )}

      {suggestions.length > 0 && (
        <div className="island-card__suggestions" data-testid={`${idPrefix}suggestions`}>
          <span>{t('buildNext')} <HelpTip topic="buildNext" /></span>
          {suggestions.map(({ buildingId, reason }) => (
            <button
              key={buildingId}
              type="button"
              aria-label={`Build one ${BUILDINGS[buildingId].label} on ${island.name}`}
              onClick={() => step(buildingId, 1)}
            >
              <img src={`/assets/${BUILDINGS[buildingId].image}`} alt="" width="20" height="20" />
              <span>+1 {localizedBuildingLabel(buildingId, language)}</span>
              <small>{reason}{seedsOpenSlot(island, buildingId) && ` · ${tf('seedsOpenSlot')}`}</small>
            </button>
          ))}
        </div>
      )}

      {operatingLoad && <OperatingFixes
        islandName={island.name}
        power={{ short: -operatingLoad.power, fixes: operatingFixes(island, globalModifiers, 'power', unlocked) }}
        ecoBalance={{ short: -operatingLoad.ecoBalance, fixes: operatingFixes(island, globalModifiers, 'ecoBalance', unlocked) }}
        testIdPrefix={idPrefix}
        onBuild={step}
      />}

      {rows.length === 0 && (
        <p className="island-card__ledger-empty">
          {t('noBuildingsYet')}
        </p>
      )}
      {rows.length > 0 && (
        <div className="island-card__ledger-table">
          <table>
            <thead>
              <tr>
                <th>{t('building')}</th>
                <th>{t('ownedHere')}</th>
                <th title="Productivity on this island">{t('prodPct')} <HelpTip topic="prodPercent" /></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((buildingId, index) => {
                const building = BUILDINGS[buildingId];
                const entry = island.owned[buildingId];
                const goodId = producedGood(buildingId);
                const productivity = island.productivity[buildingId];
                const hasChain = CONSUMPTION.has(buildingId) || FUEL_CONSUMPTION[buildingId] !== undefined
                  || (goodId !== null && CONSUMERS.get(goodId)?.some((id) => island.arrc || !isArrcBuilding(id)));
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
                        <th colSpan={3}>{tf(CATEGORY_LABEL_KEYS[building.category])}</th>
                      </tr>
                    )}
                    <tr data-testid={`${idPrefix}ledger-${buildingId}`}>
                      <th scope="row">
                        <span className="island-card__building-cell" title={building.note}>
                          <img src={`/assets/${building.image}`} alt="" width="22" height="22" />
                          <span>{localizedBuildingLabel(buildingId, language)}{building.note !== undefined && '*'}</span>
                        </span>
                        {hasChain && <button
                          type="button"
                          className="island-chain__toggle"
                          aria-label={`${chainOpen ? 'Hide' : 'Show'} chain for ${building.label}`}
                          aria-expanded={chainOpen}
                          aria-controls={chainOpen ? chainId : undefined}
                          onClick={() => setExpandedChain(chainOpen ? null : buildingId)}
                        >{t('chain')}</button>}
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

// Rarely-changed configuration: identity, flags, fertilities, and the full
// population distribution. Everything that changes often lives on the card.
function IslandConfiguration({ island, index, idPrefix, onChange, onRemove }: {
  island: IslandState;
  index: number;
  idPrefix: string;
  onChange: IslandChange;
  onRemove: () => void;
}) {
  const { t, tf } = useGameLanguage();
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
          <span>{tf('settledCheckbox')}</span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={island.underwater}
            onChange={(event) => onChange((current) => ({ ...current, underwater: event.target.checked }))}
          />
          <span>{t('underwaterIsland')}</span>
        </label>
        <button
          type="button"
          aria-label={`Remove island ${island.name}`}
          onClick={() => {
            if (window.confirm(`Remove island ${island.name}?`)) onRemove();
          }}
        >
          {tf('removeIsland')}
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

      {!canHouse(island, 'tech')
        ? <p className="island-card__ledger-empty">{tf('underwaterNoResidences')}</p>
        : <div className="island-card__factions">
        {FACTIONS.filter((faction) => canHouse(island, faction)).map((faction) => (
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
              <span>{tf('recyclingCoverageCheckbox', { faction: FACTION_CONFIGS[faction].label })}</span>
            </label>
          </div>
        ))}
      </div>}
    </div>
  );
}

export function IslandsSection({ islands, ignoredDemands, globalModifiers, onIslandsChange }: IslandsSectionProps) {
  const { t, tf } = useGameLanguage();
  const [configuring, setConfiguring] = useState<ReadonlySet<string>>(new Set());
  const [modifiersFor, setModifiersFor] = useState<string | null>(null);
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
  const availableBuildings = estimatedAvailableBuildings(unlockPopulations, islands.some((island) => island.arrc));
  const utilization = empireUtilization(islands, ignoredDemands);
  const ascension: AscensionContext = {
    populations: unlockPopulations,
    unbuilt: new Set(calculateSupportedPopulation(islands, ignoredDemands).constraints
      .filter((constraint) => constraint.nominalCapacity === 0)
      .map((constraint) => constraint.goodId)),
  };
  const trade = islandTrade(islands, ignoredDemands, utilization);
  // Unsettled islands take no part in trade; their cards show their own numbers.
  const islandBalances = new Map(islands.map((island) => [island.id, trade.balances.get(island.id)
    ?? calculateIslandBalance(island, unlockPopulations, ignoredDemands, utilization)]));
  const transfers = new Map(trade.needs.map((need) => [need.goodId, need]));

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
          <h2>{tf('islandsActualsHeading')}</h2>
        </div>
        <p>{tf('islandsActualsSubtitle')}</p>
        <div>
          <button
            type="button"
            onClick={() => onIslandsChange((current) => [...current, createIsland(`Island ${current.length + 1}`)])}
          >
            {t('addIsland')}
          </button>
        </div>
      </div>

      <IslandCardGrid islands={islands} onMove={moveIsland}>
        {islands.map((island, index) => {
          const idPrefix = `island-${index}-`;
          const balances = islandBalances.get(island.id)!;
          // The island's own operating load, settled or not.
          const operatingLoad = islandOperatingImpact(island, globalModifiers);
          const modifiersOpen = modifiersFor === island.id;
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
                loadModified={islandModifierCount(island) > 0 || Object.keys(island.owned)
                  .some((buildingId) => modifiedBuildings(globalModifiers).includes(buildingId as BuildingId))}
                onOpenModifiers={() => setModifiersFor(island.id)}
                transfers={transfers}
                reorderControl={<details className="island-card__reorder">
                  <summary draggable data-island-drag-handle aria-label={`Move ${island.name}`} title="Drag to move or click for move options">⠿</summary>
                  <div>
                    <button type="button" disabled={index === 0} onClick={(event) => moveFromMenu(event, {
                      targetId: islands[index - 1].id, position: 'before',
                    })}>{tf('moveEarlier')}</button>
                    <button type="button" disabled={index === islands.length - 1} onClick={(event) => moveFromMenu(event, {
                      targetId: islands[index + 1].id, position: 'after',
                    })}>{tf('moveLater')}</button>
                    {(['left', 'right', null] as const).map((side) => <button
                      key={side ?? 'automatic'}
                      type="button"
                      aria-pressed={side === (island.preferredColumn ?? null)}
                      onClick={(event) => moveFromMenu(event, {
                        targetId: null, position: 'before', preferredColumn: side,
                      })}
                    >{side === null ? tf('automaticSide') : side === 'left' ? tf('preferLeft') : tf('preferRight')}</button>)}
                  </div>
                </details>}
                onToggleEdit={() => toggleConfigure(island.id)}
                onToggleCollapse={() => toggleCollapsed(island.id)}
              />
              {modifiersOpen && <ModifiersDialog
                arrc={island.arrc}
                title={tf('modifiersForIslandTitle', { island: island.name })}
                idPrefix={idPrefix}
                modifiers={island.modifiers}
                onChange={(modifiers) => onChange((current) => ({ ...current, modifiers }))}
                ecoBonus={island.ecoBonus}
                onEcoBonusChange={(ecoBonus) => onChange((current) => ({ ...current, ecoBonus }))}
                onClose={() => setModifiersFor(null)}
              />}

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
                // panel keeps all eligible factions for initial entry.
                const populated = FACTIONS.filter((faction) => {
                  if (!canHouse(island, faction)) return false;
                  const houses = island.factions[faction].houses;
                  return houses === null || houses.value === null || houses.value > 0;
                });
                return populated.length === 0 ? null : (
                  <div>
                    <p className="island-card__population-note">{tf('autoPopulationHint')}</p>
                    <ul className="island-card__faction-rows">
                      {populated.map((faction) => (
                        <FactionSummaryRow
                          key={faction}
                          island={island}
                          faction={faction}
                          idPrefix={idPrefix}
                          ascension={ascension}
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
                  globalModifiers={globalModifiers}
                  operatingLoad={operatingLoad}
                  onChange={onChange}
                />

                <section className="island-card__balances" aria-labelledby={`${idPrefix}coverage-heading`}>
                  <div className="island-card__balances-heading">
                    <h4 id={`${idPrefix}coverage-heading`}>{t('localCoverage')}</h4> <HelpTip topic="localCoverage" />
                  </div>
                  <LocalCoverageTable
                    balances={balances}
                    idPrefix={idPrefix}
                    islandId={island.id}
                    islandName={island.name}
                    transfers={transfers}
                    bought={island.bought}
                    onToggleBought={(goodId) => onChange((current) => ({
                      ...current,
                      bought: current.bought.includes(goodId)
                        ? current.bought.filter((id) => id !== goodId)
                        : [...current.bought, goodId],
                    }))}
                  />
                </section>
              </div>}
            </section>
          );
        })}
      </IslandCardGrid>
    </section>
  );
}
