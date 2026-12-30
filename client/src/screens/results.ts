import type {
  ClaimScore,
  FrontPage,
  Retraction,
  Scenario,
  ScoreBreakdown,
  SecondaryScores,
} from '@viral/engine';
import { SECONDARY_SCORING } from '@viral/engine';
import { renderBadge } from '../ui/claims';

export interface ResultsView {
  readonly scenario: Scenario;
  readonly page: FrontPage;
  readonly breakdown: ScoreBreakdown;
  readonly onPlayAgain: () => void;
  readonly onMainMenu: () => void;
}

const SIDE_LABEL = { TRUE: 'true', FALSE: 'false' } as const;
const TRUTH_LABEL = { TRUE: 'True', FALSE: 'False', CONTESTED: 'Still contested' } as const;

/**
 * Results/Debrief (F10, F12): the published front page; each published claim
 * with its evidence state, ground truth, how it was published, points, and
 * penalty; then the score: claim points, each retraction with its reason, the
 * four secondary scores with how they were earned, and the total.
 */
export function renderResults(view: ResultsView): HTMLElement {
  const { scenario, page, breakdown } = view;
  const claimText = (id: string) => scenario.claims.find((c) => c.id === id)?.text ?? id;

  const screen = document.createElement('section');
  screen.className = 'screen results';
  screen.setAttribute('aria-labelledby', 'results-title');

  const label = document.createElement('p');
  label.className = 'eyebrow';
  label.textContent = 'Results and debrief';

  const headline = document.createElement('h1');
  headline.id = 'results-title';
  headline.textContent = breakdown.headline;

  const story = document.createElement('p');
  story.className = 'story';
  story.textContent = page.story.trim() === '' ? '(No story text.)' : page.story;

  // Claim by claim.
  const claimsHeading = document.createElement('h2');
  claimsHeading.textContent = 'Claim by claim';
  const claims = table([
    'Claim',
    'Your evidence',
    'What really happened',
    'How you published',
    'Points',
    'Penalty',
  ]);
  for (const claim of breakdown.claims) {
    const row = claims.body.insertRow();
    row.insertCell().textContent = claimText(claim.claimId);
    row.insertCell().append(renderBadge(claim.state));
    const truth = scenario.claims.find((c) => c.id === claim.claimId)?.truthStatus;
    row.insertCell().textContent = truth ? TRUTH_LABEL[truth] : '';
    row.insertCell().textContent = presentation(claim);
    numberCell(row, claim.points);
    const retraction = breakdown.retractions.find((r) => r.claimId === claim.claimId);
    const penalty = row.insertCell();
    penalty.className = 'points';
    penalty.textContent = retraction ? String(retraction.points) : '—';
  }

  // The score.
  const scoreHeading = document.createElement('h2');
  scoreHeading.textContent = 'Your score';
  const score = table(['', 'How it was earned', 'Points']);
  scoreRow(
    score.body,
    'Claim points',
    `${breakdown.claims.length} claim${breakdown.claims.length === 1 ? '' : 's'} published`,
    breakdown.claimPoints,
  );
  for (const retraction of breakdown.retractions) {
    const row = scoreRow(
      score.body,
      'Retraction',
      `${retractionReason(retraction, view.scenario)} (${claimText(retraction.claimId)})`,
      retraction.points,
    );
    row.className = 'retraction';
  }
  for (const [name, why, points, max] of secondaryRows(breakdown.secondary)) {
    scoreRow(score.body, name, why, points, max);
  }
  const foot = score.table.createTFoot().insertRow();
  const totalLabel = document.createElement('th');
  totalLabel.scope = 'row';
  totalLabel.colSpan = 2;
  totalLabel.textContent = 'Total';
  foot.append(totalLabel);
  numberCell(foot, breakdown.total);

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

  screen.append(
    label,
    headline,
    story,
    claimsHeading,
    claims.table,
    scoreHeading,
    score.table,
    actions,
  );
  return screen;
}

