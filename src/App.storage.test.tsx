import { fireEvent, within } from '@testing-library/react';
import { createInitialAppState } from './island';
import { saveAppState, STORAGE_KEY } from './storage';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  byTestId,
  input,
  productionCheckbox,
  renderApp,
  replaceInput,
  setGrowthResidenceTarget,
} from './test/app-test-utils';

beforeEach(() => localStorage.clear());

function openGames() {
  const panel = document.querySelector<HTMLDetailsElement>('.game-manager')!;
  fireEvent.click(panel.querySelector('summary')!);
  expect(panel.open).toBe(true);
  return within(panel);
}

describe('saved calculator state', () => {
  test('restores manual values and other user inputs after a reload', async () => {
    const firstPage = renderApp();

    await setGrowthResidenceTarget('eco', '100');
    await replaceInput(input('growth-eco-population-2'), '999');
    await replaceInput(input('ecoFish-productivity'), '117.5');
    fireEvent.click(productionCheckbox(0));
    firstPage.unmount();

    renderApp();

    expect(input('growth-eco-houses')).toHaveValue('100');
    expect(input('growth-eco-population-2')).toHaveValue('999');
    expect(input('ecoFish-productivity')).toHaveValue('117.5');
    expect(productionCheckbox(0)).toBeChecked();
    expect(byTestId('overview-eco-target-tier-2')).toHaveTextContent('999');
  });

  test('migrates the current game and autosaves edits to the selected named game', async () => {
    const original = createInitialAppState();
    original.plan.factions.eco.intent = { kind: 'residences', houses: { raw: '100', value: 100 }, maxTier: 4 };
    saveAppState(original);
    const legacy = localStorage.getItem(STORAGE_KEY);
    const page = renderApp();
    expect(input('growth-eco-houses')).toHaveValue('100');

    const prompt = vi.spyOn(window, 'prompt').mockReturnValueOnce(null).mockReturnValueOnce('Boomtown');
    try {
      const games = openGames();
      fireEvent.click(games.getByRole('button', { name: 'New game' }));
      expect(input('growth-eco-houses')).toHaveValue('100');
      fireEvent.click(games.getByRole('button', { name: 'New game' }));
      expect(document.getElementById('growth-eco-houses')).toBeNull();

      prompt.mockReturnValueOnce('Harbor');
      fireEvent.click(games.getByRole('button', { name: 'Save as…' }));
      await setGrowthResidenceTarget('eco', '25');
      page.unmount();

      renderApp();
      expect(input('growth-eco-houses')).toHaveValue('25');
      const restoredGames = openGames();
      fireEvent.change(restoredGames.getByLabelText('Saved games'), { target: { value: restoredGames.getByRole('option', { name: 'Boomtown' }).getAttribute('value') } });
      fireEvent.click(restoredGames.getByRole('button', { name: 'Load game' }));
      expect(input('growth-eco-houses')).toHaveValue('100');
      expect(localStorage.getItem(STORAGE_KEY)).toBe(legacy);
    } finally {
      prompt.mockRestore();
    }
  });

  test('exports and imports a separate game and rejects invalid text', async () => {
    renderApp();
    await setGrowthResidenceTarget('eco', '100');
    const games = openGames();
    const prompt = vi.spyOn(window, 'prompt').mockReturnValueOnce('Original').mockReturnValueOnce('original').mockReturnValueOnce('Imported');
    try {
      fireEvent.click(games.getByRole('button', { name: 'Save as…' }));
      fireEvent.click(games.getByRole('button', { name: 'Export game' }));
      const transfer = games.getByLabelText('Game export / import text');
      const exported = (transfer as HTMLTextAreaElement).value;
      expect(exported).not.toBe('');
      await setGrowthResidenceTarget('eco', '25');
      fireEvent.change(transfer, { target: { value: '{broken' } });
      fireEvent.click(games.getByRole('button', { name: 'Import game' }));
      expect(games.getByRole('alert')).toHaveTextContent('valid game export');
      expect(input('growth-eco-houses')).toHaveValue('25');
      fireEvent.change(transfer, { target: { value: exported } });
      fireEvent.click(games.getByRole('button', { name: 'Import game' }));
      expect(games.getByRole('alert')).toHaveTextContent('already in use');
      expect(input('growth-eco-houses')).toHaveValue('25');
      fireEvent.click(games.getByRole('button', { name: 'Import game' }));
      expect(input('growth-eco-houses')).toHaveValue('100');
      expect(games.getByRole('option', { name: 'Original' })).toBeInTheDocument();
      expect(games.getByRole('option', { name: 'Imported' })).toBeInTheDocument();
    } finally {
      prompt.mockRestore();
    }
  });

  test('ignores malformed saved data', () => {
    localStorage.setItem('anno2070-calculator-state', '{broken');

    expect(() => renderApp()).not.toThrow();
    expect(document.querySelector('output[aria-label="Eco actual residences"]')).toHaveTextContent('0');
    expect(document.querySelector('output[aria-label="Eco target residences"]')).toBeNull();
  });
});
