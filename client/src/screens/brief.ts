import type { ScenarioView } from '@viral/engine';
import { todayLine } from '../ui/newspaper';

/**
 * Scenario Brief (F12), as the editor's assignment memo: the title, the tip
 * that opens the round (as a telegram), and the brief.
 */
export function renderBrief(scenario: ScenarioView, onStart: () => void): HTMLElement {
  const screen = document.createElement('section');
  screen.className = 'screen brief';
  screen.setAttribute('aria-labelledby', 'brief-title');

  const memo = document.createElement('article');
  memo.className = 'memo';

  const label = document.createElement('p');
  label.className = 'eyebrow memo-kind';
  label.textContent = 'Assignment memo';

  const head = document.createElement('dl');
  head.className = 'memo-head';
  for (const [term, value] of [
    ['To', 'Staff reporter'],
    ['From', 'The desk editor'],
    ['Date', todayLine()],
  ] as const) {
    const dt = document.createElement('dt');
    dt.textContent = `${term}:`;
    const dd = document.createElement('dd');
    dd.textContent = value;
    head.append(dt, dd);
  }

  const re = document.createElement('p');
  re.className = 'memo-re';
  re.textContent = 'Re:';
  const title = document.createElement('h1');
  title.id = 'brief-title';
  title.textContent = scenario.title;

  const tip = document.createElement('blockquote');
  tip.className = 'tip telegram';
  const tipLabel = document.createElement('span');
  tipLabel.className = 'telegram-label';
  tipLabel.textContent = 'Telegram';
  const tipText = document.createElement('span');
  tipText.className = 'telegram-text';
  tipText.textContent = scenario.tip;
  tip.append(tipLabel, tipText);

  const brief = document.createElement('p');
  brief.className = 'brief-text';
  brief.textContent = scenario.brief;

  const sign = document.createElement('p');
  sign.className = 'memo-sign';
  sign.textContent = 'Verify first. Publish second. — The Desk';

  const start = document.createElement('button');
  start.type = 'button';
  start.className = 'primary';
  start.textContent = 'Start investigating';
  start.addEventListener('click', onStart);

  memo.append(label, head, re, title, tip, brief, sign, start);
  screen.append(memo);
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
