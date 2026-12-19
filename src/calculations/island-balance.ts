import {
  islandPopulation,
  islandProductivity,
  sumIslandPopulations,
  type IslandState,
} from '../island';
import type { BuildingId } from './building-data';
import { maskSatisfaction, type IgnoredDemandSource } from './demand-policy';
import { CONSUMERS, CONSUMPTION, FUEL_CONSUMPTION, GOODS, STOCKPILE_GOODS, producedGood, type GoodId } from './goods';
import type { Faction } from './population';

export const BALANCE_EPSILON = 1e-9;
// Below the two-decimal display precision: differences this small render as 0
// and must not raise transfer rows or shortfall flags.
export const DISPLAY_EPSILON = 0.005;

// capacity is what buildings make; bought is what traders fill in on top.
export type GoodBalance = { capacity: number | null; bought: number | null; demand: number | null; balance: number | null };
export type IslandBalances = Partial<Record<GoodId, GoodBalance>>;
export type TransferNeed = Readonly<{
  goodId: GoodId;
  surpluses: readonly Readonly<{ islandId: string; amount: number }>[];
  // amount: what the island lacks from its own production; bought: what
  // traders fill after its share of imports.
  deficits: readonly Readonly<{ islandId: string; amount: number; bought: number }>[];
  // Overall balance including what traders fill.
  empireNet: number | null;
}>;

const add = (current: number | null | undefined, amount: number | null): number | null => {
  if (amount === null || current === null) return null;
  return (current ?? 0) + amount;
};

// The three separated components of a good's situation: what owned producers
// can make, what owned consumer buildings eat, and what the population eats.
export type GoodLoad = {
  capacity: number | null;
  intermediateDemand: number | null;
  finalDemand: number | null;
};
export type GoodLoads = Partial<Record<GoodId, GoodLoad>>;
export type UnlockPopulations = Record<Faction, readonly number[] | null>;

// Share of each good's owned capacity that current demand draws on (0–1).
// Overbuilt producers idle, so they only consume inputs for what is taken.
// Goods missing from the map run at full rate.
export type Utilization = ReadonlyMap<GoodId, number>;
const FULL_RATE: Utilization = new Map();

export function islandGoodLoads(
  island: IslandState,
  unlockPopulations: UnlockPopulations,
  ignoredDemands: readonly IgnoredDemandSource[],
  utilization: Utilization = FULL_RATE,
): GoodLoads {
  const capacity: Partial<Record<GoodId, number | null>> = {};
  const intermediate: Partial<Record<GoodId, number | null>> = {};
  const final: Partial<Record<GoodId, number | null>> = {};

  for (const [ownedId, entry] of Object.entries(island.owned)) {
    const buildingId = ownedId as BuildingId;
    // Fuel burns at full rate regardless of the productivity slider.
    for (const input of FUEL_CONSUMPTION[buildingId] ?? []) {
      const consumed = entry.value === null ? null : entry.value * input.rate;
      intermediate[input.goodId] = add(intermediate[input.goodId], consumed);
    }

    const goodId = producedGood(buildingId);
    if (goodId === null) continue;
    const productivity = islandProductivity(island, buildingId);
    const output = entry.value === null || productivity === null
      ? null
      : entry.value * (productivity / 100)
        * GOODS.get(goodId)!.producers.find((producer) => producer.buildingId === buildingId)!.rate;
    capacity[goodId] = add(capacity[goodId], output);

    const share = utilization.get(goodId) ?? 1;
    for (const input of CONSUMPTION.get(buildingId) ?? []) {
      const consumed = entry.value === null || productivity === null
        ? null
        : entry.value * (productivity / 100) * input.rate * share;
      intermediate[input.goodId] = add(intermediate[input.goodId], consumed);
    }
  }

  for (const good of GOODS.values()) {
    for (const finalDemand of good.finalDemands) {
      const population = islandPopulation(island, finalDemand.faction);
      const unlockPopulation = unlockPopulations[finalDemand.faction];
      if (unlockPopulation === null) {
        final[good.id] = add(final[good.id], null);
        continue;
      }
      const satisfaction = maskSatisfaction({
        goodId: good.id,
        faction: finalDemand.faction,
        satisfaction: finalDemand.satisfaction,
        unlockAt: finalDemand.unlockAt,
        population: unlockPopulation,
        ignored: ignoredDemands,
      });
      if (satisfaction.every((value) => value === 0)) continue;
      const amount = population === null ? null : satisfaction.reduce((total, satisfied, tier) => {
        if (satisfied === 0) return total;
        const coverage = island.factions[finalDemand.faction].recyclingCoverage;
        const recyclingMultiplier = coverage && finalDemand.recyclable && tier > 0 ? 0.85 : 1;
        return total + population[tier] * recyclingMultiplier / satisfied;
      }, 0);
      if (amount === null || amount > 0) final[good.id] = add(final[good.id], amount);
    }
  }

  const loads: GoodLoads = {};
  for (const goodId of new Set([...Object.keys(capacity), ...Object.keys(intermediate), ...Object.keys(final)] as GoodId[])) {
    // undefined means untouched (0); null means invalid input and must survive.
    loads[goodId] = {
      capacity: capacity[goodId] === undefined ? 0 : capacity[goodId]!,
      intermediateDemand: intermediate[goodId] === undefined ? 0 : intermediate[goodId]!,
      finalDemand: final[goodId] === undefined ? 0 : final[goodId]!,
    };
  }
  return loads;
}