function table(headings: string[]) {
  const element = document.createElement('table');
  const head = element.createTHead().insertRow();
  for (const text of headings) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = text;
    head.append(cell);
  }
  return { table: element, body: element.createTBody() };
}

function numberCell(row: HTMLTableRowElement, value: number, max?: number): void {
  const cell = row.insertCell();
  cell.className = 'points';
  cell.textContent = max === undefined ? String(value) : `${value} / ${max}`;
}

function scoreRow(
  body: HTMLTableSectionElement,
  name: string,
  why: string,
  points: number,
  max?: number,
): HTMLTableRowElement {
  const row = body.insertRow();
  const head = document.createElement('th');
  head.scope = 'row';
  head.textContent = name;
  row.append(head);
  row.insertCell().textContent = why;
  numberCell(row, points, max);
  return row;
}

/** How a claim was published and, for a chosen side, whether the call was right. */
function presentation(claim: ClaimScore): string {
  const parts: string[] = [];
  if (claim.state === 'CONTESTED') parts.push(claim.bothSides ? 'Both sides' : 'One side');
  else parts.push('As fact');
  if (claim.sideCheck) {
    const { chosen, correct } = claim.sideCheck;
    parts.push(`you judged it ${SIDE_LABEL[chosen]} (${correct ? 'right' : 'wrong'} call)`);
  }
  return parts.join('; ');
}

function secondaryRows(s: SecondaryScores): [string, string, number, number][] {
  const config = SECONDARY_SCORING;
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  const d = s.detail;
  return [
    [
      'Verification depth',
      `You verified ${d.verifiedClaims} of the ${d.heardClaims} claim${d.heardClaims === 1 ? '' : 's'} you heard (corroborated, documented, or contested with a side chosen).`,
      s.verificationDepth,
      config.verificationDepth.max,
    ],
    [
      'Source quality',
      'Based on the most reliable source or document behind each published claim.',
      s.sourceQuality,
      config.sourceQuality.max,
    ],
    [
      'Newsworthiness',
      d.headlineClaims === 0
        ? 'Your headline needs no particular claim.'
        : `Your page backs ${d.headlineClaimsPublished} of the ${d.headlineClaims} claim${d.headlineClaims === 1 ? '' : 's'} your headline needs.`,
      s.newsworthiness,
      config.newsworthiness.max,
    ],
    [
      'Speed bonus',
      s.speedBonusEligible
        ? `Accuracy ${percent(s.accuracy)} beat the ${percent(s.accuracyThreshold)} threshold; you filed with ${Math.round(d.timeRemaining)} s left.`
        : `Withheld: accuracy ${percent(s.accuracy)} (${d.accurateClaims} of ${d.publishedClaims} claims) did not exceed ${percent(s.accuracyThreshold)}.`,
      s.speedBonus,
      config.speedBonus.max,
    ],
  ];
}

/** The reason for a retraction, in the words shown to the player. */
function retractionReason(retraction: Retraction, scenario: Scenario): string {
  switch (retraction.code) {
    case 'FALSE_PUBLISHED_AS_TRUE':
      return 'you published a false claim as true';
    case 'WRONG_SIDE':
      return retraction.truthStatus === 'CONTESTED'
        ? `you published one side (${SIDE_LABEL[retraction.presented]}) of a claim that is still contested; publish both sides instead`
        : `you published the wrong side of a contested claim: it is ${TRUTH_LABEL[retraction.truthStatus].toLowerCase()}`;
    case 'SINGLE_LOW_SOURCE':
      return retraction.mentionedBy
        ? `you published as fact a claim backed only by one low-reliability source; ${retraction.mentionedBy
            .map((id) => scenario.npcs.find((n) => n.id === id)?.name.split(',')[0] ?? id)
            .join(', ')} only mentioned it without confirming, which is not backing`
        : 'you published as fact a claim backed only by one low-reliability source';
  }
}
