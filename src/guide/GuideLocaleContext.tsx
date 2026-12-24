import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import type { NonEnglishGameLanguage } from '../i18n/building-translations';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import type { GuideLocale } from './guide-locale-types';

const LOADERS: Readonly<Record<NonEnglishGameLanguage, () => Promise<{ default: GuideLocale }>>> = {
  de: () => import('./locales/de'),
  fr: () => import('./locales/fr'),
  es: () => import('./locales/es'),
  it: () => import('./locales/it'),
  pl: () => import('./locales/pl'),
  cs: () => import('./locales/cs'),
  ru: () => import('./locales/ru'),
};

const cache = new Map<NonEnglishGameLanguage, GuideLocale>();

const GuideLocaleContext = createContext<GuideLocale | null>(null);

export function GuideLocaleProvider({ children }: { children: ReactNode }) {
  const { language } = useGameLanguage();
  const [loaded, setLoaded] = useState<{ language: NonEnglishGameLanguage; locale: GuideLocale } | null>(() => {
    if (language === 'en') return null;
    const cached = cache.get(language);
    return cached ? { language, locale: cached } : null;
  });

  useEffect(() => {
    if (language === 'en') return;
    if (cache.has(language)) return;
    let cancelled = false;
    void LOADERS[language]().then(({ default: locale }) => {
      cache.set(language, locale);
      if (!cancelled) setLoaded({ language, locale });
    });
    return () => { cancelled = true; };
  }, [language]);

  const activeLocale = language === 'en'
    ? null
    : (cache.get(language) ?? (loaded?.language === language ? loaded.locale : null));

  return (
    <GuideLocaleContext.Provider value={activeLocale}>
      {children}
    </GuideLocaleContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useGuideLocale(): GuideLocale | null {
  return useContext(GuideLocaleContext);
}
