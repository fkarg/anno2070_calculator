import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, within } from '@testing-library/react';

import {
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

});
