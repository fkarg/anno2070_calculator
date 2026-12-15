import { fireEvent, within } from '@testing-library/react';
import { beforeEach, describe, expect, test } from 'vitest';

import { BUILDINGS } from './calculations/building-data';
import { PRODUCTION_NODES } from './calculations/production-data';
import {
  addBuilding,
  buttonWithLabel,
  addIsland,
  byTestId,
  input,
  productionCheckbox,
  productionRow,
  renderApp,
  replaceInput,
  requiredBuildings,
  setIslandHouses,
} from './test/app-test-utils';

beforeEach(() => localStorage.clear());

describe('production structure and impacts', () => {
  test('dims production trees nothing currently demands', async () => {
    renderApp();
    // Chains dim on zero requirement: population capped at Workers demands
    // no health food, whether the cap comes from the plan or from islands.
    addIsland();
    await setIslandHouses(0, 'eco', '100');
    fireEvent.click(buttonWithLabel('Configure island Island 1'));
    fireEvent.click(buttonWithLabel('Eco Workers', byTestId('island-0')));

    const healthFoodTree = productionRow('ecoHealthFood').closest('.production-tree')!;
    expect(healthFoodTree).toHaveClass('production-tree--inactive');

    fireEvent.click(buttonWithLabel('Eco Employees', byTestId('island-0')));

    expect(healthFoodTree).not.toHaveClass('production-tree--inactive');
  });

  test('renders all archived production fields as output-only live requirements', () => {
    renderApp();

    const rows = document.querySelectorAll<HTMLElement>('[data-testid^="production-node-"]');
    expect(rows).toHaveLength(88);
    const rowById = new Map([...rows].map((row) => [row.dataset.testid, row]));
    for (const node of PRODUCTION_NODES) {
      const row = rowById.get(`production-node-${node.id}`)!;
      const building = BUILDINGS[node.buildingId];
      expect(row.querySelector(`img[src="/assets/${building.image}"]`)).not.toBeNull();
      expect(row).toHaveTextContent(building.label);
    }
    const fishOutput = requiredBuildings('ecoFish');
    expect(fishOutput.tagName).toBe('OUTPUT');
    expect(fishOutput).toHaveAccessibleName('Fishery required buildings (Eco)');
    expect(fishOutput).toHaveTextContent('0');
    expect([...document.querySelectorAll('button')]
      .some((button) => /calculate/i.test(button.textContent ?? ''))).toBe(false);
  });

  test('renders intrinsic connector prefixes and every alternative at full demand', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '100', true);

    const connector = (id: string) => productionRow(id)
      .querySelector<HTMLElement>('[data-testid="tree-connector"]')!.textContent;
    expect(connector('ecoMicrochipsCommunicators')).toBe('├── ');
    expect(connector('ecoCopperCommunicators')).toBe('│   ├── ');
    expect(connector('ecoSandCommunicators')).toBe('│   └── ');
    expect(connector('ecoElectronicsRecyclerCommunicators')).toBe('└── ');

    expect(requiredBuildings('ecoMicrochipsCommunicators')).toHaveTextContent('2.36');
    expect(requiredBuildings('ecoElectronicsRecyclerCommunicators')).toHaveTextContent('1.57');
    const copper = productionRow('ecoCopperCommunicators');
    const tree = copper.closest('ol')!;
    expect(tree).toHaveAccessibleName('Electronics factory production tree');
    expect(tree).toContainElement(copper);
    expect(copper.querySelector('.visually-hidden')).toHaveTextContent('Level 3 dependency of Chip factory.');
    expect(document.querySelector('input[type="radio"]')).toBeNull();
  });

  test('updates direct and full-chain operating impacts and honors rounding', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '100');
    fireEvent.click(buttonWithLabel('Configure island Island 1'));
    fireEvent.click(buttonWithLabel('Eco Workers', byTestId('island-0')));
    await replaceInput(input('island-0-eco-population-0'), '251');

    const fish = productionRow('ecoFish');
    const impactLines = fish.querySelectorAll('.production-node__impact-line');
    expect(impactLines[0]).toHaveClass('production-node__impact-line--rounded');
    expect(impactLines[0])
      .toHaveTextContent('maintenance credits per minute:-10power:-2ecobalance:0');
    expect(impactLines[1]).toHaveClass('production-node__impact-line--fractional');
    expect(fish.querySelector('[data-testid="direct-operating-impact"]'))
      .toHaveTextContent('maintenance credits per minute:-5.02power:-1ecobalance:0');
    // Per-building costs sit inline below the building name.
    expect(fish.querySelector('[data-testid="per-building-operating-impact"]'))
      .toHaveTextContent('maintenance credits per minute:-5power:-1ecobalance:0');
    expect(byTestId('variant-ecoCommunicators-ecoMicrochipsCommunicators'))
      .toBeInTheDocument();
    expect(byTestId('variant-ecoCommunicators-ecoElectronicsRecyclerCommunicators'))
      .toBeInTheDocument();
    expect([...document.querySelectorAll('.production-tree__variants')]
      .some((variants) => variants.textContent?.includes('Full chain (rounded buildings)'))).toBe(true);
    expect(byTestId('variant-ecoFish-full')).toHaveTextContent('Fishery ×2');

    fireEvent.click(productionCheckbox(0));
    expect(impactLines[0])
      .toHaveTextContent('maintenance credits per minute:-10power:-2ecobalance:0');
    expect(fish.querySelector('[data-testid="direct-operating-impact"]'))
      .toHaveTextContent('maintenance credits per minute:-5.02');
    expect(requiredBuildings('ecoFish')).toHaveTextContent('2');

    fireEvent.click(buttonWithLabel('Eco Employees', byTestId('island-0')));
    await replaceInput(input('island-0-eco-population-1'), '600');
    const conventional = byTestId('variant-ecoCommunicators-ecoMicrochipsCommunicators');
    expect(conventional)
      .toHaveTextContent('maintenance credits per minute:-95power:-16ecobalance:-20');
    expect(conventional).toHaveTextContent('Electronics factory ×2');
    expect(conventional).toHaveTextContent('Chip factory ×2');
    expect(conventional).toHaveTextContent('Copper mine ×1');
    expect(conventional).toHaveTextContent('Sand extractor ×1');
    expect(byTestId('variant-ecoCommunicators-ecoElectronicsRecyclerCommunicators'))
      .toHaveTextContent('maintenance credits per minute:-200power:-43ecobalance:-8');
  });

  test('invalid alternate productivity suppresses only variants using that route', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '100', true);
    // An owned recycler with an invalid island Prod % blanks only its route.
    addIsland();
    fireEvent.click(buttonWithLabel('Configure island Island 2'));
    fireEvent.click(byTestId('island-1').querySelectorAll<HTMLInputElement>('.island-card__flags input[type="checkbox"]')[1]);
    fireEvent.click(within(byTestId('island-1')).getByRole('button', { name: 'Include locked or unverified' }));
    addBuilding(1, 'electronicsRecycler');
    await replaceInput(input('island-1-productivity-electronicsRecycler'), '');

    expect(byTestId('variant-ecoCommunicators-ecoMicrochipsCommunicators'))
      .not.toHaveTextContent('—');
    expect(byTestId('variant-ecoCommunicators-ecoElectronicsRecyclerCommunicators'))
      .toHaveTextContent('—');
  });

  test('island tier limits dim undemanded chains in Auto mode', async () => {
    renderApp();
    fireEvent.click([...document.querySelectorAll<HTMLButtonElement>('.islands-section button')]
      .find((button) => button.textContent === 'Add island')!);
    await setIslandHouses(0, 'eco', '100');
    fireEvent.click(buttonWithLabel('Configure island Island 1'));
    fireEvent.click(buttonWithLabel('Eco Workers', byTestId('island-0')));

    expect(productionRow('ecoHealthFood').closest('.production-tree')!)
      .toHaveClass('production-tree--inactive');
    expect(productionRow('ecoFish').closest('.production-tree')!)
      .not.toHaveClass('production-tree--inactive');
  });
});
