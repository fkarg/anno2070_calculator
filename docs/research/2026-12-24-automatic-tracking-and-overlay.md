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

## Next steps for a future session

1. Grab 1–2 real Anno 2070 `.sww` savegames (ideally one vanilla Deep Ocean and one ARRC 2.11, with known island names, house counts, factories, fertilities, and productivity items).
2. Inspect the `.sww` container using an RDA / zlib unpacker (similar to the `RDAExplorer` layout used in `2026-12-19-arrc.md`) to see what sub-files exist and how readable the island/building/fertility/modifier records are.
3. If the format is reasonably parseable, prototype a standalone JS/TS parser that maps a `.sww` file to the calculator's `src/storage.ts` / `src/island.ts` model and test round-trip accuracy against the known save state.
4. Decide separately whether live memory reading + borderless overlay is worth the native Windows effort.
