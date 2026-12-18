// Short "?" notes in the calculator; each links to a guide section id.
export const HELP_TOPICS = {
  islandTrade: {
    title: 'Trade',
    text: 'Green + is what this island ships out; blue − is what it receives. After the dot: what is left spare, or still short, once trade is shared out.',
    guide: 'island-trade',
  },
  localCoverage: {
    title: 'Local coverage',
    text: 'Goods this island makes or needs, grouped by status. Short means still uncovered after imports. The chips hide or show groups; your choice is kept per island in this browser.',
    guide: 'local-coverage',
  },
  buildNext: {
    title: 'Build next',
    text: 'Shortcuts for goods short here and overall. Chains with inputs are suggested on islands already running them; goods other islands have spare need a route, not a building.',
    guide: 'build-next',
  },
  includeLocked: {
    title: 'Locked or unverified',
    text: 'The list hides buildings your population has not unlocked yet. Turn this on to see everything, including research, blueprint and event buildings.',
    guide: 'add-buildings',
  },
  prodPercent: {
    title: 'Prod %',
    text: 'Productivity of this building type on this island. It scales what the building makes and the inputs it draws, but not fuel.',
    guide: 'prod-percent',
  },
  headroom: {
    title: 'Headroom',
    text: 'How many more inhabitants of your top tier your spare goods could feed, and what stops you first.',
    guide: 'headroom',
  },
  bottlenecks: {
    title: 'Coverage & bottlenecks',
    text: 'The goods limiting all your islands together. “X of Y needed” is what your buildings make (plus what traders fill) for residents against what they need; starved chains point at the short input.',
    guide: 'bottleneck-cards',
  },
  transferNeeds: {
    title: 'Transfer needs',
    text: 'Goods short on one island while another has spare, or short overall. Spare can be shipped; “short overall” needs another building.',
    guide: 'transfer-needs',
  },
  growthTargets: {
    title: 'Growth targets',
    text: 'Follow islands plans from what you have; By residences or By population sets a goal and builds milestones toward it.',
    guide: 'target-modes',
  },
} as const satisfies Record<string, Readonly<{ title: string; text: string; guide: string }>>;

export type HelpTopicId = keyof typeof HELP_TOPICS;
