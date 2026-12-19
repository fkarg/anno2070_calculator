import { describe, expect, test } from 'vitest';

import { createInitialAppState, createIsland } from '../island';
import type { EditableNumber } from '../model';
import { calculateGrowthPlanning, growthGapIntroducedHere } from './planning';

const editable = (value: number): EditableNumber => ({ raw: String(value), value });

describe('Growth planning', () => {
  test('emits a tier-one expansion with canonical full-demand gaps', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(10), maxTier: 1,
    };

    const result = calculateGrowthPlanning(state.plan, state.islands);

    expect(result?.sequences.eco.map((milestone) => milestone.populationAfter.eco[0]))
      .toEqual([8, 64, 80]);
    expect(result?.sequences.eco.at(-1)).toMatchObject({
      kind: 'expand', faction: 'eco', tier: 1, current: false,
    });
    expect(result?.sequences.eco[0].current).toBe(true);
    expect(result?.sequences.eco.at(-1)?.gaps.find((gap) => gap.goodId === 'fishery')?.required)
      .toBeCloseTo(80 / 250);
  });

  test('a good bought wherever it is used is never a growth gap', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = { kind: 'residences', houses: editable(20), maxTier: 1 };
    // 80 workers already drink tea (from 60), so the island is a tea user.
    const actual = { ...createIsland('Actual'), bought: ['teaPlantation' as const] };
    actual.factions.eco.houses = editable(10);
    actual.factions.eco.maxTier = 1;

    const planning = calculateGrowthPlanning(state.plan, [actual])!;
    const gaps = [...planning.baseline.gaps, ...planning.sequences.eco.flatMap((milestone) => milestone.gaps)];
    expect(gaps.some((gap) => gap.goodId === 'fishery')).toBe(true);
    expect(gaps.some((gap) => gap.goodId === 'teaPlantation')).toBe(false);
  });

  test('reports current shortages as a baseline without growth targets', () => {
    const state = createInitialAppState();
    const actual = createIsland('Actual');
    actual.factions.tech.houses = editable(10);
    actual.factions.tech.maxTier = 2;

    const planning = calculateGrowthPlanning(state.plan, [actual])!;

    expect(planning.baseline.gaps.find((gap) => gap.goodId === 'aquafarm')).toBeDefined();
    expect(planning.sequences.eco).toEqual([]);
    expect(planning.sequences.tycoon).toEqual([]);
    expect(planning.sequences.tech).toEqual([]);
  });

  test('filters the same source from Growth baseline and future checkpoints', () => {
    const state = createInitialAppState();
    const actual = createIsland('Geniuses');
    actual.factions.tech.houses = editable(100);
    actual.factions.tech.maxTier = 3;
    state.plan.ignoredDemands = [
      { faction: 'tech', tier: 2, goodId: 'bionicsFactory' },
    ];

    const planning = calculateGrowthPlanning(state.plan, [actual])!;
    expect(planning.baseline.gaps.every((gap) => gap.chains.every((chain) => (
      chain.source.goodId !== 'bionicsFactory'
    )))).toBe(true);
  });

  test('plans unrestricted ascension from mirrored island houses', () => {
    const state = createInitialAppState();
    const island = createIsland('Restricted');
    island.factions.tech.houses = editable(100);
    island.factions.tech.maxTier = 2;
    state.plan.factions.tech.intent = { kind: 'follow', tierMode: 'unrestricted' };

    const milestones = calculateGrowthPlanning(state.plan, [island])!.sequences.tech;

    expect(milestones.map(({ kind, tier }) => ({ kind, tier }))).toEqual([
      { kind: 'ascend', tier: 3 },
      { kind: 'expand', tier: 3 },
      { kind: 'expand', tier: 3 },
    ]);
    expect(milestones.map((milestone) => milestone.populationAfter.tech[2]))
      .toEqual([50, 600, 900]);
    expect(milestones.at(-1)?.populationAfter.tech).toEqual([200, 1260, 900]);
  });

  test('does not add a normalization step for pooled unrestricted follow houses', () => {
    const state = createInitialAppState();
    const islands = ['One', 'Two', 'Three'].map((name) => {
      const island = createIsland(name);
      island.factions.tech.houses = editable(33);
      island.factions.tech.maxTier = 2;
      return island;
    });
    state.plan.factions.tech.intent = { kind: 'follow', tierMode: 'unrestricted' };

    const milestones = calculateGrowthPlanning(state.plan, islands)!.sequences.tech;

    expect(milestones.map(({ kind, tier }) => ({ kind, tier }))).toEqual([
      { kind: 'ascend', tier: 3 },
      { kind: 'expand', tier: 3 },
      { kind: 'expand', tier: 3 },
    ]);
  });

  test('keeps faction target branches independent', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = { kind: 'residences', houses: editable(10), maxTier: 1 };
    state.plan.factions.tycoon.intent = { kind: 'residences', houses: editable(20), maxTier: 1 };

    const planning = calculateGrowthPlanning(state.plan, [])!;
    const eco = planning.sequences.eco.at(-1)!;
    const tycoon = planning.sequences.tycoon.at(-1)!;

    expect(eco.populationAfter.eco[0]).toBe(80);
    expect(eco.populationAfter.tycoon[0]).toBe(0);
    expect(tycoon.populationAfter.eco[0]).toBe(0);
    expect(tycoon.populationAfter.tycoon[0]).toBe(160);
    expect(eco.gaps.find((gap) => gap.goodId === 'fishery')?.required).toBeCloseTo(0.32);
    expect(tycoon.gaps.find((gap) => gap.goodId === 'fishery')?.required).toBeCloseTo(0.64);
  });

  test('marks the first incomplete step current in every faction branch', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = { kind: 'residences', houses: editable(10), maxTier: 1 };
    state.plan.factions.tycoon.intent = { kind: 'residences', houses: editable(10), maxTier: 1 };

    const planning = calculateGrowthPlanning(state.plan, [])!;

    expect(planning.sequences.eco[0].current).toBe(true);
    expect(planning.sequences.tycoon[0].current).toBe(true);
  });

  test('compares each checkpoint with its exact previous same-faction scenario', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = { kind: 'residences', houses: editable(100), maxTier: 2 };

    const [workers, employees] = calculateGrowthPlanning(state.plan, [])!.sequences.eco;
    const workerFish = workers.gaps.find((gap) => gap.goodId === 'fishery')!;
    const employeeFish = employees.gaps.find((gap) => gap.goodId === 'fishery')!;

    expect(employeeFish.previousRequired).toBeCloseTo(workerFish.required);
    expect(employeeFish.addedHere).toBeCloseTo(Math.max(
      0, employeeFish.required - workerFish.required,
    ));
  });

  test('records previous and added demand on each milestone chain', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(100), maxTier: 2,
    };

    const [workers, employees] = calculateGrowthPlanning(state.plan, [])!.sequences.eco;
    const previousFish = workers.gaps.find((gap) => gap.goodId === 'fishery')!
      .chains.find((chain) => chain.faction === 'eco')!;
    const nextFish = employees.gaps.find((gap) => gap.goodId === 'fishery')!
      .chains.find((chain) => chain.faction === 'eco')!;

    expect(nextFish.previousRequired).toBeCloseTo(previousFish.required);
    expect(nextFish.addedHere).toBeCloseTo(Math.max(
      0,
      nextFish.required - previousFish.required,
    ));
  });

  test('marks a current-population chain as carried in another faction milestone', () => {
    const state = createInitialAppState();
    const actual = createIsland('Tech');
    actual.factions.tech.houses = editable(10);
    actual.factions.tech.maxTier = 1;
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(100), maxTier: 3,
    };

    const milestone = calculateGrowthPlanning(state.plan, [actual])!.sequences.eco.at(-1)!;
    const chain = milestone.gaps.find((gap) => gap.goodId === 'aquafarm')!.chains[0];

    expect(chain.faction).toBe('tech');
    expect(chain.previousRequired).toBeCloseTo(chain.required);
    expect(chain.addedHere).toBe(0);
  });

  test('does not let another faction current-population gaps block milestone completion', () => {
    const state = createInitialAppState();
    const actual = createIsland('Mixed');
    actual.factions.tech.houses = editable(10);
    actual.factions.tech.maxTier = 1;
    actual.owned.fishery = editable(1);
    actual.owned.teaPlantation = editable(1);
    actual.fertilities = ['tea'];
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(10), maxTier: 1,
    };

    const planning = calculateGrowthPlanning(state.plan, [actual])!;
    const milestone = planning.sequences.eco[0];

    expect(planning.baseline.gaps.some((gap) => gap.goodId === 'aquafarm')).toBe(true);
    expect(milestone.gaps.some((gap) => gap.goodId === 'aquafarm')).toBe(true);
    expect(milestone.complete).toBe(true);
    expect(milestone.current).toBe(false);
  });

  test('stops an infeasible ascension before introducing the next tier demand', () => {
    const state = createInitialAppState();
    const actual = createIsland('Researchers');
    actual.factions.tech.houses = editable(40);
    actual.factions.tech.maxTier = 2;
    state.plan.factions.tech.intent = {
      kind: 'residences', houses: editable(50), maxTier: 3,
    };

    const milestones = calculateGrowthPlanning(state.plan, [actual])!.sequences.tech;
    const blocked = milestones.at(-1)!;

    expect(blocked).toMatchObject({
      kind: 'ascend',
      tier: 3,
      gate: { required: 1200, available: 900, met: false },
      complete: false,
      current: false,
    });
    expect(blocked.populationAfter.tech[2]).toBe(0);
    expect(blocked.gaps.some((gap) => gap.goodId === 'laboratoryOutfitter')).toBe(false);
    expect(blocked.gaps.some((gap) => gap.goodId === 'bionicsFactory')).toBe(false);
  });

  test('ends a branch at its first blocked gate', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(10), maxTier: 4,
    };

    const milestones = calculateGrowthPlanning(state.plan, [])!.sequences.eco;

    expect(milestones.at(-1)).toMatchObject({
      tier: 2,
      kind: 'ascend',
      gate: { required: 144, available: 80, met: false },
    });
    expect(milestones.some((milestone) => milestone.tier > 2)).toBe(false);
  });

  test('splits same-tier growth where recurring demands unlock', () => {
    const state = createInitialAppState();
    state.plan.factions.tech.intent = {
      kind: 'residences', houses: editable(40), maxTier: 1,
    };

    const milestones = calculateGrowthPlanning(state.plan, [])!.sequences.tech;

    expect(milestones.map((milestone) => ({
      population: milestone.populationAfter.tech[0],
      unlocked: milestone.unlockedGoodIds,
    }))).toEqual([
      { population: 5, unlocked: ['fishery'] },
      { population: 50, unlocked: ['functionalFoodFactory'] },
      { population: 100, unlocked: ['energyDrinkFactory'] },
      { population: 200, unlocked: [] },
    ]);
    expect(milestones.map((milestone) => milestone.id)).toEqual([
      'tech-1-expand-at-1',
      'tech-1-expand-at-50',
      'tech-1-expand-at-100',
      'tech-1-expand',
    ]);
  });

  test('establishes a newly ascended tier before its later demand unlocks', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(100), maxTier: 2,
    };

    const employees = calculateGrowthPlanning(state.plan, [])!.sequences.eco
      .filter((milestone) => milestone.tier === 2);

    expect(employees.map((milestone) => ({
      kind: milestone.kind,
      population: milestone.populationAfter.eco[1],
      unlocked: milestone.unlockedGoodIds,
    }))).toEqual([
      { kind: 'ascend', population: 15, unlocked: [] },
      { kind: 'expand', population: 360, unlocked: ['healthFoodFactory'] },
      { kind: 'expand', population: 600, unlocked: ['electronicsFactory'] },
      { kind: 'expand', population: 1200, unlocked: [] },
    ]);
  });

  test('counts the new houses each step adds; ascension only upgrades', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(10), maxTier: 1,
    };
    // 8, 64, 80 Workers: 1, 8, 10 houses.
    expect(calculateGrowthPlanning(state.plan, [])!.sequences.eco
      .map((milestone) => milestone.housesToBuild)).toEqual([1, 7, 2]);

    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(100), maxTier: 2,
    };
    const sequence = calculateGrowthPlanning(state.plan, [])!.sequences.eco;
    expect(sequence.reduce((sum, milestone) => sum + milestone.housesToBuild, 0)).toBe(100);
    expect(sequence.filter((milestone) => milestone.tier === 2)
      .every((milestone) => milestone.housesToBuild === 0)).toBe(true);
  });

  test('marks the population checkpoint that unlocks the next ascension', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(100), maxTier: 2,
    };

    const gateCheckpoint = calculateGrowthPlanning(state.plan, [])!.sequences.eco
      .find((milestone) => milestone.unlocksAscensionTo === 2)!;

    expect(gateCheckpoint).toMatchObject({
      tier: 1,
      checkpointPopulation: 144,
      unlocksAscensionTo: 2,
    });
  });

  test('keeps a milestone incomplete when a new chain is hidden by a net demand decrease', () => {
    const state = createInitialAppState();
    const workers = createIsland('Workers');
    workers.factions.eco.houses = editable(100);
    workers.factions.eco.maxTier = 1;
    const executives = createIsland('Executives');
    executives.factions.eco.houses = editable(100);
    executives.factions.eco.maxTier = 4;
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(150), maxTier: 4,
    };

    const initial = calculateGrowthPlanning(state.plan, [workers, executives])!.sequences.eco[0];
    const netDecreasing = initial.gaps.find((gap) => (
      gap.addedHere === 0 && growthGapIntroducedHere(gap)
    ))!;
    for (const gap of initial.gaps) {
      if (gap.goodId !== netDecreasing.goodId && growthGapIntroducedHere(gap)) {
        workers.owned[gap.goodId] = editable(100);
      }
    }

    const milestone = calculateGrowthPlanning(state.plan, [workers, executives])!.sequences.eco[0];
    const introduced = milestone.gaps.filter(growthGapIntroducedHere);

    expect(introduced.map((gap) => gap.goodId)).toEqual([netDecreasing.goodId]);
    expect(introduced[0].addedHere).toBe(0);
    expect(milestone.complete).toBe(false);
  });

  test('does not retain a higher actual requirement when a target scenario needs less', () => {
    const state = createInitialAppState();
    const workers = createIsland('Workers');
    workers.factions.eco.houses = editable(100);
    workers.factions.eco.maxTier = 1;
    const executives = createIsland('Executives');
    executives.factions.eco.houses = editable(100);
    executives.factions.eco.maxTier = 4;
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(150), maxTier: 4,
    };

    const milestone = calculateGrowthPlanning(state.plan, [workers, executives])!.sequences.eco[0];
    const decreasing = milestone.gaps.find((gap) => gap.required < gap.baselineRequired);

    expect(decreasing).toBeDefined();
    expect(decreasing?.required).toBe(decreasing?.checkpointRequired);
  });

  test('does not introduce other factions high-tier chains for pure Eco Engineers', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(100), maxTier: 3,
    };

    const engineers = calculateGrowthPlanning(state.plan, [])!.sequences.eco.at(-1)!;
    const gapIds = engineers.gaps.map((gap) => gap.goodId);

    expect(gapIds).not.toContain('aquafarm');
    expect(gapIds).not.toContain('cyberneticFactory');
    expect(gapIds).not.toContain('gourmetFactory');
    expect(gapIds).not.toContain('champagneCellar');
  });

  test('attributes carried Aquafarm demand to current Tech population', () => {
    const state = createInitialAppState();
    const actual = createIsland('Tech');
    actual.factions.tech.houses = editable(10);
    actual.factions.tech.maxTier = 1;
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(100), maxTier: 3,
    };

    const engineers = calculateGrowthPlanning(state.plan, [actual])!.sequences.eco.at(-1)!;
    const algae = engineers.gaps.find((gap) => gap.goodId === 'aquafarm')!;

    expect(algae.addedHere).toBe(0);
    expect(algae.baselineRequired).toBeGreaterThan(0);
    expect(algae.chains).toEqual([expect.objectContaining({
      faction: 'tech', rootNodeId: 'techFunctionalFood',
    })]);
  });

  test('keeps chain contributions equal to the checkpoint requirement', () => {
    const state = createInitialAppState();
    const actual = createIsland('Mixed');
    actual.factions.eco.houses = editable(10);
    actual.factions.eco.maxTier = 1;
    actual.factions.tycoon.houses = editable(20);
    actual.factions.tycoon.maxTier = 1;

    const fish = calculateGrowthPlanning(state.plan, [actual])!.baseline.gaps
      .find((gap) => gap.goodId === 'fishery')!;

    expect(fish.chains.reduce((sum, chain) => sum + chain.required, 0))
      .toBeCloseTo(fish.checkpointRequired);
  });

  test('masks overrides above an earlier ascension checkpoint', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = { kind: 'residences', houses: editable(100), maxTier: 4 };
    state.plan.factions.eco.overrides[3] = editable(800);

    const milestones = calculateGrowthPlanning(state.plan, [])!.sequences.eco;

    expect(milestones.find((step) => step.tier === 2)?.populationAfter.eco[3]).toBe(0);
  });

  test('orders supply-chain inputs before their consuming good', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = { kind: 'residences', houses: editable(100), maxTier: 2 };

    const employeeStep = calculateGrowthPlanning(state.plan, [])!.sequences.eco
      .find((step) => step.tier === 2
        && step.gaps.some((gap) => gap.goodId === 'healthFoodFactory'))!;

    expect(employeeStep.gaps.findIndex((gap) => gap.goodId === 'riceFarm'))
      .toBeLessThan(employeeStep.gaps.findIndex((gap) => gap.goodId === 'healthFoodFactory'));
  });

  test('uses alternative producer rate and island productivity as canonical capacity', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = { kind: 'residences', houses: editable(100), maxTier: 2 };
    const underwater = {
      ...createIsland('Deep'),
      underwater: true,
      owned: { electronicsRecycler: editable(1) },
      productivity: { electronicsRecycler: editable(50) },
    };

    const employeeStep = calculateGrowthPlanning(state.plan, [underwater])!.sequences.eco
      .find((step) => step.tier === 2
        && step.gaps.some((gap) => gap.goodId === 'chipFactory'))!;
    const chips = employeeStep.gaps.find((gap) => gap.goodId === 'chipFactory')!;

    expect(chips.capacity).toBeCloseTo(0.75);
    expect(chips.remaining).toBeCloseTo(Math.max(0, chips.required - 0.75));
  });

  test('marks covered milestones complete and advances the current step', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = { kind: 'residences', houses: editable(10), maxTier: 1 };
    state.plan.factions.tycoon.intent = { kind: 'residences', houses: editable(10), maxTier: 1 };
    const island = {
      ...createIsland('Supply'),
      owned: {
        fishery: editable(1),
        teaPlantation: editable(1),
      },
      fertilities: ['tea'],
    };

    const planning = calculateGrowthPlanning(state.plan, [island])!;

    expect(planning.sequences.eco[0]).toMatchObject({ complete: true, current: false });
    expect(planning.sequences.tycoon.find((milestone) => milestone.current))
      .toMatchObject({ complete: false, current: true });
  });

  test('returns null for invalid targets or actual capacity', () => {
    const state = createInitialAppState();
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: { raw: 'x', value: null }, maxTier: 2,
    };
    expect(calculateGrowthPlanning(state.plan, [])).toBeNull();

    state.plan.factions.eco.intent = { kind: 'residences', houses: editable(10), maxTier: 1 };
    const island = {
      ...createIsland('Broken'),
      owned: { fishery: { raw: 'x', value: null } },
    };
    expect(calculateGrowthPlanning(state.plan, [island])).toBeNull();
  });

  test('emits no milestones while following differently tiered island actuals', () => {
    const state = createInitialAppState();
    const workers = createIsland('Workers');
    workers.factions.eco.houses = editable(10);
    workers.factions.eco.maxTier = 1;
    const executives = createIsland('Executives');
    executives.factions.eco.houses = editable(10);
    executives.factions.eco.maxTier = 4;

    const result = calculateGrowthPlanning(state.plan, [workers, executives]);

    expect(result?.sequences).toEqual({ eco: [], tycoon: [], tech: [] });
  });

  test('does not turn a target below actual population into a shrink milestone', () => {
    const state = createInitialAppState();
    const actual = createIsland('Actual');
    actual.factions.eco.houses = editable(100);
    actual.factions.eco.maxTier = 4;
    state.plan.factions.eco.intent = {
      kind: 'residences', houses: editable(10), maxTier: 4,
    };

    const result = calculateGrowthPlanning(state.plan, [actual]);

    expect(result?.sequences).toEqual({ eco: [], tycoon: [], tech: [] });
  });

});

