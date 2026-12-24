import { isArrcBuilding } from '../calculations/building-data';
import { FERTILITY_PRODUCTIVITY_BUILDINGS } from '../calculations/eco-fertility';
import { createModifiers, type BuildingModifiers, type ModifierKind } from '../calculations/modifiers';
import { type Faction } from '../calculations/population';
import {
  createInitialAppState,
  createIsland,
  type AppState,
  type IslandFactionState,
  type IslandState,
  type SaveMilitaryStats,
} from '../island';
import { effectivePopulation, FACTIONS, FACTION_CONFIGS, type EditableNumber } from '../model';
import {
  decodeUtf16Field,
  findChild,
  parseBinXml,
  readUint32At,
  type BinNode,
} from './bin-xml';
import {
  BUILDING_GUID_MAP,
  FERTILITY_NAME_MAP,
  RESIDENCE_GUID_MAP,
  RESOURCE_NAME_MAP,
} from './guid-map';
import { getItemModifier } from './item-modifiers';
import { decompressZzzz, unpackRda2 } from './rda2';

export type ParsedBuildingModifiers = Readonly<Record<ModifierKind, Readonly<Record<string, number>>>>;

export type ParsedIsland = Readonly<{
  saveIslandId: number;
  name: string;
  underwater: boolean;
  fertilities: string[];
  houses: Record<Faction, number>;
  residents: Record<Faction, number[]>;
  owned: Record<string, number>;
  productivity: Record<string, number>;
  modifiers: ParsedBuildingModifiers;
}>;

export type ParsedSwwSave = Readonly<{
  filename: string;
  suggestedName: string;
  sessionId: string;
  humanPlayerId: number;
  playingTimeMs: number | null;
  totalResidents: number;
  arrc: boolean;
  military?: SaveMilitaryStats;
  globalModifiers: ParsedBuildingModifiers;
  islands: ParsedIsland[];
}>;

export type SwwSyncSummary = Readonly<{
  filename: string;
  gameName: string;
  createdGame: boolean;
  islandsUpdated: number;
  islandsAdded: number;
  totalResidents: number;
}>;

const utf8Decoder = new TextDecoder('utf-8');

const RESIDENT_TAGS: Record<Faction, readonly string[]> = {
  eco: [
    'm_ResidentCountPerLevelEcos1',
    'm_ResidentCountPerLevelEcos2',
    'm_ResidentCountPerLevelEcos3',
    'm_ResidentCountPerLevelEcos4',
  ],
  tycoon: [
    'm_ResidentCountPerLevelTycoons1',
    'm_ResidentCountPerLevelTycoons2',
    'm_ResidentCountPerLevelTycoons3',
    'm_ResidentCountPerLevelTycoons4',
  ],
  tech: [
    'm_ResidentCountPerLevelTechs1',
    'm_ResidentCountPerLevelTechs2',
    'm_ResidentCountPerLevelTechs3',
  ],
};

function decodeCdataUtf16(bytes: Uint8Array, tag: string): string | null {
  const open = `<${tag}>CDATA[`;
  const close = `]</${tag}>`;
  const text = utf8Decoder.decode(bytes);
  const start = text.indexOf(open);
  if (start === -1) return null;
  // Find byte offset by searching raw bytes for the ASCII tag.
  const openBytes = new TextEncoder().encode(open);
  const closeBytes = new TextEncoder().encode(close);
  let startIdx = -1;
  outer: for (let i = 0; i <= bytes.length - openBytes.length; i += 1) {
    for (let j = 0; j < openBytes.length; j += 1) {
      if (bytes[i + j] !== openBytes[j]) continue outer;
    }
    startIdx = i + openBytes.length;
    break;
  }
  if (startIdx === -1) return null;
  let endIdx = -1;
  outerEnd: for (let i = startIdx; i <= bytes.length - closeBytes.length; i += 1) {
    for (let j = 0; j < closeBytes.length; j += 1) {
      if (bytes[i + j] !== closeBytes[j]) continue outerEnd;
    }
    endIdx = i;
    break;
  }
  if (endIdx === -1 || endIdx - startIdx <= 4) return null;
  // First 4 bytes inside CDATA are the uint32 byte length of the UTF-16LE string.
  return decodeUtf16Field(bytes.subarray(startIdx + 4, endIdx));
}

