import type { IgnoredDemandSource } from '../calculations/demand-policy';
import type { GoodId } from '../calculations/goods';
import {
  growthGapIntroducedHere,
  type GrowthGap,
  type GrowthGapChain,
  type GrowthMilestone,
  type GrowthPlanningResult,
} from '../calculations/planning';
import { DISPLAY_EPSILON, islandShipment, transferNeeds } from '../calculations/island-balance';
import { formatRequirement } from '../calculations/production';
import { productionNodeById as nodeById } from '../calculations/production-tree';
import {
  calculateSupportedPopulation,
  throttleCause,
  type GoodConstraint,
} from '../calculations/supported-population';
import type { IslandState } from '../island';
import { FACTION_CONFIGS } from '../model';
import {
  DEFAULT_GAME_LANGUAGE,
  localizedBuildingLabel,
  localizedTierLabel,
  type GameLanguage,
} from '../i18n/game-terms';

export type CoverageReason = Readonly<{
  label: string;
  amount: number;
  kind: 'changed' | 'carried' | 'current';
}>;

export type CoverageCardModel = Readonly<{
  id: string;
  goodId: GoodId;
  actionGoodId: GoodId;
  title: string;
  // The title's parts, so the card can colour the amount.
  label: string;
  status: 'short' | 'spare';
  amount: number;
  requirement: string;
  breadcrumb: readonly string[];
  outcome?: string;
  // Islands still short of the good after imports, worst first.
  shortOn: readonly Readonly<{ islandName: string; amount: number }>[];
  why: readonly CoverageReason[];
}>;

const EPSILON = 1e-9;

function buildingLabel(goodId: GoodId, language: GameLanguage): string {
  return localizedBuildingLabel(goodId, language);
}

function chainPathLabels(chain: GrowthGapChain, language: GameLanguage): string[] {
  return chain.pathNodeIds.map((id) => localizedBuildingLabel(nodeById.get(id)!.buildingId, language));
}

function reasonLabel(chain: GrowthGapChain, language: GameLanguage): string {
  return `${FACTION_CONFIGS[chain.faction].label} · ${chainPathLabels(chain, language).join(' → ')}`;
}

function breadcrumbChain(gap: GrowthGap): GrowthGapChain | null {
  const largestAdded = Math.max(0, ...gap.chains.map((chain) => chain.addedHere));
  if (largestAdded > EPSILON) {
    return gap.chains.find((chain) => Math.abs(chain.addedHere - largestAdded) <= EPSILON) ?? null;
  }
  return [...gap.chains].sort((left, right) => right.required - left.required)[0] ?? null;
}

function milestoneDelta(milestone: GrowthMilestone): number {
  return milestone.populationAfter[milestone.faction][milestone.tier - 1]
    - milestone.populationBefore[milestone.faction][milestone.tier - 1];
}

function milestoneEndpoint(milestone: GrowthMilestone, language: GameLanguage): string {
  const faction = FACTION_CONFIGS[milestone.faction];
  const tier = localizedTierLabel(milestone.faction, milestone.tier - 1, language);
  const delta = milestoneDelta(milestone);
  return `${faction.label}: ${delta >= 0 ? '+' : ''}${delta} ${tier} planned`;
}

