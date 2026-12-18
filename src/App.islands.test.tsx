import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  addBuilding,
  buildingPickerTrigger,
  buttonWithLabel,
  byTestId,
  input,
  renderApp,
  replaceInput,
  setIslandHouses,
  setGrowthResidenceTarget,
  selectWorkspace,
} from './test/app-test-utils';

beforeEach(() => localStorage.clear());

function addIsland() {
  const button = [...document.querySelectorAll<HTMLButtonElement>('.islands-section button')]
    .find((candidate) => candidate.textContent === 'Add island')!;
  fireEvent.click(button);
}

function openConfiguration(name: string) {
  fireEvent.click(buttonWithLabel(`Configure island ${name}`));
}

function flagCheckbox(islandIndex: number, flag: 'settled' | 'underwater'): HTMLInputElement {
  const checkboxes = byTestId(`island-${islandIndex}`)
    .querySelectorAll<HTMLInputElement>('.island-card__flags input[type="checkbox"]');
  return checkboxes[flag === 'settled' ? 0 : 1];
}

function addableBuildings(islandIndex: number): string[] {
  const trigger = buildingPickerTrigger(islandIndex);
  if (trigger.getAttribute('aria-disabled') === 'true') return [];
  fireEvent.click(trigger);
  const options = [...byTestId(`island-${islandIndex}`).querySelectorAll<HTMLButtonElement>('[data-building-id]')];
  fireEvent.click(trigger);
  return options.map((option) => option.dataset.buildingId!);
}

