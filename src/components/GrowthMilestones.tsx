import type { ReactNode } from 'react';

import type { BuildingId } from '../calculations/building-data';
import type { IgnoredDemandSource } from '../calculations/demand-policy';
import { demandUnlocks } from '../calculations/progression';
import {
  growthGapIntroducedAmount,
  growthGapIntroducedHere,
  type GrowthGap,
  type GrowthMilestone,
  type GrowthPlanningResult,
} from '../calculations/planning';
import { formatRequirement } from '../calculations/production';
import { sumIslandPopulations, type IslandState } from '../island';
import { FACTIONS, FACTION_CONFIGS } from '../model';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import { localizedGoodLabel, localizedTierLabel, type GameLanguage } from '../i18n/game-terms';
import { uiFormat } from '../i18n/ui-templates';
import { GrowthGapCard } from './GrowthGapCard';
import {
  growthMilestonePopulationSummary,
  growthMilestoneTitle,
} from './growth-milestone-labels';
import './growth-milestones.css';

const EPSILON = 1e-9;

type Props = {
  planning: GrowthPlanningResult | null;
  islands: readonly IslandState[];
  engineerHousingCapacity: number | null;
  onApplyBuilding: (islandId: string, buildingId: BuildingId) => void;
  onIgnoreDemand: (source: IgnoredDemandSource) => void;
};

type MilestoneDetailsProps = {
  testId: string;
  title: string;
  summary: string;
  gaps: readonly GrowthGap[];
  carriedSubtitle: string;
  baseline?: boolean;
  progression?: ReactNode;
  promotionBlocked?: boolean;
  open: boolean;
  state: 'current' | 'future' | 'complete';
  islands: readonly IslandState[];
  onApplyBuilding: Props['onApplyBuilding'];
  onIgnoreDemand: Props['onIgnoreDemand'];
};

function MilestoneDetails(props: MilestoneDetailsProps) {
  const { t, tf } = useGameLanguage();
  const changed = props.gaps.filter(growthGapIntroducedHere);
  const carried = props.gaps.filter((gap) => !growthGapIntroducedHere(gap));
  const card = (gap: GrowthGap, subtitle: string) => <GrowthGapCard
    key={gap.goodId}
    gap={gap}
    subtitle={subtitle}
    testId={`growth-gap-${props.testId.replace('growth-milestone-', '')}-${gap.goodId}`}
    islands={props.islands}
    onApplyBuilding={props.onApplyBuilding}
    onIgnoreDemand={props.onIgnoreDemand}
  />;

  return <details
    className={`growth-milestone growth-milestone--${props.state}`}
    data-testid={props.testId}
    open={props.open}
  >
    <summary><span>{props.title}</span><small>{props.summary}</small></summary>
    {props.progression}
    {props.baseline ? (
      props.gaps.length > 0 && <div className="growth-milestone__gaps">
        {props.gaps.map((gap) => card(gap, props.carriedSubtitle))}
      </div>
    ) : (
      <details className="growth-milestone__full-supply">
        <summary>{props.promotionBlocked ? tf('fullSupplyBeforePromotion') : t('fullSupply')}{props.gaps.length > 0 ? ` · ${tf('milestoneGapsCount', { count: props.gaps.length })}` : ` · ${t('covered').toLowerCase()}`}</summary>
        <div className="growth-milestone__gaps">
          {changed.length > 0 && <section>
            <h5 className="growth-milestone__group-title">{t('changedInThisStep')}</h5>
            {changed.map((gap) => card(
              gap,
              tf('newDemandSourcesAdd', { amount: formatRequirement(growthGapIntroducedAmount(gap)) }),
            ))}
          </section>}
          {carried.length > 0 && <details className="growth-milestone__carried">
            <summary>{t('carriedGaps')} ({carried.length})</summary>
            {carried.map((gap) => card(
              gap,
              Math.abs(gap.required - gap.baselineRequired) <= EPSILON
                ? tf('alreadyRequiredCurrent')
                : props.carriedSubtitle,
            ))}
          </details>}
        </div>
      </details>
    )}
  </details>;
}

function MilestoneProgression({ milestone, actualPopulation, engineerHousingCapacity }: {
  milestone: GrowthMilestone;
  actualPopulation: readonly number[] | null;
  engineerHousingCapacity: number | null;
}) {
  const { language, t, tf } = useGameLanguage();
  const { faction, tier, gate } = milestone;
  const prevTierLabel = tier >= 2 ? localizedTierLabel(faction, tier - 2, language) : '';
  const currentTierLabel = localizedTierLabel(faction, tier - 1, language);
  const tycoonEngineers = faction === 'tycoon' && tier === 3;
  const population = milestone.populationAfter[faction][tier - 1];
  const moveInGoods = tycoonEngineers ? demandUnlocks(faction, tier)
    .filter((unlock) => unlock.population <= population)
    .map(({ goodId }) => localizedGoodLabel(goodId, language)) : [];

  return <section className="growth-milestone__progression">
    <h5>{t('progression')}</h5>
    {gate && <>
      <p><strong>{tf('populationGate')}</strong> · {tf('populationGateReq', { required: gate.required.toLocaleString('en-US'), tier: prevTierLabel })}</p>
      <p>{tf('populationGateRecorded', { actual: actualPopulation?.[tier - 2].toLocaleString('en-US') ?? '—', tier: prevTierLabel, available: gate.available.toLocaleString('en-US') })}</p>
      <p><strong>{tf('beforePromoting')}</strong> · {tycoonEngineers
        ? tf('beforePromotingTycoonEngineers')
        : tf('beforePromotingDetails')}</p>
    </>}
    {gate?.met !== false && (
      <p><strong>{tf('plannedPopulation')}</strong> · {population.toLocaleString('en-US')} {currentTierLabel}</p>
    )}
    {tycoonEngineers && milestone.checkpointPopulation === null && gate?.met !== false
      && engineerHousingCapacity !== null && (
      <p><strong>{tf('housingCapacityFull')}</strong> · {engineerHousingCapacity.toLocaleString('en-US')} {currentTierLabel}</p>
    )}
    {moveInGoods.length > 0 && <p><strong>{tf('moveInUnverified')}</strong> · {moveInGoods.join(', ')}</p>}
  </section>;
}

