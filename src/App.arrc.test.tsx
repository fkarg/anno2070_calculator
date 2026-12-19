import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createIsland } from './island';
import { createGame, exportGame, importGame, loadGameLibrary } from './game-storage';
import { addBuilding, addIsland, buildingPickerTrigger, buttonWithLabel, byTestId, renderApp, setIslandHouses } from './test/app-test-utils';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

function gamesPanel() {
  const panel = document.querySelector<HTMLDetailsElement>('.game-manager')!;
  fireEvent.click(panel.querySelector('summary')!);
  return within(panel);
}

test('ARRC is opt-in per game, confirmed, and preserved through export and reload', () => {
  const first = createGame('Reef');
  const second = createGame('Bay');
  loadGameLibrary().save!({ activeId: first.id, games: [first, second] });
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  renderApp();
  const games = gamesPanel();
  const enable = games.getByRole('button', { name: 'Enable ARRC…' });
  fireEvent.click(enable);
  expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/ARRC 2.11.*Reef/));
  expect(loadGameLibrary().library.games[0].state.arrc).toBeFalsy();
  fireEvent.click(enable);
  expect(byTestId('production-node-ecoFish').closest('.production-tree')).toHaveTextContent('Fish farm');
  const [reef, bay] = loadGameLibrary().library.games;
  expect(reef.state.arrc).toBe(true);
  expect(bay.state.arrc).toBeFalsy();
  const text = exportGame(reef);
  expect(importGame(text)?.state.arrc).toBe(true);
  const unknown = JSON.parse(text);
  unknown.state.ruleset = 'future';
  expect(importGame(JSON.stringify(unknown))).toBeNull();
  fireEvent.change(games.getByLabelText('Saved games'), { target: { value: second.id } });
  fireEvent.click(games.getByRole('button', { name: 'Load game' }));
  expect(games.getByRole('button', { name: 'Enable ARRC…' })).toBeVisible();
  expect(screen.getByRole('heading', { level: 1 })).not.toHaveTextContent('ARRC');
});

test('only ARRC allows underwater Tech residents and blocks disabling until removed', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  renderApp();
  addIsland();
  fireEvent.click(buttonWithLabel('Configure island Island 1'));
  fireEvent.click(screen.getByLabelText('Underwater island'));
  expect(document.getElementById('island-0-config-tech-houses')).toBeNull();
  const games = gamesPanel();
  fireEvent.click(games.getByRole('button', { name: 'Enable ARRC…' }));
  expect(document.getElementById('island-0-config-eco-houses')).toBeNull();
  await setIslandHouses(0, 'tech', '10');
  expect(byTestId('overview-tech-actual-tier-0')).toHaveTextContent(/^50$/);
  const disable = games.getByRole('button', { name: 'Disable ARRC…' });
  expect(disable).toBeDisabled();
  expect(games.getByText(/underwater Tech residences on Island 1/)).toBeVisible();
  await setIslandHouses(0, 'tech', '0');
  confirm.mockReturnValueOnce(false);
  fireEvent.click(disable);
  expect(loadGameLibrary().library.games[0].state.arrc).toBe(true);
  fireEvent.click(disable);
  expect(loadGameLibrary().library.games[0].state.arrc).toBeFalsy();
  expect(document.getElementById('island-0-config-tech-houses')).toBeNull();
});

test('the full catalog stays isolated and ARRC ownership prevents switching back', () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  renderApp();
  addIsland();
  const games = gamesPanel();
  const card = within(byTestId('island-0'));
  fireEvent.click(card.getByRole('button', { name: 'Include locked or unverified' }));
  fireEvent.click(buildingPickerTrigger(0));
  expect(card.queryByText('Fish farm')).toBeNull();
  fireEvent.click(buildingPickerTrigger(0));
  fireEvent.click(games.getByRole('button', { name: 'Enable ARRC…' }));
  addBuilding(0, 'fishFarm');
  expect(byTestId('island-0-ledger-fishFarm')).toBeVisible();
  expect(byTestId('production-node-ecoFish')).toHaveTextContent('makes 2');
  const disable = games.getByRole('button', { name: 'Disable ARRC…' });
  expect(disable).toBeDisabled();
  const game = loadGameLibrary().library.games[0];
  const exported = JSON.parse(exportGame(game));
  expect(exported.state.islands[0].owned.fishFarm.value).toBe(1);
  delete exported.state.ruleset;
  exported.state.version = 4;
  expect(importGame(JSON.stringify(exported))).toBeNull();
  fireEvent.click(buttonWithLabel('One less Fish farm on Island 1'));
  fireEvent.click(disable);
  expect(loadGameLibrary().library.games[0].state.islands[0].owned).not.toHaveProperty('fishFarm');
  fireEvent.click(buildingPickerTrigger(0));
  expect(card.queryByText('Fish farm')).toBeNull();
});

