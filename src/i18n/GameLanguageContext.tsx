import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { PreferenceStorage } from '../preference-storage';
import {
  DEFAULT_GAME_LANGUAGE,
  GAME_LANGUAGES,
  isGameLanguage,
  type GameLanguage,
} from './game-terms';
import { uiText, type UiStringKey } from './ui-strings';
import { uiFormat, type UiTemplateKey } from './ui-templates';

export const GAME_LANGUAGE_STORAGE_KEY = 'anno2070-game-language';

type GameLanguageContextValue = Readonly<{
  language: GameLanguage;
  setLanguage: (language: GameLanguage) => void;
  t: (key: UiStringKey) => string;
  tf: (key: UiTemplateKey, vars?: Record<string, string | number>) => string;
}>;

const GameLanguageContext = createContext<GameLanguageContextValue>({
  language: DEFAULT_GAME_LANGUAGE,
  setLanguage: () => {},
  t: (key) => uiText(key, DEFAULT_GAME_LANGUAGE),
  tf: (key, vars) => uiFormat(key, DEFAULT_GAME_LANGUAGE, vars),
});

function loadStoredLanguage(storage: Pick<Storage, 'getItem'>): GameLanguage {
  try {
    const raw = storage.getItem(GAME_LANGUAGE_STORAGE_KEY);
    return isGameLanguage(raw) ? raw : DEFAULT_GAME_LANGUAGE;
  } catch {
    return DEFAULT_GAME_LANGUAGE;
  }
}

function saveStoredLanguage(storage: Pick<Storage, 'setItem'>, language: GameLanguage): void {
  try {
    storage.setItem(GAME_LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Ignore storage write failures (e.g. private browsing quota errors).
  }
}

export function GameLanguageProvider({
  children,
  initialLanguage,
}: {
  children: ReactNode;
  initialLanguage?: GameLanguage;
}) {
  const storage = useContext(PreferenceStorage);
  const [language, setLanguageState] = useState<GameLanguage>(
    () => initialLanguage ?? loadStoredLanguage(storage),
  );

  const setLanguage = useCallback((next: GameLanguage) => {
    setLanguageState(next);
    saveStoredLanguage(storage, next);
  }, [storage]);

  const t = useCallback((key: UiStringKey) => uiText(key, language), [language]);
  const tf = useCallback(
    (key: UiTemplateKey, vars?: Record<string, string | number>) => uiFormat(key, language, vars),
    [language],
  );
  const value = useMemo(() => ({ language, setLanguage, t, tf }), [language, setLanguage, t, tf]);

  return (
    <GameLanguageContext.Provider value={value}>
      {children}
    </GameLanguageContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useGameLanguage(): GameLanguageContextValue {
  return useContext(GameLanguageContext);
}

export function GameLanguageSelect({
  className,
  id,
}: {
  className?: string;
  id?: string;
}) {
  const { language, setLanguage } = useGameLanguage();

  return (
    <select
      id={id}
      className={className}
      aria-label="Game terminology language"
      title="Anno 2070 game terminology language"
      value={language}
      onChange={(event) => {
        const next = event.target.value;
        if (isGameLanguage(next)) setLanguage(next);
      }}
    >
      {GAME_LANGUAGES.map((option) => (
        <option key={option.code} value={option.code}>
          {option.flag} {option.label}
        </option>
      ))}
    </select>
  );
}
