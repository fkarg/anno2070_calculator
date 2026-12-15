import { beforeEach, describe, expect, test } from 'vitest';

import { addBuilding, addIsland, input, renderApp, replaceInput, requiredBuildings, setIslandHouses } from './test/app-test-utils';

beforeEach(() => localStorage.clear());

describe('invalid production inputs', () => {
  test('invalid productivity suppresses only its dependent production chain', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '100', true);
    await setIslandHouses(0, 'tycoon', '100', true);
    addBuilding(0, 'fishery');
    const productivity = input('island-0-productivity-fishery');

    // Production follows the island Prod %, so an invalid one blanks every
    // fishery row and nothing else.
    await replaceInput(productivity, '');

    expect(productivity).toHaveAttribute('aria-invalid', 'true');
    expect(requiredBuildings('ecoFish')).toHaveTextContent('—');
    expect(requiredBuildings('tycoonFish')).toHaveTextContent('—');
    expect(requiredBuildings('ecoTea')).toHaveTextContent('4.17');
  });

  test('invalid population suppresses only that faction', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'tycoon', '100', true);

    await setIslandHouses(0, 'eco', 'invalid', true);

    expect(requiredBuildings('ecoFish')).toHaveTextContent('—');
    expect(requiredBuildings('tycoonFish')).toHaveTextContent('4.18');
  });
});