function parseGame2Metadata(game2Bytes: Uint8Array | undefined): {
  asyncLogName: string | null;
  humanPlayerId: number;
} {
  if (!game2Bytes) return { asyncLogName: null, humanPlayerId: 0 };
  const raw = decompressZzzz(game2Bytes);
  const asyncLogName = decodeCdataUtf16(raw, 'm_AsyncLogName');
  const text = utf8Decoder.decode(raw);
  const humanMatch = /<PlayerId>(\d+)<\/PlayerId>\s*<Type><PlayerType>Human<\/PlayerType>/i.exec(text);
  const humanPlayerId = humanMatch ? Number(humanMatch[1]) : 0;
  return { asyncLogName, humanPlayerId };
}

function parsePlayingTimeMs(statsBytes: Uint8Array | undefined): number | null {
  if (!statsBytes) return null;
  const text = utf8Decoder.decode(decompressZzzz(statsBytes));
  const match = /<PlayingTimeMilliSec>(\d+)<\/PlayingTimeMilliSec>/i.exec(text);
  return match ? Number(match[1]) : null;
}

function collectFactoryProductivity(
  saveGame: BinNode,
): Map<string, { sum: number; count: number }> {
  const result = new Map<string, { sum: number; count: number }>();
  const gop = findChild(saveGame, 'm_GOPManager');
  const objects = findChild(findChild(findChild(gop, 'Objects'), 'Handle'), 'Objects');
  if (!objects) return result;

  for (const obj of objects.children) {
    const factory = findChild(obj, 'Factory');
    if (!factory) continue;
    const guidText = findChild(obj, 'm_GUID')?.text;
    const islandText = findChild(obj, 'islandID')?.text;
    if (!guidText || !islandText) continue;
    const buildingId = BUILDING_GUID_MAP[Number(guidText)];
    if (!buildingId) continue;
    const prodText = findChild(factory, 'm_Productivity')?.text;
    const prod = prodText !== undefined ? Number(prodText) : 100;
    // Factory.m_Productivity in Anno 2070 is recent utilization % (0–100%),
    // which drops when warehouses are full or inputs are starved. Only keep
    // values > 100% (nominal boosts); otherwise default to 100%.
    const effectiveProd = Number.isFinite(prod) && prod > 100 ? prod : 100;
    const key = `${islandText}:${buildingId}`;
    const entry = result.get(key) ?? { sum: 0, count: 0 };
    entry.sum += effectiveProd;
    entry.count += 1;
    result.set(key, entry);
  }
  return result;
}

function extractIslandFertilities(islandConfig: BinNode | undefined, underwater: boolean): string[] {
  const result = new Set<string>();
  const fertNode = findChild(islandConfig, 'm_FertilityV3');
  if (fertNode) {
    for (const item of fertNode.children) {
      for (const childTag of ['m_Fertility', 'm_NativeFertility'] as const) {
        const name = findChild(item, childTag)?.children[0]?.text;
        if (!name) continue;
        const mapped = FERTILITY_NAME_MAP[name];
        if (mapped) result.add(mapped);
      }
    }
  }
  const resNode = findChild(islandConfig, 'm_Resources');
  if (resNode) {
    for (const item of resNode.children) {
      const name = findChild(item, 'ResourceType')?.children[0]?.text;
      if (!name) continue;
      const mapped = RESOURCE_NAME_MAP[name];
      const id = underwater ? mapped?.underwater : mapped?.land;
      if (id) result.add(id);
    }
  }
  return [...result];
}

function extractCityName(islandNode: BinNode, playerId: number): string | null {
  const names = findChild(islandNode, 'm_CityName');
  if (!names) return null;
  for (let i = 0; i + 1 < names.children.length; i += 2) {
    if (names.children[i]?.text === String(playerId)) {
      const decoded = decodeUtf16Field(names.children[i + 1]?.bytes);
      if (decoded) return decoded;
    }
  }
  return null;
}

function extractGuidCounts(islandNode: BinNode, playerId: number): Map<number, number> {
  const counts = new Map<number, number>();
  const guidCount = findChild(islandNode, 'm_GuidCount');
  const playerNode = guidCount?.children[playerId];
  if (!playerNode) return counts;
  for (let i = 0; i + 1 < playerNode.children.length; i += 2) {
    const guid = Number(playerNode.children[i]?.text);
    const count = Number(playerNode.children[i + 1]?.text);
    if (Number.isInteger(guid) && Number.isInteger(count) && count > 0) {
      counts.set(guid, count);
    }
  }
  return counts;
}

