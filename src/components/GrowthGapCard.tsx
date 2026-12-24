import { BUILDINGS, type BuildingId } from '../calculations/building-data';
import { sameDemandSource, type IgnoredDemandSource } from '../calculations/demand-policy';
import type { GrowthGap } from '../calculations/planning';
import { formatRequirement } from '../calculations/production';
import { productionNodeById as nodeById } from '../calculations/production-tree';
import type { IslandState } from '../island';
import { FACTION_CONFIGS } from '../model';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import { localizedBuildingLabel } from '../i18n/game-terms';
import { ProducerActions } from './ProducerActions';
import { DemandSourceActions } from './DemandSourceActions';

type Props = {
  gap: GrowthGap;
  islands: readonly IslandState[];
  subtitle: string;
  testId: string;
  onApplyBuilding: (islandId: string, buildingId: BuildingId) => void;
  onIgnoreDemand: (source: IgnoredDemandSource) => void;
};


export function GrowthGapCard({ gap, islands, subtitle, testId, onApplyBuilding, onIgnoreDemand }: Props) {
  const { language, t } = useGameLanguage();
  const sources = gap.chains.map((chain) => chain.source).filter((source, index, entries) => (
    entries.findIndex((candidate) => sameDemandSource(candidate, source)) === index
  ));
  return <article className="growth-gap" data-testid={testId}>
    <header>
      <img src={`/assets/${BUILDINGS[gap.goodId].image}`} alt="" width="36" height="36" />
      <div><h4>{localizedBuildingLabel(gap.goodId, language)}</h4><small>{subtitle}</small></div>
      <dl>
        <div><dt>{t('required')}</dt><dd>{formatRequirement(gap.required)}</dd></div>
        <div><dt>{t('madeNow')}</dt><dd data-testid="growth-gap-capacity">{formatRequirement(gap.capacity)}</dd></div>
        <div><dt>{t('short')}</dt><dd data-testid="growth-gap-remaining">{formatRequirement(gap.remaining)}</dd></div>
      </dl>
    </header>
    <details className="growth-gap__why">
      <summary>{t('whyNeeded')}</summary>
      <ul>
        {gap.chains.map((chain) => <li key={`${chain.source.faction}-${chain.source.tier}-${chain.source.goodId}-${chain.pathNodeIds.join('-')}`}>
          <span>{FACTION_CONFIGS[chain.faction].label} · {chain.pathNodeIds
            .map((id) => localizedBuildingLabel(nodeById.get(id)!.buildingId, language))
            .join(' → ')}</span>
          <output>{formatRequirement(chain.required)}</output>
        </li>)}
      </ul>
      <DemandSourceActions sources={sources} onIgnore={onIgnoreDemand} />
    </details>
    <ProducerActions
      goodId={gap.goodId}
      islands={islands}
      variant="detailed"
      onApplyBuilding={onApplyBuilding}
    />
  </article>;
}
