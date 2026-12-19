import { BUILDINGS, type BuildingId } from './building-data';
import { CONSUMPTION, GOODS, type GoodId } from './goods';
import type { Faction } from './population';
import {
  ALTERNATIVE_GROUPS,
  PRODUCTION_NODES,
  type ProductionNode,
} from './production-data';

export type ProductionTreeRow = Readonly<{
  nodeId: string;
  depth: number;
  ancestorContinues: readonly boolean[];
  isLastSibling: boolean;
  alternativeRoot: boolean;
}>;

export type ProductionVariant = Readonly<{
  id: string;
  label: string;
  nodeIds: readonly string[];
}>;

export type ProductionTree = Readonly<{
  rootId: string;
  rows: readonly ProductionTreeRow[];
  variants: readonly ProductionVariant[];
}>;

const optionLabels = new Map(ALTERNATIVE_GROUPS.flatMap((group) =>
  group.options.map(({ rootId, label }) => [rootId, label] as const)));

type Route = { node: ProductionNode; inputs: Choice[] };
type Choice = Route[];

// Keep the archived occurrence IDs and formulas. Extra routes come from the
// same rates as island balances, including inputs unique to a particular route.
function buildRoutes(root: ProductionNode, arrc: boolean): Choice {
  const visit = (goodId: GoodId, rate: number, parent?: ProductionNode): Choice => {
    const original = PRODUCTION_NODES.filter((node) =>
      parent ? node.calculation.kind === 'material' && node.calculation.parentId === parent.id
        : node === root);
    return GOODS.get(goodId)!.producers.flatMap((producer) => {
      const { buildingId } = producer;
      const existing = original.find((node) => node.buildingId === buildingId);
      if (!arrc && !existing) return [];
      const node = existing ?? alternate(root, parent, buildingId, rate, producer.rate);
      return [{
        node,
        inputs: (CONSUMPTION.get(buildingId) ?? []).map((input) => visit(input.goodId, input.rate, node)),
      }];
    });
  };
  return visit(root.buildingId, 1);
}

function alternate(
  root: ProductionNode, parent: ProductionNode | undefined, buildingId: BuildingId,
  inputRate: number, producerRate: number,
): ProductionNode {
  const id = `${parent?.id ?? root.id}-${buildingId}`;
  if (parent) return {
    id, buildingId, faction: root.faction,
    calculation: { kind: 'material', parentId: parent.id, multiplier: inputRate / producerRate },
  };
  if (root.calculation.kind !== 'primary') throw new Error('Production tree needs a primary root');
  return {
    ...root, id, buildingId,
    calculation: {
      ...root.calculation,
      satisfaction: root.calculation.satisfaction.map((count) => count * producerRate),
    },
  };
}

type Selection = { nodeIds: string[]; options: ProductionNode[] };

// Combine independent inputs only inside the chosen branch. A recycler
// bypasses the chip factory, including every choice of sand source.
function selections(choice: Choice): Selection[] {
  return choice.flatMap(({ node, inputs }) => {
    let variants: Selection[] = [{ nodeIds: [node.id], options: choice.length > 1 ? [node] : [] }];
    for (const input of inputs) {
      const routes = selections(input);
      variants = variants.flatMap((variant) => routes.map((route) => ({
        nodeIds: [...variant.nodeIds, ...route.nodeIds],
        options: [...variant.options, ...route.options],
      })));
    }
    return variants;
  });
}

function catalog(arrc: boolean) {
  const nodes: ProductionNode[] = [];
  const trees: Record<Faction, ProductionTree[]> = { eco: [], tycoon: [], tech: [] };
  for (const root of PRODUCTION_NODES) {
    if (root.calculation.kind !== 'primary') continue;
    const routes = buildRoutes(root, arrc);
    const rows: ProductionTreeRow[] = [];
    function addRows(choices: Choice[], depth: number, ancestorContinues: boolean[]) {
      choices.forEach((choice, group) => choice.forEach(({ node, inputs }, index) => {
        const isLastSibling = group === choices.length - 1 && index === choice.length - 1;
        nodes.push(node);
        rows.push({ nodeId: node.id, depth, ancestorContinues, isLastSibling, alternativeRoot: choice.length > 1 });
        addRows(inputs, depth + 1, depth === 0 ? [] : [...ancestorContinues, !isLastSibling]);
      }));
    }
    addRows([routes], 0, []);
    const variants = selections(routes).map(({ nodeIds, options }) => ({
      nodeIds,
      id: options.map((option) => option.id).join('+') || 'full',
      label: options.map((option) => optionLabels.get(option.id) ?? `${BUILDINGS[option.buildingId].label} route`).join(' + ') || 'Full chain',
    }));
    trees[root.faction].push({ rootId: root.id, rows, variants });
  }
  return { nodes, trees };
}

const base = catalog(false);
const expanded = catalog(true);
export const productionNodeById: ReadonlyMap<string, ProductionNode> =
  new Map(expanded.nodes.map((node) => [node.id, node]));

export function productionNodes(arrc = false): readonly ProductionNode[] {
  return arrc ? expanded.nodes : PRODUCTION_NODES;
}

export function buildProductionTrees(faction: Faction, arrc = false): readonly ProductionTree[] {
  return (arrc ? expanded : base).trees[faction];
}
