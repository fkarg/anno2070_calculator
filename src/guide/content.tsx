import type { ReactNode } from 'react';

import { Callout, Options, Shot, Term, type TermKind } from './blocks';
import { starvedExample, tradeExample } from './demo-empire';
import { LiveExample } from './LiveExample';

export type GuideSection = Readonly<{ id: string; title: string; body: ReactNode }>;
export type GuideTab = Readonly<{ id: string; title: string; intro: string; sections: readonly GuideSection[] }>;

// The calculator's vocabulary: one word per idea. Keep UI text to these words.
export const GLOSSARY: readonly Readonly<{ word: string; kind?: TermKind; meaning: string; aliases: string }>[] = [
  { word: 'ARRC', meaning: 'Optional Anno 2170 mod for Deep Ocean. Enable it separately for each game under Games.', aliases: 'A.R.R.C.' },
  { word: 'needed', kind: 'needed', meaning: "What an island uses at full supply: its residents' needs plus the inputs its buildings draw.", aliases: 'full demand, current full demand, demand' },
  { word: 'made', kind: 'made', meaning: 'What your owned buildings produce, at their Prod %.', aliases: 'capacity' },
  { word: 'short', kind: 'short', meaning: 'What is still uncovered after imports.', aliases: 'missing, shortfall, deficit' },
  { word: 'spare', kind: 'spare', meaning: 'What is left over after everything is supplied.', aliases: 'available, surplus' },
  { word: 'import', kind: 'import', meaning: 'What an island receives from islands with spare.', aliases: '—' },
  { word: 'export', kind: 'export', meaning: 'Spare an island ships to islands that are short.', aliases: '—' },
  { word: 'bought', kind: 'bought', meaning: 'What traders deliver to an island you set to Buy a good: whatever it is still short of after its own production and imports. Never spare, never exported.', aliases: 'purchased, trade imports' },
  { word: 'stockpile', kind: 'stockpile', meaning: 'Goods with no ongoing need that you build up for construction: building modules, tools, glass, concrete, steel, carbon and weapons. Wood is a stockpile until an ARRC coal factory needs it.', aliases: '—' },
  { word: 'covered', kind: 'covered', meaning: 'The share of the need that is met, in percent. On island cards, imports and bought goods count toward it.', aliases: 'via imports' },
  { word: 'overall', meaning: 'All your settled islands together, as opposed to one island.', aliases: 'empire, empire-wide' },
  { word: 'headroom', meaning: 'How many more inhabitants your current buildings could support before a good runs out or a new need unlocks.', aliases: 'supply room, built-chain supply room' },
  { word: 'starved', meaning: 'A chain whose producers could make more, but one of their inputs is short.', aliases: '—' },
  { word: 'Prod %', meaning: 'Nominal productivity of a building type on an island (100% by default, raised by Ark/island items or ecobalance): it scales what is made and the inputs drawn, so headroom reflects real capacity limits — not historical utilization % (which drops when warehouses are full or inputs are starved). The Production tab shows the average over your owned buildings.', aliases: 'productivity' },
];

