import { useLayoutEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';

import type { IslandState } from '../island';
import { packIslandCards } from './island-card-layout';

const ISLAND_DRAG_TYPE = 'application/x-anno2070-island';
const COLUMN_SLACK_PX = 96;

export type IslandDrop = {
  targetId: string | null;
  position: 'before' | 'after';
  preferredColumn?: IslandState['preferredColumn'] | null;
};

type DropTarget = IslandDrop & { indicatorId: string | null; indicatorPosition: 'before' | 'after' };

function dropPosition(event: DragEvent<HTMLDivElement>, draggedId: string): DropTarget | null {
  const grid = event.currentTarget;
  const targetCard = (event.target as Element).closest<HTMLElement>('[data-island-id]');
  if (targetCard?.dataset.islandId === draggedId) return null;

  const bounds = grid.getBoundingClientRect();
  const twoColumns = getComputedStyle(grid).gridTemplateColumns.split(' ').length === 2;
  const middle = bounds.left + bounds.width / 2;
  const preferredColumn = twoColumns ? (event.clientX < middle ? 'left' : 'right') : undefined;
  const cards = Array.from(grid.children as HTMLCollectionOf<HTMLElement>)
    .filter((card) => card.dataset.islandId !== draggedId);
  const candidates = cards.filter((card) => {
    const rect = card.getBoundingClientRect();
    return preferredColumn === undefined || (rect.left < middle ? 'left' : 'right') === preferredColumn;
  });
  const next = candidates.find((card) => {
    const rect = card.getBoundingClientRect();
    return event.clientY < rect.top + rect.height / 2;
  });
  const last = candidates.at(-1);
  const bottom = last?.getBoundingClientRect().bottom;
  // Keep the other column's upper cards ahead of an item dropped below
  // this column. Otherwise packing may put the moved card above those
  // anchors even when both columns have room for the drop.
  const following = next === undefined && last !== undefined && bottom !== undefined
    ? cards.slice(cards.indexOf(last) + 1).find((card) => card.getBoundingClientRect().top >= bottom)
    : undefined;
  return {
    targetId: (next ?? following ?? (last === undefined ? undefined : cards.at(-1)))?.dataset.islandId ?? null,
    position: next !== undefined || following !== undefined ? 'before' : 'after',
    preferredColumn,
    indicatorId: (next ?? last)?.dataset.islandId ?? null,
    indicatorPosition: next === undefined ? 'after' : 'before',
  };
}

export function IslandCardGrid({ islands, children, onMove }: {
  islands: readonly IslandState[];
  children: ReactNode;
  onMove: (islandId: string, placement: IslandDrop) => void;
}) {
  const cards = useRef<HTMLDivElement>(null);
  const dragged = useRef<string | null>(null);
  const [drop, setDrop] = useState<DropTarget | null>(null);
  const layoutKey = islands.map(({ id, preferredColumn }) => `${id}:${preferredColumn ?? ''}`).join(',');

  useLayoutEffect(() => {
    const target = Array.from(cards.current?.children ?? [])
      .find((card): card is HTMLElement => card instanceof HTMLElement && card.dataset.islandId === drop?.indicatorId);
    if (target === undefined || drop === null) return;
    target.dataset.dropPosition = drop.indicatorPosition;
    return () => { delete target.dataset.dropPosition; };
  }, [drop]);

  useLayoutEffect(() => {
    const grid = cards.current;
    if (grid === null || typeof ResizeObserver === 'undefined') return;

    const elements = Array.from(grid.children as HTMLCollectionOf<HTMLElement>);
    const heights = new Map<Element, number>();
    const observer = new ResizeObserver((entries) => {
      for (const { target, borderBoxSize } of entries) heights.set(target, borderBoxSize[0].blockSize);
      if (heights.size !== elements.length) return;

      const style = getComputedStyle(grid);
      const rowSize = parseFloat(style.getPropertyValue('--island-card-row-size'));
      const gutter = parseFloat(style.columnGap);
      const sizes = elements.map((card) => {
        const side = card.dataset.preferredColumn;
        const preferredColumn: IslandState['preferredColumn'] = side === 'left' || side === 'right' ? side : undefined;
        return {
          rows: Math.max(1, Math.ceil((heights.get(card)! + gutter) / rowSize)),
          preferredColumn,
        };
      });
      const placements = packIslandCards(sizes, Math.floor(COLUMN_SLACK_PX / rowSize));
      elements.forEach((card, index) => {
        const { row, column } = placements[index];
        card.style.setProperty('--island-card-column', String(column));
        card.style.setProperty('--island-card-row', String(row));
        card.style.setProperty('--island-card-rows', String(sizes[index].rows));
      });
      grid.dataset.packed = '';
    });
    for (const card of elements) observer.observe(card, { box: 'border-box' });
    return () => observer.disconnect();
  }, [layoutKey]);

  function finishDrag() {
    dragged.current = null;
    setDrop(null);
  }

  return <div
    className="islands-section__cards"
    ref={cards}
    data-drop-column={drop?.indicatorId === null ? drop.preferredColumn : undefined}
    onDragStart={(event) => {
      const handle = (event.target as Element).closest('[data-island-drag-handle]');
      const id = handle?.closest<HTMLElement>('[data-island-id]')?.dataset.islandId;
      if (id === undefined) return;
      dragged.current = id;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData(ISLAND_DRAG_TYPE, id);
    }}
    onDragOver={(event) => {
      if (dragged.current === null) return;
      const next = dropPosition(event, dragged.current);
      setDrop((previous) => previous !== null && next !== null
        && previous.targetId === next.targetId && previous.position === next.position
        && previous.preferredColumn === next.preferredColumn
        && previous.indicatorId === next.indicatorId && previous.indicatorPosition === next.indicatorPosition ? previous : next);
      if (next === null) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    }}
    onDrop={(event) => {
      const id = dragged.current;
      if (id === null || event.dataTransfer.getData(ISLAND_DRAG_TYPE) !== id) return;
      const placement = dropPosition(event, id);
      finishDrag();
      if (placement === null) return;
      event.preventDefault();
      onMove(id, placement);
    }}
    onDragLeave={(event) => {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDrop(null);
    }}
    onDragEnd={finishDrag}
  >
    {children}
  </div>;
}
