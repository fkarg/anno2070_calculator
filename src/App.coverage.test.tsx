import { beforeEach, describe, expect, test } from 'vitest';
import { fireEvent, within } from '@testing-library/react';

import {
  addBuilding,
  buttonWithLabel,
  byTestId,
  input,
  renderApp,
  requiredBuildings,
  replaceInput,
  selectWorkspace,
  setGrowthResidenceTarget,
  setIslandHouses,
} from './test/app-test-utils';

beforeEach(() => localStorage.clear());

function addIsland() {
  const button = [...document.querySelectorAll<HTMLButtonElement>('.islands-section button')]
    .find((candidate) => candidate.textContent === 'Add island')!;
  fireEvent.click(button);
}

describe('coverage and bottlenecks', () => {
  test('uses current full demand language without a separate plan frame', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '10');
    expect(document.body).not.toHaveTextContent('Toward plan');
  });
  test('outgrown production leads the cards; unbuilt chains collapse to a list', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '100');
    addBuilding(0, 'fishery');
    await replaceInput(input('island-0-owned-fishery'), '2');

    // Fisheries exist but the population outgrew them: a ranked card.
    expect(byTestId('bottleneck-demand-fishery')).toHaveTextContent('Fishery');
    // Tea has no producer anywhere: no card, only the compact list.
    expect(document.querySelector('[data-testid="bottleneck-demand-teaPlantation"]')).toBeNull();
    expect(byTestId('coverage-unbuilt')).toHaveTextContent('Chains not built yet:');
    expect(byTestId('coverage-unbuilt')).toHaveTextContent('Tea plantation');
  });

  test('bottleneck actions identify islands that already own the offered building', async () => {
    renderApp();
    addIsland();
    addIsland();
    await setIslandHouses(0, 'eco', '100');
    addBuilding(0, 'fishery');
    await replaceInput(input('island-0-owned-fishery'), '2');
    addBuilding(1, 'fishery');
    await replaceInput(input('island-1-owned-fishery'), '0');

    selectWorkspace('Production');
    const card = within(byTestId('bottleneck-demand-fishery'));
    // The amount carries the status colour; Ignore rows wait in "Why needed?".
    expect(byTestId('bottleneck-demand-fishery')).toHaveClass('bottleneck-card--short');
    expect(byTestId('bottleneck-demand-fishery').querySelector('.bottleneck-card__amount--short'))
      .toHaveTextContent(/^[\d.]+ short$/);
    expect(byTestId('bottleneck-demand-fishery').querySelector('details .demand-source-actions')).not.toBeNull();
    expect(byTestId('bottleneck-demand-fishery').querySelector(':scope > .demand-source-actions')).toBeNull();
    expect(byTestId('bottleneck-demand-fishery').querySelector('.bottleneck-card__breadcrumb')).toBeNull();
    expect(card.getByRole('button', { name: 'Build one Fishery on Island 1' })).toHaveTextContent('2 here');
    // Islands not yet making the good wait behind a toggle.
    expect(card.queryByRole('button', { name: 'Build one Fishery on Island 2' })).toBeNull();
    fireEvent.click(card.getByRole('button', { name: 'Other islands (1)' }));
    expect(card.getByRole('button', { name: 'Build one Fishery on Island 2' })).not.toHaveTextContent('here');
  });

  test('headroom shows the supportable population increase and its limit', async () => {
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

    // 800 workers eat 3.2 fish and 2.14 tea buildings; the 1.8 spare fish
    // buildings feed 450 more workers = 56 fully ascended houses.
    const headroom = byTestId('coverage-headroom');
    expect(headroom).toHaveTextContent('Eco');
    expect(headroom).toHaveTextContent('room for +450 Workers (≈ 56 houses)');
    expect(headroom).toHaveTextContent('Fishery runs out');
  });

  test('with no owned production at all, only the unbuilt list appears', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '100');

    expect(document.querySelector('.bottleneck-card')).toBeNull();
    expect(byTestId('coverage-unbuilt')).toHaveTextContent('Fishery');
  });

  test('keeps Current as the default and exposes active faction milestones', async () => {
    renderApp();
    addIsland();
    await setGrowthResidenceTarget('eco', '100');
    selectWorkspace('Production');

    expect(buttonWithLabel('Show Current coverage')).toHaveAttribute('aria-selected', 'true');
    expect(buttonWithLabel('Show Eco Workers coverage')).toBeInTheDocument();
    expect(document.querySelector('[aria-label^="Show Tycoon "]')).toBeNull();
  });

  test('renders the selected milestone with breadcrumbs and explanations', async () => {
    renderApp();
    addIsland();
    await setGrowthResidenceTarget('tech', '100');
    selectWorkspace('Production');
    fireEvent.click(buttonWithLabel('Show Tech Lab Assistants coverage'));

    expect(buttonWithLabel('Show Tech Lab Assistants coverage'))
      .toHaveClass('coverage-context-tab--active');
    expect(byTestId('coverage-scenario-summary')).toHaveTextContent('Lab Assistant unlocks Fishery');
    expect(document.querySelector('.bottleneck-card__breadcrumb')).toHaveTextContent('→');
    expect(byTestId('bottleneck-houses')).toHaveTextContent('1. Build 1 Tech house');
    expect(document.querySelector('.bottleneck-card--short .bottleneck-card__requirement')).toHaveTextContent('needed at this milestone');
    expect(document.querySelector('.bottleneck-card__outcome')).not.toBeInTheDocument();
    expect(document.querySelector('.producer-actions--compact')).toBeInTheDocument();
    expect(document.querySelector('.bottleneck-card details summary')).toHaveTextContent('Why needed?');
    expect(document.querySelector('.demand-source-actions:empty')).toBeNull();
  });

  test('offers projected-only demand sources from an active milestone card', async () => {
    renderApp();
    addIsland();
    fireEvent.click(buttonWithLabel('Configure island Island 1'));
    fireEvent.click(buttonWithLabel('Tech Researchers', byTestId('island-0')));
    await replaceInput(input('island-0-config-tech-houses'), '100');
    fireEvent.click(buttonWithLabel('Finish configuring island Island 1'));
    selectWorkspace('Growth');
    fireEvent.click(buttonWithLabel('Project Tech through unrestricted ascension'));
    selectWorkspace('Production');
    fireEvent.click(buttonWithLabel('Show Tech Geniuses coverage'));

    expect(buttonWithLabel(
      'Ignore Tech · Geniuses · Laboratory outfitter everywhere',
      document.getElementById('coverage-context-panel')!,
    ))
      .toBeInTheDocument();
  });

  test('adds a concrete building from a milestone bottleneck card', async () => {
    renderApp();
    addIsland();
    await setGrowthResidenceTarget('eco', '100');
    selectWorkspace('Production');
    fireEvent.click(buttonWithLabel('Show Eco Workers coverage'));

    fireEvent.click(buttonWithLabel(
      'Build one Fishery on Island 1',
      document.getElementById('coverage-context-panel')!,
    ));
    selectWorkspace('Islands');
    expect(input('island-0-owned-fishery')).toHaveValue('1');
  });

  test('adds the recommended whole building from a Current bottleneck card', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '100');
    addBuilding(0, 'fishery');
    await replaceInput(input('island-0-owned-fishery'), '2');
    selectWorkspace('Production');

    fireEvent.click(buttonWithLabel(
      'Build one Fishery on Island 1',
      document.getElementById('coverage-context-panel')!,
    ));
    selectWorkspace('Islands');
    expect(input('island-0-owned-fishery')).toHaveValue('3');
  });

  test('keeps a manual milestone visible without settled islands but renders no actions', async () => {
    renderApp();
    await setGrowthResidenceTarget('eco', '100');
    selectWorkspace('Production');

    fireEvent.click(buttonWithLabel('Show Eco Workers coverage'));
    expect(byTestId('coverage-scenario-summary')).toBeInTheDocument();
    expect(document.querySelector('.producer-action')).toBeNull();
  });

  test('hides milestone contexts when planning inputs are invalid', async () => {
    renderApp();
    addIsland();
    await setGrowthResidenceTarget('eco', 'not-a-number');
    selectWorkspace('Production');

    expect(buttonWithLabel('Show Current coverage')).toBeInTheDocument();
    expect(document.querySelector('[aria-label^="Show Eco "]')).toBeNull();
  });

  test('reports unavailable Coverage for invalid actual population', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', 'invalid');
    selectWorkspace('Production');

    expect(document.querySelector('.coverage-section__empty'))
      .toHaveTextContent('Coverage unavailable while an actual population or building value is invalid.');
  });

  test('reports unavailable Coverage for an invalid owned-building count', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '100');
    addBuilding(0, 'fishery');
    await replaceInput(input('island-0-owned-fishery'), 'invalid');
    selectWorkspace('Production');

    expect(document.querySelector('.coverage-section__empty'))
      .toHaveTextContent('Coverage unavailable while an actual population or building value is invalid.');
  });

  test('ignores and restores one current demand source everywhere', async () => {
    renderApp();
    addIsland();
    fireEvent.click(buttonWithLabel('Configure island Island 1'));
    fireEvent.click(buttonWithLabel('Tech Geniuses', byTestId('island-0')));
    await replaceInput(input('island-0-config-tech-houses'), '100');
    fireEvent.click(buttonWithLabel('Finish configuring island Island 1'));
    selectWorkspace('Production');

    const before = requiredBuildings('techBionicSuits').textContent;
    fireEvent.click(buttonWithLabel('Ignore Tech · Geniuses · Bionics factory everywhere'));

    expect(requiredBuildings('techBionicSuits')).toHaveTextContent('0');
    expect(buttonWithLabel('Manage 1 ignored demand')).toBeVisible();

    selectWorkspace('Growth');
    const manager = byTestId('ignored-demand-manager');
    fireEvent.click(manager.querySelector('summary')!);
    expect(manager).toHaveTextContent('Tech · Geniuses · Bionics factory');
    fireEvent.click(buttonWithLabel('Restore Tech · Geniuses · Bionics factory', manager));

    selectWorkspace('Production');
    expect(requiredBuildings('techBionicSuits').textContent).toBe(before);
  });

  test('reports ignored demands when they remove every active bottleneck', async () => {
    renderApp();
    addIsland();
    fireEvent.click(buttonWithLabel('Configure island Island 1'));
    fireEvent.click(buttonWithLabel('Eco Workers', byTestId('island-0')));
    await replaceInput(input('island-0-config-eco-houses'), '100');
    fireEvent.click(buttonWithLabel('Finish configuring island Island 1'));
    selectWorkspace('Production');

    fireEvent.click(buttonWithLabel('Ignore Eco · Workers · Fishery everywhere'));
    fireEvent.click(buttonWithLabel('Ignore Eco · Workers · Tea plantation everywhere'));

    expect(document.querySelector('.coverage-section__empty'))
      .toHaveTextContent('No active bottlenecks · 2 demands ignored');
  });
});
