import type { GrowthMilestone } from '../calculations/planning';
import {
  DEFAULT_GAME_LANGUAGE,
  localizedBuildingLabel,
  localizedTierLabel,
  type GameLanguage,
} from '../i18n/game-terms';
import { FACTION_CONFIGS } from '../model';

function tierLabel(milestone: GrowthMilestone, language: GameLanguage, tier = milestone.tier): string {
  return localizedTierLabel(milestone.faction, tier - 1, language);
}

function countedTier(value: number, label: string): string {
  if (value !== 1) return `${value} ${label}`;
  if (label === 'Geniuses') return '1 Genius';
  return `1 ${label.endsWith('s') ? label.slice(0, -1) : label}`;
}

export function growthMilestoneTitle(
  milestone: GrowthMilestone,
  language: GameLanguage = DEFAULT_GAME_LANGUAGE,
): string {
  const config = FACTION_CONFIGS[milestone.faction];
  if (milestone.gate?.met === false) {
    return `Reach ${milestone.gate.required} ${tierLabel(milestone, language, milestone.tier - 1)} to unlock ${tierLabel(milestone, language)}`;
  }
  if (milestone.unlockedGoodIds.length > 0 || milestone.unlocksAscensionTo !== null) {
    const unlocks = [
      ...milestone.unlockedGoodIds.map((goodId) => localizedBuildingLabel(goodId, language)),
      ...(milestone.unlocksAscensionTo === null
        ? []
        : [tierLabel(milestone, language, milestone.unlocksAscensionTo)]),
    ];
    const population = milestone.checkpointPopulation
      ?? milestone.populationAfter[milestone.faction][milestone.tier - 1];
    return `${countedTier(population, tierLabel(milestone, language))} unlocks ${unlocks.join(' + ')}`;
  }
  return milestone.kind === 'expand'
    ? `Expand ${config.label} at ${tierLabel(milestone, language)}`
    : `${tierLabel(milestone, language, milestone.tier - 1)} to ${tierLabel(milestone, language)}`;
}

export function growthMilestonePopulationSummary(
  milestone: GrowthMilestone,
  language: GameLanguage = DEFAULT_GAME_LANGUAGE,
): string {
  if (milestone.gate?.met === false) {
    return `Ascension locked · ${milestone.gate.available} / ${milestone.gate.required} ${tierLabel(milestone, language, milestone.tier - 1)}`;
  }
  const tier = tierLabel(milestone, language);
  const delta = milestone.populationAfter[milestone.faction][milestone.tier - 1]
    - milestone.populationBefore[milestone.faction][milestone.tier - 1];
  return `${delta >= 0 ? '+' : ''}${delta} ${tier}`;
}
