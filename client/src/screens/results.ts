import type { ClaimScore, FrontPage, Retraction, Scenario, ScoreBreakdown } from '@viral/engine';
import { renderBadge } from '../ui/claims';

export interface ResultsView {
  readonly scenario: Scenario;
  readonly page: FrontPage;
  readonly breakdown: ScoreBreakdown;
  readonly onPlayAgain: () => void;
  readonly onMainMenu: () => void;
}

/**
 * Results screen: the published front page, the scorer's per-claim points,
 * each retraction penalty on its own line with the reason, and the total.
 */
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
  for (const text of ['Claim', 'State', 'Notes', 'Points']) {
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
    row.insertCell().textContent = notes(claim);
    const points = row.insertCell();
    points.className = 'points';
    points.textContent = String(claim.points);
  }
  const claimText = (id: string) => scenario.claims.find((c) => c.id === id)?.text ?? id;
  if (breakdown.retractions.length > 0) {
    const penalties = table.createTBody();
    penalties.className = 'retractions';
    for (const retraction of breakdown.retractions) {
      const row = penalties.insertRow();
      const what = document.createElement('th');
      what.scope = 'row';
      what.colSpan = 3;
      const title = document.createElement('strong');
      title.textContent = 'Retraction: ';
      what.append(title, `${retractionReason(retraction)} (${claimText(retraction.claimId)})`);
      row.append(what);
      const points = row.insertCell();
      points.className = 'points';
      points.textContent = String(retraction.points);
    }
  }

  const foot = table.createTFoot().insertRow();
  const totalLabel = document.createElement('th');
  totalLabel.scope = 'row';
  totalLabel.colSpan = 3;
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

  const menu = document.createElement('button');
  menu.type = 'button';
  menu.className = 'secondary';
  menu.textContent = 'Main menu';
  menu.addEventListener('click', view.onMainMenu);

  const actions = document.createElement('div');
  actions.className = 'nav';
  actions.append(again, menu);

  screen.append(label, headline, story, table, actions);
  return screen;
}

const SIDE_LABEL = { TRUE: 'true', FALSE: 'false' } as const;
const TRUTH_LABEL = { TRUE: 'true', FALSE: 'false', CONTESTED: 'still contested' } as const;

/** How a claim was presented and, for a chosen side, how it compares with ground truth. */
function notes(claim: ClaimScore): string {
  const parts: string[] = [];
  if (claim.state === 'CONTESTED') parts.push(claim.bothSides ? 'Both sides' : 'One-sided');
  if (claim.sideCheck) {
    const { chosen, truthStatus, correct } = claim.sideCheck;
    parts.push(
      `You judged it ${SIDE_LABEL[chosen]}; it is ${TRUTH_LABEL[truthStatus]} (${correct ? 'right' : 'wrong'} call)`,
    );
  }
  return parts.join('. ');
}

/** The reason for a retraction, in the words shown to the player. */
function retractionReason(retraction: Retraction): string {
  switch (retraction.code) {
    case 'FALSE_PUBLISHED_AS_TRUE':
      return 'you published a false claim as true';
    case 'WRONG_SIDE':
      return retraction.truthStatus === 'CONTESTED'
        ? `you published one side (${SIDE_LABEL[retraction.presented]}) of a claim that is still contested; publish both sides instead`
        : `you published the wrong side of a contested claim: it is ${TRUTH_LABEL[retraction.truthStatus]}`;
    case 'SINGLE_LOW_SOURCE':
      return 'you published as fact a claim backed only by one low-reliability source';
  }
}
