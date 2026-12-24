import { beforeEach, describe, expect, test } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';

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
  selectWorkspace,
  setGrowthResidenceTarget,
  setIslandHouses,
} from './test/app-test-utils';

beforeEach(() => localStorage.clear());

describe('islands suggestions, unlocks, and modifiers', () => {
  test('build-next suggestions add a buildable producer for the biggest deficit', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '100');

    const suggestions = byTestId('island-0-suggestions');
    expect(suggestions).toHaveTextContent('Build next:');
    expect(suggestions).toHaveTextContent(/[0-9.]+ short/);
    expect(suggestions).not.toHaveTextContent(/\bplan\b/);
    expect(byTestId('island-0').querySelector('th[title="Empire-wide plan requirement"]')).toBeNull();
    fireEvent.click(buttonWithLabel('Build one Fishery on Island 1', suggestions));
    expect(input('island-0-owned-fishery')).toHaveValue('1');
  });

  test('offers power plants for negative power and eco buildings behind a collapsed section', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '10');
    fireEvent.click(within(byTestId('island-0')).getByRole('button', { name: 'Include locked or unverified' }));
    // Warehouse +6, monitoring station -25.
    addBuilding(0, 'monitoringStation');

    const power = byTestId('island-0-power-fixes');
    expect(power).toHaveTextContent('Power 19 short:');
    fireEvent.click(buttonWithLabel('Build 2 Wind park on Island 1', power));
    expect(input('island-0-owned-windPark')).toHaveValue('2');
    expect(document.querySelector('[data-testid="island-0-power-fixes"]')).toBeNull();

    // Coal power station: -15 ecobalance against the monitoring station's +40.
    addBuilding(0, 'coalPowerStation');
    await replaceInput(input('island-0-owned-coalPowerStation'), '3');
    const eco = byTestId('island-0-eco-fixes');
    expect(eco).not.toHaveAttribute('open');
    expect(eco).toHaveTextContent('Improve ecobalance · 5 short');
    fireEvent.click(buttonWithLabel('Build 1 Weather control station on Island 1', eco));
    expect(document.querySelector('[data-testid="island-0-eco-fixes"]')).toBeNull();
  });

  test('build next appears on every island already running the producer', async () => {
    renderApp();
    addIsland();
    addIsland();
    addIsland();
    addBuilding(0, 'fishery');
    addBuilding(1, 'fishery');
    await setIslandHouses(2, 'eco', '100');

    for (const [index, name] of [[0, 'Island 1'], [1, 'Island 2']] as const) {
      fireEvent.click(buttonWithLabel(`Build one Fishery on ${name}`, byTestId(`island-${index}-suggestions`)));
      expect(input(`island-${index}-owned-fishery`)).toHaveValue('2');
    }
  });

  test('a producer with inputs is suggested only where its chain already runs', async () => {
    renderApp();
    addIsland();
    addIsland();
    fireEvent.click(within(byTestId('island-0')).getByRole('button', { name: 'Include locked or unverified' }));
    addBuilding(0, 'foodSupplyFactory');
    openConfiguration('Island 2');
    fireEvent.click(buttonWithLabel('Tycoon Employees', byTestId('island-1')));
    await setIslandHouses(1, 'tycoon', '100');

    expect(byTestId('island-1').querySelector('[aria-label^="Build one Food supply factory"]')).toBeNull();
    expect(buttonWithLabel('Build one Food supply factory on Island 1', byTestId('island-0-suggestions')))
      .toHaveTextContent('short overall');
  });

  test('build next skips producers the population has not unlocked, unless locked ones are included', async () => {
    renderApp();
    addIsland();
    openConfiguration('Island 1');
    fireEvent.click(buttonWithLabel('Tech Geniuses', byTestId('island-0')));
    // Enough Geniuses (600+) that bionic suits are needed and the factory runs.
    await setIslandHouses(0, 'tech', '100');
    const island = within(byTestId('island-0'));
    const showAll = island.getByRole('button', { name: 'Include locked or unverified' });
    fireEvent.click(showAll);
    addBuilding(0, 'bionicsFactory');
    fireEvent.click(showAll);

    // Biopolymers are short, but their factory needs 1200 Eco Executives.
    expect(byTestId('island-0').querySelector('[aria-label="Build one Biopolymer factory on Island 1"]')).toBeNull();
    fireEvent.click(showAll);
    expect(buttonWithLabel('Build one Biopolymer factory on Island 1', byTestId('island-0-suggestions'))).toBeInTheDocument();
  });

  test('build next uses an entered Worker count for the Distillery unlock', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'tycoon', '12');
    openConfiguration('Island 1');
    fireEvent.click(buttonWithLabel('Tycoon Workers', byTestId('island-0')));
    fireEvent.click(buttonWithLabel('Island 1 open fertility slot: none'));
    expect(within(byTestId('island-0-fertilities')).getByRole('img', { name: 'Open fertility slot' }))
      .toHaveAttribute('src', '/assets/ui/open-fertility.png');
    fireEvent.click(buttonWithLabel('Finish configuring island Island 1'));

    // Twelve houses estimate 96 Workers. A partially occupied island can have fewer.
    const workers = input('island-0-tycoon-population-0');
    expect(byTestId('island-0')).toHaveTextContent('Estimated at full occupancy');
    expect(workers).toHaveValue('96');
    expect(byTestId('island-0-suggestions')).toHaveTextContent('+1 Distillery');
    await replaceInput(workers, '59');
    expect(byTestId('island-0-suggestions')).not.toHaveTextContent('+1 Distillery');
    await replaceInput(workers, '60');
    expect(byTestId('island-0-suggestions')).toHaveTextContent('+1 Distillery');
  });

  test('the add list estimates availability across settled islands and can show the full eligible catalog', async () => {
    renderApp();
    addIsland();
    addIsland();
    openConfiguration('Island 1');
    fireEvent.click(buttonWithLabel('Island 1 open fertility slot: none'));
    await setIslandHouses(1, 'tycoon', '7');
    openConfiguration('Island 2');
    fireEvent.click(buttonWithLabel('Tycoon Workers', byTestId('island-1')));

    expect(addableBuildings(0)).toContain('fishery');
    expect(buildingPickerTrigger(0)).toHaveTextContent('Add new building type…');
    expect(addableBuildings(0)).not.toContain('distillery');
    expect(addableBuildings(0)).not.toContain('casino');
    await setIslandHouses(1, 'tycoon', '8');
    expect(addableBuildings(0)).toContain('distillery');
    fireEvent.click(flagCheckbox(1, 'settled'));
    expect(addableBuildings(0)).not.toContain('distillery');

    fireEvent.click(within(byTestId('island-0')).getByRole('button', { name: 'Include locked or unverified' }));
    expect(addableBuildings(0)).toEqual(expect.arrayContaining(['distillery', 'casino', 'guardian', 'uraniumMine']));
    expect(addableBuildings(0)).not.toContain('electronicsRecycler');
    fireEvent.click(within(byTestId('island-0')).getByRole('button', { name: 'Include locked or unverified' }));
    expect(addableBuildings(0)).not.toContain('guardian');
  });

  test('fertilities gate the add list: absent hides, present or open slot shows', () => {
    renderApp();
    addIsland();
    fireEvent.click(within(byTestId('island-0')).getByRole('button', { name: 'Include locked or unverified' }));
    expect(addableBuildings(0)).not.toContain('teaPlantation');
    expect(addableBuildings(0)).toContain('fishery');

    openConfiguration('Island 1');
    fireEvent.click(buttonWithLabel('Island 1 Tea: not present'));
    expect(addableBuildings(0)).toContain('teaPlantation');
    expect(byTestId('island-0-fertilities').querySelector('img[alt="Tea"]')).not.toBeNull();

    fireEvent.click(buttonWithLabel('Island 1 Tea: present'));
    expect(addableBuildings(0)).not.toContain('teaPlantation');
    fireEvent.click(buttonWithLabel('Island 1 open fertility slot: none'));
    expect(addableBuildings(0)).toContain('teaPlantation');
    // The open slot never enables deposit buildings.
    fireEvent.click(buttonWithLabel('Island 1 Copper deposit: present'));
    expect(addableBuildings(0)).not.toContain('copperMine');
  });

  test('an underwater rubble heap offers the electronics recycler once researchers unlock it', async () => {
    renderApp();
    addIsland();
    addIsland();
    openConfiguration('Island 1');
    fireEvent.click(buttonWithLabel('Tech Researchers', byTestId('island-0')));
    await setIslandHouses(0, 'tech', '46');
    openConfiguration('Island 2');
    fireEvent.click(flagCheckbox(1, 'underwater'));
    // New islands start with every deposit, so the rubble heap is present.
    expect(addableBuildings(1)).toContain('electronicsRecycler');
    fireEvent.click(buttonWithLabel('Island 2 Rubble heap: present'));
    expect(addableBuildings(1)).not.toContain('electronicsRecycler');
  });

  test('the card ascends a faction once the gate is met and its current chains are built', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '10');
    const ascend = () => buttonWithLabel('Ascend Island 1 Eco to Employees');
    // New islands start with Workers only: 10 houses hold 80.
    expect(ascend()).toHaveAttribute('aria-disabled', 'true');
    expect(ascend()).toHaveAttribute('title', 'Needs 144 Workers overall (80 now)');

    await setIslandHouses(0, 'eco', '20');
    expect(ascend()).toHaveAttribute('title', 'Build these chains first: Fishery, Tea plantation');
    fireEvent.click(ascend());
    expect(document.querySelector('[aria-label="Lower Island 1 Eco to Workers"]')).toBeNull();

    openConfiguration('Island 1');
    fireEvent.click(buttonWithLabel('Island 1 Tea: not present'));
    addBuilding(0, 'fishery');
    addBuilding(0, 'teaPlantation');
    expect(ascend()).toHaveAttribute('aria-disabled', 'false');
    fireEvent.click(ascend());
    expect(buttonWithLabel('Ascend Island 1 Eco to Engineers')).toBeInTheDocument();
    fireEvent.click(buttonWithLabel('Lower Island 1 Eco to Workers'));
    expect(ascend()).toBeInTheDocument();
  });

  test('global and island modifiers change the island load, show a marker, and persist', async () => {
    const page = renderApp();
    addIsland();
    addBuilding(0, 'fishery');
    await replaceInput(input('island-0-owned-fishery'), '2');
    const load = () => byTestId('island-0-operating-load');
    // Warehouse base -10 credits plus 2 fisheries at -5.
    expect(load()).toHaveTextContent('maintenance credits per minute:-20');
    expect(load().querySelector('.island-card__modified')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Modifiers' }));
    const global = within(screen.getByRole('dialog', { name: 'Global modifiers · every island' }));
    fireEvent.change(global.getByRole('combobox'), { target: { value: 'fishery' } });
    await replaceInput(global.getByLabelText('Fishery maintenance %'), '-50');
    fireEvent.click(global.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('button', { name: /^Modifiers1$/ })).toBeInTheDocument();
    expect(load()).toHaveTextContent('maintenance credits per minute:-15');
    expect(load().querySelector('.island-card__modified')).not.toBeNull();

    fireEvent.click(buttonWithLabel('Modifiers for island Island 1'));
    await replaceInput(input('island-0-eco-bonus'), '4');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(buttonWithLabel('Modifiers for island Island 1 (1 set)')).toBeInTheDocument();

    page.unmount();
    renderApp();
    expect(buttonWithLabel('Modifiers for island Island 1 (1 set)')).toBeInTheDocument();
    expect(byTestId('island-0-operating-load')).toHaveTextContent('maintenance credits per minute:-15');
  });

  test('underwater islands have no residents', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '10');
    expect(document.querySelector('output[aria-label="Eco actual residences"]')).toHaveTextContent('10');
    openConfiguration('Island 1');
    fireEvent.click(flagCheckbox(0, 'underwater'));
    expect(byTestId('island-0')).toHaveTextContent('Underwater plateaus hold no residences.');
    expect(document.querySelector('[data-testid="island-0-summary-eco"]')).toBeNull();
    expect(document.querySelector('output[aria-label="Eco actual residences"]')).toHaveTextContent('0');
  });

  test('underwater islands only offer underwater buildings', () => {
    renderApp();
    addIsland();
    fireEvent.click(within(byTestId('island-0')).getByRole('button', { name: 'Include locked or unverified' }));
    expect(addableBuildings(0)).not.toContain('functionalFoodFactory');

    openConfiguration('Island 1');
    fireEvent.click(flagCheckbox(0, 'underwater'));
    expect(byTestId('island-0')).toHaveTextContent('underwater');
    expect(addableBuildings(0)).toContain('functionalFoodFactory');
    expect(addableBuildings(0)).not.toContain('fishery');
    expect(addableBuildings(0)).toContain('energyTransmitter');
    // Plateaus hold no residences, so no city center or academy either.
    expect(addableBuildings(0)).not.toContain('techCityCenter');
    expect(addableBuildings(0)).not.toContain('academy');
  });

  test('settled islands feed the plan houses Auto mode', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '10');
    expect(document.querySelector('output[aria-label="Eco actual residences"]')).toHaveTextContent('10');

    openConfiguration('Island 1');
    fireEvent.click(flagCheckbox(0, 'settled'));
    expect(document.querySelector('output[aria-label="Eco actual residences"]')).toHaveTextContent('0');
  });

  test('island population limits propagate into the plan stats view', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '100');
    openConfiguration('Island 1');
    // Limit the island to tier 1: the plan's Auto stats follow the island's
    // actual distribution, not the plan's own ascension model.
    fireEvent.click(buttonWithLabel('Eco Workers', byTestId('island-0')));
    // Reveal-edit: the Auto values are visible and directly editable.
    expect(byTestId('overview-eco-actual-tier-0')).toHaveTextContent('800');
    expect(byTestId('overview-eco-actual-tier-3')).toHaveTextContent('0');
  });

  test('manual plan houses ignore islands until returned to Auto', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '10');
    await setGrowthResidenceTarget('eco', '25');
    expect(byTestId('overview-eco-target')).toHaveTextContent('25');

    selectWorkspace('Growth');
    fireEvent.click(buttonWithLabel('Target Eco by following islands'));
    expect(document.querySelector('[data-target-layout="mirror"] output[aria-label="Eco actual residences"]')).toHaveTextContent('10');
    expect(document.querySelector('output[aria-label="Eco target residences"]')).toBeNull();
  });

});
