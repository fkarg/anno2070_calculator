# Automatic state tracking and in-game overlay exploration

User feedback raised a practical question: manually entering every building and productivity modifier is too much work during live play (especially competitive multiplayer PvP), and an in-game mod that tracks islands and buildings automatically would be a major upgrade.

Anno 2070 has no Lua/Python scripting API and no custom UI framework—mods (RDA archives, `assets.xml`, or `lukts30/anno2070-mod-loader`) only patch static XML data and assets. Automatic tracking and in-game display therefore split into two separate technical problems.

## 1. Reading game state

### Option A: `.sww` savegame import / watcher (recommended first spike)

Anno 2070 savegames (`.sww`, under `Documents\ANNO 2070\Accounts\<account>\Savegames`) use an RDA-like container holding compressed binary world state (islands, placed objects by asset GUID, owner/participant IDs, populations, fertilities, items).

- **How it could work:**
  1. Start with a client-side **"Import `.sww` save"** action directly in the web app (no native binary required).
  2. Optionally follow up with a tiny local file watcher that monitors the save folder and pushes updates to the web app over a local WebSocket whenever the player quicksaves (`F5`) or the game autosaves.
- **Pros:** No DLL injection, no live memory reverse-engineering, no multiplayer desync or cheat concerns. Cleanly populates islands, houses, buildings (including ARRC GUIDs), and fertilities.
- **Cons:** Only updates on save (great for singleplayer/co-op, not viable for real-time PvP where saving is restricted). Binary `.sww` internals are not cleanly documented for Anno 2070 and need inspection.

### Option B: Live memory reader (external process or injected DLL)

The only way to get real-time tracking (including multiplayer) without saving.

- **How it could work:** An external Windows helper (`ReadProcessMemory`) or a `version.dll` proxy reads `Anno5.exe` (64-bit patch `3.00.8051`, which is effectively frozen so offsets stay stable) to locate the active session, the local player's `ParticipantID`, island lists, object/building GUIDs, populations, and modifiers.
- **Pros:** Real-time polling (1–2 s), zero manual input, works in multiplayer.
- **Cons:**
  - High reverse-engineering effort (Ghidra/x64dbg/Cheat Engine). Static counts (houses, factories) are usually straightforward once the object list is found; effective productivity modifiers (ecobalance, power shortages, ark items, island buffs) are often computed dynamically and harder to extract reliably.
  - Competitive PvP grey area: reading live memory can look like a maphack unless strictly filtered to the local player's `ParticipantID`, and some MP groups disallow memory readers outright.
  - Windows-only native maintenance burden.

## 2. UI integration options

Rewriting the calculator in C++ or hacking Anno 2070's native UI widgets is unnecessary; the existing React app can be reused across tiers:

1. **Second monitor / browser tab (existing web app + local bridge):** A local save watcher or memory reader streams JSON to `localhost`. Zero UI rewrite; also works on a phone/tablet on LAN.
2. **Borderless-windowed overlay (Tauri / Electron / WebView2):** Transparent, always-on-top, click-through-by-default window over Anno 2070 in borderless windowed mode. Reuses the React app with a compact HUD mode (shortages, limiting good, next build suggestion) and a hotkey to expand the full view.
3. **DirectX 11 injected overlay (`Present` hook + ImGui):** Works in exclusive fullscreen and feels native, but requires maintaining a C++ DX11 hook and a separate UI (or embedding WebView2). Likely overkill for a single-person project.

## Verified `.sww` format findings (2026-12-24)

Tested against two publicly shared Anno 2070 savegames (`free game.sww` from 2012 vanilla, 987 KB; and `save.sww` from 2020 Deep Ocean, 627 KB). Both parsed cleanly with zero errors.

### File layers (100% client-side feasible in TypeScript)

