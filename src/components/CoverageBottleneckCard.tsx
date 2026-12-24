import { BUILDINGS, type BuildingId } from '../calculations/building-data';
import type { IgnoredDemandSource } from '../calculations/demand-policy';
import { formatRequirement } from '../calculations/production';
import type { IslandState } from '../island';
import type { CoverageCardModel } from './coverage-card-model';
import { DemandSourceActions } from './DemandSourceActions';
import { ProducerActions } from './ProducerActions';
import { useGameLanguage } from '../i18n/GameLanguageContext';

type Props = {
  card: CoverageCardModel;
  rank: number;
  islands: readonly IslandState[];
  sources: readonly IgnoredDemandSource[];
  onIgnoreDemand: (source: IgnoredDemandSource) => void;
  onApplyBuilding: (islandId: string, buildingId: BuildingId) => void;
};

export function CoverageBottleneckCard({ card, rank, islands, sources, onIgnoreDemand, onApplyBuilding }: Props) {
  const { t, tf } = useGameLanguage();
  // "Fishery → current population" says nothing new; show real chains only.
  const breadcrumb = card.breadcrumb.length === 2 && card.breadcrumb[1] === 'current population' ? [] : card.breadcrumb;
  const paths = Math.max(card.why.length, sources.length);
  return <li className={`bottleneck-card bottleneck-card--${card.status}`} data-testid={`bottleneck-${card.id}`}>
    <h3>
      <img src={`/assets/${BUILDINGS[card.goodId].image}`} alt="" width="26" height="26" />
      <span>{rank}. {card.label} · <span className={`bottleneck-card__amount bottleneck-card__amount--${card.status}`}>
        {formatRequirement(card.amount)} {t(card.status)}
      </span></span>
    </h3>
    <p className="bottleneck-card__requirement">
      {card.requirement}
      {card.shortOn.length > 0 && <span className="bottleneck-card__short-on">
        {` · ${tf('shortOn')} `}{card.shortOn.map(({ islandName, amount }, index) => <span key={islandName}>
          {index > 0 && ', '}<strong>{islandName}</strong> {formatRequirement(amount)}
        </span>)}
      </span>}
    </p>
    {breadcrumb.length > 0 && <p className="bottleneck-card__breadcrumb">{breadcrumb.join(' → ')}</p>}
    {card.outcome && <p className="bottleneck-card__outcome">{card.outcome}</p>}
    <ProducerActions
      goodId={card.actionGoodId}
      islands={islands}
      variant="compact"
      onApplyBuilding={onApplyBuilding}
    />
    {paths > 0 && <details className="bottleneck-card__why">
      <summary>{t('whyNeeded')} · {paths === 1 ? tf('demandPathOne') : tf('demandPaths', { count: paths })}</summary>
      {card.why.length > 0 && <ul>{card.why.map((reason, index) => <li key={`${reason.label}-${index}`}>
        <span>{reason.label} · {reason.kind}</span>
        <output>{formatRequirement(reason.amount)}</output>
      </li>)}</ul>}
      <DemandSourceActions sources={sources} onIgnore={onIgnoreDemand} />
    </details>}
  </li>;
}
