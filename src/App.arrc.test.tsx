import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createGame, exportGame, importGame, loadGameLibrary } from './game-storage';
import { addIsland, buttonWithLabel, byTestId, renderApp, setIslandHouses } from './test/app-test-utils';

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
