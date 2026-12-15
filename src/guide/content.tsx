import type { ReactNode } from 'react';

export type GuideSection = Readonly<{ id: string; title: string; body: ReactNode }>;
export type GuideTab = Readonly<{ id: string; title: string; sections: readonly GuideSection[] }>;

// The calculator's vocabulary: one word per idea. Keep UI text to these words.
export const GLOSSARY: readonly Readonly<{ word: string; meaning: string; aliases: string }>[] = [
  { word: 'needed', meaning: "What an island uses at full supply: its residents' needs plus the inputs its buildings draw.", aliases: 'full demand, current full demand, demand' },
  { word: 'made', meaning: 'What your owned buildings produce, at their Prod %.', aliases: 'capacity' },
  { word: 'short', meaning: 'What is still uncovered after imports.', aliases: 'missing, shortfall, deficit' },
  { word: 'spare', meaning: 'What is left over after everything is supplied.', aliases: 'available, surplus' },
  { word: 'import / export', meaning: 'Only the movement of goods between your islands: export is spare shipped out, import is what an island receives.', aliases: '—' },
  { word: 'stockpile', meaning: 'Goods with no ongoing need that you build up for construction: building modules, tools, wood, glass, concrete, steel, carbon. Never short, never traded.', aliases: '—' },
  { word: 'covered', meaning: 'The share of the need that is met, in percent. On island cards, imports count toward it.', aliases: 'via imports' },
  { word: 'headroom', meaning: 'How many more inhabitants your current buildings could support before a good runs out or a new need unlocks.', aliases: 'supply room, built-chain supply room' },
  { word: 'starved', meaning: 'A chain whose producers could make more, but one of their inputs is short.', aliases: '—' },
  { word: 'Prod %', meaning: 'Productivity of a building type. On an island it scales what is made and the inputs drawn; on the Production tab it scales how many buildings full supply needs.', aliases: 'productivity' },
];

