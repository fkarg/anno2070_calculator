import { deflateSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { createInitialAppState, createIsland } from '../island';
import { mergeImportedSave, parseSwwSave } from './import-sww';

type TestBinNode = {
  tag: string;
  text?: string;
  bytes?: Uint8Array;
  children?: TestBinNode[];
};

function encodeUtf16Le(text: string): Uint8Array {
  const out = new Uint8Array(text.length * 2);
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    out[i * 2] = code & 0xff;
    out[i * 2 + 1] = code >> 8;
  }
  return out;
}

function buildBinXml(root: TestBinNode): Uint8Array {
  const tagIds = new Map<string, number>();
  const getTagId = (tag: string): number => {
    let id = tagIds.get(tag);
    if (id === undefined) {
      id = tagIds.size + 1;
      tagIds.set(tag, id);
    }
    return id;
  };

  const chunks: Uint8Array[] = [new TextEncoder().encode('BIN ')];
  const pushU32 = (value: number) => {
    const buf = new Uint8Array(4);
    new DataView(buf.buffer).setUint32(0, value >>> 0, true);
    chunks.push(buf);
  };

  const writeNode = (node: TestBinNode) => {
    pushU32(getTagId(node.tag));
    if (node.text !== undefined) {
      pushU32(0xffffffff);
      chunks.push(new TextEncoder().encode(node.text));
      chunks.push(new Uint8Array([0]));
      pushU32(0xffffffff);
    } else if (node.bytes !== undefined) {
      pushU32(node.bytes.length);
      chunks.push(node.bytes);
      pushU32(0xffffffff);
    } else {
      pushU32(0);
      for (const child of node.children ?? []) writeNode(child);
      pushU32(0xffffffff);
    }
  };
  writeNode(root);

  const dictOffset = chunks.reduce((sum, c) => sum + c.length, 0);
  chunks.push(new TextEncoder().encode('MAP '));
  pushU32(tagIds.size);
  for (const [name, id] of tagIds) {
    const encoded = new TextEncoder().encode(name);
    chunks.push(new Uint8Array([encoded.length + 1]));
    chunks.push(encoded);
    chunks.push(new Uint8Array([0]));
    pushU32(id);
  }
  chunks.push(new TextEncoder().encode('END '));
  pushU32(dictOffset);

  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function wrapZzzz(payload: Uint8Array): Uint8Array {
  const deflated = deflateSync(payload);
  const out = new Uint8Array(8 + 2 + deflated.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x5a5a5a5a, true);
  view.setUint32(4, payload.length, true);
  out[8] = 0x78;
  out[9] = 0x5e;
  out.set(deflated, 10);
  return out;
}

function buildRda2(entries: { name: string; data: Uint8Array }[]): Uint8Array {
  const headerSize = 0x418;
  const header = new Uint8Array(headerSize);
  header.set(encodeUtf16Le('Resource File V2.0'), 0);

  const chunks: Uint8Array[] = [header];
  let cursor = headerSize;
  const blockHeaderOffsets: number[] = [];

  for (const entry of entries) {
    const fileOffset = cursor;
    chunks.push(entry.data);
    cursor += entry.data.length;

    const dirEntry = new Uint8Array(540);
    dirEntry.set(encodeUtf16Le(entry.name), 0);
    const dv = new DataView(dirEntry.buffer);
    dv.setUint32(520, fileOffset, true);
    dv.setUint32(524, entry.data.length, true);
    dv.setUint32(528, entry.data.length, true);
    chunks.push(dirEntry);
    cursor += 540;

    const blockHeaderOffset = cursor;
    blockHeaderOffsets.push(blockHeaderOffset);
    const blockHeader = new Uint8Array(20);
    const bv = new DataView(blockHeader.buffer);
    bv.setUint32(0, 0, true); // flags
    bv.setUint32(4, 1, true); // fileCount
    bv.setUint32(8, 540, true); // dirSize
    bv.setUint32(12, 540, true); // uncompDirSize
    // nextPos filled after loop
    chunks.push(blockHeader);
    cursor += 20;
  }

  const total = cursor;
  new DataView(header.buffer).setUint32(0x414, blockHeaderOffsets[0] ?? total, true);

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  const outView = new DataView(out.buffer);
  for (let i = 0; i < blockHeaderOffsets.length; i += 1) {
    const nextPos = i + 1 < blockHeaderOffsets.length ? blockHeaderOffsets[i + 1]! : total;
    outView.setUint32(blockHeaderOffsets[i]! + 16, nextPos, true);
  }
  return out;
}

function u32Array(values: number[]): Uint8Array {
  const buf = new Uint8Array(values.length * 4);
  const view = new DataView(buf.buffer);
  values.forEach((v, i) => view.setUint32(i * 4, v, true));
  return buf;
}

function buildSyntheticSave(options?: {
  asyncLogName?: string;
  fisheryCount?: number;
  fisheryProd?: number;
  arrcFishFarm?: boolean;
}): Uint8Array {
  const asyncName = options?.asyncLogName ?? 'SYNCTRACE-TEST-2026-12-24';
  const asyncUtf16 = encodeUtf16Le(asyncName);
  const asyncLen = new Uint8Array(4);
  new DataView(asyncLen.buffer).setUint32(0, asyncUtf16.length, true);
  const game2Prefix = new TextEncoder().encode('<g_GameCreateParameters><m_AsyncLogName>CDATA[');
  const game2Suffix = new TextEncoder().encode(
    ']</m_AsyncLogName><FactionInfos><i><PlayerId>0</PlayerId><Type><PlayerType>Human</PlayerType></Type></i></FactionInfos></g_GameCreateParameters>',
  );
  const game2 = new Uint8Array(game2Prefix.length + 4 + asyncUtf16.length + game2Suffix.length);
  game2.set(game2Prefix, 0);
  game2.set(asyncLen, game2Prefix.length);
  game2.set(asyncUtf16, game2Prefix.length + 4);
  game2.set(game2Suffix, game2Prefix.length + 4 + asyncUtf16.length);

  const guidCountChildren: TestBinNode[] = [
    { tag: 'k', text: '10011' }, { tag: 'v', text: '10' }, // 10 Eco worker houses
    { tag: 'k', text: '10045' }, { tag: 'v', text: String(options?.fisheryCount ?? 2) }, // Fishery
    { tag: 'k', text: '10048' }, { tag: 'v', text: '1' }, // Tea plantation
    { tag: 'k', text: '10087' }, { tag: 'v', text: '1' }, // Hydroelectric power plant
  ];
  if (options?.arrcFishFarm) {
    guidCountChildren.push({ tag: 'k', text: '14057' }, { tag: 'v', text: '1' }); // ARRC Fish farm
  }

  const world = buildBinXml({
    tag: 'SaveGame',
    children: [
      {
        tag: 'WorldConfig',
        children: [
          {
            tag: 'Islands',
            children: [
              { tag: 'k', text: '4' },
              {
                tag: 'v',
                children: [
                  {
                    tag: 'IslandConfig',
                    children: [
                      { tag: 'IslandID', text: '4' },
                      { tag: 'Name', text: 'N_L13' },
                      { tag: 'PositionX', text: '816' },
                      { tag: 'PositionZ', text: '688' },
                      { tag: 'Type', text: '2' },
                      {
                        tag: 'm_FertilityV3',
                        children: [
                          { tag: 'i', children: [{ tag: 'm_Fertility', children: [{ tag: 'Fertility', text: 'Tea' }] }] },
                          { tag: 'i', children: [{ tag: 'm_Fertility', children: [{ tag: 'Fertility', text: 'Wildcard' }] }] },
                        ],
                      },
                      {
                        tag: 'm_Resources',
                        children: [
                          { tag: 'i', children: [{ tag: 'ResourceType', children: [{ tag: 'ResourceType', text: 'Copper' }] }] },
                        ],
                      },
                    ],
                  },
                  {
                    tag: 'm_CityName',
                    children: [
                      { tag: 'k', text: '0' },
                      { tag: 'v', bytes: encodeUtf16Le('Eden Prime') },
                    ],
                  },
                  {
                    tag: 'ResidentLevels',
                    children: [
                      { tag: 'm_ResidentCountPerLevelEcos1', bytes: u32Array([80, 0, 0, 0, 0, 0, 0, 0]) },
                    ],
                  },
                  {
                    tag: 'm_GuidCount',
                    children: [{ tag: 'i', children: guidCountChildren }],
                  },
                  {
                    tag: 'm_IslandFertility',
                    children: [{
                      tag: 'm_LastFertilityProductivity',
                      children: [{ tag: 'Tea', text: '125' }],
                    }],
                  },
                  {
                    tag: 'm_ItemSocketContainer',
                    children: [
                      { tag: 'k', text: '0' },
                      {
                        tag: 'v',
                        children: [{
                          tag: 'SocketItems',
                          children: [
                            { tag: 'i', children: [{ tag: 'm_GUID', text: '60150' }, { tag: 'm_IsActivated', text: '1' }] }, // Tea plantation +25%
                            { tag: 'i', children: [{ tag: 'm_GUID', text: '60618' }, { tag: 'm_IsActivated', text: '1' }] }, // Tech energy -20% maintenance
                          ],
                        }],
                      },
                    ],
                  },
                ],
              },
              { tag: 'k', text: '17' },
              {
                tag: 'v',
                children: [
                  {
                    tag: 'IslandConfig',
                    children: [
                      { tag: 'IslandID', text: '17' },
                      { tag: 'Name', text: 'UW_01' },
                      { tag: 'PositionX', text: '200' },
                      { tag: 'PositionZ', text: '300' },
                      { tag: 'Type', text: '1' },
                      {
                        tag: 'm_FertilityV3',
                        children: [
                          { tag: 'i', children: [{ tag: 'm_Fertility', children: [{ tag: 'Fertility', text: 'Algae' }] }] },
                        ],
                      },
                    ],
                  },
                  {
                    tag: 'm_CityName',
                    children: [
                      { tag: 'k', text: '0' },
                      { tag: 'v', bytes: encodeUtf16Le('Deep Plateau') },
                    ],
                  },
                  {
                    tag: 'm_GuidCount',
                    children: [{ tag: 'i', children: [{ tag: 'k', text: '10031' }, { tag: 'v', text: '3' }] }],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        tag: 'm_GameEngine',
        children: [
          {
            tag: 'm_Players',
            children: [
              {
                tag: 'i',
                children: [
                  {
                    tag: 'm_Stats',
                    children: [
                      {
                        tag: 'm_PlayerCounter',
                        children: [
                          { tag: 'MilitaryPointsUsed', text: '42' },
                          { tag: 'Ships', text: '8' },
                          { tag: 'TradingShips', text: '3' },
                          { tag: 'WarVehicles', text: '5' },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        tag: 'm_GOPManager',
        children: [
          {
            tag: 'Objects',
            children: [
              {
                tag: 'Handle',
                children: [
                  {
                    tag: 'Objects',
                    children: [
                      {
                        tag: 'Object',
                        children: [
                          { tag: 'm_GUID', text: '10034' }, // Ark
                          {
                            tag: 'ItemContainer',
                            children: [{
                              tag: 'SocketContainer',
                              children: [
                                { tag: 'm_PlayerID', text: '0' },
                                {
                                  tag: 'SocketItems',
                                  children: [
                                    { tag: 'i', children: [{ tag: 'm_GUID', text: '60369' }] }, // ProductivityAll +2%
                                  ],
                                },
                              ],
                            }],
                          },
                        ],
                      },
                      {
                        tag: 'Object',
                        children: [
                          { tag: 'm_GUID', text: '10045' },
                          { tag: 'islandID', text: '4' },
                          {
                            tag: 'Factory',
                            children: [
                              { tag: 'm_Productivity', text: String(options?.fisheryProd ?? 75) },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });

  const stats = new TextEncoder().encode('<GameStats><PlayingTimeMilliSec>123456</PlayingTimeMilliSec></GameStats>');
  return buildRda2([
    { name: 'game2.xml', data: wrapZzzz(game2) },
    { name: 'save.sww', data: wrapZzzz(world) },
    { name: 'stats.xml', data: stats },
  ]);
}

describe('parseSwwSave and mergeImportedSave', () => {
  it('parses RDA 2.0 + ZZZZ + BIN XML savegames into islands, fertilities, buildings, and productivity', () => {
    const parsed = parseSwwSave(buildSyntheticSave(), 'my_empire.sww');
    expect(parsed.suggestedName).toBe('my_empire');
    expect(parsed.sessionId).toBe('anno2070:SYNCTRACE-TEST-2026-12-24');
    expect(parsed.playingTimeMs).toBe(123456);
    expect(parsed.totalResidents).toBe(80);
    expect(parsed.arrc).toBe(false);
    expect(parsed.military).toEqual({
      pointsUsed: 42,
      ships: 8,
      tradingShips: 3,
      warVehicles: 5,
    });
    expect(parsed.islands).toHaveLength(2);

    const eden = parsed.islands[0]!;
    expect(eden.saveIslandId).toBe(4);
    expect(eden.name).toBe('Eden Prime');
    expect(eden.underwater).toBe(false);
    expect(eden.fertilities).toEqual(expect.arrayContaining(['tea', 'openSlot', 'copperDeposit']));
    expect(eden.houses.eco).toBe(10);
    expect(eden.residents.eco).toEqual([80, 0, 0, 0]);
    expect(eden.owned).toEqual({ fishery: 2, teaPlantation: 1, hydroelectricPowerPlant: 1 });
    // Sub-100% m_Productivity (utilization) is ignored, while Ark (+2%),
    // island fertility ecobalance (Tea 125%), and island socket item (60150: +25%) stack.
    expect(eden.productivity).toEqual({ fishery: 102, teaPlantation: 152 });
    expect(eden.modifiers.maintenance).toEqual({ hydroelectricPowerPlant: -20 });

    const boosted = parseSwwSave(buildSyntheticSave({ fisheryProd: 125 }), 'boosted.sww');
    expect(boosted.islands[0]!.productivity.fishery).toBe(127);

    const deep = parsed.islands[1]!;
    expect(deep.saveIslandId).toBe(17);
    expect(deep.underwater).toBe(true);
    expect(deep.fertilities).toEqual(['algae']);
    expect(deep.owned).toEqual({ aquafarm: 3 });
  });

  it('detects ARRC 2.11 when ARRC producer GUIDs are present', () => {
    const parsed = parseSwwSave(buildSyntheticSave({ arrcFishFarm: true }), 'arrc.sww');
    expect(parsed.arrc).toBe(true);
    expect(parsed.islands[0]!.owned.fishFarm).toBe(1);
  });

  it('merges into an existing game: overwrites actuals while preserving plan, bought goods, column, and unsettled placeholders', () => {
    const initial = mergeImportedSave(null, parseSwwSave(buildSyntheticSave({ fisheryCount: 2 }), 'save1.sww')).state;
    const placeholder = { ...createIsland('Future Tea Island'), settled: false };
    const customized = {
      ...initial,
      plan: { ...initial.plan, wholeBuildings: true },
      islands: [
        {
          ...initial.islands[0]!,
          preferredColumn: 'right' as const,
          bought: ['fishery' as const],
          productivity: { hydroelectricPowerPlant: { raw: '125', value: 125 } },
          // Simulate a diverged manual +1 click before the next autosave
          owned: { ...initial.islands[0]!.owned, fishery: { raw: '5', value: 5 } },
        },
        initial.islands[1]!,
        placeholder,
      ],
    };

    const updated = mergeImportedSave(customized, parseSwwSave(buildSyntheticSave({ fisheryCount: 3 }), 'autosave.sww'));
    expect(updated.islandsUpdated).toBe(2);
    expect(updated.islandsAdded).toBe(0);
    expect(updated.state.plan.wholeBuildings).toBe(true);
    expect(updated.state.islands).toHaveLength(3);

    const eden = updated.state.islands[0]!;
    expect(eden.id).toBe(initial.islands[0]!.id);
    expect(eden.preferredColumn).toBe('right');
    expect(eden.bought).toEqual(['fishery']);
    // Savegame overwrote the diverged manual count (5) with the actual count (3),
    // applied the Ark +2% boost to fishery (102%), and preserved manual Prod % (125%)
    // on hydroelectricPowerPlant where the save had no boost.
    expect(eden.owned.fishery?.value).toBe(3);
    expect(eden.productivity.fishery?.value).toBe(102);
    expect(eden.productivity.hydroelectricPowerPlant?.value).toBe(125);

    // Unsettled manual placeholder was preserved.
    expect(updated.state.islands[2]!.id).toBe(placeholder.id);
    expect(updated.state.islands[2]!.settled).toBe(false);
  });

  it('rejects non-RDA2 files with a clear error', () => {
    expect(() => parseSwwSave(new Uint8Array([1, 2, 3, 4]), 'bad.sww')).toThrow(/Anno 2070/i);
  });

  it('preserves existing initial state shape when creating from scratch', () => {
    const empty = createInitialAppState();
    const merged = mergeImportedSave(empty, parseSwwSave(buildSyntheticSave(), 'fresh.sww'));
    expect(merged.islandsAdded).toBe(2);
    expect(merged.state.islands[0]!.factions.eco.houses?.value).toBe(10);
    // 10 Eco worker houses = 80 Workers automatically -> no manual overrides needed.
    expect(merged.state.islands[0]!.factions.eco.overrides).toEqual([null, null, null, null]);
  });

  it('only sets manual population overrides on the specific tiers that differ from Auto', () => {
    const parsed = parseSwwSave(buildSyntheticSave(), 'partial.sww');
    // 10 Eco houses at tier 2 auto-distributes to [16, 120, 0, 0] (2 Worker + 8 Employee houses).
    // If Workers match (16) but Employees are only partially filled (90), only tier 2 gets an override.
    const partial = {
      ...parsed,
      islands: [{
        ...parsed.islands[0]!,
        residents: { ...parsed.islands[0]!.residents, eco: [16, 90, 0, 0] },
      }],
    };
    const merged = mergeImportedSave(null, partial);
    expect(merged.state.islands[0]!.factions.eco.overrides).toEqual([
      null,
      { raw: '90', value: 90 },
      null,
      null,
    ]);
  });
});