function milestoneSummary(milestone: GrowthMilestone, language: GameLanguage): string {
  const changed = milestone.gaps.filter(growthGapIntroducedHere).length;
  const carried = milestone.gaps.length - changed;
  const coverage = milestone.gaps.length === 0
    ? uiFormat('milestoneFullSupplyCovered', language)
    : uiFormat('milestoneGapsDetail', language, { total: milestone.gaps.length, changed, carried });
  return `${growthMilestonePopulationSummary(milestone, language)} · ${coverage}`;
}

function milestoneState(milestone: GrowthMilestone): 'current' | 'future' | 'complete' {
  if (milestone.complete) return 'complete';
  return milestone.current ? 'current' : 'future';
}

export function GrowthMilestones({ planning, islands, engineerHousingCapacity, onApplyBuilding, onIgnoreDemand }: Props) {
  const { language, t, tf } = useGameLanguage();
  if (planning === null) {
    return <section className="growth-milestones"><h3>{tf('growthMilestonesHeading')}</h3><p>{tf('planningUnavailable')}</p></section>;
  }
  const hasMilestones = FACTIONS.some((faction) => planning.sequences[faction].length > 0);
  const actualPopulations = sumIslandPopulations(islands);
  const baselineFactions = FACTIONS.flatMap((faction) => {
    const population = actualPopulations[faction];
    if (population === null) return [];
    const tier = population.reduce((highest, value, index) => value > 0 ? index + 1 : highest, 0);
    if (tier === 0) return [];
    return [{
      faction,
      tier,
      gaps: planning.baseline.gaps.filter((gap) => gap.chains.some(
        (chain) => chain.faction === faction,
      )),
    }];
  });
  if (planning.baseline.complete && !hasMilestones) {
    return <section className="growth-milestones"><h3>{tf('growthMilestonesHeading')}</h3><p>{tf('noGrowthStepsRemain')}</p></section>;
  }

  return <section className="growth-milestones">
    <header>
      <h3>{tf('growthMilestonesHeading')}</h3>
      <p>{tf('growthMilestonesSubtitle')}</p>
    </header>
    {baselineFactions.map(({ faction, tier, gaps }) => <MilestoneDetails
      key={faction}
      testId={`growth-baseline-${faction}`}
      title={tf('completeCurrentBaseline', {
        faction: FACTION_CONFIGS[faction].label,
        tier: localizedTierLabel(faction, tier - 1, language),
      })}
      summary={gaps.length === 0 ? t('covered').toLowerCase() : `${gaps.length} ${t('short')}`}
      gaps={gaps}
      carriedSubtitle={tf('requiredByCurrentFaction', { faction: FACTION_CONFIGS[faction].label })}
      baseline
      open={gaps.length > 0}
      state={gaps.length === 0 ? 'complete' : 'current'}
      islands={islands}
      onApplyBuilding={onApplyBuilding}
      onIgnoreDemand={onIgnoreDemand}
    />)}
    {hasMilestones && <div className="growth-milestones__branches">
      {FACTIONS.map((faction) => <section
        key={faction}
        className={`growth-sequence growth-sequence--${faction}`}
        data-testid={`growth-sequence-${faction}`}
      >
        <h4>{FACTION_CONFIGS[faction].label}</h4>
        {planning.sequences[faction].map((milestone, index) => <MilestoneDetails
          key={milestone.id}
          testId={`growth-milestone-${milestone.id}`}
          title={growthMilestoneTitle(milestone, language)}
          summary={milestoneSummary(milestone, language)}
          gaps={milestone.gaps}
          progression={<MilestoneProgression
            milestone={milestone}
            actualPopulation={actualPopulations[faction]}
            engineerHousingCapacity={engineerHousingCapacity}
          />}
          promotionBlocked={milestone.gate?.met === false}
          carriedSubtitle={index === 0
            ? tf('alreadyRequiredCurrent')
            : tf('stillRequiredPrevious', { faction: FACTION_CONFIGS[faction].label })}
          open={milestone.current}
          state={milestoneState(milestone)}
          islands={islands}
          onApplyBuilding={onApplyBuilding}
          onIgnoreDemand={onIgnoreDemand}
        />)}
      </section>)}
    </div>}
  </section>;
}