1. **Outer `.sww` container:** Standard **RDA 2.0** (`Resource File V2.0` UTF-16LE header, first block header offset at `0x414`). Contains 5 single-file blocks: `game2.xml`, inner `save.sww`, `stats.xml`, `preview.jpg`, and `minimap.jpg`.
2. **Inner `save.sww` compression:** `ZZZZ` magic (4 bytes) + `uint32` uncompressed size + zlib stream flushed with `Z_SYNC_FLUSH` (so streaming inflate must be used rather than expecting a final Adler-32 trailer). `game2.xml` and `stats.xml` may be either plain XML or `ZZZZ`-compressed.
3. **World state (`BIN ` binary XML):** Self-describing binary XML:
   - Starts with `BIN ` (4 bytes), ends with `END ` + `uint32 dict_offset`.
   - At `dict_offset`: `MAP ` (4 bytes) + `uint32 count` + `count` entries of `[uint8 len_with_null][ascii_name\0][uint32 tag_id]`.
   - Tree stream from offset `4` to `dict_offset`: `u32 tag_id` (`0xFFFFFFFF` closes current container), then `u32 kind`: `0` opens a container, `0xFFFFFFFF` is a null-terminated UTF-8 string followed by `0xFFFFFFFF`, and any `N > 0` is `N` raw bytes followed by `0xFFFFFFFF`.

### Mapped game-state fields

- **Human player ID:** `game2.xml -> FactionInfos` lists `PlayerId` and `Type/PlayerType` (`Human` vs AI).
- **Islands (`SaveGame -> WorldConfig -> Islands`, `k`/`v` pairs):**
  - `IslandConfig`: `IslandID`, `Type` (`0`/`2` surface, `1` underwater plateau, `3` NPC/special — verify exact enum), `m_FertilityV3` (`m_Fertility` + `m_NativeFertility`), `m_Resources` (`ResourceType`, `Amount`).
  - `m_CityName`: per-player UTF-16LE city name.
  - `ResidentLevels`: 32-byte arrays (8 × `uint32`, indexed by `PlayerId`) for `m_ResidentCountPerLevelEcos1..4`, `Tycoons1..4`, `Techs1..3` (Deep Ocean includes `Techs3`), and `TotalResidents` (verified exact match against `stats.xml -> Inhabitants`).
  - `m_GuidCount`: per-player map of `assetGUID -> count` on that island.
  - `m_ItemSocketContainer` & `m_PlayerGUIDUpgrades`: active island socket items and per-GUID upgrades (e.g. productivity/maintenance modifiers).
  - `m_EnergyMonitor`: per-player `m_EnergyConsume` and `m_EnergyProduction`.
- **Individual production buildings (`SaveGame -> m_GOPManager -> Objects -> Handle -> Objects`):**
  - Each `Object` has `m_GUID`, `islandID`, `Building`, and (for factories) `Factory` with `m_ProductionTime`, `m_Productivity` (present when != 100%, e.g. `50`), and `m_ProductionHistoryGood`.

## Implemented (2026-12-24)

- Client-side `.sww` parser (`src/savegame/rda2.ts`, `src/savegame/bin-xml.ts`, `src/savegame/guid-map.ts`, `src/savegame/import-sww.ts`) supporting vanilla, Deep Ocean, and ARRC 2.11 saves.
- Session-fingerprint matching and merge (`src/savegame/sync-library.ts`) that overwrites in-game actuals while preserving Growth plans, ignored needs, bought goods, and unsettled placeholders, with one-click **Undo sync**.
- Full-page drag-and-drop `.sww` import, **Games → Import .sww save…**, and Chromium-only **Games → Watch savegames folder…** (`src/savegame/folder-watcher.ts`, polling every 3 s).
- Coverage & bottlenecks row made horizontally scrollable so all cards are reachable without collapsing beyond 4.

## Future exploration

1. Decode Ark / island item upgrade GUIDs (`m_PlayerGUIDUpgrades`, `m_ItemSocketContainer`) and island ecobalance into building modifiers and `Prod %` (currently imported `Prod %` defaults to 100%, ignores sub-100% utilization from `Factory.m_Productivity`, and preserves manual `Prod %` overrides on re-import).
2. Decide whether live memory reading + borderless overlay is worth the native Windows effort (and whether it is acceptable for multiplayer).
