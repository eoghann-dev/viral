import type { Scenario } from '@viral/engine';

export interface MenuView {
  readonly scenarios: readonly Scenario[];
  readonly selectedId: string;
  readonly appTitle: string;
  readonly onSelect: (scenarioId: string) => void;
  readonly onStart: () => void;
  readonly onSettings: () => void;
}

/**
 * Main Menu (F12): choose a scenario, then start it (leads to the Scenario
 * Brief) or open settings.
 */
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

  const choices = document.createElement('fieldset');
  choices.className = 'scenario-choice';
  const legend = document.createElement('legend');
  legend.textContent = 'Choose a scenario';
  choices.append(legend);
  for (const scenario of view.scenarios) {
    const id = `scenario-${scenario.id}`;
    const option = document.createElement('div');
    option.className = 'scenario-option';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'scenario';
    input.id = id;
    input.value = scenario.id;
    input.checked = scenario.id === view.selectedId;
    input.addEventListener('change', () => {
      if (input.checked) view.onSelect(scenario.id);
    });
    const label = document.createElement('label');
    label.htmlFor = id;
    const name = document.createElement('span');
    name.className = 'scenario-title';
    name.textContent = scenario.title;
    const tip = document.createElement('span');
    tip.className = 'scenario-tip';
    tip.textContent = scenario.tip;
    label.append(name, tip);
    option.append(input, label);
    choices.append(option);
  }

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

  screen.append(title, tagline, choices, actions);
  return screen;
}
