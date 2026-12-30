import type { FrontPage, Scenario, ScoreBreakdown } from '@viral/engine';
import { renderBadge } from '../ui/claims';

export interface ResultsView {
  readonly scenario: Scenario;
  readonly page: FrontPage;
  readonly breakdown: ScoreBreakdown;
  readonly onPlayAgain: () => void;
}

/** Results screen: the published front page and the scorer's per-claim points and total. */
export function renderResults(view: ResultsView): HTMLElement {
  const { scenario, page, breakdown } = view;

  const screen = document.createElement('section');
  screen.className = 'screen results';
  screen.setAttribute('aria-labelledby', 'results-title');

  const label = document.createElement('p');
  label.className = 'eyebrow';
  label.textContent = 'Results';

  const headline = document.createElement('h1');
  headline.id = 'results-title';
  headline.textContent = breakdown.headline;

  const story = document.createElement('p');
  story.className = 'story';
  story.textContent = page.story.trim() === '' ? '(No story text.)' : page.story;

  const table = document.createElement('table');
  const head = table.createTHead().insertRow();
  for (const text of ['Claim', 'State', 'Points']) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = text;
    head.append(cell);
  }
  const body = table.createTBody();
  for (const claim of breakdown.claims) {
    const row = body.insertRow();
    row.insertCell().textContent =
      scenario.claims.find((c) => c.id === claim.claimId)?.text ?? claim.claimId;
    row.insertCell().append(renderBadge(claim.state));
    const points = row.insertCell();
    points.className = 'points';
    points.textContent = String(claim.points);
  }
  const foot = table.createTFoot().insertRow();
  const totalLabel = document.createElement('th');
  totalLabel.scope = 'row';
  totalLabel.colSpan = 2;
  totalLabel.textContent = 'Total';
  const total = foot.insertCell();
  total.className = 'points';
  total.textContent = String(breakdown.total);
  foot.append(totalLabel, total);

  const again = document.createElement('button');
  again.type = 'button';
  again.className = 'primary';
  again.textContent = 'Play again';
  again.addEventListener('click', view.onPlayAgain);

  screen.append(label, headline, story, table, again);
  return screen;
}