export function currentCoverageView(
  islands: readonly IslandState[],
  planning: GrowthPlanningResult | null,
  ignoredDemands: readonly IgnoredDemandSource[],
  language: GameLanguage = DEFAULT_GAME_LANGUAGE,
): { cards: CoverageCardModel[]; unbuilt: readonly GoodConstraint[]; available: boolean } {
  const support = calculateSupportedPopulation(islands, ignoredDemands);
  const acute = support.constraints.filter((constraint) => constraint.nominalCapacity > 0);
  const unbuilt = support.constraints.filter((constraint) => constraint.nominalCapacity === 0);
  const baselineByGood = new Map(
    (planning?.baseline.gaps ?? []).map((gap) => [gap.goodId, gap]),
  );
  const needs = new Map(transferNeeds(islands, ignoredDemands).map((need) => [need.goodId, need]));
  const islandNames = new Map(islands.map((island) => [island.id, island.name]));
  const shortOn = (goodId: GoodId) => {
    const need = needs.get(goodId);
    if (!need) return [];
    return need.deficits
      .map(({ islandId }) => ({ islandName: islandNames.get(islandId) ?? '', amount: islandShipment(need, islandId)?.rest ?? 0 }))
      .filter(({ amount }) => amount > DISPLAY_EPSILON)
      .sort((left, right) => right.amount - left.amount);
  };
  const cards = acute.map((constraint, index): CoverageCardModel => {
    const available = Math.max(0, constraint.effectiveCapacity - constraint.intermediateDemand);
    const successor = acute[index + 1];
    const starved = constraint.effectiveCapacity < constraint.nominalCapacity - EPSILON
      ? throttleCause(islands, constraint.goodId, ignoredDemands)
      : null;
    const baselineGap = baselineByGood.get(constraint.goodId);
    const chain = baselineGap ? breadcrumbChain(baselineGap) : null;
    const actionGoodId = starved?.goodId ?? constraint.goodId;
    // Same form as milestone cards: an amount missing (or spare), not a multiple.
    const missing = constraint.finalDemand - available;
    const covered = `${Math.round(constraint.scale * 100)}% covered`;
    const needed = `${formatRequirement(available)} of ${formatRequirement(constraint.finalDemand)} needed (${covered})`;
    return {
      id: `demand-${constraint.goodId}`,
      goodId: constraint.goodId,
      actionGoodId,
      title: missing > EPSILON
        ? `${buildingLabel(constraint.goodId, language)} · ${formatRequirement(missing)} short`
        : `${buildingLabel(constraint.goodId, language)} · ${formatRequirement(-missing)} spare`,
      label: buildingLabel(constraint.goodId, language),
      status: missing > EPSILON ? 'short' : 'spare',
      amount: Math.abs(missing),
      requirement: starved
        ? `${needed} — owned buildings could make ${formatRequirement(constraint.nominalCapacity)}, but are starved: ${buildingLabel(actionGoodId, language)} supplies ${formatRequirement(starved.supply)} of the ${formatRequirement(starved.demand)} they need`
        : needed,
      breadcrumb: chain ? chainPathLabels(chain, language).reverse().concat('current population') : [],
      outcome: starved
        ? `Adding ${buildingLabel(actionGoodId, language)} feeds this starved chain.`
        : constraint.goodId === support.limitingGood && support.scaleAfterNextBuilding !== null
          ? `Covering this lifts headroom to ${Math.round(support.scaleAfterNextBuilding * 100)}% of the current population.`
          : successor
            ? `Covering this moves the headroom limit to ${buildingLabel(successor.goodId, language)}.`
            : 'Covering this adds headroom for the current population.',
      shortOn: shortOn(constraint.goodId),
      why: baselineGap?.chains.map((item) => ({
        label: reasonLabel(item, language),
        amount: item.required,
        kind: 'current' as const,
      })) ?? [],
    };
  });
  return { cards, unbuilt, available: support.available };
}

export function milestoneCoverageCards(
  milestone: GrowthMilestone,
  language: GameLanguage = DEFAULT_GAME_LANGUAGE,
): CoverageCardModel[] {
  const introducedGaps = milestone.gaps.filter(growthGapIntroducedHere);
  return introducedGaps.map((gap): CoverageCardModel => {
    const chain = breadcrumbChain(gap);
    return {
      id: `${milestone.id}-${gap.goodId}`,
      goodId: gap.goodId,
      actionGoodId: gap.goodId,
      title: `${buildingLabel(gap.goodId, language)} · ${formatRequirement(gap.remaining)} short`,
      label: buildingLabel(gap.goodId, language),
      status: 'short',
      amount: gap.remaining,
      requirement: `${formatRequirement(gap.capacity)} made of ${formatRequirement(gap.required)} needed at this milestone`,
      breadcrumb: chain
        ? chainPathLabels(chain, language).reverse().concat(milestoneEndpoint(milestone, language))
        : [],
      shortOn: [],
      why: gap.chains.map((item) => ({
        label: reasonLabel(item, language),
        amount: item.required,
        kind: item.addedHere > EPSILON ? 'changed' as const : 'carried' as const,
      })),
    };
  });
}

export type HousesCardModel = Readonly<{
  title: string;
  image: string;
  detail: string | null;
}>;

// The house-building step a milestone asks for, shown before its gap cards.
export function milestoneHousesCard(
  milestone: GrowthMilestone,
  language: GameLanguage = DEFAULT_GAME_LANGUAGE,
): HousesCardModel | null {
  const houses = milestone.housesToBuild;
  if (houses === 0) return null;
  const faction = FACTION_CONFIGS[milestone.faction];
  const delta = milestoneDelta(milestone);
  return {
    title: `Build ${houses} ${faction.label} ${houses === 1 ? 'house' : 'houses'}`,
    image: faction.houseImage,
    detail: milestone.kind === 'expand'
      ? `+${delta} ${localizedTierLabel(milestone.faction, milestone.tier - 1, language)} at full occupancy`
      : null,
  };
}
