import { Fragment, useContext, useState } from 'react';

import { BUILDINGS } from '../calculations/building-data';
import { goodLabel } from '../calculations/good-labels';
import { STOCKPILE_GOODS, type GoodId } from '../calculations/goods';
import {
  BALANCE_EPSILON,
  DISPLAY_EPSILON,
  islandShipment,
  type GoodBalance,
  type IslandBalances,
  type TransferNeed,
} from '../calculations/island-balance';
import { formatRequirement } from '../calculations/production';
import { PreferenceStorage } from '../preference-storage';

function cell(value: number | null | undefined): string {
  if (value === undefined) return '0';
  if (value === null) return '—';
  return formatRequirement(value);
}

// Rows group by what the good needs from the player, most urgent first.
// Invalid inputs count as short: they need attention too.
const GROUPS = {
  short: 'Short',
  imported: 'Imported',
  surplus: 'Spare',
  covered: 'Covered',
  stockpile: 'Stockpile',
} as const;
type Group = keyof typeof GROUPS;
const isGroup = (value: unknown): value is Group => typeof value === 'string' && value in GROUPS;

// Browser-local view preference per island, deliberately outside game saves.
const FILTER_KEY = 'anno2070-calculator-coverage-filters';

type PreferenceStore = Pick<Storage, 'getItem' | 'setItem'>;

function readFilters(storage: PreferenceStore): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(FILTER_KEY) ?? '{}');
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function loadHidden(storage: PreferenceStore, islandId: string): ReadonlySet<Group> {
  const stored = readFilters(storage)[islandId];
  return new Set(Array.isArray(stored) ? stored.filter(isGroup) : []);
}

function saveHidden(storage: PreferenceStore, islandId: string, hidden: ReadonlySet<Group>) {
  try {
    storage.setItem(FILTER_KEY, JSON.stringify({ ...readFilters(storage), [islandId]: [...hidden] }));
  } catch {
    // Storage full or blocked: the filter still applies for this session.
  }
}

type Row = Readonly<{
  goodId: GoodId;
  balance: GoodBalance;
  group: Group;
  imported: number;   // what this island receives from other islands' surplus
  missing: number;    // still uncovered after imports
  ratio: number | null;
  exported: boolean;
}>;

function rowFor(goodId: GoodId, balance: GoodBalance, transfer: TransferNeed | undefined, islandId: string): Row {
  const shipment = transfer && transfer.surpluses.length > 0 ? islandShipment(transfer, islandId) : null;
  const imported = shipment?.direction === 'import' ? shipment.shipped : 0;
  const base = { goodId, balance, imported, exported: shipment?.direction === 'export', missing: 0, ratio: null };
  if (STOCKPILE_GOODS.has(goodId)) return { ...base, group: 'stockpile' };
  if (balance.capacity === null || balance.demand === null || balance.balance === null) return { ...base, group: 'short' };
  const ratio = balance.demand > 0 ? (balance.capacity + imported) / balance.demand : null;
  const missing = Math.max(0, -balance.balance - imported);
  if (missing > DISPLAY_EPSILON) return { ...base, ratio, missing, group: 'short' };
  if (imported > 0) return { ...base, ratio, group: 'imported' };
  return { ...base, ratio, group: balance.balance > BALANCE_EPSILON ? 'surplus' : 'covered' };
}

// Short rows floor, so anything missing never reads 100%; the rest round,
// so a covered row a hair under 1 does not read 99%.
const percent = (ratio: number, short: boolean) => (short ? Math.floor : Math.round)(Math.min(1, ratio) * 100);

function CoverageBar({ ratio, imported, short }: { ratio: number; imported: boolean; short: boolean }) {
  return <span className="coverage-bar" aria-hidden="true">
    <span
      className={`coverage-bar__fill${imported ? ' coverage-bar__fill--import' : short ? ' coverage-bar__fill--short' : ''}`}
      style={{ width: `${percent(ratio, short)}%` }}
    />
  </span>;
}