describe('islands section', () => {
  test('shows the game icons for the two fuel buildings: kerosene and fuel rods', () => {
    // Both buildings once shared Fuel.png, a barrel that is neither good's icon.
    renderApp();
    addIsland();
    const island = within(byTestId('island-0'));
    fireEvent.click(island.getByRole('button', { name: 'Include locked or unverified' }));
    fireEvent.click(buildingPickerTrigger(0));
    const fuelElementFactory = island.getByRole('button', { name: /^Fuel element factory/ });
    expect(fuelElementFactory.querySelector('img')).toHaveAttribute('src', '/assets/Fuel_rods.png');
    const factory = island.getByRole('button', { name: /^Fuel factory/ });
    const factoryImage = factory.querySelector('img');
    fireEvent.click(factory);
    const kerosene = byTestId('island-0-balance-fuelFactory');

    expect(kerosene).toHaveTextContent('Kerosene');
    expect(kerosene.querySelector('img')).toHaveAttribute('src', '/assets/Kerosene.png');
    expect(factoryImage).toHaveAttribute('src', '/assets/Kerosene.png');
  });

  test('dragging a collapsed card reorders it and saves its preferred column', () => {
    const page = renderApp();
    addIsland();
    addIsland();
    addIsland();
    const first = byTestId('island-0');
    const second = byTestId('island-1');
    const third = byTestId('island-2');
    fireEvent.click(buttonWithLabel('Collapse island Island 3'));
    openConfiguration('Island 2');

    const grid = first.parentElement!;
    grid.style.gridTemplateColumns = '400px 400px';
    const bounds = [
      vi.spyOn(grid, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600)),
      vi.spyOn(first, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 400)),
      vi.spyOn(second, 'getBoundingClientRect').mockReturnValue(new DOMRect(400, 0, 400, 600)),
    ];
    let payload = '';
    const dataTransfer = {
      setData: (_type: string, value: string) => { payload = value; },
      getData: () => payload,
    };
    const dragTo = (target: HTMLElement, clientX: number, clientY: number, indicator: string) => {
      fireEvent.dragStart(third.querySelector('[data-island-drag-handle]')!, { dataTransfer });
      for (const type of ['dragover', 'drop']) {
        const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY });
        Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
        fireEvent(target, event);
        if (type === 'dragover') expect(target).toHaveAttribute('data-drop-position', indicator);
      }
    };
    try {
      dragTo(second, 450, 40, 'before');
      expect([...grid.children]).toEqual([first, third, second]);
      expect(third).toHaveClass('island-card--collapsed');
      expect(second).toHaveClass('island-card--configuring');
      expect(third).toHaveAttribute('data-preferred-column', 'right');

      dragTo(first, 50, 360, 'after');
      expect([...grid.children]).toEqual([first, second, third]);
      expect(third).toHaveAttribute('data-preferred-column', 'left');
      dragTo(second, 450, 40, 'before');
    } finally {
      for (const mock of bounds) mock.mockRestore();
    }

    page.unmount();
    renderApp();
    const restored = byTestId('island-1');
    expect(restored.querySelector('h3')).toHaveTextContent('Island 3');
    expect(restored).toHaveAttribute('data-preferred-column', 'right');
    expect(byTestId('island-2').querySelector('h3')).toHaveTextContent('Island 2');

    fireEvent.click(restored.querySelector('summary[data-island-drag-handle]')!);
    fireEvent.click(within(restored).getByRole('button', { name: 'Automatic side' }));
    expect(restored).not.toHaveAttribute('data-preferred-column');
    fireEvent.click(within(restored).getByRole('button', { name: 'Move earlier' }));
    expect(byTestId('island-0')).toBe(restored);
  });

  test('updates card spans when an island collapses without changing island order', () => {
    let reportSizes!: ResizeObserverCallback;
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: ResizeObserverCallback) { reportSizes = callback; }
      observe() {}
      disconnect() {}
    });
    try {
      const page = renderApp();
      addIsland();
      addIsland();
      const first = byTestId('island-0');
      const second = byTestId('island-1');
      const grid = first.parentElement!;
      grid.style.setProperty('--island-card-row-size', '8px');
      grid.style.columnGap = '16px';
      const resize = (target: HTMLElement, blockSize: number): ResizeObserverEntry => ({
        target,
        borderBoxSize: [{ blockSize, inlineSize: 400 }],
        contentBoxSize: [],
        contentRect: new DOMRect(0, 0, 400, blockSize),
        devicePixelContentBoxSize: [],
      });

      reportSizes([resize(first, 400), resize(second, 80)], {} as ResizeObserver);
      expect(grid).toHaveAttribute('data-packed');
      expect(first.style.getPropertyValue('--island-card-rows')).toBe('52');
      expect(second.style.getPropertyValue('--island-card-rows')).toBe('12');
      fireEvent.click(buttonWithLabel('Collapse island Island 1'));
      reportSizes([resize(first, 80)], {} as ResizeObserver);
      expect(first.style.getPropertyValue('--island-card-rows')).toBe('12');
      expect([...grid.children]).toEqual([first, second]);
      page.unmount();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test('collapses an island to its plaque and expands it again for configuration', () => {
    renderApp();
    addIsland();

    const island = byTestId('island-0');
    expect(island.querySelector('.island-card__operations')).not.toBeNull();
    const collapse = buttonWithLabel('Collapse island Island 1');
    expect(collapse).toHaveAttribute('title', 'Collapse island');
    expect(collapse.querySelector('img')).toHaveAttribute('src', '/assets/ui/collapse.png');
    fireEvent.click(collapse);

    expect(island).toHaveClass('island-card--collapsed');
    expect(island.querySelector('.island-card__operations')).toBeNull();
    expect(island.querySelector('.island-card__faction-rows')).toBeNull();
    expect(byTestId('island-0-operating-load')).toBeInTheDocument();

    expect(buttonWithLabel('Expand island Island 1').querySelector('img')).toHaveAttribute('src', '/assets/ui/expand.png');
    const configure = buttonWithLabel('Configure island Island 1');
    expect(configure).toHaveAttribute('title', 'Configure island');
    expect(configure.querySelector('img')).toHaveAttribute('src', '/assets/ui/settings.png');
    fireEvent.click(configure);
    expect(buttonWithLabel('Finish configuring island Island 1').querySelector('img')).toHaveAttribute('src', '/assets/ui/confirm.png');
    expect(island).not.toHaveClass('island-card--collapsed');
    expect(document.querySelector('[aria-label="Island 1 name"]')).not.toBeNull();
    expect(island.querySelector('.island-card__operations')).not.toBeNull();
  });

  test('the collapsed header shows one house icon per faction with residences', async () => {
    renderApp();
    addIsland();
    const header = within(byTestId('island-0').querySelector('header')!);
    expect(header.queryByRole('img', { name: /residences$/ })).toBeNull();

    await setIslandHouses(0, 'eco', '1');
    await setIslandHouses(0, 'tech', '12');
    fireEvent.click(buttonWithLabel('Collapse island Island 1'));

    expect(header.getByRole('img', { name: 'Eco residences' })).toHaveAttribute('src', '/assets/house_eco_Qoor.png');
    expect(header.getByRole('img', { name: 'Tech residences' })).toHaveAttribute('src', '/assets/house_tech_Qoor.png');
    expect(header.queryByRole('img', { name: 'Tycoon residences' })).toBeNull();

    await setIslandHouses(0, 'eco', '0');
    expect(header.queryByRole('img', { name: 'Eco residences' })).toBeNull();
    expect(header.getByRole('img', { name: 'Tech residences' })).toBeInTheDocument();

    openConfiguration('Island 1');
    fireEvent.click(flagCheckbox(0, 'settled'));
    expect(header.queryByRole('img', { name: /residences$/ })).toBeNull();
    fireEvent.click(flagCheckbox(0, 'settled'));
    expect(header.getByRole('img', { name: 'Tech residences' })).toBeInTheDocument();
  });

  test('cards edit houses directly; rarely-changed config sits behind Configure', async () => {
    renderApp();
    addIsland();
    // Houses are editable on the card without entering any mode.
    await setIslandHouses(0, 'eco', '100', true);
    // Per-tier populations are reveal-edit minis on the card itself.
    expect(input('island-0-eco-population-0')).toHaveValue('160');
    expect(input('island-0-eco-population-2')).toHaveValue('725');
    await replaceInput(input('island-0-eco-population-3'), '0');
    expect(input('island-0-eco-population-2')).toHaveValue('1200');
    const manualTier = input('island-0-eco-population-3').closest('.island-card__tier-mini')!;
    expect(manualTier).toHaveAttribute('data-mode', 'manual');
    expect(manualTier).toHaveTextContent('manual');
    fireEvent.click(buttonWithLabel('Use automatic Island 1 Eco Executives population'));
    expect(input('island-0-eco-population-3')).toHaveValue('760');
    expect(input('island-0-eco-population-3').closest('.island-card__tier-mini'))
      .toHaveAttribute('data-mode', 'auto');
    expect(document.querySelector('[aria-label="Island 1 name"]')).toBeNull();

    openConfiguration('Island 1');
    const name = document.querySelector<HTMLInputElement>('[aria-label="Island 1 name"]')!;
    await replaceInput(name, 'Walbruck Bay');
    fireEvent.click(buttonWithLabel('Finish configuring island Walbruck Bay'));
    expect(document.querySelector('[aria-label="Island 1 name"]')).toBeNull();
    expect(byTestId('island-0')).toHaveTextContent('Walbruck Bay');
  });

  test('island residences produce local demand and population', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '100');
    const fishRow = byTestId('island-0-balance-fishery');
    expect(fishRow.querySelector('.island-card__coverage-demand')?.textContent).not.toBe('0');
    expect(fishRow.querySelector('.island-card__coverage-balance')?.textContent).toMatch(/^-/);
  });

  test('stepper-owned fisheries flip the local fish balance to surplus', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '10');
    addBuilding(0, 'fishery');
    expect(input('island-0-owned-fishery')).toHaveValue('1');
    fireEvent.click(buttonWithLabel('One more Fishery on Island 1'));
    expect(input('island-0-owned-fishery')).toHaveValue('2');
    await replaceInput(input('island-0-owned-fishery'), '3');

    const fishRow = byTestId('island-0-balance-fishery');
    expect(fishRow.querySelector('.island-card__coverage-capacity')).toHaveTextContent('3');
    expect(fishRow.querySelector('.balance--surplus')).not.toBeNull();
  });

  test('separates building inventory from local coverage', async () => {
    renderApp();
    addIsland();
    await setIslandHouses(0, 'eco', '10');
    addBuilding(0, 'fishery');

    const island = byTestId('island-0');
    const ledger = island.querySelector('.island-card__ledger')!;
    expect([...ledger.querySelectorAll('thead th')].map((heading) => heading.textContent))
      .toEqual(['Building', 'Owned here', 'Prod % ?']);
    expect(input('island-0-owned-fishery')).toHaveValue('1');
    expect(input('island-0-productivity-fishery')).toHaveValue('100');

    const coverage = island.querySelector('.island-card__balances')!;
    expect(within(coverage as HTMLElement).getByRole('heading', { name: 'Local coverage' })).toBeInTheDocument();
    const fish = byTestId('island-0-balance-fishery');
    expect(fish.querySelector('strong')).toHaveTextContent(/^Fish$/);
    expect(fish.querySelector('.island-card__coverage-capacity')).toHaveTextContent('1');
    expect(fish.querySelector('.island-card__coverage-demand')?.textContent).toMatch(/^0\.\d+$/);
    expect(fish.querySelector('.island-card__coverage-balance')?.textContent).toMatch(/^0\.\d+$/);
    expect(fish.querySelector('.island-card__coverage-result')).toHaveTextContent(/%/);
  });

  test('an owned Flavor Lab reveals its factory and sibling input before any local demand exists', async () => {
    renderApp();
    addIsland();
    openConfiguration('Island 1');
    fireEvent.click(buttonWithLabel('Island 1 Vegetable: not present'));
    const island = within(byTestId('island-0'));
    const showAll = island.getByRole('button', { name: 'Include locked or unverified' });
    fireEvent.click(showAll);
    addBuilding(0, 'flavorLab');
    fireEvent.click(showAll);

    fireEvent.click(island.getByRole('button', { name: 'Show chain for Flavor lab' }));
    const chain = within(byTestId('island-0-chain-flavorLab'));
    expect(chain.getByText('1 made · 0 needed here')).toBeInTheDocument();
    expect(chain.getByText('Food supply factory').querySelector('img'))
      .toHaveAttribute('src', expect.stringContaining('/assets/'));
    expect(chain.getByText('Meat')).toBeInTheDocument();
    expect(chain.getByText('Meat factory · Locked or unverified')).toBeInTheDocument();
    expect(chain.queryByRole('button', { name: 'Add one Food supply factory on Island 1' })).toBeNull();
    expect(byTestId('island-0-balance-flavorLab').querySelector('.island-card__coverage-demand')).toHaveTextContent(/^0$/);

    fireEvent.click(showAll);
    fireEvent.click(chain.getByRole('button', { name: 'Add one Food supply factory on Island 1' }));
    expect(input('island-0-owned-foodSupplyFactory')).toHaveValue('1');
    // Nobody eats convenience food yet, so the factory idles and draws nothing.
    const flavorHeading = byTestId('island-0-chain-flavorLab').querySelector('p.island-chain__consumer-heading');
    expect(flavorHeading).toHaveTextContent('1 made · 0 needed here');
    fireEvent.click(chain.getByRole('button', { name: 'Add one Meat factory on Island 1' }));
    expect(input('island-0-owned-meatFactory')).toHaveValue('1');

    addIsland();
    openConfiguration('Island 2');
    fireEvent.click(buttonWithLabel('Tycoon Employees', byTestId('island-1')));
    await setIslandHouses(1, 'tycoon', '30');
    expect(chain.getByText('0.63 needed overall')).toBeInTheDocument();
    // The factory now runs at 63% and draws flavors to match.
    expect(flavorHeading).toHaveTextContent('1 made · 0.63 needed here');
  });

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
