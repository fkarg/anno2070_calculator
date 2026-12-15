import { fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, test } from 'vitest';

import {
  addBuilding,
  addIsland,
  input,
  productionCheckbox,
  renderApp,
  replaceInput,
  requiredBuildings,
  setGrowthResidenceTarget,
  setIslandHouses,
} from './test/app-test-utils';

beforeEach(() => localStorage.clear());

const productionProductivity = (id: string) => document.querySelector(`[data-testid="production-node-${id}"] .production-node__productivity`)!;

describe('production controls', () => {
  test('propagates a productivity edit immediately through a supply chain', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '100', true);

    expect(requiredBuildings('ecoHealthFood')).toHaveTextContent('2.33');
    expect(requiredBuildings('ecoVegetablesHealthFood')).toHaveTextContent('4.66');

    // Production is read-only: its Prod % follows the owned buildings.
    addBuilding(0, 'healthFoodFactory');
    await replaceInput(input('island-0-productivity-healthFoodFactory'), '200');

    expect(productionProductivity('ecoHealthFood')).toHaveTextContent('200%');
    expect(document.getElementById('ecoHealthFood-productivity')).toBeNull();
    expect(requiredBuildings('ecoHealthFood')).toHaveTextContent('1.17');
    expect(requiredBuildings('ecoVegetablesHealthFood')).toHaveTextContent('2.33');
  });

  test('keeps current Production demand separate from a larger Growth target', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '10', true);
    await setGrowthResidenceTarget('eco', '100');

    expect(requiredBuildings('ecoFish')).toHaveTextContent('0.42');
  });

  test('applies recycling and whole-building rounding automatically', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '100');
    await replaceInput(input('island-0-eco-population-3'), '1200');

    const serviceBots = requiredBuildings('ecoServiceBots');
    expect(serviceBots).toHaveTextContent('1.8');

    fireEvent.click(productionCheckbox(1));
    expect(serviceBots).toHaveTextContent('1.53');

    fireEvent.click(productionCheckbox(0));
    expect(serviceBots).toHaveTextContent('2');
    expect(requiredBuildings('ecoMicrochipsServiceBots')).toHaveTextContent('1');
  });
});
