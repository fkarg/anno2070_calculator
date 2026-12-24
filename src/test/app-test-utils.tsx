import { fireEvent, render } from '@testing-library/react';

import { App } from '../App';

export function renderApp() {
  return render(<App />);
}

function requiredElement<T extends Element>(
  element: T | null | undefined,
  description: string,
): T {
  if (!element) throw new Error(`Missing ${description}`);
  return element;
}

export function input(id: string): HTMLInputElement {
  return requiredElement(document.getElementById(id) as HTMLInputElement | null, `input #${id}`);
}

export function productionRow(id: string): HTMLElement {
  return requiredElement(
    document.querySelector(`[data-testid="production-node-${id}"]`),
    `production row ${id}`,
  );
}

export function requiredBuildings(id: string): HTMLOutputElement {
  return requiredElement(productionRow(id).querySelector('output'), `required output for ${id}`);
}

export function byTestId(id: string): HTMLElement {
  return requiredElement(document.querySelector(`[data-testid="${id}"]`), `test id ${id}`);
}

export function buttonWithLabel(label: string, root: ParentNode = document): HTMLButtonElement {
  return requiredElement(
    [...root.querySelectorAll<HTMLButtonElement>('button')]
      .find((button) => button.getAttribute('aria-label') === label),
    `button labelled ${label}`,
  );
}

export function productionCheckbox(index: 0 | 1): HTMLInputElement {
  return requiredElement(
    document.querySelectorAll<HTMLInputElement>('.production-options input[type="checkbox"]')[index],
    `production option ${index}`,
  );
}

export function selectWorkspace(name: 'Islands' | 'Production' | 'Growth'): void {
  const tab = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
    .find((candidate) => candidate.textContent === name);
  fireEvent.click(requiredElement(tab, `${name} workspace tab`));
}

export function addIsland(): void {
  selectWorkspace('Islands');
  const button = [...document.querySelectorAll<HTMLButtonElement>('.islands-section button')]
    .find((candidate) => candidate.textContent === 'Add island');
  fireEvent.click(requiredElement(button, 'Add island button'));
}

export function openConfiguration(name: string): void {
  fireEvent.click(buttonWithLabel(`Configure island ${name}`));
}

export function flagCheckbox(islandIndex: number, flag: 'settled' | 'underwater'): HTMLInputElement {
  const checkboxes = byTestId(`island-${islandIndex}`)
    .querySelectorAll<HTMLInputElement>('.island-card__flags input[type="checkbox"]');
  return checkboxes[flag === 'settled' ? 0 : 1];
}

export function addableBuildings(islandIndex: number): string[] {
  const trigger = buildingPickerTrigger(islandIndex);
  if (trigger.getAttribute('aria-disabled') === 'true') return [];
  fireEvent.click(trigger);
  const options = [...byTestId(`island-${islandIndex}`).querySelectorAll<HTMLButtonElement>('[data-building-id]')];
  fireEvent.click(trigger);
  return options.map((option) => option.dataset.buildingId!);
}

export function buildingPickerTrigger(islandIndex: number): HTMLButtonElement {
  return requiredElement(
    byTestId(`island-${islandIndex}`).querySelector<HTMLButtonElement>('.building-picker__trigger'),
    'add building trigger',
  );
}

export function addBuilding(islandIndex: number, buildingId: string): void {
  const trigger = buildingPickerTrigger(islandIndex);
  fireEvent.click(trigger);
  const option = requiredElement(
    byTestId(`island-${islandIndex}`).querySelector<HTMLButtonElement>(`[data-building-id="${buildingId}"]`),
    `add building option ${buildingId}`,
  );
  fireEvent.click(option);
}

export async function setGrowthResidenceTarget(faction: string, value: string): Promise<void> {
  selectWorkspace('Growth');
  fireEvent.click(buttonWithLabel(`Target ${faction[0].toUpperCase() + faction.slice(1)} by residences`));
  await replaceInput(input(`growth-${faction}-houses`), value);
}

export async function replaceInput(input: HTMLElement, value: string): Promise<void> {
  fireEvent.change(input, { target: { value } });
}

// Fresh islands hide zero-resident faction rows; initial population entry
// happens in the Configure panel. Card rows appear once houses exist.
// New islands start at the first tier; pass topTier to ascend the faction fully.
export async function setIslandHouses(islandIndex: number, faction: string, value: string, topTier = false): Promise<void> {
  const card = byTestId(`island-${islandIndex}`);
  const configInput = () => document.getElementById(`island-${islandIndex}-config-${faction}-houses`);
  const toggle = () => requiredElement(
    card.querySelector<HTMLButtonElement>('.island-card__plaque > button'),
    `configure toggle for island ${islandIndex}`,
  );
  const wasOpen = configInput() !== null;
  if (!wasOpen) fireEvent.click(toggle());
  await replaceInput(requiredElement(configInput(), `config houses for ${faction}`), value);
  if (topTier) {
    const options = card.querySelectorAll<HTMLButtonElement>(`.tier-cap__option[aria-label^="${faction[0].toUpperCase()}${faction.slice(1)} "]`);
    fireEvent.click(requiredElement(options[options.length - 1], `top tier button for ${faction}`));
  }
  if (!wasOpen) fireEvent.click(toggle());
}