function emptyParsedModifiers(): { maintenance: Record<string, number>; energy: Record<string, number>; ecoBalance: Record<string, number> } {
  return { maintenance: {}, energy: {}, ecoBalance: {} };
}

function accumulateSocketItems(
  socketItems: BinNode | undefined,
  requireActivated: boolean,
): {
  modifiers: { maintenance: Record<string, number>; energy: Record<string, number>; ecoBalance: Record<string, number> };
  productivityDelta: Record<string, number>;
} {
  const modifiers = emptyParsedModifiers();
  const productivityDelta: Record<string, number> = {};
  if (!socketItems) return { modifiers, productivityDelta };

  for (const slot of socketItems.children) {
    const guidText = findChild(slot, 'm_GUID')?.text;
    if (!guidText) continue;
    if (requireActivated && findChild(slot, 'm_IsActivated')?.text !== '1') continue;
    const def = getItemModifier(Number(guidText));
    if (!def) continue;
    for (const target of def.targets) {
      if (def.productivity !== undefined) {
        productivityDelta[target] = (productivityDelta[target] ?? 0) + def.productivity;
      }
      if (def.maintenance !== undefined) {
        modifiers.maintenance[target] = (modifiers.maintenance[target] ?? 0) + def.maintenance;
      }
      if (def.energy !== undefined) {
        modifiers.energy[target] = (modifiers.energy[target] ?? 0) + def.energy;
      }
      if (def.ecoBalance !== undefined) {
        modifiers.ecoBalance[target] = (modifiers.ecoBalance[target] ?? 0) + def.ecoBalance;
      }
    }
  }
  return { modifiers, productivityDelta };
}

function extractArkSocketModifiers(saveGame: BinNode, playerId: number) {
  const gop = findChild(saveGame, 'm_GOPManager');
  const objects = findChild(findChild(findChild(gop, 'Objects'), 'Handle'), 'Objects');
  if (!objects) return { modifiers: emptyParsedModifiers(), productivityDelta: {} as Record<string, number> };

  for (const obj of objects.children) {
    const guidText = findChild(obj, 'm_GUID')?.text;
    if (guidText !== '10034' && guidText !== '10264') continue;
    const sc = findChild(findChild(obj, 'ItemContainer'), 'SocketContainer');
    if (!sc) continue;
    const ownerText = findChild(sc, 'm_PlayerID')?.text;
    if (ownerText !== undefined && Number(ownerText) !== playerId) continue;
    return accumulateSocketItems(findChild(sc, 'SocketItems'), false);
  }
  return { modifiers: emptyParsedModifiers(), productivityDelta: {} as Record<string, number> };
}

function extractIslandSocketModifiers(islandNode: BinNode, playerId: number) {
  const isc = findChild(islandNode, 'm_ItemSocketContainer');
  if (!isc) return { modifiers: emptyParsedModifiers(), productivityDelta: {} as Record<string, number> };
  for (let i = 0; i + 1 < isc.children.length; i += 2) {
    if (isc.children[i]?.text === String(playerId)) {
      return accumulateSocketItems(findChild(isc.children[i + 1], 'SocketItems'), true);
    }
  }
  return { modifiers: emptyParsedModifiers(), productivityDelta: {} as Record<string, number> };
}

function extractFertilityProductivity(islandNode: BinNode): Record<string, number> {
  const result: Record<string, number> = {};
  const lfp = findChild(findChild(islandNode, 'm_IslandFertility'), 'm_LastFertilityProductivity');
  if (!lfp) return result;
  for (const child of lfp.children) {
    const pct = Number(child.text);
    if (!Number.isFinite(pct) || pct <= 0 || pct === 100) continue;
    const buildings = FERTILITY_PRODUCTIVITY_BUILDINGS[child.tag];
    if (!buildings) continue;
    for (const buildingId of buildings) {
      result[buildingId] = pct;
    }
  }
  return result;
}

function extractMilitaryStats(saveGame: BinNode, playerId: number): SaveMilitaryStats | undefined {
  const players = findChild(findChild(saveGame, 'm_GameEngine'), 'm_Players');
  const player = players?.children[playerId];
  const counter = findChild(findChild(player, 'm_Stats'), 'm_PlayerCounter');
  if (!counter) return undefined;
  const readInt = (tag: string): number | undefined => {
    const raw = findChild(counter, tag)?.text;
    if (raw === undefined) return undefined;
    const n = Number(raw);
    return Number.isInteger(n) && n >= 0 ? n : undefined;
  };
  const pointsUsed = readInt('MilitaryPointsUsed');
  if (pointsUsed === undefined) return undefined;
  const vehicles = readInt('Vehicles');
  const warVehicles = readInt('WarVehicles');
  const ships = readInt('Ships');
  const tradingShips = readInt('TradingShips');
  const airships = readInt('Airships');
  return {
    pointsUsed,
    ...(vehicles !== undefined ? { vehicles } : {}),
    ...(warVehicles !== undefined ? { warVehicles } : {}),
    ...(ships !== undefined ? { ships } : {}),
    ...(tradingShips !== undefined ? { tradingShips } : {}),
    ...(airships !== undefined ? { airships } : {}),
  };
}

