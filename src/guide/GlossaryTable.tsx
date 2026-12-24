import { useState } from 'react';

import { GAME_LANGUAGES, type GameLanguage } from '../i18n/game-terms';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import { uiText, type UiStringKey } from '../i18n/ui-strings';
import { uiFormat, type UiTemplateKey } from '../i18n/ui-templates';
import { Term, type TermKind } from './blocks';

export type GlossaryEntry = Readonly<{
  word: string;
  kind?: TermKind;
  meaning: string;
  aliases: string;
  uiKey?: UiStringKey;
  templateKey?: UiTemplateKey;
}>;

function localizedGlossaryWord(entry: GlossaryEntry, language: GameLanguage): string | null {
  if (entry.uiKey) return uiText(entry.uiKey, language);
  if (entry.templateKey) return uiFormat(entry.templateKey, language);
  return null;
}

export function GlossaryTable({ entries }: { entries: readonly GlossaryEntry[] }) {
  const { language } = useGameLanguage();
  const [matrixOpen, setMatrixOpen] = useState(false);
  const activeLanguage = GAME_LANGUAGES.find((item) => item.code === language);
  const translatedEntries = entries.filter((entry) => entry.uiKey || entry.templateKey);

  return (
    <>
      <table className="guide__glossary">
        <thead>
          <tr>
            <th>Word</th>
            {language !== 'en' && activeLanguage && (
              <th>{activeLanguage.flag} {activeLanguage.label}</th>
            )}
            <th>Meaning</th>
            <th>Also seen as</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const localized = language !== 'en' ? localizedGlossaryWord(entry, language) : null;
            return (
              <tr key={entry.word}>
                <th scope="row">{entry.kind ? <Term kind={entry.kind}>{entry.word}</Term> : entry.word}</th>
                {language !== 'en' && (
                  <td>{localized ? (entry.kind ? <Term kind={entry.kind}>{localized}</Term> : <strong>{localized}</strong>) : '—'}</td>
                )}
                <td>{entry.meaning}</td>
                <td>{entry.aliases}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <details
        className="guide__glossary-languages"
        open={matrixOpen}
        onToggle={(event) => setMatrixOpen(event.currentTarget.open)}
      >
        <summary>Glossary terms across all UI languages</summary>
        {matrixOpen && (
          <div className="guide__glossary-scroll">
            <table className="guide__glossary guide__glossary--matrix">
              <thead>
                <tr>
                  <th>English</th>
                  {GAME_LANGUAGES.filter((item) => item.code !== 'en').map((item) => (
                    <th key={item.code}>{item.flag} {item.code.toUpperCase()}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {translatedEntries.map((entry) => (
                  <tr key={entry.word}>
                    <td>{entry.kind ? <Term kind={entry.kind}>{entry.word}</Term> : entry.word}</td>
                    {GAME_LANGUAGES.filter((item) => item.code !== 'en').map((item) => (
                      <td key={item.code}>{localizedGlossaryWord(entry, item.code)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </>
  );
}
