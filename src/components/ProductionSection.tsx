import { BUILDINGS, isArrcBuilding, type BuildingId } from '../calculations/building-data';
import { GOODS, producedGood, type GoodId } from '../calculations/goods';
import {
  BALANCE_EPSILON,
  DISPLAY_EPSILON,
  type IslandBalances,
  type TransferNeed,
} from '../calculations/island-balance';
import type { ProductionOperatingImpacts } from '../calculations/operating-impact';
import type { OperatingImpact } from '../calculations/building-data';
import type { Faction } from '../calculations/population';
import { formatRequirement } from '../calculations/production';
import { PRODUCTION_NODES, type ProductionNode } from '../calculations/production-data';
import { buildProductionTrees, productionNodeById as nodeById, type ProductionTreeRow } from '../calculations/production-tree';
import { sumIslandPopulations, type IslandState } from '../island';
import { calculateAvailableProduction, createDefaultProductivity } from '../calculations/calculate-production';
import { growthPaths } from '../calculations/growth-requirements';
import { FACTIONS, FACTION_CONFIGS, type CalculatorState, type EditableNumber } from '../model';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import { localizedBuildingLabel } from '../i18n/game-terms';
import { HelpTip } from './HelpTip';
import { OperatingImpactValues } from './OperatingImpactValues';

type ProductionSectionProps = {
  arrc: boolean;
  state: CalculatorState;
  results: Record<string, number | null>;
  targetResults: Record<string, number | null>;
  operatingImpacts: ProductionOperatingImpacts;
  islands: readonly IslandState[];
  empireBalances: IslandBalances;
  needs: readonly TransferNeed[];
  ownedImpact: OperatingImpact | null;
  // Prod % per chain row, derived from the owned buildings on the islands.
  productivity: Record<string, number | null>;
  onRecyclingChange: (checked: boolean) => void;
  onWholeBuildingsChange: (checked: boolean) => void;
};

// Owned building counts summed over settled islands, per canonical building.
function ownedByBuilding(islands: readonly IslandState[]): Map<BuildingId, number | null> {
  const totals = new Map<BuildingId, number | null>();
  for (const island of islands) {
    if (!island.settled) continue;
    for (const [buildingId, entry] of Object.entries(island.owned) as [BuildingId, EditableNumber][]) {
      const current = totals.get(buildingId);
      totals.set(buildingId, current === null || entry.value === null ? null : (current ?? 0) + entry.value);
    }
  }
  return totals;
}

// ARRC rows compare complete alternatives. Overall amounts instead use the
// same mix as Growth, in standard units so Prod % is counted only in capacity.
function demandRequirementByGood(props: ProductionSectionProps): Map<GoodId, number | null> {
  const results = props.arrc ? calculateAvailableProduction({
    arrc: true,
    population: sumIslandPopulations(props.islands),
    productivity: createDefaultProductivity(true),
    recycling: props.state.recycling,
    wholeBuildings: false,
    ignoredDemands: props.state.ignoredDemands,
  }) : props.results;
  const required = new Map<GoodId, number | null>();
  for (const { goodId, pathNodeIds, share } of growthPaths(props.islands)) {
    const current = required.get(goodId);
    const result = results[pathNodeIds.at(-1)!];
    required.set(goodId, current === null || result === null ? null : (current ?? 0) + result * share);
  }
  return required;
}

function rootNode(node: ProductionNode): ProductionNode {
  let current = node;
  while (current.calculation.kind === 'material') {
    current = nodeById.get(current.calculation.parentId)!;
  }
  return current;
}

