import { BUILDINGS, type BuildingId } from '../calculations/building-data';
import type { OperatingFix } from '../calculations/operating-fixes';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import { localizedBuildingLabel } from '../i18n/game-terms';
import { OperatingImpactValues } from './OperatingImpactValues';

type Props = {
  islandName: string;
  power: { short: number; fixes: readonly OperatingFix[] };
  ecoBalance: { short: number; fixes: readonly OperatingFix[] };
  testIdPrefix: string;
  onBuild: (buildingId: BuildingId, count: number) => void;
};

function FixButtons({ islandName, fixes, onBuild }: Pick<Props, 'islandName' | 'onBuild'> & { fixes: readonly OperatingFix[] }) {
  const { language } = useGameLanguage();
  return fixes.map(({ buildingId, count, change }) => (
    <button
      key={buildingId}
      type="button"
      aria-label={`Build ${count} ${BUILDINGS[buildingId].label} on ${islandName}`}
      onClick={() => onBuild(buildingId, count)}
    >
      <img src={`/assets/${BUILDINGS[buildingId].image}`} alt="" width="20" height="20" />
      <span>+{count} {localizedBuildingLabel(buildingId, language)}</span>
      <small><OperatingImpactValues impact={change} /></small>
    </button>
  ));
}

// Power below 0 shows its options outright; ecobalance below 0 is often
// accepted, so its options wait behind a collapsed section.
export function OperatingFixes({ islandName, power, ecoBalance, testIdPrefix, onBuild }: Props) {
  const { tf } = useGameLanguage();
  const short = (value: number) => Math.ceil(value - 1e-9);
  return <>
    {power.fixes.length > 0 && (
      <div className="island-card__suggestions" data-testid={`${testIdPrefix}power-fixes`}>
        <span>{tf('powerShortLabel', { amount: short(power.short) })}</span>
        <FixButtons islandName={islandName} fixes={power.fixes} onBuild={onBuild} />
      </div>
    )}
    {ecoBalance.fixes.length > 0 && (
      <details className="island-card__eco-fixes" data-testid={`${testIdPrefix}eco-fixes`}>
        <summary>{tf('improveEcoShortLabel', { amount: short(ecoBalance.short) })}</summary>
        <div className="island-card__suggestions">
          <FixButtons islandName={islandName} fixes={ecoBalance.fixes} onBuild={onBuild} />
        </div>
      </details>
    )}
  </>;
}
