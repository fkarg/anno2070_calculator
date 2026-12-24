import { useState, type ReactNode } from 'react';

import type { BuildingId } from '../calculations/building-data';
import type { IgnoredDemandSource } from '../calculations/demand-policy';
import { createModifiers } from '../calculations/modifiers';
import { CoverageSection } from '../components/CoverageSection';
import { IslandsSection } from '../components/IslandsSection';
import { stepOwnedBuilding, type IslandState } from '../island';
import { memoryStorage, PreferenceStorage } from '../preference-storage';
import { useGuideLocale } from './GuideLocaleContext';

const NO_MODIFIERS = createModifiers();

// The real calculator components on in-memory demo islands. Nothing here
// reads or writes the calculator's saved state.
export function LiveExample({ seed, coverage = false, children }: {
  seed: () => IslandState[];
  coverage?: boolean;
  children: ReactNode;
}) {
  const locale = useGuideLocale();
  const [islands, setIslands] = useState(seed);
  const [ignored, setIgnored] = useState<readonly IgnoredDemandSource[]>([]);
  const [storage] = useState(memoryStorage);
  const applyBuilding = (islandId: string, buildingId: BuildingId) => setIslands((current) => current.map(
    (candidate) => candidate.id === islandId ? stepOwnedBuilding(candidate, buildingId, 1) : candidate,
  ));

  return (
    <figure className="guide-live">
      <figcaption className="guide-live__caption">
        <span className="guide-live__badge">{locale?.chrome.liveBadge ?? 'Live example'}</span>
        <span>{children}</span>
        <button type="button" onClick={() => { setIslands(seed()); setIgnored([]); }}>{locale?.chrome.liveReset ?? 'Reset example'}</button>
      </figcaption>
      <p className="guide-live__note">{locale?.chrome.liveNote ?? 'Changes here stay in this example and never touch your calculator.'}</p>
      <PreferenceStorage.Provider value={storage}>
        {coverage && <CoverageSection
          islands={islands}
          planning={null}
          ignoredDemands={ignored}
          onIgnoreDemand={(source) => setIgnored((current) => [...current, source])}
          onApplyBuilding={applyBuilding}
        />}
        <IslandsSection
          islands={islands}
          ignoredDemands={ignored}
          globalModifiers={NO_MODIFIERS}
          onIslandsChange={(update) => setIslands(update)}
        />
      </PreferenceStorage.Provider>
    </figure>
  );
}