test('ARRC Growth counts one fish need and credits mixed fisheries by output', () => {
  const state = createInitialAppState();
  state.plan.factions.eco.intent = { kind: 'residences', houses: editable(125), maxTier: 1 };
  const land = { ...createIsland('Port'), arrc: true,
    owned: { fishery: editable(1), fishFarm: editable(1) }, productivity: { fishFarm: editable(50) } };
  const deep = { ...createIsland('Deep'), arrc: true, underwater: true, owned: { deepFishery: editable(1) } };
  const gaps = calculateGrowthPlanning(state.plan, [land, deep])!.sequences.eco.at(-1)!.gaps;
  expect(gaps.filter((gap) => gap.goodId === 'fishery')).toMatchObject([
    { required: 4, capacity: 3, remaining: 1 },
  ]);
});

test('ARRC Growth follows the owned sand mix through to granules without adding alternative demand', () => {
  const state = createInitialAppState();
  state.plan.factions.eco.intent = { kind: 'residences', houses: editable(1000), maxTier: 2 };
  const land = { ...createIsland('Port'), arrc: true,
    owned: { sandExtractor: editable(1), sandProcessingPlant: editable(2) } };
  const gaps = calculateGrowthPlanning(state.plan, [land])!.sequences.eco.at(-1)!.gaps;
  // 12,000 Employees / 571 per factory, one chip factory each, 1/3 extractor per chip factory.
  // Half the sand uses plants, each making half an extractor and needing one granule producer.
  const sand = 12000 / 571 / 3;
  expect(gaps.find((gap) => gap.goodId === 'sandExtractor')?.required).toBeCloseTo(sand);
  expect(gaps.find((gap) => gap.goodId === 'basaltExtraction')?.required).toBeCloseTo(sand);
  expect(gaps.findIndex((gap) => gap.goodId === 'basaltExtraction'))
    .toBeLessThan(gaps.findIndex((gap) => gap.goodId === 'sandExtractor'));
  expect(gaps.some((gap) => gap.goodId === 'sawmill')).toBe(false);
});
