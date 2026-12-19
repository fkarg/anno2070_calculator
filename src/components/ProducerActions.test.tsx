import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { createIsland } from '../island';
import { ProducerActions } from './ProducerActions';

describe('ProducerActions', () => {
  test('identifies concrete alternative producers and applies one whole building', () => {
    const land = createIsland('Land');
    const deep = createIsland('Deep');
    deep.underwater = true;
    const apply = vi.fn();

    render(<ProducerActions
      goodId="chipFactory"
      islands={[land, deep]}
      variant="compact"
      onApplyBuilding={apply}
    />);

    const chip = screen.getByRole('button', { name: 'Build one Chip factory on Land' });
    const recycler = screen.getByRole('button', { name: 'Build one Electronics recycler on Deep' });
    expect(chip).toHaveTextContent('+1 made');
    expect(recycler).toHaveTextContent('+1.5 made');

    fireEvent.click(recycler);
    expect(apply).toHaveBeenCalledWith(deep.id, 'electronicsRecycler');
  });

  test('offers only islands already making the good, with the rest behind a toggle', () => {
    const quant = createIsland('Quant');
    quant.owned.fishery = { raw: '2', value: 2 };
    const sunset = createIsland('Sunset');
    render(<ProducerActions goodId="fishery" islands={[sunset, quant]} variant="detailed" onApplyBuilding={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Build one Fishery on Quant' })).toHaveTextContent('2 here');
    expect(screen.queryByRole('button', { name: 'Build one Fishery on Sunset' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Other islands (1)' }));
    expect(screen.getByRole('button', { name: 'Build one Fishery on Sunset' })).toBeInTheDocument();
  });

  test('says when a building would only fit by seeding the open slot', () => {
    const omicron = { ...createIsland('Omicron'), fertilities: ['truffle'] };
    const quant = { ...createIsland('Quant'), fertilities: ['openSlot'] };
    render(<ProducerActions goodId="truffleFarm" islands={[omicron, quant]} variant="compact" onApplyBuilding={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Build one Truffle farm on Quant' })).toHaveTextContent('seeds the open slot');
    expect(screen.getByRole('button', { name: 'Build one Truffle farm on Omicron' })).not.toHaveTextContent('seeds the open slot');
  });
});

test('ARRC fish farm actions require an unlock and disappear in Deep Ocean', () => {
  const land = { ...createIsland('Port'), arrc: true };
  const actions = () => <ProducerActions goodId="fishery" islands={[land]} variant="compact" onApplyBuilding={vi.fn()} />;
  const { rerender } = render(actions());
  const farm = () => screen.queryByRole('button', { name: 'Build one Fish farm on Port' });
  expect(farm()).toBeNull();
  land.factions.tech.houses = { raw: '1', value: 1 };
  rerender(actions());
  expect(farm()).toHaveTextContent('+2 made');
  land.arrc = false;
  rerender(actions());
  expect(farm()).toBeNull();
});
