import type { IgnoredDemandSource } from '../calculations/demand-policy';
import {
  DEFAULT_GAME_LANGUAGE,
  localizedBuildingLabel,
  localizedTierLabel,
  type GameLanguage,
} from '../i18n/game-terms';
import { FACTION_CONFIGS } from '../model';

export function demandSourceLabel(
  source: IgnoredDemandSource,
  language: GameLanguage = DEFAULT_GAME_LANGUAGE,
): string {
  const faction = FACTION_CONFIGS[source.faction];
  return `${faction.label} · ${localizedTierLabel(source.faction, source.tier, language)} · ${localizedBuildingLabel(source.goodId, language)}`;
}