function defaultGameName(filename: string): string {
  const stripped = filename.replace(/\.sww$/i, '').trim();
  return stripped || 'Imported Anno 2070 save';
}

export function parseSwwSave(bytes: Uint8Array, filename = 'save.sww'): ParsedSwwSave {
  const archive = unpackRda2(bytes);
  const innerSww = archive.get('save.sww');
  if (!innerSww) {
    throw new Error('Savegame archive does not contain world data (save.sww).');
  }

  const { asyncLogName, humanPlayerId } = parseGame2Metadata(archive.get('game2.xml'));
  const playingTimeMs = parsePlayingTimeMs(archive.get('stats.xml'));
  const saveGame = parseBinXml(decompressZzzz(innerSww));
  const worldConfig = findChild(saveGame, 'WorldConfig');
  const islandsNode = findChild(worldConfig, 'Islands');
  if (!islandsNode) {
    throw new Error('Savegame does not contain island data.');
  }

  const factoryProductivity = collectFactoryProductivity(saveGame);
  const arkEffects = extractArkSocketModifiers(saveGame, humanPlayerId);
  const mapSignatureParts: string[] = [];
  const islands: ParsedIsland[] = [];
  let arrc = false;
  let totalResidents = 0;

  for (let i = 0; i + 1 < islandsNode.children.length; i += 2) {
    const idText = islandsNode.children[i]?.text;
    const islandNode = islandsNode.children[i + 1];
    if (!idText || !islandNode) continue;
    const saveIslandId = Number(idText);
    const islandConfig = findChild(islandNode, 'IslandConfig');
    const islandFile = findChild(islandConfig, 'Name')?.text ?? idText;
    const posX = findChild(islandConfig, 'PositionX')?.text ?? '0';
    const posZ = findChild(islandConfig, 'PositionZ')?.text ?? '0';
    mapSignatureParts.push(`${idText}:${islandFile}@${posX},${posZ}`);
    // Island 0 is "Das weite Meer" (open ocean), not a buildable island.
    if (saveIslandId === 0) continue;

    const cityName = extractCityName(islandNode, humanPlayerId);
    const hasWarehouse = findChild(islandNode, `Warehouse${humanPlayerId}`) !== undefined;
    const guidCounts = extractGuidCounts(islandNode, humanPlayerId);

    const residents: Record<Faction, number[]> = {
      eco: [0, 0, 0, 0],
      tycoon: [0, 0, 0, 0],
      tech: [0, 0, 0],
    };
    const resNode = findChild(islandNode, 'ResidentLevels');
    let islandResidents = 0;
    if (resNode) {
      for (const faction of FACTIONS) {
        residents[faction] = RESIDENT_TAGS[faction].map((tag) => {
          const count = readUint32At(findChild(resNode, tag)?.bytes, humanPlayerId);
          islandResidents += count;
          return count;
        });
      }
    }

    const houses: Record<Faction, number> = { eco: 0, tycoon: 0, tech: 0 };
    const owned: Record<string, number> = {};
    for (const [guid, count] of guidCounts) {
      const residence = RESIDENCE_GUID_MAP[guid];
      if (residence) {
        houses[residence.faction] += count;
        continue;
      }
      const buildingId = BUILDING_GUID_MAP[guid];
      if (buildingId) {
        if (isArrcBuilding(buildingId)) arrc = true;
        owned[buildingId] = (owned[buildingId] ?? 0) + count;
      }
    }

    const hasOwned = Object.keys(owned).length > 0;
    const hasHouses = houses.eco > 0 || houses.tycoon > 0 || houses.tech > 0;
    if (!cityName && !hasWarehouse && !hasOwned && !hasHouses && islandResidents === 0) {
      continue;
    }

    const underwater = findChild(islandConfig, 'Type')?.text === '1';
    const fertilities = extractIslandFertilities(islandConfig, underwater);
    const fertilityProd = underwater ? {} : extractFertilityProductivity(islandNode);
    const islandEffects = extractIslandSocketModifiers(islandNode, humanPlayerId);
    const productivity: Record<string, number> = {};
    for (const buildingId of Object.keys(owned)) {
      const stats = factoryProductivity.get(`${saveIslandId}:${buildingId}`);
      const factoryBoost = stats && stats.count > 0 ? Math.round(stats.sum / stats.count) : 100;
      const baseProd = Math.max(fertilityProd[buildingId] ?? 100, factoryBoost > 100 ? factoryBoost : 100);
      const itemDelta = (islandEffects.productivityDelta[buildingId] ?? 0)
        + (arkEffects.productivityDelta[buildingId] ?? 0);
      const totalProd = Math.max(1, baseProd + itemDelta);
      if (totalProd !== 100) {
        productivity[buildingId] = totalProd;
      }
    }

    // Keep only island modifiers that apply to buildings owned on this island
    // (or non-category single-building items) so the Modifiers dialog stays clean.
    const ownedSet = new Set(Object.keys(owned));
    const islandModifiers = emptyParsedModifiers();
    for (const kind of ['maintenance', 'energy', 'ecoBalance'] as const) {
      for (const [bid, val] of Object.entries(islandEffects.modifiers[kind])) {
        if (val !== 0 && ownedSet.has(bid)) {
          islandModifiers[kind][bid] = val;
        }
      }
    }

    totalResidents += islandResidents;
    islands.push({
      saveIslandId,
      name: cityName ?? `Island ${saveIslandId}`,
      underwater,
      fertilities,
      houses,
      residents,
      owned,
      productivity,
      modifiers: islandModifiers,
    });
  }

  // Prefer m_AsyncLogName when present (unique per Anno 2070 game creation);
  // fall back to the deterministic island map layout signature.
  const sessionId = asyncLogName
    ? `anno2070:${asyncLogName}`
    : `anno2070-map:${mapSignatureParts.join('|')}`;
  const military = extractMilitaryStats(saveGame, humanPlayerId);

  // Filter Ark global modifiers to buildings actually owned somewhere in the
  // empire so broad category Ark items don't flood the Modifiers dialog with 100 unused rows.
  const empireOwned = new Set<string>();
  for (const island of islands) {
    for (const bid of Object.keys(island.owned)) empireOwned.add(bid);
  }
  const globalModifiers = emptyParsedModifiers();
  for (const kind of ['maintenance', 'energy', 'ecoBalance'] as const) {
    for (const [bid, val] of Object.entries(arkEffects.modifiers[kind])) {
      if (val !== 0 && empireOwned.has(bid)) {
        globalModifiers[kind][bid] = val;
      }
    }
  }

  return {
    filename,
    suggestedName: defaultGameName(filename),
    sessionId,
    humanPlayerId,
    playingTimeMs,
    totalResidents,
    arrc,
    ...(military !== undefined ? { military } : {}),
    globalModifiers,
    islands,
  };
}

