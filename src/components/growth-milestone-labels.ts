import type { GrowthMilestone } from '../calculations/planning';
import {
  DEFAULT_GAME_LANGUAGE,
  localizedBuildingLabel,
  localizedTierLabel,
  type GameLanguage,
} from '../i18n/game-terms';
import { uiFormat } from '../i18n/ui-templates';
import { FACTION_CONFIGS } from '../model';

function tierLabel(milestone: GrowthMilestone, language: GameLanguage, tier = milestone.tier): string {
  return localizedTierLabel(milestone.faction, tier - 1, language);
}

function countedTier(value: number, label: string, language: GameLanguage): string {
  if (value !== 1 || language !== 'en') return `${value} ${label}`;
  if (label === 'Geniuses') return '1 Genius';
  return `1 ${label.endsWith('s') ? label.slice(0, -1) : label}`;
}

export function growthMilestoneTitle(
  milestone: GrowthMilestone,
  language: GameLanguage = DEFAULT_GAME_LANGUAGE,
): string {
  const config = FACTION_CONFIGS[milestone.faction];
  if (milestone.gate?.met === false) {
    return uiFormat('reachTierToUnlock', language, {
      required: milestone.gate.required,
      prevTier: tierLabel(milestone, language, milestone.tier - 1),
      tier: tierLabel(milestone, language),
    });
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
    if (language === 'en') {
      return `${countedTier(population, tierLabel(milestone, language), language)} unlocks ${unlocks.join(' + ')}`;
    }
    return uiFormat('populationUnlocks', language, {
      population,
      tier: tierLabel(milestone, language),
      unlocks: unlocks.join(' + '),
    });
  }
  return milestone.kind === 'expand'
    ? uiFormat('expandFactionAtTier', language, {
      faction: config.label,
      tier: tierLabel(milestone, language),
    })
    : uiFormat('tierToTier', language, {
      prevTier: tierLabel(milestone, language, milestone.tier - 1),
      tier: tierLabel(milestone, language),
    });
}

export function growthMilestonePopulationSummary(
  milestone: GrowthMilestone,
  language: GameLanguage = DEFAULT_GAME_LANGUAGE,
): string {
  if (milestone.gate?.met === false) {
    return uiFormat('ascensionLocked', language, {
      available: milestone.gate.available,
      required: milestone.gate.required,
      tier: tierLabel(milestone, language, milestone.tier - 1),
    });
  }
  const tier = tierLabel(milestone, language);
  const delta = milestone.populationAfter[milestone.faction][milestone.tier - 1]
    - milestone.populationBefore[milestone.faction][milestone.tier - 1];
  return `${delta >= 0 ? '+' : ''}${delta} ${tier}`;
}
