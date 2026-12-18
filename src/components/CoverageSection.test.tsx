import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import type { GrowthMilestone, GrowthPlanningResult } from '../calculations/planning';
import { createIsland } from '../island';
import { CoverageSection } from './CoverageSection';

const emptyPopulations = {
  eco: [0, 0, 0, 0],
  tycoon: [0, 0, 0, 0],
  tech: [0, 0, 0],
};
const gap = {
  goodId: 'fishery' as const,
  required: 1,
  capacity: 0,
  remaining: 1,
  baselineRequired: 0,
  previousRequired: 0,
  checkpointRequired: 1,
  addedHere: 1,
  chains: [{
    source: { faction: 'eco' as const, tier: 0, goodId: 'fishery' as const },
    faction: 'eco' as const,
    rootNodeId: 'ecoFish',
    pathNodeIds: ['ecoFish'],
    required: 1,
    baselineRequired: 0,
    previousRequired: 0,
    addedHere: 1,
  }],
};

function milestone(tier: number, complete: boolean): GrowthMilestone {
  const populationAfter = {
    ...emptyPopulations,
    eco: tier === 1 ? [80, 0, 0, 0] : [160, 400, 0, 0],
  };
  return {
    id: `eco-${tier}-step`,
    kind: tier === 1 ? 'expand' : 'ascend',
    faction: 'eco',
    tier,
    populationBefore: emptyPopulations,
    populationAfter,
    gate: null,
    unlockedGoodIds: [],
    unlocksAscensionTo: null,
    checkpointPopulation: null,
    housesToBuild: 0,
    gaps: complete ? [] : [gap],
    complete,
    current: !complete,
  };
}

test('keeps the first four milestone gaps as cards and the rest as later gaps', () => {
  const first = milestone(1, false);
  const goodIds = [
    'fishery',
    'teaPlantation',
    'riceFarm',
    'farmhouse',
    'healthFoodFactory',
  ] as const;
  const manyGaps: GrowthPlanningResult = {
    baseline: { gaps: [], complete: true, current: false },
    sequences: {
      eco: [{ ...first, gaps: goodIds.map((goodId) => ({ ...gap, goodId })) }],
      tycoon: [],
      tech: [],
    },
  };

  render(<CoverageSection islands={[]} planning={manyGaps} ignoredDemands={[]} onIgnoreDemand={vi.fn()} onApplyBuilding={vi.fn()} />);
  fireEvent.click(screen.getByRole('tab', { name: 'Show Eco Workers coverage' }));

  expect(document.querySelectorAll('.bottleneck-card')).toHaveLength(4);
  expect(screen.getByTestId('coverage-later-gaps')).toHaveTextContent('Health food factory');
});

test('puts the houses to build first and keeps the row at four cards', () => {
  const first = milestone(1, false);
  const goodIds = ['fishery', 'teaPlantation', 'riceFarm', 'farmhouse'] as const;
  const withHouses: GrowthPlanningResult = {
    baseline: { gaps: [], complete: true, current: false },
    sequences: {
      eco: [{ ...first, housesToBuild: 10, gaps: goodIds.map((goodId) => ({ ...gap, goodId })) }],
      tycoon: [],
      tech: [],
    },
  };

  render(<CoverageSection islands={[]} planning={withHouses} ignoredDemands={[]} onIgnoreDemand={vi.fn()} onApplyBuilding={vi.fn()} />);
  fireEvent.click(screen.getByRole('tab', { name: 'Show Eco Workers coverage' }));

  const cards = document.querySelectorAll('.bottleneck-card');
  expect(cards).toHaveLength(4);
  expect(cards[0]).toHaveTextContent('1. Build 10 Eco houses');
  expect(cards[0]).toHaveTextContent('+80 Workers at full occupancy');
  expect(cards[1]).toHaveTextContent('2. Fishery');
  expect(screen.getByTestId('coverage-later-gaps')).toHaveTextContent('Vegetable farm');
});

function planning(firstComplete: boolean, secondComplete: boolean): GrowthPlanningResult {
  return {
    baseline: { gaps: [], complete: true, current: false },
    sequences: {
      eco: [milestone(1, firstComplete), milestone(2, secondComplete)],
      tycoon: [],
      tech: [],
    },
  };
}

test('advances a selected faction context, then falls back to Current', async () => {
  const props = { islands: [createIsland('Actual')], ignoredDemands: [], onIgnoreDemand: vi.fn(), onApplyBuilding: vi.fn() };
  const view = render(<CoverageSection {...props} planning={planning(false, false)} />);
  fireEvent.click(screen.getByRole('tab', { name: 'Show Eco Workers coverage' }));
  expect(screen.getByTestId('coverage-scenario-summary')).toHaveTextContent('1 gap');
  expect(screen.getByTestId('coverage-scenario-summary')).not.toHaveTextContent('1 gaps');

  view.rerender(<CoverageSection {...props} planning={planning(true, false)} />);
  expect(screen.getByRole('tab', { name: 'Show Eco Employees coverage' }))
    .toHaveAttribute('aria-selected', 'true');

  view.rerender(<CoverageSection {...props} planning={planning(true, true)} />);
  await waitFor(() => expect(screen.getByRole('tab', { name: 'Show Current coverage' }))
    .toHaveAttribute('aria-selected', 'true'));

  view.rerender(<CoverageSection {...props} planning={planning(false, false)} />);
  expect(screen.getByRole('tab', { name: 'Show Current coverage' }))
    .toHaveAttribute('aria-selected', 'true');
});

test('moves context selection and focus with the existing tab keyboard pattern', () => {
  render(<CoverageSection
    islands={[createIsland('Actual')]}
    planning={planning(false, false)}
    ignoredDemands={[]}
    onIgnoreDemand={vi.fn()}
    onApplyBuilding={vi.fn()}
  />);
  const current = screen.getByRole('tab', { name: 'Show Current coverage' });
  const eco = screen.getByRole('tab', { name: 'Show Eco Workers coverage' });

  current.focus();
  fireEvent.keyDown(current, { key: 'ArrowRight' });

  expect(eco).toHaveAttribute('aria-selected', 'true');
  expect(eco).toHaveFocus();
  expect(eco).toHaveAttribute('tabindex', '0');
  expect(current).toHaveAttribute('tabindex', '-1');

  fireEvent.keyDown(eco, { key: 'Home' });
  expect(current).toHaveFocus();
  expect(current).toHaveAttribute('aria-selected', 'true');
});

test('explains a blocked ascension without showing next-tier cards', () => {
  const blocked = {
    ...milestone(2, false),
    gate: { required: 144, available: 80, met: false },
    gaps: [],
  };
  const blockedPlanning: GrowthPlanningResult = {
    baseline: { gaps: [], complete: true, current: false },
    sequences: { eco: [blocked], tycoon: [], tech: [] },
  };

  render(<CoverageSection
    islands={[]}
    planning={blockedPlanning}
    ignoredDemands={[]}
    onIgnoreDemand={vi.fn()}
    onApplyBuilding={vi.fn()}
  />);
  fireEvent.click(screen.getByRole('tab', { name: 'Show Eco Employees coverage' }));

  expect(screen.getByTestId('coverage-scenario-summary'))
    .toHaveTextContent('Reach 144 Workers to unlock Employees');
  expect(screen.getByText(/Increase the actual Workers population/)).toBeInTheDocument();
  expect(document.querySelector('.bottleneck-card')).toBeNull();
});
