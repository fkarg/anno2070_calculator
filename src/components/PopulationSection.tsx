import { unitLimit } from '../calculations/military';
import { tierHeadroom } from '../calculations/coverage';
import type { IgnoredDemandSource } from '../calculations/demand-policy';
import type { Faction } from '../calculations/population';
import type { ResolvedPopulationTarget } from '../calculations/population-target';
import type { IslandState, SaveMilitaryStats } from '../island';
import { FACTIONS, FACTION_CONFIGS, type CalculatorState, type FactionHouses } from '../model';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import { localizedBuildingLabel, localizedTierLabel } from '../i18n/game-terms';

type Props = {
  actualHouses: FactionHouses;
  actualPopulations: Record<Faction, readonly number[] | null>;
  targets: Record<Faction, ResolvedPopulationTarget | null>;
  factionStates: CalculatorState['factions'];
  ignoredDemands: readonly IgnoredDemandSource[];
  onManageIgnoredDemands: () => void;
  islands: readonly IslandState[];
  military?: SaveMilitaryStats;
  onBonusChange: (faction: Faction, bonus: 'livingSpace' | 'senate', checked: boolean) => void;
};

function militaryTooltip(military: SaveMilitaryStats | undefined): string {
  const base = 'Military unit limit: 10 plus points from inhabitants (Eco and Tycoon counted separately)';
  if (!military) return base;
  const parts: string[] = [];
  if (military.ships !== undefined) {
    parts.push(
      military.tradingShips !== undefined
        ? `${military.ships} ships (${military.tradingShips} trading)`
        : `${military.ships} ships`,
    );
  }
  if (military.warVehicles !== undefined) parts.push(`${military.warVehicles} war vehicles`);
  if (military.airships !== undefined && military.airships > 0) parts.push(`${military.airships} airships`);
  return parts.length > 0 ? `${base}. From save: ${parts.join(', ')}.` : base;
}

// Military points come from the same actual inhabitants shown here.
export function PopulationSection({ actualHouses, actualPopulations, targets, factionStates, ignoredDemands, islands, military, onBonusChange, onManageIgnoredDemands }: Props) {
  const { language, t, tf } = useGameLanguage();
  const actualLimit = unitLimit(actualPopulations);
  const targetLimit = unitLimit({
    eco: targets.eco?.effectivePopulations ?? null,
    tycoon: targets.tycoon?.effectivePopulations ?? null,
    tech: targets.tech?.effectivePopulations ?? null,
  });
  const showTargetLimit = targetLimit !== null && actualLimit !== null && targetLimit !== actualLimit;

  return <section className="calculator-section population-section">
    <div className="calculator-section__heading">
      <h2>{t('residencesHeading')}</h2>
      <p>{t('residencesSubtitle')}</p>
      <p className="population-section__units" data-testid="unit-limit" title={militaryTooltip(military)}>
        {t('unitLimit')}{' '}
        <strong>{military !== undefined ? `${military.pointsUsed} / ${actualLimit ?? '—'}` : (actualLimit ?? '—')}</strong>
        {showTargetLimit && <> · {t('target')} <strong>{targetLimit}</strong></>}
      </p>
      {ignoredDemands.length > 0 && <button type="button" className="ignored-demand-status" aria-label={`Manage ${ignoredDemands.length} ignored ${ignoredDemands.length === 1 ? 'demand' : 'demands'}`} onClick={onManageIgnoredDemands}>{ignoredDemands.length === 1 ? tf('demandsIgnoredOne') : tf('demandsIgnoredMany', { count: ignoredDemands.length })}</button>}
    </div>
    <div className="population-section__factions">{FACTIONS.map((faction) => {
      const config = FACTION_CONFIGS[faction];
      const actual = actualPopulations[faction];
      const target = targets[faction];
      const factionState = factionStates[faction];
      const mirror = factionState.intent.kind === 'follow' && factionState.intent.tierMode === 'mirror';
      const modeLabel = mirror
        ? t('followingActualTiers')
        : factionState.intent.kind === 'follow'
          ? t('followingHousesUnrestricted')
          : t('growthTargetMode');
      const senateLabel = faction === 'tech' ? t('senateBonusGeniuses') : t('senateBonusExecutives');
      return <section key={faction} className={`population-faction population-faction--${faction}`} data-target-layout={mirror ? 'mirror' : 'target'}>
        <header className="population-faction__identity"><img src={config.houseImage} alt="" width="38" height="38" /><h3>{config.label}</h3><span className="population-faction__mode">{modeLabel}</span></header>
        <fieldset className="population-faction__bonuses"><legend>{t('globalBonuses')}</legend><label><input id={`overview-${faction}-living-space`} type="checkbox" checked={factionState.livingSpace} onChange={(event) => onBonusChange(faction, 'livingSpace', event.target.checked)} />{t('livingSpaceBonus')}</label><label><input id={`overview-${faction}-senate`} type="checkbox" checked={factionState.senate} onChange={(event) => onBonusChange(faction, 'senate', event.target.checked)} />{senateLabel}</label></fieldset>
        <div className="population-overview-columns" aria-hidden="true"><span /><span>{t('actual')}</span><span>{t('headroomLimit')}</span>{!mirror && <span>{t('target')}</span>}</div>
        <ul className="pop-rows pop-rows--overview">
          <li className="pop-row"><img src={config.houseImage} alt="" width="28" height="28" /><div className="pop-row__label"><span>{t('houses')}</span></div><output aria-label={`${config.label} actual residences`}>{actualHouses[faction] ?? '—'}</output><span className="population-overview__not-applicable">—</span>{!mirror && <output aria-label={`${config.label} target residences`} data-testid={`overview-${faction}-target`}>{target?.houses ?? '—'}</output>}</li>
          {config.tierLabels.map((label, tier) => {
            const headroom = tierHeadroom(islands, faction, tier, ignoredDemands);
            const displayTier = localizedTierLabel(faction, tier, language);
            return <li className="pop-row" key={label}><img src={config.tierImages[tier]} alt="" width="28" height="28" /><div className="pop-row__label"><span>{displayTier}</span></div><output aria-label={`${config.label} actual ${label}`} data-testid={`overview-${faction}-actual-tier-${tier}`}>{actual?.[tier] ?? '—'}</output><output className="population-overview__headroom" aria-label={`${config.label} ${label} headroom and limit`} data-testid={`overview-${faction}-headroom-tier-${tier}`}>{headroom === null ? '—' : `+${Math.floor(headroom.additional + 1e-9)} · ${localizedBuildingLabel(headroom.limitingGood, language)}`}</output>{!mirror && <output aria-label={`${config.label} target ${label}`} data-testid={`overview-${faction}-target-tier-${tier}`}>{target?.effectivePopulations[tier] ?? '—'}</output>}</li>;
          })}
        </ul>
      </section>;
    })}</div>
  </section>;
}
