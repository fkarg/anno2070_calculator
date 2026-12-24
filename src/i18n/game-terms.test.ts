import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ARRC_BUILDINGS, BUILDINGS, ISLAND_REQUIREMENTS, type BuildingId } from '../calculations/building-data';
import { FACTIONS, FACTION_CONFIGS } from '../model';
import { memoryStorage, PreferenceStorage } from '../preference-storage';
import {
  DEFAULT_GAME_LANGUAGE,
  GAME_LANGUAGES,
  isGameLanguage,
  localizedBuildingLabel,
  localizedRequirementLabel,
  localizedTierLabel,
  type GameLanguage,
} from './game-terms';
import { uiText } from './ui-strings';
import {
  GAME_LANGUAGE_STORAGE_KEY,
  GameLanguageProvider,
  GameLanguageSelect,
  useGameLanguage,
} from './GameLanguageContext';

describe('game-terms', () => {
  it('exposes the 8 official Anno 2070 game languages with flags and native labels', () => {
    expect(GAME_LANGUAGES).toEqual([
      { code: 'en', flag: '🇬🇧', label: 'English' },
      { code: 'de', flag: '🇩🇪', label: 'Deutsch' },
      { code: 'fr', flag: '🇫🇷', label: 'Français' },
      { code: 'es', flag: '🇪🇸', label: 'Español' },
      { code: 'it', flag: '🇮🇹', label: 'Italiano' },
      { code: 'pl', flag: '🇵🇱', label: 'Polski' },
      { code: 'cs', flag: '🇨🇿', label: 'Čeština' },
      { code: 'ru', flag: '🇷🇺', label: 'Русский' },
    ]);
    expect(DEFAULT_GAME_LANGUAGE).toBe('en');
    expect(isGameLanguage('de')).toBe(true);
    expect(isGameLanguage('jp')).toBe(false);
    expect(isGameLanguage(null)).toBe(false);
  });

  it('matches BUILDINGS labels exactly in English', () => {
    for (const id of Object.keys(BUILDINGS) as BuildingId[]) {
      expect(localizedBuildingLabel(id, 'en')).toBe(BUILDINGS[id].label);
    }
  });

  it('returns official Anno 2070 building names across supported languages', () => {
    const expectedFishery: Record<GameLanguage, string> = {
      en: 'Fishery',
      de: 'Fischerei',
      fr: 'Pêcherie',
      es: 'Piscifactoría',
      it: 'Area di pesca',
      pl: 'Hodowla ryb',
      cs: 'Rybárna',
      ru: 'Рыбозавод',
    };
    for (const [lang, expected] of Object.entries(expectedFishery) as [GameLanguage, string][]) {
      expect(localizedBuildingLabel('fishery', lang)).toBe(expected);
    }

    expect(localizedBuildingLabel('teaPlantation', 'de')).toBe('Teeplantage');
    expect(localizedBuildingLabel('teaPlantation', 'fr')).toBe('Plantation de thé');
    expect(localizedBuildingLabel('leisureCenter', 'de')).toBe('Parlament');
    expect(localizedBuildingLabel('corporateHq', 'de')).toBe('Konzernzentrale');
    expect(localizedBuildingLabel('depot1', 'de')).toBe('Warendepot (1)');
    expect(localizedBuildingLabel('depot2', 'de')).toBe('Warendepot (2)');
    expect(localizedBuildingLabel('depot3', 'de')).toBe('Warendepot (3)');
    expect(localizedBuildingLabel('ecoCityCenter', 'de')).toBe('Stadtzentrum (Eco)');
  });

  it('returns German Deep Ocean names and falls back cleanly for untranslated Deep Ocean and ARRC buildings', () => {
    expect(localizedBuildingLabel('geothermicPowerPlant', 'de')).toBe('Geothermiekraftwerk');
    expect(localizedBuildingLabel('bionicsFactory', 'de')).toBe('Bionik-Fabrik');
    expect(localizedBuildingLabel('scienceForum', 'de')).toBe('Wissenschaftsforum');

    // Deep Ocean building without a French translation falls back to English.
    expect(localizedBuildingLabel('bionicsFactory', 'fr')).toBe(BUILDINGS.bionicsFactory.label);

    // Every ARRC mod building falls back cleanly to its English label.
    for (const id of Object.keys(ARRC_BUILDINGS) as BuildingId[]) {
      expect(localizedBuildingLabel(id, 'de')).toBe(BUILDINGS[id].label);
      expect(localizedBuildingLabel(id, 'fr')).toBe(BUILDINGS[id].label);
    }
  });

  it('localizes faction population tier labels with English defaults', () => {
    for (const faction of FACTIONS) {
      FACTION_CONFIGS[faction].tierLabels.forEach((label, index) => {
        expect(localizedTierLabel(faction, index, 'en')).toBe(label);
      });
    }

    expect(localizedTierLabel('eco', 0, 'de')).toBe('Arbeiter');
    expect(localizedTierLabel('tycoon', 1, 'de')).toBe('Angestellte');
    expect(localizedTierLabel('eco', 2, 'fr')).toBe('Ingénieurs');
    expect(localizedTierLabel('tycoon', 3, 'fr')).toBe('Responsables');
    expect(localizedTierLabel('tech', 0, 'de')).toBe('Laboranten');
    expect(localizedTierLabel('tech', 1, 'de')).toBe('Forscher');
    expect(localizedTierLabel('tech', 2, 'de')).toBe('Genies');
    expect(localizedTierLabel('tech', 2, 'fr')).toBe('Génies');
    expect(localizedTierLabel('tech', 99, 'de')).toBe('');
  });

  it('localizes island requirement labels and falls back cleanly', () => {
    for (const requirement of ISLAND_REQUIREMENTS) {
      expect(localizedRequirementLabel(requirement.id, 'en')).toBe(requirement.label);
    }

    expect(localizedRequirementLabel('tea', 'de')).toBe('Tee');
    expect(localizedRequirementLabel('tea', 'fr')).toBe('Thé');
    expect(localizedRequirementLabel('manganeseNodule', 'de')).toBe('Manganknollen');
    expect(localizedRequirementLabel('copperDeposit', 'de')).toBe('Kupfervorkommen');
    expect(localizedRequirementLabel('damSlot', 'ru')).toBe('Dam slot');
    expect(localizedRequirementLabel('unknownRequirement', 'de')).toBe('unknownRequirement');
  });

  it('keeps distinct glossary concepts distinct across all 8 UI languages', () => {
    for (const { code } of GAME_LANGUAGES) {
      const core = [
        uiText('needed', code),
        uiText('made', code),
        uiText('short', code),
        uiText('spare', code),
        uiText('stockpile', code),
        uiText('headroom', code),
        uiText('covered', code),
      ].map((word) => word.trim().toLowerCase());
      for (const word of core) expect(word.length).toBeGreaterThan(0);
      expect(new Set(core).size).toBe(core.length);
    }
  });
});

