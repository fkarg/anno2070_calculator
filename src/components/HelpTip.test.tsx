import { fireEvent, render, screen } from '@testing-library/react';
import { act } from 'react';
import { expect, test, vi } from 'vitest';

import { HelpTip } from './HelpTip';

test('a help tip opens a note linking into the guide and closes on Escape or outside clicks', () => {
  render(<><HelpTip topic="localCoverage" /><p>outside</p></>);
  const button = screen.getByRole('button', { name: 'Help: Local coverage' });
  expect(screen.queryByRole('note')).toBeNull();

  fireEvent.click(button);
  expect(button).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('note')).toHaveTextContent('Short means still uncovered after imports');
  expect(screen.getByRole('link', { name: 'More in the guide' })).toHaveAttribute('href', '/guide.html#local-coverage');

  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('note')).toBeNull();

  fireEvent.click(button);
  fireEvent.pointerDown(screen.getByText('outside'));
  expect(screen.queryByRole('note')).toBeNull();
});

test('hovering shows the note; a click keeps it open after the pointer leaves', async () => {
  vi.useFakeTimers();
  render(<HelpTip topic="headroom" />);
  const button = screen.getByRole('button', { name: 'Help: Headroom' });
  const tip = button.parentElement!;

  fireEvent.mouseEnter(tip);
  expect(screen.getByRole('note')).toHaveTextContent('Headroom');
  fireEvent.mouseLeave(tip);
  act(() => { vi.advanceTimersByTime(200); });
  expect(screen.queryByRole('note')).toBeNull();

  fireEvent.mouseEnter(tip);
  fireEvent.click(button);
  fireEvent.mouseLeave(tip);
  act(() => { vi.advanceTimersByTime(200); });
  expect(screen.getByRole('note')).toBeInTheDocument();
  vi.useRealTimers();
});
