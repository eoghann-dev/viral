import type { Scenario } from '@viral/engine';

/** Scenario Brief (F12): the title, the tip that opens the round, and the brief. */
export function renderBrief(scenario: Scenario, onStart: () => void): HTMLElement {
  const screen = document.createElement('section');
  screen.className = 'screen brief';
  screen.setAttribute('aria-labelledby', 'brief-title');

  const label = document.createElement('p');
  label.className = 'eyebrow';
  label.textContent = 'Scenario Brief';

  const title = document.createElement('h1');
  title.id = 'brief-title';
  title.textContent = scenario.title;

  const tip = document.createElement('blockquote');
  tip.className = 'tip';
  tip.textContent = scenario.tip;

  const brief = document.createElement('p');
  brief.className = 'brief-text';
  brief.textContent = scenario.brief;

  const start = document.createElement('button');
  start.type = 'button';
  start.className = 'primary';
  start.textContent = 'Start investigating';
  start.addEventListener('click', onStart);

  screen.append(label, title, tip, brief, start);
  return screen;
}

/** Shown instead of the brief when the scenario fails to load. */
export function renderLoadError(error: unknown): HTMLElement {
  const screen = document.createElement('section');
  screen.className = 'screen load-error';
  screen.setAttribute('role', 'alert');

  const heading = document.createElement('h1');
  heading.textContent = 'This scenario could not be loaded';

  const details = document.createElement('pre');
  details.textContent = error instanceof Error ? error.message : String(error);

  screen.append(heading, details);
  return screen;
}
