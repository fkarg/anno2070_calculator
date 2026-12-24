import { ISLAND_REQUIREMENTS, OPEN_FERTILITY_SLOT } from '../calculations/building-data';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import { localizedRequirementLabel } from '../i18n/game-terms';

type FertilityPickerProps = {
  islandName: string;
  underwater: boolean;
  fertilities: readonly string[];
  onToggle: (requirementId: string) => void;
};

export function FertilityPicker({ islandName, underwater, fertilities, onToggle }: FertilityPickerProps) {
  const { language } = useGameLanguage();
  const applicable = ISLAND_REQUIREMENTS.filter((requirement) =>
    requirement.placement === (underwater ? 'underwater' : 'land'));
  const slotOpen = fertilities.includes(OPEN_FERTILITY_SLOT);

  const option = (requirement: typeof applicable[number]) => {
    const present = fertilities.includes(requirement.id);
    const displayLabel = localizedRequirementLabel(requirement.id, language);
    return (
      <button
        key={requirement.id}
        type="button"
        className={`fertility-picker__option${present ? ' fertility-picker__option--present' : ''}`}
        aria-pressed={present}
        aria-label={`${islandName} ${requirement.label}: ${present ? 'present' : 'not present'}`}
        title={displayLabel}
        onClick={() => onToggle(requirement.id)}
      >
        <img src={`/assets/${requirement.image}`} alt="" width="28" height="28" />
      </button>
    );
  };

  return (
    <>
      <fieldset className="fertility-picker">
        <legend>Fertilities (click what the island has)</legend>
        <div className="fertility-picker__options">
          {applicable.filter((requirement) => requirement.kind === 'fertility').map(option)}
          {!underwater && (
            <button
              type="button"
              className={`fertility-picker__option${slotOpen ? ' fertility-picker__option--present' : ''}`}
              aria-pressed={slotOpen}
              aria-label={`${islandName} open fertility slot: ${slotOpen ? 'available' : 'none'}`}
              title="Open fertility slot: can be filled with any seed item"
              onClick={() => onToggle(OPEN_FERTILITY_SLOT)}
            >
              <img src="/assets/ui/open-fertility.png" alt="" width="28" height="28" />
            </button>
          )}
        </div>
      </fieldset>
      <fieldset className="fertility-picker">
        <legend>Deposits &amp; build sites</legend>
        <div className="fertility-picker__options">
          {applicable.filter((requirement) => requirement.kind === 'deposit').map(option)}
        </div>
      </fieldset>
    </>
  );
}
