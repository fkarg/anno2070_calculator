import { fireEvent } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';

import { addBuilding, addIsland, buttonWithLabel, byTestId, input, renderApp, replaceInput, selectWorkspace, setIslandHouses } from './test/app-test-utils';

beforeEach(() => localStorage.clear());

test('keeps the residence overview above every workspace without redundant mirrored targets', () => {
  renderApp();
  const residences = document.querySelector('.population-section')!;

  expect(residences).toHaveTextContent('Residences & inhabitants');
  expect(residences).toHaveTextContent('Actual');
  expect(residences).not.toHaveTextContent('Target');
  expect(residences).toHaveTextContent('Headroom / limit');
  expect(residences.querySelectorAll('input')).toHaveLength(6);

  selectWorkspace('Growth');
  expect(document.querySelector('.population-section')).toBe(residences);
  expect(residences).toBeVisible();
  expect(document.querySelector('#workspace-growth .population-section')).toBeNull();
});

test('keeps mirrored Follow mode when actual inputs are invalid', async () => {
  renderApp();
  addIsland();
  await setIslandHouses(0, 'eco', 'invalid');

  const eco = document.querySelector('.population-faction--eco')!;
  expect(eco.querySelector('.population-faction__mode')).toHaveTextContent('Following actual tiers');
  expect(eco.querySelector('output[aria-label="Eco actual residences"]')).toHaveTextContent('—');
  expect(eco.querySelector('output[aria-label="Eco target residences"]')).toBeNull();
  expect(eco.querySelector('output[aria-label="Eco actual Workers"]')).toHaveTextContent('—');
  expect(eco.querySelector('output[aria-label="Eco target Workers"]')).toBeNull();
});

test('shows headroom and its chain limit for every population tier', async () => {
  renderApp();
  addIsland();
  fireEvent.click(buttonWithLabel('Configure island Island 1'));
  fireEvent.click(buttonWithLabel('Eco Workers', byTestId('island-0')));
  fireEvent.click(buttonWithLabel('Island 1 Tea: not present'));
  fireEvent.click(buttonWithLabel('Finish configuring island Island 1'));
  await setIslandHouses(0, 'eco', '100');

  addBuilding(0, 'fishery');
  await replaceInput(input('island-0-owned-fishery'), '5');
  addBuilding(0, 'teaPlantation');
  await replaceInput(input('island-0-owned-teaPlantation'), '5');

  expect(document.querySelector('.population-section')).toHaveTextContent('Headroom / limit');
  expect(byTestId('overview-eco-headroom-tier-0')).toHaveTextContent('+450 · Fishery');
  expect(byTestId('overview-eco-headroom-tier-1')).toHaveTextContent('+360 · Health food factory');
  expect(byTestId('overview-eco-headroom-tier-2')).toHaveTextContent('+250 · Pasta production');
  expect(byTestId('overview-eco-headroom-tier-3')).toHaveTextContent('+1 · 3D projector plant');
  expect(byTestId('overview-eco-headroom-tier-0')).toHaveClass('population-overview__headroom');
});

test('the residences overview shows the military unit limit from actual inhabitants', async () => {
  renderApp();
  expect(byTestId('unit-limit')).toHaveTextContent('Unit limit 10');
  addIsland();
  // 10 Eco houses hold 80 Workers: floor(80 / 30) = 2 points.
  await setIslandHouses(0, 'eco', '10');
  expect(byTestId('unit-limit')).toHaveTextContent('Unit limit 12');
});