function context(node: ProductionNode, arrc: boolean): string {
  const factionLabel = FACTION_CONFIGS[node.faction].label;
  if (arrc) {
    const path = [];
    let parent = node;
    while (parent.calculation.kind === 'material') {
      parent = nodeById.get(parent.calculation.parentId)!;
      path.unshift(BUILDINGS[parent.buildingId].label);
    }
    return [factionLabel, ...path].join(', ');
  }
  const duplicates = PRODUCTION_NODES.filter(
    (candidate) => candidate.faction === node.faction && candidate.buildingId === node.buildingId,
  );
  return duplicates.length === 1
    ? factionLabel
    : `${factionLabel}, ${BUILDINGS[rootNode(node).buildingId].label}`;
}

function connector(row: ProductionTreeRow): string {
  if (row.depth === 0) return '';
  const ancestors = row.ancestorContinues
    .map((continues) => continues ? '│   ' : '    ')
    .join('');
  return `${ancestors}${row.isLastSibling ? '└── ' : '├── '}`;
}

function compactProducerCount(buildingId: BuildingId, goodId: GoodId, count: number | null): string {
  if (isArrcBuilding(buildingId)) return `${BUILDINGS[buildingId].label} ×${count ?? '—'}`;
  const fullLabel = BUILDINGS[buildingId].label.toLowerCase();
  const role = buildingId === goodId
    ? fullLabel.replace(/ (factory|farm|mine|refinery|extraction)$/, '')
    : fullLabel.split(' ').at(-1)!;
  const pluralRole = count === 1
    ? role
    : role.endsWith('y') ? `${role.slice(0, -1)}ies` : `${role}s`;
  return `${count === null ? '—' : formatRequirement(count)} ${pluralRole}`;
}

