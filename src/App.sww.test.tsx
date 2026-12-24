import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { deflateSync } from 'fflate';
import { beforeEach, describe, expect, it } from 'vitest';

import { App } from './App';

function encodeUtf16Le(text: string): Uint8Array {
  const out = new Uint8Array(text.length * 2);
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    out[i * 2] = code & 0xff;
    out[i * 2 + 1] = code >> 8;
  }
  return out;
}

function buildMinimalSww(cityName: string, fisheries: number): Uint8Array {
  const chunks: Uint8Array[] = [new TextEncoder().encode('BIN ')];
  const tagIds = new Map<string, number>();
  const getId = (t: string) => {
    let id = tagIds.get(t);
    if (id === undefined) { id = tagIds.size + 1; tagIds.set(t, id); }
    return id;
  };
  const pushU32 = (v: number) => {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setUint32(0, v >>> 0, true);
    chunks.push(b);
  };
  type Node = { t: string; s?: string; b?: Uint8Array; c?: Node[] };
  const write = (n: Node) => {
    pushU32(getId(n.t));
    if (n.s !== undefined) {
      pushU32(0xffffffff);
      chunks.push(new TextEncoder().encode(n.s), new Uint8Array([0]));
      pushU32(0xffffffff);
    } else if (n.b !== undefined) {
      pushU32(n.b.length);
      chunks.push(n.b);
      pushU32(0xffffffff);
    } else {
      pushU32(0);
      for (const ch of n.c ?? []) write(ch);
      pushU32(0xffffffff);
    }
  };
  write({
    t: 'SaveGame',
    c: [
      {
        t: 'm_GameEngine',
        c: [{
          t: 'm_Players',
          c: [{
            t: 'i',
            c: [{
              t: 'm_Stats',
              c: [{
                t: 'm_PlayerCounter',
                c: [
                  { t: 'MilitaryPointsUsed', s: '27' },
                  { t: 'Ships', s: '6' },
                ],
              }],
            }],
          }],
        }],
      },
      {
        t: 'WorldConfig',
        c: [{
          t: 'Islands',
          c: [
            { t: 'k', s: '4' },
            {
              t: 'v',
              c: [
                { t: 'IslandConfig', c: [{ t: 'IslandID', s: '4' }, { t: 'Name', s: 'N_L13' }, { t: 'Type', s: '2' }] },
                { t: 'm_CityName', c: [{ t: 'k', s: '0' }, { t: 'v', b: encodeUtf16Le(cityName) }] },
                { t: 'm_GuidCount', c: [{ t: 'i', c: [{ t: 'k', s: '10045' }, { t: 'v', s: String(fisheries) }] }] },
              ],
            },
          ],
        }],
      },
    ],
  });
  const dictOff = chunks.reduce((s, c) => s + c.length, 0);
  chunks.push(new TextEncoder().encode('MAP '));
  pushU32(tagIds.size);
  for (const [name, id] of tagIds) {
    const e = new TextEncoder().encode(name);
    chunks.push(new Uint8Array([e.length + 1]), e, new Uint8Array([0]));
    pushU32(id);
  }
  chunks.push(new TextEncoder().encode('END '));
  pushU32(dictOff);
  const world = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0));
  let o = 0;
  for (const c of chunks) { world.set(c, o); o += c.length; }

  const deflated = deflateSync(world);
  const zzzz = new Uint8Array(10 + deflated.length);
  const zv = new DataView(zzzz.buffer);
  zv.setUint32(0, 0x5a5a5a5a, true);
  zv.setUint32(4, world.length, true);
  zzzz[8] = 0x78;
  zzzz[9] = 0x5e;
  zzzz.set(deflated, 10);

  const headerSize = 0x418;
  const total = headerSize + zzzz.length + 540 + 20;
  const rda = new Uint8Array(total);
  rda.set(encodeUtf16Le('Resource File V2.0'), 0);
  const rv = new DataView(rda.buffer);
  const blockOff = headerSize + zzzz.length + 540;
  rv.setUint32(0x414, blockOff, true);
  rda.set(zzzz, headerSize);
  const dirOff = headerSize + zzzz.length;
  rda.set(encodeUtf16Le('save.sww'), dirOff);
  rv.setUint32(dirOff + 520, headerSize, true);
  rv.setUint32(dirOff + 524, zzzz.length, true);
  rv.setUint32(dirOff + 528, zzzz.length, true);
  rv.setUint32(blockOff + 4, 1, true);
  rv.setUint32(blockOff + 8, 540, true);
  rv.setUint32(blockOff + 12, 540, true);
  rv.setUint32(blockOff + 16, total, true);
  return rda;
}

function makeSwwFile(bytes: Uint8Array, name: string): File {
  const file = new File([bytes as BlobPart], name, { type: 'application/octet-stream' });
  // Ensure arrayBuffer() works reliably in jsdom
  Object.defineProperty(file, 'arrayBuffer', {
    value: () => Promise.resolve(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)),
  });
  return file;
}

describe('Anno 2070 .sww savegame import and undo', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('imports a dropped .sww savegame, shows sync bar, and supports Undo sync', async () => {
    render(<App />);
    const main = document.querySelector('main')!;
    const file = makeSwwFile(buildMinimalSww('Eden Prime', 3), 'autosave.sww');

    fireEvent.drop(main, {
      dataTransfer: { files: [file], types: ['Files'] },
    });

    await waitFor(() => {
      expect(screen.getByTestId('sww-sync-bar')).toHaveTextContent('Synced autosave.sww into autosave');
    });
    expect(screen.getByText('Eden Prime')).toBeInTheDocument();
    expect(screen.getByTestId('unit-limit')).toHaveTextContent('Unit limit 27 / 10');

    // Undo restores the pre-sync blank state
    fireEvent.click(screen.getByRole('button', { name: 'Undo sync' }));
    expect(screen.queryByTestId('sww-sync-bar')).not.toBeInTheDocument();
    expect(screen.queryByText('Eden Prime')).not.toBeInTheDocument();
    expect(screen.getByTestId('unit-limit')).toHaveTextContent('Unit limit 10');
  });

  it('supports By unit limit growth target and displays target unit limit in the overview', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Growth' }));
    fireEvent.click(screen.getByRole('button', { name: 'Target Eco by unit limit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eco Workers' }));
    fireEvent.change(screen.getByLabelText('Eco total unit limit target'), { target: { value: '25' } });

    expect(screen.getByTestId('unit-limit')).toHaveTextContent('Unit limit 10 · Target 25');
  });

  it('shows a clear alert when dropping a non-.sww file', async () => {
    render(<App />);
    const main = document.querySelector('main')!;
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });

    fireEvent.drop(main, {
      dataTransfer: { files: [badFile], types: ['Files'] },
    });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Drop an Anno 2070 \.sww savegame/i);
    });
  });

  it('shows a Chromium auto-update hint in Games when showDirectoryPicker is unavailable', () => {
    render(<App />);
    const games = document.querySelector('.game-manager')!;
    fireEvent.click(games.querySelector('summary')!);

    expect(games).toHaveTextContent(/Automatic game-state updates from your savegames folder are available in Chromium browsers/i);
  });
});
