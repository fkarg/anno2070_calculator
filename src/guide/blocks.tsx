import type { ReactNode } from 'react';

import { useGuideLocale } from './GuideLocaleContext';

// Building blocks for guide pages.

export type TermKind = 'short' | 'spare' | 'import' | 'export' | 'bought' | 'covered' | 'stockpile' | 'needed' | 'made';

// A vocabulary word in the calculator's own colour.
export function Term({ kind, children }: { kind: TermKind; children?: ReactNode }) {
  return <span className={`guide-term guide-term--${kind}`}>{children ?? kind}</span>;
}

export function Shot({ name, children }: { name: string; children: ReactNode }) {
  const locale = useGuideLocale();
  const badge = locale?.chrome.shotBadge ?? 'Screenshot';
  const englishHint = locale?.chrome.shotEnglishHint;
  const clickFullSize = locale?.chrome.shotClickFullSize ?? 'Click to open full size.';
  return <figure className="guide-shot">
    <a href={`/guide/${name}.png`} target="_blank" rel="noopener" title={clickFullSize}>
      <img src={`/guide/${name}.png`} alt={`${badge}: ${children}`} loading="lazy" />
    </a>
    <figcaption>
      <span className="guide-shot__badge">{badge}</span>{' '}
      {children}{' '}
      <span className="guide-shot__hint">{englishHint ? `${englishHint} · ` : ''}{clickFullSize}</span>
    </figcaption>
  </figure>;
}

export function Callout({ kind, children }: { kind: 'try' | 'tip' | 'note'; children: ReactNode }) {
  const locale = useGuideLocale();
  const label = {
    try: locale?.chrome.calloutTry ?? 'Try it',
    tip: locale?.chrome.calloutTip ?? 'Tip',
    note: locale?.chrome.calloutNote ?? 'Good to know',
  }[kind];
  return <aside className={`guide-callout guide-callout--${kind}`}><strong>{label}</strong> {children}</aside>;
}

// "Your options": each option names the place in the calculator first.
export function Options({ items }: { items: readonly [where: ReactNode, what: ReactNode][] }) {
  return <ul className="guide-options">
    {items.map(([where, what], index) => <li key={index}><span className="guide-options__where">{where}</span> {what}</li>)}
  </ul>;
}