export function aggregateGoodLoads(
  islands: readonly IslandState[],
  ignoredDemands: readonly IgnoredDemandSource[],
  utilization: Utilization = FULL_RATE,
): GoodLoads {
  const empire: GoodLoads = {};
  const unlockPopulations = sumIslandPopulations(islands);
  for (const island of islands) {
    if (!island.settled) continue;
    for (const [goodId, load] of Object.entries(islandGoodLoads(island, unlockPopulations, ignoredDemands, utilization)) as [GoodId, GoodLoad][]) {
      const current = empire[goodId] ?? { capacity: 0, intermediateDemand: 0, finalDemand: 0 };
      empire[goodId] = {
        capacity: add(current.capacity, load.capacity),
        intermediateDemand: add(current.intermediateDemand, load.intermediateDemand),
        finalDemand: add(current.finalDemand, load.finalDemand),
      };
    }
  }
  return empire;
}

// Full-rate input draw per consumer building, summed over settled islands.
// Fuel burns regardless of productivity; power plants make no good, so their
// draw is never scaled below.
function fullDrawsByConsumer(islands: readonly IslandState[]): Map<BuildingId, Map<GoodId, number | null>> {
  const draws = new Map<BuildingId, Map<GoodId, number | null>>();
  for (const island of islands) {
    if (!island.settled) continue;
    for (const [ownedId, entry] of Object.entries(island.owned)) {
      const buildingId = ownedId as BuildingId;
      const productivity = islandProductivity(island, buildingId);
      const draw = draws.get(buildingId) ?? new Map<GoodId, number | null>();
      for (const input of CONSUMPTION.get(buildingId) ?? []) {
        const amount = entry.value === null || productivity === null ? null : entry.value * (productivity / 100) * input.rate;
        draw.set(input.goodId, add(draw.get(input.goodId), amount));
      }
      for (const input of FUEL_CONSUMPTION[buildingId] ?? []) {
        draw.set(input.goodId, add(draw.get(input.goodId), entry.value === null ? null : entry.value * input.rate));
      }
      if (draw.size > 0) draws.set(buildingId, draw);
    }
  }
  return draws;
}

// Empire-wide, because the island cards assume surpluses ship to deficits: a
// flour mill exporting to a pasta island still runs. Walks down each chain
// from final demand; stockpile goods have no recurring demand and run in full.
// Invalid (null) inputs fall back to full rate — their balances are null anyway.
export function empireUtilization(
  islands: readonly IslandState[],
  ignoredDemands: readonly IgnoredDemandSource[],
): Utilization {
  const loads = aggregateGoodLoads(islands, ignoredDemands);
  const draws = fullDrawsByConsumer(islands);

  const utilization = new Map<GoodId, number>();
  const share = (goodId: GoodId): number => {
    const known = utilization.get(goodId);
    if (known !== undefined) return known;
    utilization.set(goodId, 1); // cycle guard; the production graph is validated acyclic
    const load = loads[goodId];
    let demand = load === undefined ? 0 : load.finalDemand;
    for (const consumer of CONSUMERS.get(goodId) ?? []) {
      const draw = draws.get(consumer)?.get(goodId);
      if (draw === undefined) continue;
      const output = producedGood(consumer);
      demand = add(demand, draw === null ? null : draw * (output === null ? 1 : share(output)));
    }
    const capacity = load?.capacity;
    // Wood remains a stockpile until a running ARRC coal factory needs it.
    const result = (STOCKPILE_GOODS.has(goodId) && demand === 0) || demand === null || !capacity
      ? 1
      : Math.min(1, demand / capacity);
    utilization.set(goodId, result);
    return result;
  };
  for (const goodId of GOODS.keys()) share(goodId);
  return utilization;
}

