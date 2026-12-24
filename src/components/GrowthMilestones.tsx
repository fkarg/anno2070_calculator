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
import { localizedGoodLabel } from '../i18n/game-terms';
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
        <summary>{props.promotionBlocked ? 'Full supply before promotion' : 'Full supply'}{props.gaps.length > 0 ? ` · ${props.gaps.length} gaps` : ' · covered'}</summary>
        <div className="growth-milestone__gaps">
          {changed.length > 0 && <section>
            <h5 className="growth-milestone__group-title">Changed in this step</h5>
            {changed.map((gap) => card(
              gap,
              `New demand sources add +${formatRequirement(growthGapIntroducedAmount(gap))} needed`,
            ))}
          </section>}
          {carried.length > 0 && <details className="growth-milestone__carried">
            <summary>Carried gaps ({carried.length})</summary>
            {carried.map((gap) => card(
              gap,
              Math.abs(gap.required - gap.baselineRequired) <= EPSILON
                ? 'Already required by current population'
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
  const { language } = useGameLanguage();
  const { faction, tier, gate } = milestone;
  const labels = FACTION_CONFIGS[faction].tierLabels;
  const tycoonEngineers = faction === 'tycoon' && tier === 3;
  const population = milestone.populationAfter[faction][tier - 1];
  const moveInGoods = tycoonEngineers ? demandUnlocks(faction, tier)
    .filter((unlock) => unlock.population <= population)
    .map(({ goodId }) => localizedGoodLabel(goodId, language)) : [];

  return <section className="growth-milestone__progression">
    <h5>Progression</h5>
    {gate && <>
      <p><strong>Population gate</strong> · {gate.required.toLocaleString('en-US')} {labels[tier - 2]} required</p>
      <p>{actualPopulation?.[tier - 2].toLocaleString('en-US') ?? '—'} {labels[tier - 2]} recorded now · {gate.available.toLocaleString('en-US')} planned before promotion</p>
      <p><strong>Before promoting</strong> · Check {tycoonEngineers
        ? 'Employee needs, including Convenience Food and Plastics, and Ministry of Truth coverage'
        : 'current-tier needs and civic coverage'}. Check taxes, ascension rights, and upgrade materials in game.</p>
    </>}
    {gate?.met !== false && (
      <p><strong>Planned population</strong> · {population.toLocaleString('en-US')} {labels[tier - 1]}</p>
    )}
    {tycoonEngineers && milestone.checkpointPopulation === null && gate?.met !== false
      && engineerHousingCapacity !== null && (
      <p><strong>Housing capacity at full occupancy</strong> · {engineerHousingCapacity.toLocaleString('en-US')} Engineers</p>
    )}
    {moveInGoods.length > 0 && <p><strong>Move-in requirement unverified</strong> · {moveInGoods.join(', ')}</p>}
  </section>;
}

function milestoneSummary(milestone: GrowthMilestone): string {
  const changed = milestone.gaps.filter(growthGapIntroducedHere).length;
  const carried = milestone.gaps.length - changed;
  const coverage = milestone.gaps.length === 0
    ? 'full supply covered'
    : `${milestone.gaps.length} gaps · ${changed} changed here · ${carried} carried`;
  return `${growthMilestonePopulationSummary(milestone)} · ${coverage}`;
}

function milestoneState(milestone: GrowthMilestone): 'current' | 'future' | 'complete' {
  if (milestone.complete) return 'complete';
  return milestone.current ? 'current' : 'future';
}

export function GrowthMilestones({ planning, islands, engineerHousingCapacity, onApplyBuilding, onIgnoreDemand }: Props) {
  if (planning === null) {
    return <section className="growth-milestones"><h3>Growth milestones</h3><p>Planning unavailable while a target or actual value is invalid.</p></section>;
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
    return <section className="growth-milestones"><h3>Growth milestones</h3><p>No population growth steps remain for these targets.</p></section>;
  }

  return <section className="growth-milestones">
    <header>
      <h3>Growth milestones</h3>
      <p>Population checkpoints and full supply for each faction</p>
    </header>
    {baselineFactions.map(({ faction, tier, gaps }) => <MilestoneDetails
      key={faction}
      testId={`growth-baseline-${faction}`}
      title={`Complete current ${FACTION_CONFIGS[faction].label} ${FACTION_CONFIGS[faction].tierLabels[tier - 1]}`}
      summary={gaps.length === 0 ? 'covered' : `${gaps.length} short`}
      gaps={gaps}
      carriedSubtitle={`Required by current ${FACTION_CONFIGS[faction].label} population`}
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
          title={growthMilestoneTitle(milestone)}
          summary={milestoneSummary(milestone)}
          gaps={milestone.gaps}
          progression={<MilestoneProgression
            milestone={milestone}
            actualPopulation={actualPopulations[faction]}
            engineerHousingCapacity={engineerHousingCapacity}
          />}
          promotionBlocked={milestone.gate?.met === false}
          carriedSubtitle={index === 0
            ? 'Already required by current population'
            : `Still required from the previous ${FACTION_CONFIGS[faction].label} step`}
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
