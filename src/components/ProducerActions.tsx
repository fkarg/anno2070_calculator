import { useState } from 'react';

import { estimatedAvailableBuildings } from '../calculations/building-availability';
import { BUILDINGS, isArrcBuilding, type BuildingId } from '../calculations/building-data';
import { GOODS, type GoodId } from '../calculations/goods';
import { formatRequirement } from '../calculations/production';
import { sumIslandPopulations, canBuildOn, islandProductivity, ownedCount, seedsOpenSlot, SEEDS_OPEN_SLOT, type IslandState } from '../island';
import { OperatingImpactValues } from './OperatingImpactValues';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import { localizedBuildingLabel } from '../i18n/game-terms';

type Props = {
  goodId: GoodId;
  islands: readonly IslandState[];
  variant: 'compact' | 'detailed';
  onApplyBuilding: (islandId: string, buildingId: BuildingId) => void;
};

// +1 producer buttons per eligible island. Once some island already makes the
// good, its chain stands there: only those islands are offered, the rest sit
// behind "Other islands". Before anyone makes it, every eligible island is.
export function ProducerActions({ goodId, islands, variant, onApplyBuilding }: Props) {
  const { language, t } = useGameLanguage();
  const [showOthers, setShowOthers] = useState(false);
  const producers = GOODS.get(goodId)!.producers;
  const available = islands.some((island) => island.arrc) && producers.some(({ buildingId }) => isArrcBuilding(buildingId))
    ? estimatedAvailableBuildings(sumIslandPopulations(islands), true) : null;
  const makesGood = (island: IslandState) => producers.some(({ buildingId }) => (ownedCount(island, buildingId) ?? 0) > 0);
  const candidates = producers.flatMap((producer) => islands
    .filter((island) => island.settled && canBuildOn(island, producer.buildingId)
      && (!isArrcBuilding(producer.buildingId) || available?.has(producer.buildingId)
        || (ownedCount(island, producer.buildingId) ?? 0) > 0))
    .flatMap((island) => {
      const productivity = islandProductivity(island, producer.buildingId);
      return productivity === null ? [] : [{
        island,
        buildingId: producer.buildingId,
        contribution: producer.rate * productivity / 100,
        owned: ownedCount(island, producer.buildingId) ?? 0,
        running: makesGood(island),
      }];
    }));
  const anyRunning = candidates.some((candidate) => candidate.running);
  const primary = anyRunning ? candidates.filter((candidate) => candidate.running) : candidates;
  const others = anyRunning ? candidates.filter((candidate) => !candidate.running) : [];

  const button = ({ island, buildingId, contribution, owned }: typeof candidates[number]) => {
    const building = BUILDINGS[buildingId];
    return <button
      key={`${buildingId}-${island.id}`}
      type="button"
      className={`producer-action producer-action--${variant}${owned > 0 ? ' producer-action--existing' : ''}`}
      aria-label={`Build one ${building.label} on ${island.name}`}
      aria-description={owned > 0 ? `${owned} already built here` : undefined}
      onClick={() => onApplyBuilding(island.id, buildingId)}
    >
      <img
        src={`/assets/${building.image}`}
        alt=""
        width={variant === 'detailed' ? 28 : 20}
        height={variant === 'detailed' ? 28 : 20}
      />
      <span>+1 {localizedBuildingLabel(buildingId, language)} · {island.name}</span>
      <small>
        +{formatRequirement(contribution)} {t('made')}
        {owned > 0 && <> · <strong>{owned} {t('here')}</strong></>}
        {seedsOpenSlot(island, buildingId) && ` · ${SEEDS_OPEN_SLOT}`}
      </small>
      {variant === 'detailed' && <OperatingImpactValues
        impact={building.operatingImpact}
        ecoUnavailable={island.underwater}
      />}
    </button>;
  };

  return <div className={`producer-actions producer-actions--${variant}`}>
    {primary.map(button)}
    {others.length > 0 && <button
      type="button"
      className="producer-actions__others"
      aria-expanded={showOthers}
      onClick={() => setShowOthers((current) => !current)}
    >{showOthers ? t('hideOtherIslands') : `${t('otherIslands')} (${others.length})`}</button>}
    {showOthers && others.map(button)}
  </div>;
}
