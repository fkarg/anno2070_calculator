import { render, screen } from '@testing-library/react';
import { act } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { HELP_TOPICS } from '../help-topics';
import { GUIDE_TABS } from './content';
import { Guide } from './Guide';

beforeEach(() => {
  // jsdom has no layout, so no scrollIntoView.
  Element.prototype.scrollIntoView = vi.fn();
  localStorage.clear();
  window.location.hash = '';
});

const sectionIds = GUIDE_TABS.flatMap((tab) => tab.sections.map((section) => section.id));

describe('Guide page', () => {
  test('every help note links to an existing guide section, and ids are unique', () => {
    for (const topic of Object.values(HELP_TOPICS)) expect(sectionIds).toContain(topic.guide);
    const ids = [...GUIDE_TABS.map((tab) => tab.id), ...sectionIds];
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('a section link opens the tab that holds it', () => {
    window.location.hash = '#coverage-filters';
    render(<Guide />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Islands');
    expect(document.getElementById('coverage-filters')).toHaveClass('guide__section--target');
    expect(screen.getByRole('link', { name: 'Islands' })).toHaveAttribute('aria-current', 'page');

    act(() => {
      window.location.hash = '#glossary';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Glossary');
    expect(screen.getByRole('rowheader', { name: 'short' })).toBeInTheDocument();
  });

  test('the guide never touches calculator storage', () => {
    window.location.hash = '#islands';
    render(<Guide />);
    expect(localStorage.length).toBe(0);
  });
});
