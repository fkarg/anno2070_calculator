import { useEffect, useState } from 'react';

import { GameLanguageProvider, GameLanguageSelect } from '../i18n/GameLanguageContext';
import { GUIDE_TABS, type GuideTab } from './content';

// A hash names a tab or a section inside one, so "?" links can deep-link.
function tabForHash(hash: string): GuideTab {
  const id = hash.replace(/^#/, '');
  return GUIDE_TABS.find((tab) => tab.id === id || tab.sections.some((section) => section.id === id))
    ?? GUIDE_TABS[0];
}

function GuideContent() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const tab = tabForHash(hash);
  const target = hash.replace(/^#/, '');
  useEffect(() => {
    if (target !== tab.id) document.getElementById(target)?.scrollIntoView();
  }, [target, tab.id]);

  return (
    <main className="calculator-shell guide">
      <header className="guide__header">
        <div>
          <h1>Calculator guide</h1>
          <p>How the Anno 2070 Deep Ocean calculator works and how to read it</p>
        </div>
        <div className="guide__header-actions">
          <GameLanguageSelect className="guide__language" />
          <a href="/">Back to the calculator</a>
        </div>
      </header>
      <nav className="guide__tabs" aria-label="Guide topics">
        {GUIDE_TABS.map((item) => (
          <a key={item.id} href={`#${item.id}`} aria-current={item.id === tab.id ? 'page' : undefined}>{item.title}</a>
        ))}
      </nav>
      <article className="calculator-section guide__content" aria-labelledby="guide-tab-title">
        <h2 id="guide-tab-title">{tab.title}</h2>
        <p className="guide__intro">{tab.intro}</p>
        {tab.sections.map((section) => (
          <section key={section.id} id={section.id} className={`guide__section${section.id === target ? ' guide__section--target' : ''}`}>
            <h3><a href={`#${section.id}`}>{section.title}</a></h3>
            {section.body}
          </section>
        ))}
      </article>
    </main>
  );
}

export function Guide() {
  return (
    <GameLanguageProvider>
      <GuideContent />
    </GameLanguageProvider>
  );
}