export type ConsumerDraws = ReadonlyMap<GoodId, ReadonlyMap<BuildingId, number | null>>;

// Per input good, each consumer building's overall draw at full rate and the
// share it actually takes. Lets "how much could X make" charge X's own
// producers in full while every other consumer takes only what it needs.
export function inputDraws(
  islands: readonly IslandState[],
  ignoredDemands: readonly IgnoredDemandSource[],
): Readonly<{ full: ConsumerDraws; taken: ConsumerDraws }> {
  const utilization = empireUtilization(islands, ignoredDemands);
  const full = new Map<GoodId, Map<BuildingId, number | null>>();
  const taken = new Map<GoodId, Map<BuildingId, number | null>>();
  for (const [consumer, draws] of fullDrawsByConsumer(islands)) {
    const output = producedGood(consumer);
    const share = output === null ? 1 : utilization.get(output) ?? 1;
    for (const [goodId, amount] of draws) {
      full.set(goodId, (full.get(goodId) ?? new Map()).set(consumer, amount));
      taken.set(goodId, (taken.get(goodId) ?? new Map()).set(consumer, amount === null ? null : amount * share));
    }
  }
  return { full, taken };
}

// Overall loads with inputs drawn only for what is taken, as on the island
// cards. Coverage, starved chains and headroom read these, so an overbuilt
// mill or refinery does not look like it starves the chain behind it.
export function proportionalGoodLoads(
  islands: readonly IslandState[],
  ignoredDemands: readonly IgnoredDemandSource[],
): GoodLoads {
  return aggregateGoodLoads(islands, ignoredDemands, empireUtilization(islands, ignoredDemands));
}

export function calculateIslandBalance(
  island: IslandState,
  unlockPopulations: UnlockPopulations,
  ignoredDemands: readonly IgnoredDemandSource[],
  utilization: Utilization = FULL_RATE,
): IslandBalances {
  const balances: IslandBalances = {};
  for (const [goodId, load] of Object.entries(islandGoodLoads(island, unlockPopulations, ignoredDemands, utilization)) as [GoodId, GoodLoad][]) {
    const demand = add(load.intermediateDemand, load.finalDemand);
    balances[goodId] = {
      capacity: load.capacity,
      bought: 0,
      demand,
      balance: load.capacity === null || demand === null ? null : load.capacity - demand,
    };
  }
  return balances;
}

export type IslandTrade = Readonly<{
  // Per settled island, after imports and what traders fill.
  balances: ReadonlyMap<string, IslandBalances>;
  needs: readonly TransferNeed[];
}>;

// Spare ships first, shared in proportion to what each island lacks. On an
// island that buys a good, traders then fill whatever is still short of it:
// bought supply grows with need, is never spare and never ships onward.
export function islandTrade(
  islands: readonly IslandState[],
  ignoredDemands: readonly IgnoredDemandSource[],
  utilization: Utilization = empireUtilization(islands, ignoredDemands),
): IslandTrade {
  const unlockPopulations = sumIslandPopulations(islands);
  const settled = islands.filter((island) => island.settled);
  const balances = new Map(settled.map((island) =>
    [island.id, calculateIslandBalance(island, unlockPopulations, ignoredDemands, utilization)]));
  const goodIds = new Set([...balances.values()].flatMap((balance) => Object.keys(balance)) as GoodId[]);

  const needs: TransferNeed[] = [];
  for (const goodId of goodIds) {
    const surpluses: { islandId: string; amount: number }[] = [];
    const deficits: { islandId: string; amount: number; bought: number }[] = [];
    let empireNet: number | null = 0;
    for (const island of settled) {
      const balance = balances.get(island.id)![goodId]?.balance;
      if (balance === undefined) continue;
      empireNet = add(empireNet, balance);
      if (balance === null) continue;
      if (balance > DISPLAY_EPSILON) surpluses.push({ islandId: island.id, amount: balance });
      if (balance < -DISPLAY_EPSILON) deficits.push({ islandId: island.id, amount: -balance, bought: 0 });
    }
    for (const island of settled) {
      const entry = balances.get(island.id)![goodId];
      if (entry === undefined || !island.bought.includes(goodId)) continue;
      if (entry.balance === null) {
        entry.bought = null;
        continue;
      }
      const deficit = deficits.find(({ islandId }) => islandId === island.id);
      if (deficit === undefined) continue;
      const shipped = islandShipment({ goodId, surpluses, deficits, empireNet }, island.id)!.shipped;
      deficit.bought = deficit.amount - shipped;
      entry.bought = deficit.bought;
      entry.balance += deficit.bought;
      empireNet = add(empireNet, deficit.bought);
    }
    if (deficits.length > 0 && (surpluses.length > 0 || empireNet === null || empireNet < -DISPLAY_EPSILON)) {
      needs.push({ goodId, surpluses, deficits, empireNet });
    }
  }
  return { balances, needs };
}

