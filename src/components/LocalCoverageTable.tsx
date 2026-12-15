import { Fragment, useState } from 'react';

import { BUILDINGS } from '../calculations/building-data';
import { goodLabel } from '../calculations/good-labels';
import { STOCKPILE_GOODS, type GoodId } from '../calculations/goods';
import {
  BALANCE_EPSILON,
  type GoodBalance,
  type IslandBalances,
  type TransferNeed,
} from '../calculations/island-balance';
import { formatRequirement } from '../calculations/production';

function cell(value: number | null | undefined): string {
  if (value === undefined) return '0';
  if (value === null) return '—';
  return formatRequirement(value);
}

function balanceClass(value: number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return value < 0 ? 'balance--shortfall' : 'balance--surplus';
}

type Coverage = { text: string; ratio: number | null; imported: boolean };

function coverageCell(
  balance: GoodBalance,
  empire: GoodBalance | undefined,
  transfer: TransferNeed | undefined,
  islandId: string,
): Coverage {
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

// Rows group by what the good needs from the player, most urgent first.
// Invalid inputs count as short: they need attention too.
const GROUPS = {
  short: 'Short',
  imported: 'Imported',
  surplus: 'Surplus',
  covered: 'Covered locally',
  stockpile: 'Stockpile',
} as const;
type Group = keyof typeof GROUPS;

function groupOf(goodId: GoodId, balance: GoodBalance, coverage: Coverage): Group {
  if (STOCKPILE_GOODS.has(goodId)) return 'stockpile';
  if (balance.balance === null || (coverage.ratio !== null && coverage.ratio < 1)) return 'short';
  if (coverage.imported) return 'imported';
  return balance.balance > BALANCE_EPSILON ? 'surplus' : 'covered';
}

export function LocalCoverageTable({ balances: islandBalances, idPrefix, islandId, empire, transfers }: {
  balances: IslandBalances;
  idPrefix: string;
  islandId: string;
  empire: IslandBalances;
  transfers: ReadonlyMap<GoodId, TransferNeed>;
}) {
  const [hidden, setHidden] = useState<ReadonlySet<Group>>(new Set());
  const rows = (Object.entries(islandBalances) as [GoodId, GoodBalance][])
    // Owned-at-zero entries create all-zero rows; only goods this island
    // actually produces or demands are worth a line.
    .filter(([, balance]) => balance.capacity === null || balance.demand === null
      || Math.abs(balance.capacity) > BALANCE_EPSILON || Math.abs(balance.demand) > BALANCE_EPSILON)
    .map(([goodId, balance]) => {
      const coverage: Coverage = STOCKPILE_GOODS.has(goodId)
        ? { text: 'stockpile', ratio: null, imported: false }
        : coverageCell(balance, empire[goodId], transfers.get(goodId), islandId);
      return { goodId, balance, coverage, group: groupOf(goodId, balance, coverage) };
    });
  if (rows.length === 0) return <p>No production or demand yet.</p>;

  const groups = (Object.keys(GROUPS) as Group[]).map((group) => ({
    group,
    rows: rows.filter((row) => row.group === group)
      .sort((left, right) => goodLabel(left.goodId).localeCompare(goodLabel(right.goodId))),
  })).filter(({ rows: members }) => members.length > 0);
  const toggle = (group: Group) => setHidden((current) => {
    const next = new Set(current);
    if (next.has(group)) next.delete(group);
    else next.add(group);
    return next;
  });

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
          {members.map(({ goodId, balance, coverage }) => {
            const stockpile = group === 'stockpile';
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
        </Fragment>)}
      </tbody>
    </table>
  </>;
}
