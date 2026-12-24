import { fireEvent, render, screen, within } from '@testing-library/react';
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
    window.location.hash = '#build-next';
    render(<Guide />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Fixing shortages');
    expect(document.getElementById('build-next')).toHaveClass('guide__section--target');
    expect(screen.getByRole('link', { name: 'Fixing shortages' })).toHaveAttribute('aria-current', 'page');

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

  test('live examples run the real island cards in memory, without touching storage', () => {
    window.location.hash = '#local-coverage';
    render(<Guide />);
    const example = document.getElementById('local-coverage')!.querySelector('figure.guide-live') as HTMLElement;
    const tea = () => within(example).getByLabelText('Northbay owned Tea plantation');
    expect(tea()).toHaveValue('1');
    fireEvent.click(within(example).getByRole('button', { name: 'One more Tea plantation on Northbay' }));
    expect(tea()).toHaveValue('2');
    fireEvent.click(within(example).getAllByRole('button', { name: /^Spare \d+$/ })[0]);
    expect(localStorage.length).toBe(0);

    fireEvent.click(within(example).getByRole('button', { name: 'Reset example' }));
    expect(tea()).toHaveValue('1');
  });

  test('language selector updates live examples, lazy-loads guide prose, and adds the localized column to the Glossary', async () => {
    window.location.hash = '#local-coverage';
    render(<Guide />);
    const select = screen.getByLabelText('Game terminology language');
    fireEvent.change(select, { target: { value: 'de' } });

    expect(await screen.findByRole('heading', { level: 1, name: 'Anleitung zum Rechner' })).toBeInTheDocument();
    const example = document.getElementById('local-coverage')!.querySelector('figure.guide-live') as HTMLElement;
    expect(within(example).getByText('Teeplantage')).toBeInTheDocument();
    expect(within(example).getByRole('button', { name: 'Beispiel zurücksetzen' })).toBeInTheDocument();

    act(() => {
      window.location.hash = '#glossary';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(screen.getByRole('heading', { level: 2, name: 'Glossar' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Deutsch/ })).toBeInTheDocument();
    expect(screen.getByText('Spielraum')).toBeInTheDocument();
    expect(screen.getByText('Glossarbegriffe in allen UI-Sprachen')).toBeInTheDocument();
  });
});