export function aggregateBalances(
  islands: readonly IslandState[],
  ignoredDemands: readonly IgnoredDemandSource[],
): IslandBalances {
  const empire: IslandBalances = {};
  for (const balances of islandTrade(islands, ignoredDemands).balances.values()) {
    for (const [goodId, balance] of Object.entries(balances) as [GoodId, GoodBalance][]) {
      const current = empire[goodId] ?? { capacity: 0, bought: 0, demand: 0, balance: 0 };
      empire[goodId] = {
        capacity: add(current.capacity, balance.capacity),
        bought: add(current.bought, balance.bought),
        demand: add(current.demand, balance.demand),
        balance: add(current.balance, balance.balance),
      };
    }
  }
  return empire;
}

export function transferNeeds(
  islands: readonly IslandState[],
  ignoredDemands: readonly IgnoredDemandSource[],
): readonly TransferNeed[] {
  return islandTrade(islands, ignoredDemands).needs;
}

// What traders supply for the overall views (headroom, coverage, growth),
// which do not know which island grows: a good that every island using it
// buys is unlimited; otherwise what traders fill when consumers draw at full
// rate counts as a fixed amount.
export function traderSupply(
  islands: readonly IslandState[],
  ignoredDemands: readonly IgnoredDemandSource[],
): Readonly<{ unlimited: ReadonlySet<GoodId>; fixed: Partial<Record<GoodId, number | null>> }> {
  const settled = islands.filter((island) => island.settled);
  const { balances } = islandTrade(islands, ignoredDemands, FULL_RATE);
  const unlimited = new Set<GoodId>();
  const fixed: Partial<Record<GoodId, number | null>> = {};
  for (const goodId of new Set(settled.flatMap((island) => island.bought))) {
    const users = settled.filter((island) => {
      const demand = balances.get(island.id)![goodId]?.demand;
      return demand === null || (demand ?? 0) > 0;
    });
    if (users.length > 0 && users.every((island) => island.bought.includes(goodId))) {
      unlimited.add(goodId);
      continue;
    }
    for (const island of settled) fixed[goodId] = add(fixed[goodId], balances.get(island.id)![goodId]?.bought ?? 0);
  }
  return { unlimited, fixed };
}

export type Shipment = Readonly<{ direction: 'export' | 'import'; shipped: number; rest: number }>;

// What one island actually ships when surpluses meet deficits: exporters
// share the total wanted and importers the total spare, in proportion. The
// rest is spare (exporters) or still short after what traders fill (importers).
export function islandShipment(need: TransferNeed, islandId: string): Shipment | null {
  const spare = need.surpluses.reduce((total, { amount }) => total + amount, 0);
  const wanted = need.deficits.reduce((total, { amount }) => total + amount, 0);
  const surplus = need.surpluses.find((entry) => entry.islandId === islandId);
  if (surplus) {
    const shipped = surplus.amount * Math.min(1, wanted / spare);
    return { direction: 'export', shipped, rest: surplus.amount - shipped };
  }
  const deficit = need.deficits.find((entry) => entry.islandId === islandId);
  if (!deficit) return null;
  const shipped = deficit.amount * Math.min(1, spare / wanted);
  return { direction: 'import', shipped, rest: deficit.amount - shipped - deficit.bought };
}
