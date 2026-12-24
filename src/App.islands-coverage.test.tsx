import { beforeEach, describe, expect, test } from 'vitest';
import { fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  addableBuildings,
  addBuilding,
  addIsland,
  buildingPickerTrigger,
  buttonWithLabel,
  byTestId,
  flagCheckbox,
  input,
  openConfiguration,
  renderApp,
  replaceInput,
  setIslandHouses,
} from './test/app-test-utils';

beforeEach(() => localStorage.clear());

describe('islands picker, trade, and local coverage', () => {
  test('adds a building from an illustrated picker using the keyboard', async () => {
    renderApp();
    addIsland();
    const card = within(byTestId('island-0'));
    const trigger = card.getByRole('button', { name: 'Add new building type to Island 1' });
    trigger.focus();
    await userEvent.keyboard('{Enter}');
    const fishery = card.getByRole('button', { name: 'Fishery' });
    expect(fishery.querySelector('img')).toHaveAttribute('src', '/assets/Fish_Qoor.png');
    await userEvent.keyboard('{ArrowDown}');
    expect(fishery).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await userEvent.keyboard('{Enter}{ArrowDown}{Enter}');
    expect(input('island-0-owned-fishery')).toHaveValue('1');
    expect(trigger).toHaveFocus();
  });

  test('typing immediately filters addable buildings and Enter adds the first match', async () => {
    renderApp();
    addIsland();
    const card = within(byTestId('island-0'));
    const trigger = card.getByRole('button', { name: 'Add new building type to Island 1' });
    await userEvent.click(card.getByRole('button', { name: 'Include locked or unverified' }));
    await userEvent.click(trigger);
    await userEvent.keyboard('not-a-building');
    const search = card.getByRole('searchbox', { name: 'Filter buildings' });
    expect(search).toHaveFocus();
    expect(card.getByText('No matching buildings.')).toBeVisible();

    await userEvent.clear(search);
    await userEvent.keyboard('iShEr');
    expect(card.getByRole('button', { name: 'Fishery' })).toBeVisible();
    expect(card.queryByRole('button', { name: 'Coal power station' })).not.toBeInTheDocument();

    await userEvent.keyboard('{Escape}{Enter}');
    expect(card.getByRole('searchbox', { name: 'Filter buildings' })).toHaveValue('');
    expect(card.getByRole('button', { name: 'Coal power station' })).toBeVisible();
    await userEvent.keyboard('fishery{Enter}');
    expect(input('island-0-owned-fishery')).toHaveValue('1');
    expect(trigger).toHaveFocus();
  });

  test('the add list shows the empire balance of goods with activity', async () => {
    renderApp();
    addIsland();
    fireEvent.click(within(byTestId('island-0')).getByRole('button', { name: 'Include locked or unverified' }));
    await setIslandHouses(0, 'eco', '10');
    fireEvent.click(buildingPickerTrigger(0));
    const production = within(byTestId('island-0')).getByRole('group', { name: 'Production' });
    expect(within(production).getByRole('button', { name: /^Fishery · overall -\d/ })).toBeVisible();
    // No tycoon population: meat has no demand or production anywhere.
    expect(within(production).getByRole('button', { name: 'Meat factory' })).toBeVisible();
  });

  test('zero-count buildings leave no local balance rows', async () => {
    renderApp();
    addIsland();
    addBuilding(0, 'fishery');
    await replaceInput(input('island-0-owned-fishery'), '0');
    expect(document.querySelector('[data-testid="island-0-balance-fishery"]')).toBeNull();
    expect(byTestId('island-0')).toHaveTextContent('No production or demand yet.');
  });

  test('per-island operating load totals owned building costs', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '10');
    addBuilding(0, 'fishery');
    fireEvent.click(buttonWithLabel('One more Fishery on Island 1'));
    // Warehouse base (-10 credits, +6 power) plus two fisheries.
    expect(byTestId('island-0-operating-load'))
      .toHaveTextContent('maintenance credits per minute:-20power:4ecobalance:0');
  });

  test('power plants join the ledger and flip the island power balance', () => {
    renderApp();
    addIsland();
    fireEvent.click(within(byTestId('island-0')).getByRole('button', { name: 'Include locked or unverified' }));
    addBuilding(0, 'fishery');
    addBuilding(0, 'windPark');
    addBuilding(0, 'coalPowerStation');
    addBuilding(0, 'smelter');
    expect(byTestId('island-0-operating-load'))
      .toHaveTextContent('maintenance credits per minute:-55power:79ecobalance:-15');
    // Impact-only rows show no plan requirement or productivity input.
    expect(document.getElementById('island-0-productivity-windPark')).toBeNull();
    expect(input('island-0-productivity-coalPowerStation')).toHaveValue('100');
    expect(document.getElementById('island-0-productivity-fishery')).not.toBeNull();
    // Mixed categories get divider rows; a lone category (see other tests) none.
    // Supply chains come first, power below them.
    const groups = [...byTestId('island-0').querySelectorAll('.island-card__ledger-group')];
    expect(groups.map((group) => group.textContent)).toEqual(['Production', 'Materials', 'Power']);
  });

  test('terminal construction output reads as a stockpile', () => {
    renderApp();
    addIsland();
    addBuilding(0, 'smelter');

    const modules = byTestId('island-0-balance-smelter');
    expect(modules.querySelector('.island-card__coverage-capacity')).toHaveTextContent('1');
    expect(modules.querySelector('.island-card__coverage-demand')).toBeNull();
    expect(modules.querySelector('.island-card__coverage-balance')).toHaveTextContent('—');
    expect(modules.querySelector('.island-card__coverage-result')).toHaveTextContent('stockpile');

    const basalt = byTestId('island-0-balance-basaltExtraction');
    expect(basalt.querySelector('strong')).toHaveTextContent(/^Basalt granules$/);
    expect(basalt.querySelector('.island-card__coverage-demand')).toHaveTextContent('1');
    expect(basalt.querySelector('.island-card__coverage-balance')).toHaveTextContent('-1');
    expect(basalt.querySelector('.island-card__coverage-result')).toHaveTextContent('0%');
  });

  test('surplus stays available when no other island needs an import', async () => {
    renderApp();
    addIsland();
    addBuilding(0, 'fishery');
    addIsland();
    await setIslandHouses(1, 'eco', '10');
    addBuilding(1, 'fishery');

    expect(byTestId('island-0-balance-fishery').querySelector('.island-card__coverage-result'))
      .toHaveTextContent('spare');
  });

  test('collapsed island headers show trade balances for goods with a trading partner', async () => {
    renderApp();
    addIsland();
    addBuilding(0, 'fishery');
    addBuilding(0, 'smelter');
    const supplier = within(byTestId('island-0'));
    expect(supplier.queryByRole('list', { name: 'Island trade balances' })).toBeNull();

    addIsland();
    openConfiguration('Island 2');
    fireEvent.click(buttonWithLabel('Eco Workers', byTestId('island-1')));
    fireEvent.click(buttonWithLabel('Finish configuring island Island 2'));
    await setIslandHouses(1, 'eco', '125');

    const importer = within(byTestId('island-1'));
    fireEvent.click(supplier.getByRole('button', { name: 'Collapse island Island 1' }));
    fireEvent.click(importer.getByRole('button', { name: 'Collapse island Island 2' }));

    // Only the matched amount ships; the rest is named on each side.
    const tradeText = (card: typeof supplier) => [...card.getByRole('list', { name: 'Island trade balances' })
      .querySelectorAll('.island-card__trade')].map((item) => item.textContent).join(' | ');
    const supplierTrade = () => tradeText(supplier);
    const importerTrade = () => tradeText(importer);
    // Sign and colour show the direction; screen readers still hear the word.
    expect(supplierTrade()).toBe('Fish +1');
    expect(importerTrade()).toBe('Fish −1 · 3 short');
    expect(supplier.getByRole('listitem', { name: 'Export Fish 1' })).toHaveClass('island-card__trade--export');
    expect(importer.getByRole('listitem', { name: 'Import Fish 1, 3 short' })).toHaveClass('island-card__trade--import');

    fireEvent.click(supplier.getByRole('button', { name: 'Expand island Island 1' }));
    await replaceInput(input('island-0-owned-fishery'), '7');
    expect(supplierTrade()).toBe('Fish +4 · 3 spare');
    expect(importerTrade()).toBe('Fish −4');
  });

  test('the header lists fertilities in catalog order, not click order, and only for the island type', () => {
    renderApp();
    addIsland();
    openConfiguration('Island 1');
    fireEvent.click(buttonWithLabel('Island 1 Rice: not present'));
    fireEvent.click(buttonWithLabel('Island 1 Tea: not present'));
    const icons = () => [...byTestId('island-0-fertilities').querySelectorAll('img')].map((icon) => icon.alt);
    expect(icons().slice(0, 2)).toEqual(['Tea', 'Rice']);
    expect(icons()).toContain('Copper deposit');
    expect(icons()).not.toContain('Rubble heap');
  });

  test('deposit-gated material buildings appear only with the deposit configured', () => {
    renderApp();
    addIsland();
    fireEvent.click(within(byTestId('island-0')).getByRole('button', { name: 'Include locked or unverified' }));
    expect(addableBuildings(0)).toContain('smelter');
    // New islands start with every deposit present.
    expect(addableBuildings(0)).toContain('uraniumMine');

    openConfiguration('Island 1');
    fireEvent.click(buttonWithLabel('Island 1 Uranium deposit: present'));
    expect(addableBuildings(0)).not.toContain('uraniumMine');
  });

  test('local coverage groups goods by status and filters groups on demand', async () => {
    renderApp();
    addIsland();
    addBuilding(0, 'fishery');
    await replaceInput(input('island-0-owned-fishery'), '5');
    addBuilding(0, 'smelter');
    await setIslandHouses(0, 'eco', '10');

    const card = byTestId('island-0');
    const groups = () => [...card.querySelectorAll('.island-card__coverage-group')].map((row) => row.textContent);
    expect(groups()).toEqual(['Short', 'Spare', 'Stockpile']);
    expect(byTestId('island-0-coverage-group-surplus').nextElementSibling)
      .toBe(byTestId('island-0-balance-fishery'));

    const filters = within(within(card).getByRole('group', { name: 'Show coverage groups' }));
    const shortFilter = filters.getByRole('button', { name: /^Short \d+$/ });
    fireEvent.click(shortFilter);
    expect(shortFilter).toHaveAttribute('aria-pressed', 'false');
    expect(groups()).toEqual(['Spare', 'Stockpile']);
    expect(card.querySelector('[data-testid="island-0-balance-teaPlantation"]')).toBeNull();
    fireEvent.click(shortFilter);
    expect(byTestId('island-0-balance-teaPlantation')).toBeInTheDocument();
  });

  test('buying a short good from traders covers it on that island and survives a reload', async () => {
    const page = renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '10');
    const buy = () => within(byTestId('island-0')).getByRole('button', { name: 'Buy Tea from traders on Island 1' });
    expect(byTestId('island-0-coverage-group-short')).toBeInTheDocument();
    fireEvent.click(buy());

    expect(buy()).toHaveAttribute('aria-pressed', 'true');
    expect(byTestId('island-0-coverage-group-bought')).toBeInTheDocument();
    expect(byTestId('island-0-balance-teaPlantation')).toHaveTextContent(/bought/);
    expect(byTestId('island-0-balance-teaPlantation')).toHaveTextContent('100%');

    page.unmount();
    renderApp();
    expect(buy()).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(buy());
    expect(buy()).toHaveAttribute('aria-pressed', 'false');
    expect(within(byTestId('island-0')).queryByTestId('island-0-coverage-group-bought')).toBeNull();
  });

  test('coverage filters persist per island in the browser, outside the game save', async () => {
    const page = renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '10');
    const shortFilter = () => within(byTestId('island-0')).getByRole('button', { name: /^Short \d+$/ });
    fireEvent.click(shortFilter());
    expect(shortFilter()).toHaveAttribute('aria-pressed', 'false');

    page.unmount();
    renderApp();
    expect(shortFilter()).toHaveAttribute('aria-pressed', 'false');
    const saves = Object.keys(localStorage).filter((key) => key !== 'anno2070-calculator-coverage-filters');
    for (const key of saves) expect(localStorage.getItem(key)).not.toContain('short');
  });

  test('the import bar and label show the same coverage, with an explicit local balance', async () => {
    renderApp();
    addIsland();
    addIsland();
    addBuilding(0, 'fishery');
    await replaceInput(input('island-0-owned-fishery'), '2');
    openConfiguration('Island 1');
    fireEvent.click(buttonWithLabel('Eco Workers', byTestId('island-0')));
    await setIslandHouses(0, 'eco', '25');
    openConfiguration('Island 2');
    fireEvent.click(buttonWithLabel('Eco Workers', byTestId('island-1')));
    fireEvent.click(buttonWithLabel('Finish configuring island Island 2'));
    await setIslandHouses(1, 'eco', '125');

    // The supplier makes 2 and uses 0.8. The importer can cover 1.2 of 4.
    // Rows re-mount when they change group, so look them up each time.
    const row = () => byTestId('island-1-balance-fishery');
    const cell = () => row().querySelector('.island-card__coverage-cell')!;
    expect(within(byTestId('island-1')).getByRole('columnheader', { name: 'Local balance' })).toBeInTheDocument();
    // Short rows lead with what is still short after imports, then the need.
    const balance = () => row().querySelector('.island-card__coverage-balance')!;
    expect(row().querySelector('th small')).toHaveTextContent(/^1\.2 imported · 4 needed · Buy$/);
    expect(balance()).toHaveTextContent(/^-2\.8short$/);
    expect(cell()).toHaveTextContent(/^30%$/);
    expect(cell().querySelector('.coverage-bar__fill--import')).toHaveStyle({ width: '30%' });
    // The header names the same split.
    expect(within(byTestId('island-1')).getByRole('list', { name: 'Island trade balances' }))
      .toHaveTextContent('Fish −1.2 · 2.8 short');

    // Genuinely short overall: a fishery has no chain to join, so the
    // importer gets a local shortcut next to the producing island's one.
    expect(buttonWithLabel('Build one Fishery on Island 2', byTestId('island-1-suggestions')))
      .toHaveTextContent('4 short');
    const producerSuggestions = byTestId('island-0-suggestions');
    expect(producerSuggestions).toHaveTextContent('+1 Fishery');
    expect(producerSuggestions).toHaveTextContent('2.8 short overall');
    fireEvent.click(buttonWithLabel('Build one Fishery on Island 1', producerSuggestions));
    expect(input('island-0-owned-fishery')).toHaveValue('3');

    // Fully covered overall, with the local deficit still visible.
    await replaceInput(input('island-0-owned-fishery'), '5');
    expect(cell()).toHaveTextContent(/^100%$/);
    expect(cell().querySelector('.coverage-bar__fill--import')).toHaveStyle({ width: '100%' });
    const balanceCell = byTestId('island-1-balance-fishery')
      .querySelector('.island-card__coverage-balance')!;
    expect(balanceCell.classList.contains('balance--import')).toBe(true);
    expect(balanceCell.classList.contains('balance--shortfall')).toBe(false);
    // Imported goods leave Build next — they need a route, not a building.
    expect(byTestId('island-1')
      .querySelector('[aria-label="Build one Fishery on Island 2"]')).toBeNull();

    // Two importers share the 4.2 spare in proportion: 2.1 each of 4,
    // matching the header's shipment.
    addIsland();
    openConfiguration('Island 3');
    fireEvent.click(buttonWithLabel('Eco Workers', byTestId('island-2')));
    await setIslandHouses(2, 'eco', '125');
    for (const index of [1, 2]) {
      const fish = byTestId(`island-${index}-balance-fishery`);
      const coverage = fish.querySelector('.island-card__coverage-cell')!;
      expect(fish.querySelector('.island-card__coverage-balance')).toHaveTextContent(/^-1\.9short$/);
      expect(coverage).toHaveTextContent(/^52%$/);
      expect(coverage.querySelector('.coverage-bar__fill--import')).toHaveStyle({ width: '52%' });
    }
  });

  test('underwater islands show no ecobalance in the operating load', () => {
    renderApp();
    addIsland();
    fireEvent.click(within(byTestId('island-0')).getByRole('button', { name: 'Include locked or unverified' }));
    openConfiguration('Island 1');
    fireEvent.click(flagCheckbox(0, 'underwater'));
    addBuilding(0, 'electronicsRecycler');
    // Deep sea warehouse base -60/+8 plus the recycler.
    expect(byTestId('island-0-operating-load'))
      .toHaveTextContent('maintenance credits per minute:-220power:-27ecobalance:—');
  });
});