function editable(value: number): EditableNumber {
  return { raw: String(value), value };
}

function buildFactionState(
  faction: Faction,
  housesCount: number,
  actualResidents: readonly number[],
  previous?: IslandFactionState,
): IslandFactionState {
  const tierCount = FACTION_CONFIGS[faction].tierLabels.length;
  let maxTier = 1;
  for (let t = tierCount - 1; t >= 0; t -= 1) {
    if ((actualResidents[t] ?? 0) > 0) {
      maxTier = t + 1;
      break;
    }
  }
  const livingSpace = previous?.livingSpace ?? false;
  const senate = previous?.senate ?? false;
  const recyclingCoverage = previous?.recyclingCoverage ?? false;
  const base: IslandFactionState = {
    houses: editable(housesCount),
    maxTier,
    livingSpace,
    senate,
    recyclingCoverage,
    overrides: Array.from({ length: tierCount }, () => null),
  };

  // Only set manual overrides for the specific tiers that differ from the
  // automatic full-occupancy distribution (e.g. partially filled houses or
  // ascension caps), leaving matching tiers in Auto mode.
  const auto = effectivePopulation(faction, base);
  if (auto !== null && actualResidents.some((count) => count > 0)) {
    base.overrides = actualResidents.slice(0, tierCount).map((count, index) => (
      count === auto[index] ? null : editable(count)
    ));
  }
  return base;
}

