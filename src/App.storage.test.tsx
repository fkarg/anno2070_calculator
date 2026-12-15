import { act, fireEvent, screen, within } from '@testing-library/react';
import { createGame, loadGameLibrary } from './game-storage';
import { createInitialAppState } from './island';
import { saveAppState, STORAGE_KEY } from './storage';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  buttonWithLabel,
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
  test('games download as a JSON file and open from one', async () => {
    const created: Blob[] = [];
    const createObjectURL = vi.fn((blob: Blob) => { created.push(blob); return 'blob:game'; });
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    // First the imported game's name, then a name for the unnamed game being left.
    const prompt = vi.spyOn(window, 'prompt').mockReturnValueOnce('From file').mockReturnValueOnce('Before');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      renderApp();
      await setGrowthResidenceTarget('eco', '42');
      const games = openGames();
      fireEvent.click(games.getByRole('button', { name: 'Download file' }));
      expect(click).toHaveBeenCalledTimes(1);
      expect(click.mock.instances[0]).toHaveProperty('download', 'anno2070-game.anno2070.json');
      const text = await created[0].text();
      expect(JSON.parse(text)).toMatchObject({ format: 'anno2070-calculator-game' });
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:game');

      await setGrowthResidenceTarget('eco', '7');
      const file = new File([text], 'game.json', { type: 'application/json' });
      await act(async () => {
        fireEvent.change(games.getByLabelText('Open a game file'), { target: { files: [file] } });
      });
      expect(confirm).toHaveBeenLastCalledWith(expect.stringContaining('From file'));
      expect(input('growth-eco-houses')).toHaveValue('42');

      const broken = new File(['not a game'], 'broken.json');
      await act(async () => {
        fireEvent.change(games.getByLabelText('Open a game file'), { target: { files: [broken] } });
      });
      expect(games.getByRole('alert')).toHaveTextContent('That file is not a game export.');
    } finally {
      click.mockRestore();
      prompt.mockRestore();
      confirm.mockRestore();
    }
  });

  test('the games panel says plainly that saves stay in this browser', () => {
    renderApp();
    expect(openGames().getByText(/saved only in this browser on this device, never on a server/)).toBeInTheDocument();
  });


  test('briefly confirms and logs autosave success, without reporting manual game actions', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    try {
      renderApp();
      const games = openGames();
      fireEvent.click(games.getByRole('button', { name: 'New game' }));
      expect(screen.queryByText('Autosaved in this browser only')).toBeNull();
      expect(info).not.toHaveBeenCalled();

      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
      fireEvent.click(buttonWithLabel('Target Eco by residences'));
      expect(screen.getByText('Autosaved in this browser only')).toBeInTheDocument();
      expect(info).toHaveBeenLastCalledWith('[Anno 2070] Autosave succeeded.');
      expect(screen.getByText('just now')).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1_000));
      expect(screen.getByText('1 sec ago')).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1_000));
      expect(screen.getByText('2 sec ago')).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1_000));
      expect(screen.queryByText('Autosaved in this browser only')).toBeNull();
    } finally {
      vi.useRealTimers();
      info.mockRestore();
    }
  });

  test('updates the relative save time without changing the exact timestamp', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-12-13T19:00:00Z'));
    try {
      const { save } = loadGameLibrary();
      const game = createGame('Boomtown');
      save!({ activeId: game.id, games: [game] });
      const page = renderApp();
      const saved = openGames().getByText('Active game last saved').querySelector('time');
      expect(saved).toHaveTextContent('0 seconds ago');

      act(() => vi.advanceTimersByTime(59_000));
      expect(saved).toHaveTextContent('59 seconds ago');
      act(() => vi.advanceTimersByTime(1_000));
      expect(saved).toHaveTextContent('1 minute ago');
      act(() => vi.advanceTimersByTime(3 * 60_000));
      expect(saved).toHaveTextContent('4 minutes ago');
      expect(saved).toHaveAttribute('datetime', '2026-12-13T19:00:00.000Z');
      page.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  test('restores manual values and other user inputs after a reload', async () => {
    const firstPage = renderApp();

    await setGrowthResidenceTarget('eco', '100');
    await replaceInput(input('growth-eco-population-2'), '999');
    fireEvent.click(productionCheckbox(0));
    firstPage.unmount();

    renderApp();

    expect(input('growth-eco-houses')).toHaveValue('100');
    expect(input('growth-eco-population-2')).toHaveValue('999');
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
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    try {
      const games = openGames();
      expect(games.getByText('Active game last saved')).toHaveTextContent('Unknown');
      fireEvent.click(games.getByRole('button', { name: 'New game' }));
      expect(input('growth-eco-houses')).toHaveValue('100');
      fireEvent.click(games.getByRole('button', { name: 'New game' }));
      expect(document.getElementById('growth-eco-houses')).toBeNull();

      prompt.mockReturnValueOnce('Harbor');
      fireEvent.click(games.getByRole('button', { name: 'Save as…' }));
      expect(confirm).toHaveBeenLastCalledWith(expect.stringContaining('Harbor'));
      expect(games.queryByRole('option', { name: 'Harbor' })).toBeNull();
      prompt.mockReturnValueOnce('Harbor');
      confirm.mockReturnValue(true);
      fireEvent.click(games.getByRole('button', { name: 'Save as…' }));
      expect(games.getByText('Active game last saved').querySelector('time')).toHaveAttribute('datetime');
      await setGrowthResidenceTarget('eco', '25');
      page.unmount();

      renderApp();
      expect(input('growth-eco-houses')).toHaveValue('25');
      const restoredGames = openGames();
      fireEvent.change(restoredGames.getByLabelText('Saved games'), { target: { value: restoredGames.getByRole('option', { name: 'Boomtown' }).getAttribute('value') } });
      expect(restoredGames.getByText('Selected game last saved').querySelector('time')).toHaveAttribute('datetime');
      confirm.mockReturnValueOnce(false);
      fireEvent.click(restoredGames.getByRole('button', { name: 'Load game' }));
      expect(confirm).toHaveBeenLastCalledWith(expect.stringContaining('Boomtown'));
      expect(input('growth-eco-houses')).toHaveValue('25');
      fireEvent.click(restoredGames.getByRole('button', { name: 'Load game' }));
      expect(input('growth-eco-houses')).toHaveValue('100');
      expect(localStorage.getItem(STORAGE_KEY)).toBe(legacy);
    } finally {
      prompt.mockRestore();
      confirm.mockRestore();
    }
  });

  test('a failed autosave keeps the last successful timestamp', async () => {
    const page = renderApp();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-13T19:00:00Z'));
    try {
      await setGrowthResidenceTarget('eco', '100');
      const games = openGames();
      const lastSaved = games.getByText('Active game last saved');
      expect(lastSaved.querySelector('time')).toHaveAttribute('datetime', '2026-12-13T19:00:00.000Z');

      clock.mockReturnValue(Date.parse('2026-12-13T19:05:00Z'));
      const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Storage is full', 'QuotaExceededError');
      });
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        await replaceInput(input('growth-eco-houses'), '25');
        expect(input('growth-eco-houses')).toHaveValue('25');
        expect(screen.getByText(/Changes could not be saved in this browser/)).toBeInTheDocument();
        expect(screen.queryByText('Autosaved in this browser only')).toBeNull();
        expect(warn).toHaveBeenLastCalledWith('[Anno 2070] Autosave failed.');
        expect(lastSaved.querySelector('time')).toHaveAttribute('datetime', '2026-12-13T19:00:00.000Z');
      } finally {
        write.mockRestore();
        warn.mockRestore();
      }

      page.unmount();
      renderApp();
      expect(input('growth-eco-houses')).toHaveValue('100');
    } finally {
      clock.mockRestore();
    }
  });

  test('exports and imports a separate game and rejects invalid text', async () => {
    renderApp();
    await setGrowthResidenceTarget('eco', '100');
    const games = openGames();
    for (const [label, icon] of [['Save as…', 'save-profile'], ['Export game', 'export-game'], ['Import game', 'import-game']]) {
      expect(games.getByRole('button', { name: label }).querySelector('img')).toHaveAttribute('src', `/assets/ui/${icon}.png`);
    }
    const prompt = vi.spyOn(window, 'prompt').mockReturnValueOnce('Original').mockReturnValueOnce('original').mockReturnValueOnce('Imported');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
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
      confirm.mockRestore();
    }
  });

  test('ignores malformed saved data', () => {
    localStorage.setItem('anno2070-calculator-state', '{broken');

    expect(() => renderApp()).not.toThrow();
    expect(document.querySelector('output[aria-label="Eco actual residences"]')).toHaveTextContent('0');
    expect(document.querySelector('output[aria-label="Eco target residences"]')).toBeNull();
  });
});
