import { BUILDINGS, isArrcBuilding, type BuildingId } from '../calculations/building-data';
import { CONSUMERS, CONSUMPTION, FUEL_CONSUMPTION, GOODS, producedGood, type GoodId } from '../calculations/goods';
import type { IslandBalances } from '../calculations/island-balance';
import { formatRequirement } from '../calculations/production';
import { canBuildOn, seedsOpenSlot, SEEDS_OPEN_SLOT, type IslandState } from '../island';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import { localizedBuildingLabel, localizedGoodLabel } from '../i18n/game-terms';

const icon = (id: BuildingId) => <img src={`/assets/${BUILDINGS[id].image}`} alt="" width="16" height="16" />;

type Props = {
  island: IslandState;
  buildingId: BuildingId;
  balances: IslandBalances;
  empire: IslandBalances;
  availableBuildings: ReadonlySet<BuildingId> | null;
  onAdd: (buildingId: BuildingId) => void;
};

export function IslandChainDetails({ island, buildingId, balances, empire, availableBuildings, onAdd }: Props) {
  const { language, t } = useGameLanguage();
  const output = producedGood(buildingId);
  const consumers = output === null ? [] : CONSUMERS.get(output)?.filter((id) => island.arrc || !isArrcBuilding(id)) ?? [];
  const amount = (value: number | null | undefined) => value === null ? '—' : formatRequirement(value ?? 0);
  const localSupply = (goodId: GoodId) => {
    const bought = balances[goodId]?.bought;
    return <small>
      {amount(balances[goodId]?.capacity)} made · {bought !== 0 && bought !== undefined && <>{amount(bought)} bought · </>}
      {amount(balances[goodId]?.demand)} needed here
    </small>;
  };
  const empireDemand = (goodId: GoodId) => {
    const demand = empire[goodId] === undefined ? 0 : empire[goodId].demand;
    const localDemand = balances[goodId] === undefined ? 0 : balances[goodId].demand;
    return demand !== localDemand && <small>{amount(demand)} needed overall</small>;
  };

  const addAction = (id: BuildingId, showName = true) => {
    const label = localizedBuildingLabel(id, language);
    const owned = (island.owned[id]?.value ?? 0) > 0;
    const name = showName ? `${label} · ` : '';
    if (!canBuildOn(island, id)) return <small>{name}Check placement or resources in Configure</small>;
    if (!owned && availableBuildings !== null && !availableBuildings.has(id)) {
      return <small>{name}Locked or unverified</small>;
    }
    return <button type="button" aria-label={`Add one ${BUILDINGS[id].label} on ${island.name}`} onClick={() => onAdd(id)}>
      {icon(id)}+1 {label}{seedsOpenSlot(island, id) && ` · ${SEEDS_OPEN_SLOT}`}
    </button>;
  };

  const inputList = (id: BuildingId, omitActionsFor: GoodId | null = null) => {
    const inputs = [...(CONSUMPTION.get(id) ?? []), ...(FUEL_CONSUMPTION[id] ?? [])];
    if (inputs.length === 0) return null;
    return <ul>
      {inputs.map(({ goodId, rate }) => <li key={goodId}>
        <strong>{icon(goodId)}{localizedGoodLabel(goodId, language)}</strong>
        <small>{formatRequirement(rate)} producer equivalents per building at 100%</small>
        {goodId !== omitActionsFor && <>
          {localSupply(goodId)}
          {GOODS.get(goodId)?.producers.filter(({ buildingId }) => island.arrc || !isArrcBuilding(buildingId)).map((producer) => <span className="island-chain__action" key={producer.buildingId}>
            {addAction(producer.buildingId)}
          </span>)}
        </>}
      </li>)}
    </ul>;
  };

  return <div className="island-chain">
    {output !== null && <p className="island-chain__consumer-heading">
      <strong>{icon(output)}{localizedGoodLabel(output, language)}</strong>
      {localSupply(output)}
      {empireDemand(output)}
    </p>}
    {(CONSUMPTION.has(buildingId) || FUEL_CONSUMPTION[buildingId] !== undefined) && <section>
      <h5>{t('inputs')}</h5>
      {inputList(buildingId)}
    </section>}
    {consumers.length > 0 && <section>
      <h5>{t('usesThisOutput')}</h5>
      {consumers.map((consumer) => {
        const consumerOutput = producedGood(consumer);
        return <div className="island-chain__consumer" key={consumer}>
          <div className="island-chain__consumer-heading">
            <strong>{icon(consumer)}{localizedBuildingLabel(consumer, language)}</strong>
            {addAction(consumer, false)}
            {consumerOutput !== null && <>
              {localSupply(consumerOutput)}
              {empireDemand(consumerOutput)}
            </>}
          </div>
          {inputList(consumer, output)}
        </div>;
      })}
    </section>}
  </div>;
}