export function LocalCoverageTable({ balances: islandBalances, idPrefix, islandId, transfers }: {
  balances: IslandBalances;
  idPrefix: string;
  islandId: string;
  transfers: ReadonlyMap<GoodId, TransferNeed>;
}) {
  const storage = useContext(PreferenceStorage);
  const [hidden, setHidden] = useState<ReadonlySet<Group>>(() => loadHidden(storage, islandId));
  const rows = (Object.entries(islandBalances) as [GoodId, GoodBalance][])
    // Owned-at-zero entries create all-zero rows; only goods this island
    // actually produces or demands are worth a line.
    .filter(([, balance]) => balance.capacity === null || balance.demand === null
      || Math.abs(balance.capacity) > BALANCE_EPSILON || Math.abs(balance.demand) > BALANCE_EPSILON)
    .map(([goodId, balance]) => rowFor(goodId, balance, transfers.get(goodId), islandId));
  if (rows.length === 0) return <p>No production or demand yet.</p>;

  const groups = (Object.keys(GROUPS) as Group[]).map((group) => ({
    group,
    rows: rows.filter((row) => row.group === group)
      .sort((left, right) => goodLabel(left.goodId).localeCompare(goodLabel(right.goodId))),
  })).filter(({ rows: members }) => members.length > 0);
  const toggle = (group: Group) => {
    const next = new Set(hidden);
    if (next.has(group)) next.delete(group);
    else next.add(group);
    setHidden(next);
    saveHidden(storage, islandId, next);
  };

  return <>
    <div className="island-card__coverage-filters" role="group" aria-label="Show coverage groups">
      {groups.map(({ group, rows: members }) => <button
        key={group}
        type="button"
        className={`island-card__coverage-filter island-card__coverage-filter--${group}`}
        aria-pressed={!hidden.has(group)}
        onClick={() => toggle(group)}
      >{GROUPS[group]} <span>{members.length}</span></button>)}
    </div>
    <table className="island-card__balance-table">
      <thead>
        <tr><th>Good</th><th>Local balance</th><th>Coverage</th></tr>
      </thead>
      <tbody>
        {groups.filter(({ group }) => !hidden.has(group)).map(({ group, rows: members }) => <Fragment key={group}>
          <tr className="island-card__coverage-group" data-testid={`${idPrefix}coverage-group-${group}`}>
            <th colSpan={3}>{GROUPS[group]}</th>
          </tr>
          {members.map((row) => {
            const { goodId, balance, imported, missing, ratio } = row;
            const valid = balance.balance !== null;
            return (
              <tr key={goodId} data-testid={`${idPrefix}balance-${goodId}`}>
                <th scope="row">
                  <span className="island-card__coverage-good">
                    <img src={`/assets/${BUILDINGS[goodId].image}`} alt="" width="20" height="20" />
                    <span>
                      <strong>{goodLabel(goodId)}</strong>
                      {group === 'short' && valid ? <small>
                        {/* What is missing leads in its own column; this line explains it. */}
                        {(balance.capacity ?? 0) > BALANCE_EPSILON && <><span className="island-card__coverage-capacity">{cell(balance.capacity)}</span> made · </>}
                        {imported > 0 && <>{formatRequirement(imported)} imported · </>}
                        <span className="island-card__coverage-demand">{cell(balance.demand)}</span> needed
                      </small> : <small>
                        <span className="island-card__coverage-capacity">{cell(balance.capacity)}</span> made here
                        {group !== 'stockpile'
                          && <> · <span className="island-card__coverage-demand">{cell(balance.demand)}</span> needed</>}
                      </small>}
                    </span>
                  </span>
                </th>
                {group === 'short' && valid && <td className="island-card__coverage-balance balance--shortfall">
                  <strong>{formatRequirement(-missing)}</strong>
                  <small className="island-card__coverage-missing">short</small>
                </td>}
                {(group !== 'short' || !valid) && <td className={`island-card__coverage-balance ${
                  group === 'stockpile' || !valid ? ''
                    : group === 'imported' ? 'balance--import'
                      : 'balance--surplus'}`}>
                  {group === 'stockpile' ? '—' : cell(balance.balance)}
                </td>}
                <td className={`island-card__coverage-cell island-card__coverage-result${imported > 0 ? ' island-card__coverage-cell--import' : ''}`}>
                  {ratio !== null && <CoverageBar ratio={ratio} imported={imported > 0} short={group === 'short'} />}
                  <span className={group === 'short' ? 'balance--shortfall' : imported > 0 ? 'balance--import' : 'balance--surplus'}>
                    {group === 'stockpile' ? 'stockpile'
                      : !valid ? '—'
                        : ratio === null ? (row.exported ? 'exported' : 'spare')
                            : `${percent(ratio, group === 'short')}%${ratio > 1 ? ' +' : ''}`}
                  </span>
                </td>
              </tr>
            );
          })}
        </Fragment>)}
      </tbody>
    </table>
  </>;
}