test('ARRC modifiers cannot leak through the global modifier picker or a save', () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  renderApp();
  const games = gamesPanel();
  fireEvent.click(screen.getByRole('button', { name: 'Modifiers' }));
  expect(screen.queryByRole('option', { name: 'Fish farm' })).toBeNull();
  fireEvent.keyDown(document, { key: 'Escape' });
  fireEvent.click(games.getByRole('button', { name: 'Enable ARRC…' }));
  fireEvent.click(screen.getByRole('button', { name: 'Modifiers' }));
  fireEvent.change(screen.getByLabelText('Add a building'), { target: { value: 'fishFarm' } });
  fireEvent.keyDown(document, { key: 'Escape' });
  const disable = games.getByRole('button', { name: 'Disable ARRC…' });
  expect(disable).toBeDisabled();
  expect(disable).toHaveAccessibleDescription(/Remove global modifiers for Fish farm/);
  expect(loadGameLibrary().library.games[0].state.plan.modifiers.energy.fishFarm.value).toBe(0);
});

test('buying wood can be undone after removing the last coal factory and blocks disabling until then', () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  renderApp();
  addIsland();
  const games = gamesPanel();
  fireEvent.click(games.getByRole('button', { name: 'Enable ARRC…' }));
  const card = within(byTestId('island-0'));
  fireEvent.click(card.getByRole('button', { name: 'Include locked or unverified' }));
  addBuilding(0, 'coalPowerStation');
  addBuilding(0, 'woodCoalFactory');
  const buy = () => buttonWithLabel('Buy Wood from traders on Island 1');
  fireEvent.click(buy());
  fireEvent.click(buttonWithLabel('One less Coal factory (wood) on Island 1'));
  const disable = games.getByRole('button', { name: 'Disable ARRC…' });
  expect(disable).toBeDisabled();
  expect(disable).toHaveAccessibleDescription(/Stop buying wood on Island 1/);
  fireEvent.click(buy());
  expect(disable).toBeEnabled();
  expect(disable).not.toHaveAccessibleDescription();
  expect(games.queryByText('Before you can disable ARRC')).toBeNull();
});

test('Production shows full ARRC alternatives and removes them when switching back', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  renderApp();
  addIsland();
  await setIslandHouses(0, 'eco', '125');
  const games = gamesPanel();
  const tree = () => byTestId('production-node-ecoFish').closest('.production-tree')!;
  expect(tree()).not.toHaveTextContent('Fish farm');
  fireEvent.click(games.getByRole('button', { name: 'Enable ARRC…' }));
  expect(tree()).toHaveTextContent('Fish farm ×2');
  expect(tree()).toHaveTextContent('Deep-sea fishery ×4');
  expect(tree().querySelectorAll('li.production-node')).toHaveLength(3);
  expect(tree().querySelectorAll('[aria-label="Fishery short overall"]')).toHaveLength(1);
  expect(tree()).toHaveTextContent('overall 4 short');
  fireEvent.click(games.getByRole('button', { name: 'Disable ARRC…' }));
  expect(tree()).not.toHaveTextContent('Fish farm');
});

test('ARRC keeps full route rows while overall badges follow the owned recipe', () => {
  const game = createGame('Recycling');
  const island = createIsland('Reef');
  island.factions.eco.houses = { raw: '100', value: 100 };
  island.factions.eco.maxTier = 2;
  island.owned.electronicsRecycler = { raw: '2', value: 2 };
  game.state = { ...game.state, arrc: true, islands: [island] };
  loadGameLibrary().save!({ activeId: game.id, games: [game] });
  renderApp();
  expect(byTestId('production-node-ecoCopperCommunicators').querySelector('output')).toHaveTextContent('1.06');
  expect(byTestId('extras-ecoCopperCommunicators')).toHaveTextContent('overall ✓');
  const labels = [...document.querySelectorAll('.production-node output[aria-label*="required buildings"]')]
    .map((row) => row.getAttribute('aria-label'));
  expect(new Set(labels).size).toBe(labels.length);
});

// A single hint left other islands and saved productivity settings hidden.
test.each([3, 4])('Games collapses only long ARRC lists (%i steps)', (count) => {
  const game = createGame('Reef');
  const port = createIsland('Port');
  port.owned.fishFarm = { raw: '2', value: 2 };
  port.productivity.fishFarm = { raw: '125', value: 125 };
  if (count === 4) port.owned.landAquafarm = { raw: '1', value: 1 };
  const bay = createIsland('Bay');
  bay.underwater = true;
  bay.factions.tech.houses = { raw: '5', value: 5 };
  game.state = { ...game.state, arrc: true, islands: [port, bay] };
  loadGameLibrary().save!({ activeId: game.id, games: [game] });
  renderApp();
  const games = gamesPanel();
  const disable = games.getByRole('button', { name: 'Disable ARRC…' });
  expect(disable).toBeDisabled();
  const step = games.getByText('Remove Fish farm on Port.');
  if (count === 4) {
    const summary = games.getByText('4 steps before you can disable ARRC');
    expect(summary).toBeVisible();
    expect(step).not.toBeVisible();
    fireEvent.click(summary);
  }
  expect(step).toBeVisible();
  expect(disable).toHaveAccessibleDescription(/Reset Fish farm to 100% on Port/);
  expect(disable).toHaveAccessibleDescription(/Remove Fish farm on Port/);
  expect(disable).toHaveAccessibleDescription(/Clear underwater Tech residences on Bay/);
});
