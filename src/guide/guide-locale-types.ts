import type { ReactNode } from 'react';

export type GuideChrome = Readonly<{
  title: string;
  subtitle: string;
  backToCalculator: string;
  shotBadge: string;
  shotEnglishHint: string;
  shotClickFullSize: string;
  calloutTry: string;
  calloutTip: string;
  calloutNote: string;
  liveBadge: string;
  liveReset: string;
  liveNote: string;
  glossaryWordCol: string;
  glossaryMeaningCol: string;
  glossaryAliasesCol: string;
  glossaryAllLanguages: string;
}>;

export type GuideLocale = Readonly<{
  chrome: GuideChrome;
  tabs: Readonly<Partial<Record<string, Readonly<{ title: string; intro: string }>>>>;
  sections: Readonly<Partial<Record<string, Readonly<{ title: string; body: ReactNode }>>>>;
  glossary: Readonly<Partial<Record<string, Readonly<{ meaning: string; aliases?: string }>>>>;
}>;
