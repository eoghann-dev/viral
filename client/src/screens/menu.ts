import type { Scenario } from '@viral/engine';

export interface MenuView {
  readonly scenario: Scenario;
  readonly appTitle: string;
  readonly onStart: () => void;
  readonly onSettings: () => void;
}

/** Main Menu (F12): start the scenario (leads to the Scenario Brief) or open settings. */
export function renderMenu(view: MenuView): HTMLElement {
  const screen = document.createElement('section');
  screen.className = 'screen menu';
  screen.setAttribute('aria-labelledby', 'menu-title');

  const title = document.createElement('h1');
  title.id = 'menu-title';
  title.textContent = view.appTitle;

  const tagline = document.createElement('p');
  tagline.className = 'muted';
  tagline.textContent = 'Get the tip. Check the facts. Publish before the deadline.';

  const scenario = document.createElement('p');
  scenario.className = 'menu-scenario';
  scenario.textContent = `Scenario: ${view.scenario.title}`;

  const start = document.createElement('button');
  start.type = 'button';
  start.className = 'primary';
  start.textContent = 'Play';
  start.addEventListener('click', view.onStart);

  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'secondary';
  settings.textContent = 'Settings';
  settings.addEventListener('click', view.onSettings);

  const actions = document.createElement('div');
  actions.className = 'menu-actions';
  actions.append(start, settings);

  screen.append(title, tagline, scenario, actions);
  return screen;
}