function LanguageProbe() {
  const { language } = useGameLanguage();
  return createElement('div', null,
    createElement('span', { 'data-testid': 'current-lang' }, language),
    createElement('span', { 'data-testid': 'fishery-label' }, localizedBuildingLabel('fishery', language)),
    createElement(GameLanguageSelect),
  );
}

describe('GameLanguageProvider & GameLanguageSelect', () => {
  it('defaults to English and persists language changes in PreferenceStorage', async () => {
    const user = userEvent.setup();
    const storage = memoryStorage();

    const { unmount } = render(
      createElement(PreferenceStorage.Provider, { value: storage },
        createElement(GameLanguageProvider, null,
          createElement(LanguageProbe),
        ),
      ),
    );

    expect(screen.getByTestId('current-lang')).toHaveTextContent('en');
    expect(screen.getByTestId('fishery-label')).toHaveTextContent('Fishery');

    const select = screen.getByLabelText('Game terminology language');
    await user.selectOptions(select, 'de');

    expect(screen.getByTestId('current-lang')).toHaveTextContent('de');
    expect(screen.getByTestId('fishery-label')).toHaveTextContent('Fischerei');
    expect(storage.getItem(GAME_LANGUAGE_STORAGE_KEY)).toBe('de');

    // Remounting with the same storage restores the persisted language.
    unmount();
    render(
      createElement(PreferenceStorage.Provider, { value: storage },
        createElement(GameLanguageProvider, null,
          createElement(LanguageProbe),
        ),
      ),
    );

    expect(screen.getByTestId('current-lang')).toHaveTextContent('de');
    expect(screen.getByTestId('fishery-label')).toHaveTextContent('Fischerei');
  });

  it('ignores invalid stored language values and falls back to English', () => {
    const storage = memoryStorage();
    storage.setItem(GAME_LANGUAGE_STORAGE_KEY, 'klingon');

    render(
      createElement(PreferenceStorage.Provider, { value: storage },
        createElement(GameLanguageProvider, null,
          createElement(LanguageProbe),
        ),
      ),
    );

    expect(screen.getByTestId('current-lang')).toHaveTextContent('en');
  });
});