function ProductionFaction({
  faction,
  results,
  targetResults,
  operatingImpacts,
  owned,
  demandByGood,
  empireBalances,
  productivity: productivities,
  arrc,
}: Pick<
  ProductionSectionProps,
  'results' | 'targetResults' | 'operatingImpacts' | 'empireBalances' | 'productivity' | 'arrc'
> & {
  faction: Faction;
  owned: Map<BuildingId, number | null>;
  demandByGood: Map<GoodId, number | null>;
}) {
  const { language } = useGameLanguage();
  const factionLabel = FACTION_CONFIGS[faction].label;

  return (
    <section className={`production-faction production-faction--${faction}`}>
      <header className="production-faction__heading">
        <h3>{factionLabel}</h3>
      </header>

      <div className="production-faction__nodes">
        <div className="production-node production-node--header" aria-hidden="true">
          <span>building · per-building costs</span>
          <span>req</span>
          <span>prod %</span>
          <span>costs · rounded / fractional · owned / overall / chain target Δ</span>
        </div>
        {buildProductionTrees(faction, arrc).map((tree) => {
          const rootNode = nodeById.get(tree.rootId)!;
          const root = BUILDINGS[rootNode.buildingId];
          // A chain dims when nothing demands it — works for island-driven
          // populations and manual tier caps alike (requirement is exactly 0).
          const inactive = results[tree.rootId] === 0;
          const shownGoods = new Set<GoodId>();
          return (
          <section className={`production-tree${inactive ? ' production-tree--inactive' : ''}`} key={tree.rootId}>
            {inactive && <p className="visually-hidden">Unavailable at the selected highest population tier.</p>}
            <ol className="production-tree__rows" aria-label={`${root.label} production tree`}>
            {tree.rows.map((row) => {
              const node = nodeById.get(row.nodeId)!;
              const building = BUILDINGS[node.buildingId];
              const productivity = productivities[node.id];
              const result = results[node.id];
              const fractionalImpact = operatingImpacts.direct[node.id];
              const roundedImpact = operatingImpacts.roundedDirect[node.id];
              const labelContext = context(node, arrc);
              const relationship = node.calculation.kind === 'primary'
                ? 'Primary product.'
                : `Level ${row.depth + 1} dependency of ${BUILDINGS[nodeById.get(node.calculation.parentId)!.buildingId].label}.${row.alternativeRoot ? ' Alternative source.' : ''}`;

              // Owned counts and capacity render once per good, on its
              // canonical producer's row (owned recyclers count as chips).
              const canonical = producedGood(node.buildingId) === node.buildingId && !shownGoods.has(node.buildingId);
              if (canonical) shownGoods.add(node.buildingId);
              let ownedTotal: number | null = 0;
              const empireEntry = canonical ? empireBalances[node.buildingId as GoodId] : undefined;
              const capacity = empireEntry === undefined ? 0 : empireEntry.capacity;
              let buildGap: number | null = null;
              let ownedStatus = 'own 0';
              let alternativeOwnership: {
                summary: string;
                capacity: string;
                title: string;
              } | null = null;
              let targetStatus: string | null = null;
              let targetBalanceClass = '';
              if (canonical) {
                const goodId = node.buildingId as GoodId;
                const ownedProducers: { buildingId: BuildingId; count: number | null }[] = [];
                for (const producer of GOODS.get(goodId)?.producers ?? []) {
                  const count = owned.get(producer.buildingId);
                  if (count === undefined) continue;
                  if (count === null || Math.abs(count) > BALANCE_EPSILON) {
                    ownedProducers.push({ buildingId: producer.buildingId, count });
                  }
                  if (count === null || ownedTotal === null) {
                    ownedTotal = null;
                    continue;
                  }
                  ownedTotal += count;
                }
                // undefined means untouched (0); null is invalid and must survive.
                const hasAlternativeProducer = ownedProducers.some(
                  (producer) => producer.buildingId !== goodId,
                );
                if (hasAlternativeProducer) {
                  alternativeOwnership = {
                    summary: `own ${ownedProducers.map((producer) => (
                      compactProducerCount(producer.buildingId, goodId, producer.count)
                    )).join(' + ')}`,
                    capacity: `makes ${capacity === null ? '—' : formatRequirement(capacity)}`,
                    title: ownedProducers.map((producer) => (
                      `${BUILDINGS[producer.buildingId].label} ×${producer.count ?? '—'}`
                    )).join(' + '),
                  };
                } else {
                  ownedStatus = `own ${ownedTotal === null ? '—' : ownedTotal}${
                    capacity !== null && ownedTotal !== null && Math.abs(capacity - ownedTotal) > BALANCE_EPSILON
                      ? `→${formatRequirement(capacity)}`
                      : capacity === null ? '→—' : ''
                  }`;
                }
                const required = demandByGood.has(goodId) ? demandByGood.get(goodId)! : 0;
                // Full-demand capacity gap, after what traders fill. Local
                // shortages live in island balances and transfer needs.
                const bought = empireEntry === undefined ? 0 : empireEntry.bought;
                buildGap = capacity === null || bought === null || required === null ? null : required - capacity - bought;
              }
              const targetResult = targetResults[node.id];
              const targetDelta = result === null || targetResult === null
                ? null
                : targetResult - result;
              const showTarget = result === null
                ? targetResult !== null
                : targetResult === null || Math.abs(targetDelta ?? 0) > BALANCE_EPSILON;
              if (showTarget) {
                if (targetDelta === null) targetStatus = 'target —';
                else if (targetDelta > BALANCE_EPSILON) {
                  targetStatus = `target +${formatRequirement(targetDelta)}`;
                  targetBalanceClass = ' balance--shortfall';
                } else {
                  targetStatus = `target −${formatRequirement(-targetDelta)}`;
                  targetBalanceClass = ' balance--surplus';
                }
              }
              return (
                <li
                  key={node.id}
                  className={`production-node${row.alternativeRoot ? ' production-node--alternate' : ''}`}
                  data-testid={`production-node-${node.id}`}
                >
                  <div className="production-node__identity">
                    <span className="visually-hidden">{relationship}</span>
                    <span
                      className="production-node__connector"
                      data-testid="tree-connector"
                      aria-hidden="true"
                    >{connector(row)}</span>
                    <img className="production-node__image" src={`/assets/${building.image}`} alt="" />
                    <span className="production-node__label">
                      {localizedBuildingLabel(node.buildingId, language)}
                      <small className="production-node__perbuilding" data-testid="per-building-operating-impact">
                        <span className="visually-hidden">per building </span>
                        <OperatingImpactValues impact={building.operatingImpact} />
                      </small>
                    </span>
                  </div>
                  <output aria-label={`${building.label} required buildings (${labelContext})`}>
                    {result === null ? '—' : formatRequirement(result)}
                  </output>
                  <output
                    className="production-node__productivity"
                    aria-label={`${building.label} productivity (${labelContext})`}
                    title="Average Prod % of the owned buildings, set on the Islands tab"
                  >
                    {productivity === null ? '—' : `${formatRequirement(productivity)}%`}
                  </output>
                  <div className="production-node__impact">
                    <div className="production-node__impact-lines">
                      <div className="production-node__impact-line production-node__impact-line--rounded">
                        <span className="visually-hidden">{building.label} rounded required buildings: </span>
                        {roundedImpact === null
                          ? <span>—</span>
                          : <OperatingImpactValues impact={roundedImpact} />}
                      </div>
                      <div
                        className="production-node__impact-line production-node__impact-line--fractional"
                        data-testid="direct-operating-impact"
                      >
                        <span className="visually-hidden">{building.label} fractional requirement: </span>
                        {fractionalImpact === null
                          ? <span>—</span>
                          : <OperatingImpactValues impact={fractionalImpact} />}
                      </div>
                    </div>
                    {(canonical || targetStatus !== null) && (
                      <div className="production-node__extras" data-testid={`extras-${node.id}`}>
                        {canonical && (
                          <>
                            {alternativeOwnership === null
                              ? (
                                <span
                                  className="production-node__mini"
                                  aria-label={`${building.label} owned across all islands and what they make`}
                                  title="Owned buildings and what they make, in standard-producer units"
                                >
                                  {ownedStatus}
                                </span>
                              )
                              : (
                                <>
                                  <span
                                    className="production-node__owned-producers"
                                    aria-label={`${building.label} owned producers across all islands: ${alternativeOwnership.title}`}
                                    title={alternativeOwnership.title}
                                  >
                                    {alternativeOwnership.summary}
                                  </span>
                                  <span className="production-node__mini production-node__owned-capacity">
                                    {alternativeOwnership.capacity}
                                  </span>
                                </>
                              )}
                            {buildGap === null
                              ? <span className="production-node__mini production-node__mini--actual">overall —</span>
                              : buildGap > BALANCE_EPSILON
                                ? (
                                  <span
                                    className="production-node__mini production-node__mini--actual balance--shortfall"
                                    aria-label={`${building.label} short overall`}
                                  >
                                    overall {formatRequirement(buildGap)} short
                                  </span>
                                )
                                : (
                                  <span
                                    className="production-node__mini production-node__mini--actual balance--surplus"
                                    aria-label={`${building.label} covered overall`}
                                  >
                                    {buildGap < -BALANCE_EPSILON
                                      ? `overall ${formatRequirement(-buildGap)} spare`
                                      : 'overall ✓'}
                                  </span>
                                )}
                          </>
                        )}
                        {targetStatus !== null && (
                          <span
                            className={`production-node__mini production-node__mini--target${targetBalanceClass}`}
                            aria-label={`${building.label} ${targetStatus}`}
                          >
                            {targetStatus}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
            </ol>
            <footer className="production-tree__variants">
              {operatingImpacts.byRoot[tree.rootId].map((variant) => (
                <div key={variant.id} data-testid={`variant-${tree.rootId}-${variant.id}`}>
                  <span className="production-tree__variant-label">
                    <strong>{variant.label} (rounded buildings)</strong>
                    {variant.roundedBuildings?.map(({ nodeId, count }) => (
                      <span key={nodeId}>
                        {BUILDINGS[nodeById.get(nodeId)!.buildingId].label} ×{count}
                      </span>
                    ))}
                  </span>
                  {variant.impact === null
                    ? <span><span className="visually-hidden">{variant.label} operating impact unavailable:</span>—</span>
                    : <OperatingImpactValues impact={variant.impact} />}
                </div>
              ))}
            </footer>
          </section>
          );
        })}
      </div>
    </section>
  );
}

export function ProductionSection(props: ProductionSectionProps) {
  const { language } = useGameLanguage();
  const owned = ownedByBuilding(props.islands);
  const demandByGood = demandRequirementByGood(props);
  const islandNames = new Map(props.islands.map((island) => [island.id, island.name]));

  return (
    <section className="calculator-section production-section">
      <div className="calculator-section__heading">
        <div>
          <img src="/assets/calculations_Qoor.png" alt="" />
          <h2>Production chains</h2>
        </div>
        <p className="production-section__derived">Calculated from your islands: change residents, buildings and Prod % on the Islands tab.</p>
        <div className="production-section__owned-impact" data-testid="owned-operating-impact">
          <span>Actual operating impact (owned buildings): </span>
          {props.ownedImpact === null
            ? <span><span className="visually-hidden">unavailable:</span>—</span>
            : <OperatingImpactValues impact={props.ownedImpact} />}
        </div>
      </div>

      {props.arrc && <p className="production-section__derived">
        Each alternative shows the full amount needed. Use one route per good when comparing totals.
      </p>}
      <div className="production-options" role="group" aria-label="View options">
        <span className="production-options__label">View options</span>
        <label>
          <input
            type="checkbox"
            checked={props.state.wholeBuildings}
            onChange={(event) => props.onWholeBuildingsChange(event.target.checked)}
          />
          <span>Round up to whole buildings</span>
        </label>
        <label>
          <img src="/assets/channel_eco_3_Qoor.png" alt="" />
          <input
            type="checkbox"
            checked={props.state.recycling}
            onChange={(event) => props.onRecyclingChange(event.target.checked)}
          />
          <span>Out of the old comes the new: reduce recyclable goods consumption by 15%</span>
        </label>
      </div>

      <div className="production-section__factions">
        {FACTIONS.map((faction) => (
          <ProductionFaction
            key={faction}
            faction={faction}
            owned={owned}
            demandByGood={demandByGood}
            {...props}
          />
        ))}
      </div>

      <section className="transfer-needs" aria-label="Transfer needs">
        <div className="transfer-needs__heading"><h3>Transfer needs</h3> <HelpTip topic="transferNeeds" /></div>
        {props.needs.length === 0
          ? <p>No cross-island imbalances.</p>
          : (
            <ul>
              {props.needs.map((need) => {
                const empireShortfall = need.empireNet === null || need.empireNet < -DISPLAY_EPSILON;
                const describe = (entries: readonly { islandId: string; amount: number }[], sign: string) =>
                  entries.map((entry) =>
                    `${islandNames.get(entry.islandId) ?? 'Unknown island'} (${sign}${formatRequirement(entry.amount)})`).join(', ');
                return (
                  <li
                    key={need.goodId}
                    data-testid={`transfer-${need.goodId}`}
                    className={`transfer-need${empireShortfall ? ' transfer-need--empire-shortfall' : ''}`}
                  >
                    <img src={`/assets/${BUILDINGS[need.goodId].image}`} alt="" width="24" height="24" />
                    <span className="transfer-need__label">{localizedBuildingLabel(need.goodId, language)}:</span>
                    <span>
                      {need.surpluses.length > 0 ? `spare ${describe(need.surpluses, '+')}` : 'nothing spare anywhere'}
                      {' → '}
                      short {describe(need.deficits, '−')}
                    </span>
                    {empireShortfall && (
                      <strong className="transfer-need__net">
                        {need.empireNet === null ? 'short overall' : `${formatRequirement(-need.empireNet)} short overall`}
                      </strong>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
      </section>
    </section>
  );
}
