import type { IgnoredDemandSource } from '../calculations/demand-policy';
import { useGameLanguage } from '../i18n/GameLanguageContext';
import { demandSourceLabel } from './demand-source-label';

type Props = {
  sources: readonly IgnoredDemandSource[];
  onIgnore: (source: IgnoredDemandSource) => void;
};

export function DemandSourceActions({ sources, onIgnore }: Props) {
  const { language, t } = useGameLanguage();
  if (sources.length === 0) return null;
  return <ul className="demand-source-actions">
    {sources.map((source) => {
      const label = demandSourceLabel(source, language);
      const englishLabel = demandSourceLabel(source);
      return <li key={`${source.faction}-${source.tier}-${source.goodId}`}>
        <span>{label}</span>
        <button type="button" aria-label={`Ignore ${englishLabel} everywhere`} onClick={() => onIgnore(source)}>{t('ignore')}</button>
      </li>;
    })}
  </ul>;
}
