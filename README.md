# Anno 2070 Deep Ocean Calculator

A local rebuild of the Anno 2070 Deep Ocean supply-and-demand calculator, based on the archived page at [anno2070.atspace.eu](http://anno2070.atspace.eu/).

The goal is to preserve the original population and production formulas while providing automatic recalculation, clearer controls, and thoroughly tested calculation modules.

Island actuals, Growth targets, manual population overrides, productivity percentages, and calculation options are saved automatically in the browser's local storage, only on that device and never on a server, and restored on reload. Games → Export game makes portable backups.

## Optional ARRC 2.11 support

In **Games**, choose **Enable ARRC…** and confirm the active game. New games start with ARRC off. Copies and exported games keep the setting. To switch back, clear the ARRC-only content listed under Games and confirm **Disable ARRC…**.

The calculator includes the [20 additional producers](docs/research/arrc-2.11-producers.csv), their inputs and operating costs, underwater Tech residences, and power and ecobalance changes. Production shows each alternative at full demand and totals each complete route separately. In ARRC games, Growth and overall balances split input needs by the output of each producer on settled islands, including Prod %. They assume the standard route when no producer makes the good. See the [research notes](docs/research/2026-12-19-arrc.md) for the source data and uncertain fish farm unlock.

## Current functionality

- Automatic Eco, Tycoon, and Tech population calculations from residences, highest tiers, and population bonuses.
- Individually editable population values that remain fixed until returned to `Auto` mode.
- Automatic requirements for the complete Deep Ocean production data set.
- A read-only Production report calculated from the islands, using the owned buildings' average productivity, with recycling and optional whole-building rounding as view options.
- Connector-tree production chains with every source alternative shown at full demand.
- Per-building and directly required operating impacts, plus buildable complete-chain totals that round every production stage up to a whole building.
- Per-island actuals: residences, owned production buildings with per-island productivity, present-fertility and open-slot annotations, land/underwater island types with placement-filtered buildings, and settled/unsettled placeholders.
- Game-style island cards: a name-and-fertilities plaque, inline house counts with live populations, a gap-sorted building ledger with count steppers and build-next suggestion shortcuts, per-island operating load, and a local balance table. Rarely-changed configuration (name, flags, fertilities, population distribution) sits behind a Configure toggle.
- A permanent residences overview compares Actual and Growth Target values per faction and shows current full-demand headroom or its limiting good.
- Islands, Production, and Growth workspaces separate actual-state editing, current full-demand analysis, and future target planning. Island cards remain two-up on desktop.
- Growth accepts Follow islands, residence-driven, or minimum-population targets, including bonuses and advanced population overrides. Population targets derive the minimum whole residence count and report any overshoot.
- Faction-local Growth milestones separate current-tier completion, ascension gates, newly established tiers, and recurring-demand unlock checkpoints. Producer-specific `+1 BUILDING on ISLAND` actions update actual owned counts and immediately advance the live plan.
- Current Production, Coverage, island balances, and Needs use recurring demands unlocked by actual empire population; planned population unlocks remain confined to Growth forecasts.
- Derived per-good island balances (capacity, demand, balance) and a transfer-needs view that reveals cross-island imbalances even when the empire-wide net is fine.
- Labeled demand/actual lines on every canonical production row: current full-demand operating costs, actual costs, owned counts, and capacity; per-building impact values sit behind an accessible info toggle.
- Named games with browser autosave, Save as for checkpoints, and versioned copy/paste export and import under Games. The previous browser save opens as an unnamed game and its original storage entry is preserved.
- Client-side Anno 2070 `.sww` savegame import (drag-and-drop or Games → Import `.sww` save…) with session matching, plan preservation, one-click Undo sync, and Chromium-only savegames folder watching for automatic updates on quicksave/autosave.
- Pure calculation modules covered by example-based and property-based tests, including a derived goods-and-rates layer with load-time cross-chain consistency validation.

## Credits and licensing

Credit for the original [Anno 2070 Deep Ocean Supply & Demand Calculator](http://anno2070.atspace.eu/) goes to its maintainer. This project ports parts of the original population and production calculations to TypeScript and adds automatic recalculation, island tracking, and growth planning. The downloaded page and its companion files are kept as a reference.

[LICENSE.txt](LICENSE.txt) sets out the license split. Felix Karg's original work is MIT-licensed. Material adapted from the original calculator follows its [CC BY-NC-SA 4.0 license](https://creativecommons.org/licenses/by-nc-sa/4.0/). The archived reference retains its upstream notices.

Game artwork belongs to Ubisoft and the respective rights holders. Copies came from the original calculator, the game, [Anno 2170 A.R.R.C.](https://www.anno2170-arrc.de/), and the [Anno 2070 Wiki](https://anno2070.fandom.com/wiki/Icons). The MIT grant excludes this artwork, including where it appears in the guide screenshots.

For copyright concerns, email [f.karg10@gmail.com](mailto:f.karg10@gmail.com).

## Development

The application uses pnpm, React, TypeScript, and Vite.

```bash
pnpm install
pnpm dev
```

By default Vite prints the local URL when it starts. To expose a specific port on the local network, use for example:

```bash
pnpm dev --host 0.0.0.0 --port 63096
```

The user guide is a separate page, `guide.html` (`src/guide/`). Its screenshots in `public/guide/` are generated from a demo empire; refresh them after visible UI changes:

```bash
pnpm dev --port 5199
node scripts/guide-shots/capture.mjs   # in a second terminal
```

Run the automated verification with:

```bash
pnpm test
pnpm build
pnpm lint
```

## Roadmap and further ideas

### Later simulation layers

- Add settle proposals from fertility annotations of unsettled islands.
- Include taxation levels for fully satisfied populations.
- Model exact retention/ascension satisfaction minimums and partially fulfilled satisfaction categories.
- Deepen island constraints: power, ecobalance, and surface/underwater simulation per island.
- Add fleet information and trade or shipping costs when the ownership model can support them.
- Revisit storage (Dexie/IndexedDB) once state becomes multi-document — named save slots or stored expansion plans.
- Model available power-generation options and mixes under faction, scenario, or game-progress restrictions.
- Add market-sale income, power/ecobalance-to-credit comparison ratios, and full production-chain gain/loss simulation.
- Extend milestones beyond population targets to balance, monuments, or other scenario goals.
- Investigate automatic game-state tracking (starting with `.sww` savegame import; see [exploration notes](docs/research/2026-12-24-automatic-tracking-and-overlay.md)) and optional overlay/bridge views.
- Investigate support for other Anno games after the Anno 2070 model is complete.

## Necessary incompleteness

- City-layout coverage such as hospitals, fire stations, and police stations is outside a supply-and-demand model.
