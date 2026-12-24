import { useEffect, useRef } from 'react';

import { BUILDINGS, isArrcBuilding, type BuildingId } from '../calculations/building-data';
import {
  MODIFIER_KINDS,
  MODIFIER_LABELS,
  modifiedBuildings,
  parseModifierPercent,
  type BuildingModifiers,
} from '../calculations/modifiers';
import type { EditableNumber } from '../model';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import { localizedBuildingLabel } from '../i18n/game-terms';
import { NumericInput } from './NumericInput';

const ALL_BUILDINGS = (Object.keys(BUILDINGS) as BuildingId[])
  .sort((left, right) => BUILDINGS[left].label.localeCompare(BUILDINGS[right].label));

type Props = {
  arrc?: boolean;
  title: string;
  idPrefix: string;
  modifiers: BuildingModifiers;
  onChange: (next: BuildingModifiers) => void;
  // Island dialogs also carry a flat ecobalance bonus.
  ecoBonus?: EditableNumber;
  onEcoBonusChange?: (next: EditableNumber) => void;
  onClose: () => void;
};

// Item and boon effects, kept off the main pages: a modal list of building
// types with their % changes to maintenance, energy and ecobalance.
export function ModifiersDialog({ arrc, title, idPrefix, modifiers, onChange, ecoBonus, onEcoBonusChange, onClose }: Props) {
  const { language, t } = useGameLanguage();
  const dialog = useRef<HTMLDivElement>(null);
  // Focus once on open; edits re-render with a new onClose, which must not refocus.
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    dialog.current?.querySelector<HTMLElement>('select, input, button')?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const rows = modifiedBuildings(modifiers).sort((left, right) => BUILDINGS[left].label.localeCompare(BUILDINGS[right].label));
  const setEntry = (buildingId: BuildingId, kind: typeof MODIFIER_KINDS[number], raw: string) => onChange({
    ...modifiers,
    [kind]: { ...modifiers[kind], [buildingId]: { raw, value: parseModifierPercent(raw) } },
  });
  const add = (buildingId: BuildingId) => onChange(Object.fromEntries(MODIFIER_KINDS.map((kind) => [
    kind, { ...modifiers[kind], [buildingId]: { raw: '0', value: 0 } },
  ])) as BuildingModifiers);
  const remove = (buildingId: BuildingId) => onChange(Object.fromEntries(MODIFIER_KINDS.map((kind) => [
    kind, Object.fromEntries(Object.entries(modifiers[kind]).filter(([id]) => id !== buildingId)),
  ])) as BuildingModifiers);

  return (
    <div className="modifiers-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={dialog} className="modifiers-dialog" role="dialog" aria-modal="true" aria-labelledby={`${idPrefix}modifiers-title`}>
        <header>
          <h2 id={`${idPrefix}modifiers-title`}>{title}</h2>
          <button type="button" onClick={onClose}>{t('close')}</button>
        </header>
        <p className="modifiers-dialog__hint">
          Enter item or boon effects as % changes to a building's own values: −20 maintenance is 20% less upkeep,
          +10 energy on a power plant is 10% more output. Global and island modifiers add up. Productivity is the Prod % on each island.
        </p>
        {onEcoBonusChange && ecoBonus && (
          <div className="modifiers-dialog__eco">
            <NumericInput
              id={`${idPrefix}eco-bonus`}
              label="Island ecobalance offset / bonus (flat, e.g. −100 for polluted islands)"
              raw={ecoBonus.raw}
              valid={ecoBonus.value !== null}
              inputMode="decimal"
              onChange={(raw) => {
                const value = Number(raw.trim());
                onEcoBonusChange({ raw, value: raw.trim() !== '' && Number.isFinite(value) ? value : null });
              }}
            />
          </div>
        )}
        {rows.length > 0 && (
          <table className="modifiers-dialog__table">
            <thead>
              <tr><th>{t('building')}</th>{MODIFIER_KINDS.map((kind) => <th key={kind}>{t(kind)} %</th>)}<th /></tr>
            </thead>
            <tbody>
              {rows.map((buildingId) => (
                <tr key={buildingId}>
                  <th scope="row">
                    <img src={`/assets/${BUILDINGS[buildingId].image}`} alt="" width="20" height="20" />
                    {localizedBuildingLabel(buildingId, language)}
                  </th>
                  {MODIFIER_KINDS.map((kind) => {
                    const entry = modifiers[kind][buildingId] ?? { raw: '0', value: 0 };
                    return <td key={kind}>
                      <NumericInput
                        id={`${idPrefix}modifier-${buildingId}-${kind}`}
                        label={`${BUILDINGS[buildingId].label} ${MODIFIER_LABELS[kind].toLowerCase()} %`}
                        raw={entry.raw}
                        valid={entry.value !== null}
                        inputMode="decimal"
                        hideLabel
                        onChange={(raw) => setEntry(buildingId, kind, raw)}
                      />
                    </td>;
                  })}
                  <td>
                    <button type="button" aria-label={`Remove modifiers for ${BUILDINGS[buildingId].label}`} onClick={() => remove(buildingId)}>{t('remove')}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <label className="modifiers-dialog__add">
          <span>{t('addABuilding')}</span>
          <select value="" onChange={(event) => { if (event.target.value) add(event.target.value as BuildingId); }}>
            <option value="">{t('chooseABuilding')}</option>
            {ALL_BUILDINGS.filter((buildingId) => (arrc || !isArrcBuilding(buildingId)) && !rows.includes(buildingId)).map((buildingId) => (
              <option key={buildingId} value={buildingId}>{localizedBuildingLabel(buildingId, language)}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