export const GUIDE_TABS: readonly GuideTab[] = [
  {
    id: 'start',
    title: 'Getting started',
    intro: 'Record your islands once; afterwards every view follows what you change.',
    sections: [
      { id: 'first-island', title: 'I am setting up my islands', body: <>
        <p>The fastest way is to drag and drop an Anno 2070 <code>.sww</code> savegame onto the page (or use <strong>Games → Import .sww save…</strong>; see <a href="#import-savegame">Importing Anno 2070 saves</a>). You can also enter islands manually:</p>
        <ol>
          <li><strong>Add island</strong>, then the gear icon opens <strong>Configure</strong>: name, land or underwater, fertilities and deposits.</li>
          <li>Type the house count per faction on the card.</li>
          <li><strong>Add new building type…</strong> and the −/+ steppers record the buildings you own.</li>
        </ol>
        <p>Everything else, from coverage to trade and suggestions, updates as you type. It is all saved in this browser only, never on a server (see <a href="#saving-and-games">Saving &amp; sharing</a>).</p>
        <Shot name="islands">Two island cards: header with trade, residences, owned buildings, and local coverage.</Shot>
      </> },
      { id: 'configure', title: 'Describing an island', body: <>
        <Options items={[
          ['Settled', 'off makes the island a placeholder for planning: it counts toward nothing.'],
          ['Underwater island', 'limits buildings, fertilities and deposits to underwater ones.'],
          ['Fertilities', 'start off: click the ones the island has. The open fertility slot means a seed item can add any land fertility; buildings that would use it read “seeds the open slot”.'],
          ['Deposits & build sites', 'start on: turn off what the island lacks.'],
          ['Per faction', <>houses, highest tier, per-tier overrides, and <strong>Recycling coverage</strong> (recyclable needs −15% above the first tier).</>],
        ]} />
      </> },
      { id: 'residences', title: 'My population does not match the game', body: <>
        <p>Inhabitants are estimated at full occupancy from the house counts. Real islands are often not full.</p>
        <Options items={[
          ['Card numbers', 'hover or focus a tier number and type the real value; it shows “manual”, and ↺ returns it to automatic.'],
          ['Residences & inhabitants', 'the overview at the top sets +12% living space and the Senate bonus once per faction, for every island.'],
        ]} />
        <Shot name="residences">The residences overview with actual inhabitants and headroom per tier.</Shot>
      </> },
      { id: 'record-buildings', title: 'I built something in the game', body: <>
        <Options items={[
          ['−/+ or type a count', 'on the owned buildings list of that island.'],
          ['+1 buttons', 'in Build next, chain details, bottleneck cards and Growth gap cards: each records one more building on the island it names.'],
        ]} />
        <Callout kind="tip">A building at 0 drops off the list; add it again from Add new building type….</Callout>
      </> },
    ],
  },
  {
    id: 'problems',
    title: 'What is wrong?',
    intro: 'Questions about the state of your islands, and where the answer lives.',
    sections: [
      { id: 'whats-short', title: 'Which goods am I short of?', body: <>
        <Options items={[
          ['Coverage & bottlenecks', <>the overall view at the top: the goods limiting your population, worst first, each <Term kind="short">N short</Term> or <Term kind="spare">N spare</Term>.</>],
          ['Local coverage', <>per island: the <Term kind="short">Short</Term> group lists what is still uncovered after imports.</>],
          ['Island header', <>imports with “· N <Term kind="short">short</Term>” tell you trade cannot cover them.</>],
          ['Production tab', <>“overall N <Term kind="short">short</Term>” on each chain row compares buildings needed and made overall.</>],
        ]} />
        <Shot name="coverage">Coverage &amp; bottlenecks: headroom line and the four worst-covered goods.</Shot>
      </> },
      { id: 'local-coverage', title: 'What does this island make, need and import?', body: <>
        <p>The <strong>Local coverage</strong> table groups every good the island makes or needs:</p>
        <Options items={[
          [<Term kind="short">Short</Term>, <>still uncovered after imports; the right column says how much, the line under the name reads “made · imported · <Term kind="needed">needed</Term> · Buy”.</>],
          [<Term kind="import">Imported</Term>, 'covered thanks to other islands.'],
          [<Term kind="bought">Bought</Term>, <>covered by traders after imports. Press <strong>Buy</strong> on a short row to cover it this way; press <strong>Bought</strong> to stop. Headroom and Growth treat a good as unlimited only when every island that uses it buys it.</>],
          [<Term kind="spare">Spare</Term>, 'more is made here than is needed; often exported.'],
          [<Term kind="covered">Covered</Term>, 'made and needed match.'],
          [<Term kind="stockpile">Stockpile</Term>, 'building materials: only the amount made counts.'],
        ]} />
        <p>The chips above the table hide or show groups. They are remembered per island in this browser, not in game saves.</p>
        <LiveExample seed={tradeExample}>Northbay drinks more tea than it grows and gets fish from Fishhook.</LiveExample>
        <Callout kind="try">Press + on Tea plantation in Northbay: tea moves from Short to Spare. Press − on Fishhook's Fishery and watch Northbay's fish import turn short.</Callout>
      </> },
      { id: 'island-trade', title: 'What does this island ship or receive?', body: <>
        <p>The line under each island's name lists its trade: <Term kind="export">green +</Term> is exported, <Term kind="import">blue −</Term> is imported. After the dot, an export shows what stays <Term kind="spare">spare</Term> and an import what is still <Term kind="short">short</Term>.</p>
        <p>When several islands are short of the same good, the spare is shared in proportion to how short each one is. Every importer then gets the same fraction of its need, and the header and the coverage table show the same numbers. Shipping time and ship capacity are not modelled.</p>
      </> },
      { id: 'transfer-needs', title: 'Which goods need a trade route?', body: <>
        <p>The Production tab's <strong>Transfer needs</strong> list names every good where one island is short and another has spare: “spare Island A (+x) → short Island B (−y)”.</p>
        <Callout kind="note">“N short overall” means trade cannot fix it: no island has enough spare, so you need another building.</Callout>
      </> },
      { id: 'starved-chains', title: 'I built the factory — why is it still short?', body: <>
        <p>A factory only makes what its inputs allow. When an input is short, the chain is <strong>starved</strong>.</p>
        <Options items={[
          ['Bottleneck card', '“owned buildings could make N, but are starved: Input supplies A of the B they need”. Its +1 buttons build the input, at the deepest short step.'],
          ['Chain details', '“Chain” on a ledger row lists each input with what is made and needed on this island.'],
        ]} />
        <LiveExample seed={starvedExample} coverage>Greenfield has two health food factories but only one rice farm and no vegetable farm.</LiveExample>
        <Callout kind="try">Use the +1 button on the Health food card: it offers the missing farm, not another factory.</Callout>
      </> },
      { id: 'bottleneck-cards', title: 'Reading a bottleneck card', body: <>
        <p>The title reads “Good · N <Term kind="short">short</Term>” or “Good · N <Term kind="spare">spare</Term>”. The line below reads “X of Y <Term kind="needed">needed</Term> (Z% <Term kind="covered">covered</Term>)”: X is what your buildings make (plus what traders fill) for residents after the inputs other buildings draw, Y what residents need. A good bought on every island that uses it never appears here. Above 100% means spare.</p>
        <p>The outcome line says what covering the good changes; “Why needed?” lists each faction and chain that needs it. <strong>Chains not built yet</strong> lists needed goods nobody makes at all.</p>
      </> },
      { id: 'headroom', title: 'How many more residents can I support?', body: <>
        <p>The <strong>Headroom</strong> line shows, for each faction's top occupied tier, how many more inhabitants your spare could feed, and what stops you first: “then X runs out”, “then X unlocks” (a new need starts), or “no headroom — X has nothing spare”. The residences overview shows the same per tier.</p>
        <Callout kind="note">Headroom assumes the buildings you own run flat out, while every other chain takes only what it needs; it does not add the extra inputs new residents would need from shared chains, so it can be slightly optimistic there.</Callout>
      </> },
      { id: 'chain-details', title: 'What does this building need, and who uses it?', body: <>
        <p>“Chain” on a ledger row opens the building's chain on this island: its good (made · needed here, and needed overall when that differs), its <strong>inputs</strong> with +1 buttons for their producers, and the buildings that <strong>use this output</strong>.</p>
      </> },
      { id: 'input-demand-scaling', title: 'Why does an overbuilt mill not draw its full input?', body: <>
        <p>Everywhere in the calculator, a producer only draws inputs for the share of its output that is actually taken, overall. Two flour mills feeding pasta that needs only 1.5 flour draw 4.5 wheat, not 6. Stockpile producers and fuel always draw at the full rate.</p>
        <p>When a card asks how much a chain could make, that chain's own buildings draw in full and every other chain takes only what it needs. So overbuilt health food factories do not starve pasta, and a starved card points at the real gap: the missing grain farm or oil drill, or the missing mill or refinery.</p>
      </> },
    ],
  },
  {
    id: 'fixing',
    title: 'Fixing shortages',
    intro: 'Build, ship, adjust, or decide not to supply something.',
    sections: [
      { id: 'build-next', title: 'Where should I build the next one?', body: <>
        <Options items={[
          ['Build next', <>on each island card: up to four +1 buttons, largest <Term kind="short">short</Term> first.</>],
          ['Bottleneck cards', 'a +1 button per island that already makes the good, with what it adds and how many are there; other islands wait behind “Other islands”. Before anyone makes it, every island that can host it is offered.'],
          ['Chain details', '+1 buttons for each input of a building on this island.'],
          ['Growth gap cards', 'the same for a planned milestone.'],
        ]} />
        <p>Build next follows where the chain already stands. Chains with inputs are suggested on every island already running a producer, as “N short overall”. The short island itself gets the button when it already runs that producer, when nobody does yet, or when the producer needs no inputs (a fishery or a mine). Suggestions respect island type, fertilities, deposits and population unlocks.</p>
      </> },
      { id: 'trade-or-build', title: 'Should I build or ship?', body: <>
        <p>If another island has <Term kind="spare">spare</Term>, a trade route fixes the gap: Build next then stays quiet for that good, and the island lists it as <Term kind="import">Imported</Term>. Only goods <Term kind="short">short</Term> overall need another building.</p>
      </> },
      { id: 'add-buildings', title: 'The building I need is not in the list', body: <>
        <Options items={[
          ['Not unlocked yet', <>the list follows the game's population thresholds for all your islands together. <strong>Include locked or unverified</strong> shows everything, including research, blueprint and event buildings.</>],
          ['Fertility or deposit', 'missing in Configure: tick it, or use the open fertility slot for seedable crops.'],
          ['Wrong island type', 'underwater buildings only appear on underwater islands, and the other way round.'],
          ['Already owned', 'it is on the list already: use its −/+.'],
        ]} />
      </> },
      { id: 'prod-percent', title: 'My buildings do not run at 100%', body: <>
        <Options items={[
          ['Island Prod %', 'per building type and island: scales what it makes and the inputs it draws. Fuel always burns at the full rate.'],
          ['Production tab', 'shows the average Prod % of your owned buildings per chain row, read-only, and sizes full supply with it.'],
        ]} />
      </> },
      { id: 'ignore-demand', title: 'I do not want to supply a need right now', body: <>
        <p><strong>Ignore</strong> next to “Faction · Tier · Good” stops counting that need everywhere: island cards, coverage, Production and Growth. The overview shows how many needs are ignored; restore them on the Growth tab.</p>
      </> },
    ],
  },
  {
    id: 'growing',
    title: 'Growing & planning',
    intro: 'Targets, ascensions and new islands, without touching what you own.',
    sections: [
      { id: 'target-modes', title: 'I want more residents', body: <>
        <Options items={[
          ['By population', 'a minimum number of inhabitants at a tier; the app finds the fewest houses that reach it, including ascension gates.'],
          ['By unit limit', 'a target total military unit limit; the app finds the fewest houses of this faction (at your chosen max tier) needed on top of the base 10 and your other factions.'],
          ['By residences', 'a house count and the highest tier.'],
          ['Follow islands', 'mirror what you have, or all your current houses ascended to the top tier.'],
        ]} />
        <p>Targets never change the Islands, Coverage or Production views, which always use your actual population; they feed the Growth milestones and the “target ±N” on Production.</p>
      </> },
      { id: 'milestones', title: 'What will the next step need?', body: <>
        <p>Growth breaks the way to your target into milestones: completing the current tier, expanding, ascending, and the population where a new need unlocks. Each step lists its gaps with Required, Made now and <Term kind="short">Short</Term>, and +1 buttons.</p>
        <p>The +1 buttons go where the production already stands: once an island makes the good, only those islands are offered, highlighted with how many they have (“2 here”). Other islands wait behind “Other islands (N)”, for when you want to start a second site.</p>
        <p>The milestone tabs in Coverage &amp; bottlenecks show the next unfinished step of each faction next to Current.</p>
        <Shot name="growth">Growth milestones: each gap offers the islands already making that good, highlighted with their count.</Shot>
      </> },
      { id: 'ascension-gates', title: 'Preparing an ascension', body: <>
        <p>Ascending needs a minimum population in the tier below: Eco and Tycoon 144 Workers, 750 Employees and 1200 Engineers; Tech 150 Lab Assistants and 1200 Researchers. A step whose gate is not met reads “Reach N … to unlock …”, and planning stops there.</p>
        <p>When you ascend in the game, press <strong>▲ Next tier</strong> on the island's residence row; ▼ undoes it. The button stays greyed out, with the reason on hover, until the population gate is met overall and every chain your current tier needs is built somewhere (ignored needs excepted).</p>
      </> },
      { id: 'new-island', title: 'Planning a new island', body: <>
        <p>Add an island and turn off <strong>Settled</strong>: it becomes a placeholder you can configure and stock with buildings without affecting totals, trade or coverage. Turn Settled on when you found it in the game.</p>
      </> },
      { id: 'production-overview', title: 'What would full supply take in total?', body: <>
        <p>The <strong>Production</strong> tab shows every chain for your current population at full supply, per faction: buildings needed (req), Prod %, operating costs, what you own, and “overall N <Term kind="short">short</Term> / <Term kind="spare">spare</Term>”. Each chain's footer lists complete variants with every stage rounded up.</p>
        <p>Each alternative shows how much you need if it supplies the whole demand. Each total uses one alternative per stage. In ARRC games, Growth and overall balances split input needs according to how much each producer makes on settled islands, including Prod %. If you make none of a good, they use its standard route.</p>
        <Callout kind="note">The Production tab is a read-only report calculated from your islands: its Prod % is the average of your owned buildings. Change residents, buildings and Prod % on the Islands tab. Only the view options (round up to whole buildings, recycling) are set there.</Callout>
        <Shot name="production">The Production tab: chains per faction with needed, owned and overall balance.</Shot>
      </> },
    ],
  },
  {
    id: 'saving',
    title: 'Saving & sharing',
    intro: 'Where your data lives.',
    sections: [
      { id: 'import-savegame', title: 'Importing Anno 2070 savegames (.sww)', body: <>
        <p>Drag and drop any <code>.sww</code> file onto the calculator, or open <strong>Games → Import .sww save…</strong>. The file is read locally in your browser and never uploaded.</p>
        <Options items={[
          ['What is imported', 'Your settled land and underwater islands, city names, fertilities and deposits, house counts, exact resident counts per tier, owned buildings (including ARRC 2.11), and actual military unit points used. Imported Prod % defaults to 100% (ignoring sub-100% historical utilization from full warehouses or starved inputs) and preserves manual Prod % and modifier overrides on re-import.'],
          ['Re-importing & diverged edits', 'Saves from the same Anno 2070 session update the matching game in place. In-game actuals are replaced by the save, while your Growth targets, ignored needs, bought goods, and unsettled placeholder islands are kept. Press Undo sync in the top banner to revert.'],
          ['Watch savegames folder (Chrome / Edge / Brave)', 'Click Games → Watch savegames folder… once to auto-sync every time you quicksave (F5) or the game autosaves. Firefox and Safari use drag-and-drop or Import .sww save… instead.'],
        ]} />
        <p><strong>Where to find your <code>.sww</code> savegames:</strong></p>
        <Options items={[
          ['Windows (Ubisoft Connect / Steam)', <><code>Documents\ANNO 2070\Accounts\&lt;your-id&gt;\savegames\</code> (some older setups also use <code>%AppData%\Roaming\Ubisoft\ANNO 2070\Accounts\&lt;your-id&gt;\savegames\</code> — Chromium blocks folder watching on <code>AppData</code>, so use drag-and-drop or Import .sww save… if your saves are there).</>],
          ['Linux (Steam Proton)', <><code>~/.local/share/Steam/steamapps/compatdata/48240/pfx/drive_c/users/steamuser/Documents/ANNO 2070/Accounts/&lt;your-id&gt;/savegames/</code></>],
          ['Linux (Wine / Lutris)', <><code>&lt;wineprefix&gt;/drive_c/users/&lt;user&gt;/Documents/ANNO 2070/Accounts/&lt;your-id&gt;/savegames/</code></>],
        ]} />
      </> },
      { id: 'saving-and-games', title: 'Saving, games and backups', body: <>
        <Options items={[
          ['Autosave', 'every change is saved in this browser.'],
          ['ARRC', 'New games start with ARRC off. Enable ARRC under Games and confirm the game name. ARRC adds 20 producers, underwater Tech residences and changes to power and ecobalance. Remove ARRC buildings, their modifiers and underwater Tech residences before disabling ARRC. Games shows what still needs clearing.'],
          ['Games', 'New game, Save as… a named copy, Load, and Download file / Open file… (a .json file) or Export / Import as text, for backups or other browsers.'],
          ['View preferences', 'such as coverage filters stay in this browser and are not part of games or exports.'],
        ]} />
        <Callout kind="note">Even when the calculator is hosted on a server, your games stay in this browser's storage on this device: another browser, another device, or clearing site data will not have them. Export a game to keep a copy.</Callout>
        <Callout kind="tip">If saving fails, a warning asks you to export before leaving the page.</Callout>
      </> },
    ],
  },
  {
    id: 'glossary',
    title: 'Glossary',
    intro: 'Each idea has one word in the calculator.',
    sections: [
      { id: 'words', title: 'Words used in the calculator', body: <>
        <p>Older text, the game, or other tools may use the aliases.</p>
        <table className="guide__glossary">
          <thead><tr><th>Word</th><th>Meaning</th><th>Also seen as</th></tr></thead>
          <tbody>{GLOSSARY.map(({ word, kind, meaning, aliases }) => (
            <tr key={word}><th scope="row">{kind ? <Term kind={kind}>{word}</Term> : word}</th><td>{meaning}</td><td>{aliases}</td></tr>
          ))}</tbody>
        </table>
      </> },
    ],
  },
];