export const GUIDE_TABS: readonly GuideTab[] = [
  {
    id: 'overview',
    title: 'Overview',
    sections: [
      { id: 'what-it-models', title: 'What the calculator models', body: <>
        <p>The calculator compares what your islands <em>need</em> with what your buildings <em>make</em>. Needed covers the goods your residents use at full supply and the inputs your production buildings draw. Made is the output of the buildings you own, at each building's productivity.</p>
        <p>Amounts are in producer equivalents: 1 is what one standard producer of that good makes at 100%. City services such as hospitals, fire and police coverage are not part of the model.</p>
      </> },
      { id: 'population-and-unlocks', title: 'Population and unlocks', body: <>
        <p>You enter house counts per island and faction; the app estimates the inhabitants per tier at full occupancy. A need only starts once your empire's population reaches the threshold where the game unlocks it. Growth targets never unlock needs for the current views.</p>
        <p>Global bonuses (+12% living space and the Senate bonus) are set once per faction in the Residences &amp; inhabitants overview and apply to every island.</p>
      </> },
      { id: 'three-workspaces', title: 'The three workspaces', body: <>
        <ul>
          <li><strong>Islands</strong>: record what you actually own, island by island, and see each island's local coverage and trade.</li>
          <li><strong>Production</strong>: every supply chain at full supply for your current population, with productivity controls and transfer needs.</li>
          <li><strong>Growth</strong>: set population targets and work through milestones, adding the buildings each step needs.</li>
        </ul>
        <p>The Coverage &amp; bottlenecks panel sits above the Islands and Production tabs; it is hidden on Growth.</p>
      </> },
      { id: 'typical-workflow', title: 'Typical workflow', body: <ol>
        <li>Add an island and open Configure (gear icon). Set the island type, fertilities and deposits.</li>
        <li>Enter house counts per faction on the card.</li>
        <li>Add the buildings you own with “Add new building type…” and the −/+ steppers.</li>
        <li>Read the card's local coverage and trade, and the bottleneck cards above.</li>
        <li>When you build something in the game, record it with a +1 button (Build next, chain details or a bottleneck card).</li>
        <li>Use Growth when you plan to expand or ascend.</li>
      </ol> },
      { id: 'saving-and-games', title: 'Saving and games', body: <>
        <p>Every change autosaves to this browser. Under <strong>Games</strong> you can start a new game, save a named copy with Save as…, load a saved game, and export or import a game as text. If saving fails, a warning asks you to export before you leave.</p>
        <p>View preferences such as the local coverage filters are kept in this browser only; they are not part of games or exports.</p>
      </> },
    ],
  },
  {
    id: 'islands',
    title: 'Islands',
    sections: [
      { id: 'island-header', title: 'Island header', body: <>
        <p>The header shows the island name (with “underwater” or “unsettled” badges), its fertilities and deposits, an icon for each faction living there, and the island's own operating load: maintenance credits, power and ecobalance of the buildings you own there. Negative power or ecobalance is highlighted; underwater islands show “—” for ecobalance.</p>
        <p>The buttons on the right configure or collapse the island. Drag the ⠿ handle to move it, or open it for Move earlier/later and Prefer left/right.</p>
      </> },
      { id: 'island-trade', title: 'Trade under the header', body: <>
        <p>The coloured entries under the header are goods this island exports or imports.</p>
        <ul>
          <li><strong>Green with +</strong> is an export: spare this island ships to islands that are short.</li>
          <li><strong>Blue with −</strong> is an import: what this island receives from islands with spare.</li>
          <li>“· N spare” on an export is what is left after every other island is supplied; “· N short” on an import is what is still uncovered.</li>
        </ul>
        <p>Entries only appear when another island has spare of that good. Stockpile goods never appear as trade.</p>
      </> },
      { id: 'proportional-split', title: 'How spare is shared between islands', body:
        <p>When several islands are short of the same good, the spare is shared between them in proportion to how short each one is. If the total spare covers the total short, every importer is covered and exporters keep the rest as spare. If not, every importer gets the same fraction of its need and the rest shows as short. Shipping time and ship capacity are not modelled.</p> },
      { id: 'residences-row', title: 'Residences on the card', body:
        <p>For each faction living on the island, the card shows a house count and the inhabitants per tier. Tier numbers are estimates at full occupancy; hover or focus a number to type your own value. It then shows “manual”, and ↺ returns it to automatic. Factions with 0 houses are hidden on the card; Configure always shows all three.</p> },
      { id: 'owned-buildings', title: 'Owned buildings', body: <>
        <p>The ledger lists only buildings you own on this island, grouped as Production, Materials, Power, Ecobalance, City &amp; civic, then Harbor &amp; logistics. Within a group, buildings follow the population tier that first needs their chain, then the alphabet, so the order never jumps while you edit counts.</p>
        <p>Use −/+ or type a count; a building at 0 drops off the list. An asterisk (*) marks a building with a note: hover it for details.</p>
      </> },
      { id: 'prod-percent', title: 'Prod % on an island', body:
        <p>Prod % is the productivity of that building type on this island (default 100). It scales what the building makes and the inputs it draws. Fuel always burns at the full rate. Buildings without an output show “·”, except those whose output scales with nearby inhabitants: set their % to match the game. This setting is separate from Prod % on the Production tab.</p> },
      { id: 'build-next', title: 'Build next', body: <>
        <p>“Build next” suggests up to four +1 buttons, largest short amount first. A good only appears if some island is short of it and the empire as a whole is short too; if other islands have spare, you need a trade route, not a building.</p>
        <ul>
          <li><strong>On the short island</strong>, you get “+1 Producer · N short” when you already run that producer there, when nobody in the empire runs it yet, or when the producer needs no inputs (a fishery or a mine).</li>
          <li><strong>On producer islands</strong>: otherwise the suggestion appears on every island that already runs a producer of the good, as “N short empire-wide”, because that is where its chain stands.</li>
        </ul>
        <p>Suggestions respect island type, fertilities, deposits and population unlocks.</p>
      </> },
      { id: 'add-buildings', title: 'Adding buildings and unlocks', body: <>
        <p>“Add new building type…” lists the buildings this island can host and does not have yet. Type to filter; arrow keys and Enter work. Each entry shows the empire balance of its good.</p>
        <p>The list hides buildings your empire population has not unlocked yet, using the game's residence unlock thresholds. <strong>Include locked or unverified</strong> shows the full catalogue, including buildings unlocked by research, blueprints or events, which the app cannot check.</p>
      </> },
      { id: 'chain-details', title: 'Chain details', body: <>
        <p>“Chain” on a ledger row opens that building's chain on this island:</p>
        <ul>
          <li>The top line shows its good as “A made · B needed here”, and “C needed empire-wide” when that differs.</li>
          <li><strong>Inputs</strong> lists each input with its rate per building at 100%, the local made and needed amounts, and a +1 button for each building that makes it.</li>
          <li><strong>Uses this output</strong> lists the buildings that consume this good, with their own +1 buttons and other inputs.</li>
        </ul>
        <p>A +1 button is replaced by “Check placement or resources in Configure” when the island cannot host the building, and by “Locked or unverified” when your population has not unlocked it.</p>
      </> },
      { id: 'local-coverage', title: 'Local coverage', body: <>
        <p>The Local coverage table lists every good this island makes or needs, grouped by status:</p>
        <ul>
          <li><strong>Short</strong>: still uncovered after imports. The right column shows how much is short; the line under the name reads “A made · B imported · C needed”.</li>
          <li><strong>Imported</strong>: covered thanks to imports (blue).</li>
          <li><strong>Spare</strong>: more is made here than is needed.</li>
          <li><strong>Covered</strong>: made and needed match.</li>
          <li><strong>Stockpile</strong>: building materials; only the amount made is shown.</li>
        </ul>
        <p>The Coverage column shows the share covered. Short rows round down, so they never read 100%; “+” means more than covered.</p>
      </> },
      { id: 'coverage-filters', title: 'Coverage filters', body:
        <p>The chips above the table show each group with its row count. Click a chip to hide or show that group. Filters are remembered per island in this browser; they are not part of game saves or exports.</p> },
      { id: 'input-demand-scaling', title: 'Inputs follow what is actually taken', body: <>
        <p>On the island cards, an overbuilt producer only draws inputs for the share of its output that is actually taken. “Taken” is worked out empire-wide, so a mill that exports flour to a pasta island still counts as running. Stockpile producers and fuel always draw at the full rate.</p>
        <p>Coverage &amp; bottlenecks, headroom and Growth count inputs at the full rate on purpose: they ask what your owned buildings could support running flat out.</p>
      </> },
      { id: 'configure', title: 'Configure', body: <ul>
        <li><strong>Name</strong> and <strong>Remove island</strong>.</li>
        <li><strong>Settled</strong>: an unsettled island is a placeholder. It does not count toward population, empire totals, trade, coverage or Growth.</li>
        <li><strong>Underwater island</strong>: limits buildings and fertilities to underwater ones.</li>
        <li><strong>Fertilities</strong> start off: click the ones the island has. The <strong>open fertility slot</strong> (land only) means a seed item can add any land fertility.</li>
        <li><strong>Deposits &amp; build sites</strong> start on: turn off what the island lacks.</li>
        <li><strong>Per faction</strong>: houses, highest tier, per-tier overrides and <strong>Recycling coverage</strong>, which cuts recyclable needs by 15% above the first tier.</li>
      </ul> },
    ],
  },
  {
    id: 'coverage',
    title: 'Coverage & bottlenecks',
    sections: [
      { id: 'coverage-overview', title: 'What the panel shows', body:
        <p>Coverage &amp; bottlenecks looks at your whole empire, all settled islands together. It answers two questions: what limits your current population, and what is short for the next Growth milestone. If any population or building value is invalid, coverage is unavailable until you fix it.</p> },
      { id: 'headroom', title: 'Headroom', body: <>
        <p>The Headroom line shows, for each faction's highest occupied tier, how many more inhabitants your current spare could feed, roughly in houses, and what stops you first:</p>
        <ul>
          <li>“then X runs out”: that good's spare is used up first.</li>
          <li>“then X unlocks”: a new need starts at that population.</li>
          <li>“no headroom — X has nothing spare”: nothing more can be fed.</li>
        </ul>
        <p>Only goods you already make somewhere count; chains you have not built are listed separately. The Residences &amp; inhabitants overview shows the same headroom per tier.</p>
      </> },
      { id: 'bottleneck-cards', title: 'Bottleneck cards', body: <>
        <p>Up to four cards show the goods your residents need, worst covered first, among goods with at least one producer built. The title reads “Good · N short” or “Good · N spare”. The line below reads “X of Y needed (Z% covered)”:</p>
        <ul>
          <li>X is what your buildings make of this good after the inputs other buildings draw.</li>
          <li>Y is what your residents need.</li>
          <li>Z is X as a share of Y; above 100% means spare.</li>
        </ul>
        <p>The outcome line says what covering this good changes. “Why required?” lists each faction and chain that needs the good.</p>
      </> },
      { id: 'starved-chains', title: 'Starved chains', body:
        <p>A chain is starved when its producers could make more but one of their inputs is short. The card then says “owned buildings could make N, but are starved: Input supplies A of the B they need”. The app follows the shortage down to the deepest short input, and the card's +1 buttons build that input, because that is where an extra building helps.</p> },
      { id: 'producer-actions', title: '+1 buttons on cards', body:
        <p>The +1 buttons offer every building that makes the good, on every settled island that can host it. Each shows “+1 Building · Island”, what it adds at that island's productivity, and how many are already there. Clicking records one more owned building on that island; every view updates.</p> },
      { id: 'ignore-demand', title: 'Ignoring a need', body:
        <p>“Ignore” next to “Faction · Tier · Good” stops counting that tier's need for that good everywhere: island cards, coverage, Production and Growth. Use it for needs you choose not to supply. The overview shows how many needs are ignored; restore them on the Growth tab.</p> },
      { id: 'chains-not-built', title: 'Chains not built yet', body:
        <p>Goods your residents need that nobody in your empire makes. Each shows the amount needed and has Ignore buttons. They are left out of headroom limits and bottleneck cards.</p> },
      { id: 'milestone-context', title: 'Milestone tabs', body:
        <p>Tabs above the cards switch between <strong>Current</strong> and the next unfinished Growth milestone of each faction. A milestone tab shows the step and the gaps it adds, each as “Good · N short” and “A made of B needed at this milestone”. Further gaps appear as “Later gaps”. If an ascension gate is not met, the tab asks you to grow the lower tier first.</p> },
    ],
  },
  {
    id: 'production',
    title: 'Production',
    sections: [
      { id: 'production-overview', title: 'What the tab shows', body:
        <p>The Production tab shows every supply chain for your current population at full supply. Each faction has its own column, and each chain is a tree from the final good down to its raw materials. Chains nothing needs right now are dimmed. The header totals maintenance credits, power and ecobalance of all your owned buildings.</p> },
      { id: 'chain-rows', title: 'Chain rows', body:
        <p>Each row shows the building and its costs, <strong>req</strong> (buildings needed for full supply), Prod %, and the operating costs. The row for a good's standard producer also shows what you own: “own N”, or “own X + Y” and “makes N” when you own alternative producers. “target +N / −N” shows how many more or fewer buildings your Growth target needs.</p> },
      { id: 'empire-balance', title: 'Empire short and spare', body:
        <p>On each good's main row, a chip compares the buildings needed for full supply with what your owned buildings make across all settled islands: “empire N short”, “empire N spare”, or “empire ✓”. A good can be fine empire-wide and still short on one island; Transfer needs lists those.</p> },
      { id: 'productivity-controls', title: 'Productivity on the Production tab', body:
        <p>Prod % on a Production row changes how many buildings full supply needs for that chain stage; the faction −1% / +1% buttons shift every row of that faction. This is separate from Prod % on island ledgers, which changes what your owned buildings make.</p> },
      { id: 'recycling-and-whole-buildings', title: 'Recycling and whole buildings', body:
        <p>“Out of the old comes the new” lowers recyclable goods by 15% in the Production and Growth figures; island cards use the per-island Recycling coverage in Configure instead. “Round up to whole buildings” rounds each requirement up. Each chain's footer always lists complete-chain variants with every stage rounded up.</p> },
      { id: 'transfer-needs', title: 'Transfer needs', body:
        <p>Goods where one island is short and another has spare, or the empire as a whole is short. Each line reads “spare Island A (+x) → short Island B (−y)”, or “nothing spare anywhere”. Goods marked “N short empire-wide” cannot be fixed by trade: you need another building.</p> },
    ],
  },
  {
    id: 'growth',
    title: 'Growth',
    sections: [
      { id: 'growth-targets', title: 'Growth targets', body:
        <p>Each faction has a Growth target: the population you plan for. Islands, Coverage and Production always use your actual population; targets only feed the Growth milestones and the “target ±N” on Production.</p> },
      { id: 'target-modes', title: 'Target modes', body: <>
        <ul>
          <li><strong>Follow islands · Mirror actual tiers</strong>: the target equals what you have; no milestones.</li>
          <li><strong>Follow islands · Unrestricted ascension</strong>: your current houses, all ascended to the faction's top tier.</li>
          <li><strong>By residences</strong>: a house count and the highest tier.</li>
          <li><strong>By population</strong>: a minimum number of inhabitants at a tier. The app finds the fewest houses that reach it, including ascension gates, and shows any overshoot.</li>
        </ul>
        <p>“Advanced population overrides” fixes per-tier numbers; a warning appears if they drop the target below what you asked for.</p>
      </> },
      { id: 'milestones', title: 'Milestones', body: <>
        <p>Milestones break the way to your target into steps: completing the current tier, expanding, ascending, and population points where a new need unlocks. Each step's Full supply section splits its gaps into “Changed in this step” and “Carried gaps”.</p>
        <p>A step is complete when its gate is met and it adds no new gaps; the first incomplete step is open and marked current.</p>
      </> },
      { id: 'ascension-gates', title: 'Ascension gates', body: <>
        <p>Ascending needs a minimum population in the tier below:</p>
        <ul>
          <li>Eco and Tycoon: 144 Workers for Employees, 750 Employees for Engineers, 1200 Engineers for Executives.</li>
          <li>Tech: 150 Lab Assistants for Researchers, 1200 Researchers for Geniuses.</li>
        </ul>
        <p>If a step's gate is not met, it reads “Reach N … to unlock …” and the sequence stops there.</p>
      </> },
      { id: 'applying-buildings', title: 'Applying buildings', body:
        <p>Each gap card shows Required, Made now and Short, and offers a +1 button for every producer on every settled island that can host it, with its operating costs. Clicking adds the building to that island's owned count, as if you had built it; the plan recalculates and the next step becomes current once this one is covered.</p> },
    ],
  },
  {
    id: 'glossary',
    title: 'Glossary',
    sections: [
      { id: 'words', title: 'Words used in the calculator', body: <>
        <p>Each idea has one word. Older text, the game, or other tools may use the aliases.</p>
        <table className="guide__glossary">
          <thead><tr><th>Word</th><th>Meaning</th><th>Also seen as</th></tr></thead>
          <tbody>{GLOSSARY.map(({ word, meaning, aliases }) => (
            <tr key={word}><th scope="row">{word}</th><td>{meaning}</td><td>{aliases}</td></tr>
          ))}</tbody>
        </table>
      </> },
    ],
  },
];