function toBuildingModifiers(
  parsed: ParsedBuildingModifiers,
  previous?: BuildingModifiers,
): BuildingModifiers {
  const hasParsed = Object.values(parsed).some((record) => Object.keys(record).length > 0);
  if (!hasParsed) return previous ?? createModifiers();
  return {
    maintenance: Object.fromEntries(
      Object.entries(parsed.maintenance).map(([id, value]) => [id, editable(value)]),
    ),
    energy: Object.fromEntries(
      Object.entries(parsed.energy).map(([id, value]) => [id, editable(value)]),
    ),
    ecoBalance: Object.fromEntries(
      Object.entries(parsed.ecoBalance).map(([id, value]) => [id, editable(value)]),
    ),
  };
}

function toIslandState(parsed: ParsedIsland, previous?: IslandState): IslandState {
  const base = previous ?? createIsland(parsed.name);
  const owned: Record<string, EditableNumber> = {};
  for (const [id, count] of Object.entries(parsed.owned)) {
    owned[id] = editable(count);
  }
  const productivity: Record<string, EditableNumber> = {};
  for (const id of Object.keys(parsed.owned)) {
    const importedPct = parsed.productivity[id];
    if (importedPct !== undefined) {
      productivity[id] = editable(importedPct);
    } else if (previous?.productivity[id] !== undefined) {
      // Preserve manually entered Prod % (e.g. Ark/eco/item boosts) across re-imports.
      productivity[id] = previous.productivity[id]!;
    }
  }
  return {
    ...base,
    saveIslandId: parsed.saveIslandId,
    name: parsed.name,
    settled: true,
    underwater: parsed.underwater,
    fertilities: parsed.fertilities,
    factions: {
      eco: buildFactionState('eco', parsed.houses.eco, parsed.residents.eco, previous?.factions.eco),
      tycoon: buildFactionState('tycoon', parsed.houses.tycoon, parsed.residents.tycoon, previous?.factions.tycoon),
      tech: buildFactionState('tech', parsed.houses.tech, parsed.residents.tech, previous?.factions.tech),
    },
    owned,
    productivity,
    modifiers: toBuildingModifiers(parsed.modifiers, previous?.modifiers),
  };
}

export function mergeImportedSave(
  existing: AppState | null,
  parsed: ParsedSwwSave,
): { state: AppState; islandsUpdated: number; islandsAdded: number } {
  if (existing === null) {
    const base = createInitialAppState();
    return {
      state: {
        ...base,
        plan: {
          ...base.plan,
          modifiers: toBuildingModifiers(parsed.globalModifiers),
        },
        ...(parsed.arrc ? { arrc: true } : {}),
        ...(parsed.military !== undefined ? { military: parsed.military } : {}),
        islands: parsed.islands.map((island) => toIslandState(island)),
      },
      islandsUpdated: 0,
      islandsAdded: parsed.islands.length,
    };
  }

  const bySaveId = new Map<number, IslandState>();
  const byName = new Map<string, IslandState>();
  for (const island of existing.islands) {
    if (island.saveIslandId !== undefined) bySaveId.set(island.saveIslandId, island);
    else byName.set(island.name.toLowerCase(), island);
  }

  const matchedIds = new Set<string>();
  let islandsUpdated = 0;
  let islandsAdded = 0;
  const importedIslands: IslandState[] = parsed.islands.map((island) => {
    const previous = bySaveId.get(island.saveIslandId) ?? byName.get(island.name.toLowerCase());
    if (previous) {
      matchedIds.add(previous.id);
      islandsUpdated += 1;
    } else {
      islandsAdded += 1;
    }
    return toIslandState(island, previous);
  });

  // Preserve manually added unsettled placeholder islands (no saveIslandId).
  const preservedPlaceholders = existing.islands.filter(
    (island) => !matchedIds.has(island.id) && island.saveIslandId === undefined && !island.settled,
  );

  const arrc = Boolean(existing.arrc || parsed.arrc);
  const military = parsed.military ?? existing.military;
  return {
    state: {
      ...existing,
      plan: {
        ...existing.plan,
        modifiers: toBuildingModifiers(parsed.globalModifiers, existing.plan.modifiers),
      },
      ...(arrc ? { arrc: true } : {}),
      ...(military !== undefined ? { military } : {}),
      islands: [...importedIslands, ...preservedPlaceholders],
    },
    islandsUpdated,
    islandsAdded,
  };
}

export function isSwwFile(file: Pick<File, 'name'>): boolean {
  return /\.sww$/i.test(file.name);
}
