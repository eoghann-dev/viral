import type { Scenario } from '@viral/engine';
import { appearanceFor } from '../art/cast';
import { renderPortrait } from '../art/portrait';
import { todayLine } from '../ui/newspaper';

export interface MenuView {
  readonly scenarios: readonly Scenario[];
  readonly selectedId: string;
  readonly appTitle: string;
  readonly onSelect: (scenarioId: string) => void;
  readonly onStart: () => void;
  readonly onSettings: () => void;
}

/**
 * Main Menu (F12), as a newsstand front page: the game's masthead, and each
 * scenario as an assignment (headline, the tip, and the sources on the
 * record). Choose one, then start it (leads to the Scenario Brief) or open
 * settings.
 */
export function renderMenu(view: MenuView): HTMLElement {
  const screen = document.createElement('section');
  screen.className = 'screen menu';
  screen.setAttribute('aria-labelledby', 'menu-title');

  const sheet = document.createElement('div');
  sheet.className = 'newspaper newsstand';

  const masthead = document.createElement('header');
  masthead.className = 'masthead';
  const ears = document.createElement('div');
  ears.className = 'masthead-ears';
  const left = document.createElement('span');
  left.textContent = 'A newsroom game';
  const right = document.createElement('span');
  right.textContent = 'Morning edition';
  ears.append(left, right);
  const title = document.createElement('h1');
  title.id = 'menu-title';
  title.className = 'masthead-name';
  title.textContent = view.appTitle;
  const dateline = document.createElement('div');
  dateline.className = 'masthead-dateline';
  const date = document.createElement('span');
  date.textContent = todayLine();
  const tagline = document.createElement('span');
  tagline.className = 'menu-tagline';
  tagline.textContent = 'Get the tip. Check the facts. Publish before the deadline.';
  dateline.append(date, tagline);
  masthead.append(ears, title, dateline);

  const choices = document.createElement('fieldset');
  choices.className = 'scenario-choice';
  const legend = document.createElement('legend');
  legend.textContent = "Today's assignments";
  choices.append(legend);
  view.scenarios.forEach((scenario, index) => {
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
    const kicker = document.createElement('span');
    kicker.className = 'scenario-kicker';
    kicker.textContent = `Assignment ${index + 1}`;
    const name = document.createElement('span');
    name.className = 'scenario-title';
    name.textContent = scenario.title;
    const tip = document.createElement('span');
    tip.className = 'scenario-tip';
    tip.textContent = scenario.tip;
    // The sources on the record at the start (hidden ones stay a surprise).
    const cast = document.createElement('span');
    cast.className = 'scenario-cast';
    for (const npc of scenario.npcs.filter((n) => !n.hidden && !n.anonymous).slice(0, 5)) {
      const face = document.createElement('span');
      face.className = 'scenario-face';
      face.append(renderPortrait(appearanceFor(npc.id), 'neutral', 'portrait portrait-small'));
      cast.append(face);
    }
    label.append(kicker, name, tip, cast);
    option.append(input, label);
    choices.append(option);
  });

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

  sheet.append(masthead, choices, actions);
  screen.append(sheet);
  return screen;
}
