import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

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
