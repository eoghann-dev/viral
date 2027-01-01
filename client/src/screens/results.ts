import type {
  ClaimScore,
  FrontPage,
  CareerUpdate,
  Grade,
  GradeResult,
  PlayerEvidence,
  Retraction,
  Scenario,
  ScoreBreakdown,
  SecondaryScores,
} from '@viral/engine';
import { BADGES, gradeOf, RANK_TITLES, readerReactions, SECONDARY_SCORING } from '@viral/engine';
import { appearanceFor, type Expression } from '../art/cast';
import { renderPortrait } from '../art/portrait';
import { renderBadge } from '../ui/claims';
import { renderReactions } from '../ui/feed';
import { nextRankText } from '../ui/pressPass';
import { leadSource, renderMasthead, renderPhoto } from '../ui/newspaper';

export interface ResultsView {
  readonly scenario: Scenario;
  /** What the player gathered, for the front-page photo. */
  readonly evidence: PlayerEvidence;
  readonly page: FrontPage;
  readonly breakdown: ScoreBreakdown;
  readonly onPlayAgain: () => void;
  readonly onMainMenu: () => void;
  /** What filing did to the press pass (T-039): singleplayer only. */
  readonly career?: CareerUpdate;
}

const SIDE_LABEL = { TRUE: 'true', FALSE: 'false' } as const;
export const TRUTH_LABEL = { TRUE: 'True', FALSE: 'False', CONTESTED: 'Still contested' } as const;

/**
 * Results/Debrief (F10, F12), as two pages side by side: on the left, the
 * front page as it printed (masthead, headline, the lead source's caricature,
 * the story, each published claim with an editor's stamp, and the editor's
 * grade stamped across it, T-034); on the right, the editor with the grade and
 * the total, and behind "Read the editor's notes" the score: claim points,
 * each retraction with its reason, the four secondary scores with how they
 * were earned, and claim by claim the evidence state, ground truth, how it
 * was published, points, and penalty. The results sequence
 * (ui/resultsSequence.ts) plays over this finished page.
 */
export function renderResults(view: ResultsView): HTMLElement {
  const { scenario, page, breakdown } = view;
  const graded = gradeOf(breakdown);
  const claimText = (id: string) => scenario.claims.find((c) => c.id === id)?.text ?? id;

  const screen = document.createElement('section');
  screen.className = 'screen results';
  screen.setAttribute('aria-labelledby', 'results-title');

  // Left: the front page as printed.
  const sheet = document.createElement('article');
  sheet.className = 'newspaper results-page';
  sheet.setAttribute('aria-label', 'Your front page');
  const headline = document.createElement('h1');
  headline.id = 'results-title';
  headline.className = 'np-headline';
  headline.textContent = breakdown.headline;
  const byline = document.createElement('p');
  byline.className = 'np-byline';
  byline.textContent = 'By You, Staff Reporter';
  const story = document.createElement('div');
  story.className = 'np-story';
  for (const paragraph of storyParagraphs(page.story)) {
    const p = document.createElement('p');
    p.textContent = paragraph;
    story.append(p);
  }
  const lead = document.createElement('div');
  lead.className = 'np-lead';
  lead.append(
    headline,
    byline,
    renderPhoto(leadSource(scenario, view.evidence, page.claimIds), page.claimIds.length > 0),
    story,
  );

  const edition = document.createElement('aside');
  edition.className = 'np-side';
  const editionHeading = document.createElement('h2');
  editionHeading.textContent = 'In this edition';
  const editionList = document.createElement('ul');
  editionList.className = 'np-briefs';
  for (const claim of breakdown.claims) {
    const item = document.createElement('li');
    const text = document.createElement('p');
    text.textContent = claimText(claim.claimId);
    const retraction = breakdown.retractions.find((r) => r.claimId === claim.claimId);
    item.append(text, renderStamp(claim, retraction !== undefined));
    editionList.append(item);
  }
  edition.append(editionHeading, editionList);
  const body = document.createElement('div');
  body.className = 'np-body';
  body.append(lead, edition);
  sheet.append(renderMasthead(scenario), body, renderGradeStamp(graded));

  // Right: the score.
  const card = document.createElement('section');
  card.className = 'score-card';
  card.setAttribute('aria-labelledby', 'score-title');
  const eyebrow = document.createElement('p');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = 'Results and debrief';
  const scoreTitle = document.createElement('h2');
  scoreTitle.id = 'score-title';
  scoreTitle.textContent = "The editor's verdict";
  // The editor, with the grade and the total (which counts up in the sequence).
  const verdict = document.createElement('div');
  verdict.className = 'verdict';
  const editor = document.createElement('figure');
  editor.className = 'verdict-editor';
  editor.append(renderPortrait(appearanceFor('editor'), EDITOR_FACE[graded.grade]));
  const verdictText = document.createElement('div');
  const gradeLine = document.createElement('p');
  gradeLine.className = `verdict-grade grade-${graded.grade.toLowerCase()}`;
  gradeLine.textContent = gradeWords(graded);
  const total = document.createElement('p');
  total.className = 'score-total';
  const totalNumber = document.createElement('strong');
  totalNumber.className = 'score-count';
  totalNumber.setAttribute('aria-hidden', 'true');
  totalNumber.textContent = String(breakdown.total);
  const totalText = document.createElement('span');
  totalText.className = 'visually-hidden';
  totalText.textContent = String(breakdown.total);
  total.append(totalNumber, totalText, ' points');
  verdictText.append(gradeLine, total);
  verdict.append(editor, verdictText);

  const score = table(['', 'How it was earned', 'Points']);
  score.table.classList.add('score-table');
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

  // Claim by claim, as notes the editor pins to each story.
  const claimsHeading = document.createElement('h3');
  claimsHeading.textContent = 'Claim by claim';
  const claims = document.createElement('ul');
  claims.className = 'claim-notes';
  for (const claim of breakdown.claims) {
    const item = document.createElement('li');
    const title = document.createElement('p');
    title.className = 'claim-note-title';
    title.textContent = claimText(claim.claimId);
    const truth = scenario.claims.find((c) => c.id === claim.claimId)?.truthStatus;
    const retraction = breakdown.retractions.find((r) => r.claimId === claim.claimId);
    const facts = document.createElement('dl');
    const fact = (term: string, value: string | Node) => {
      const dt = document.createElement('dt');
      dt.textContent = term;
      const dd = document.createElement('dd');
      dd.append(value);
      facts.append(dt, dd);
    };
    fact('Your evidence', renderBadge(claim.state));
    fact('What really happened', truth ? TRUTH_LABEL[truth] : '');
    fact('How you published', presentation(claim));
    fact('Points', String(claim.points));
    fact('Penalty', retraction ? String(retraction.points) : '—');
    item.append(title, facts);
    claims.append(item);
  }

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

  // The full breakdown, unchanged, behind the editor's notes.
  const notes = document.createElement('div');
  notes.className = 'editor-notes';
  notes.id = 'editor-notes';
  notes.hidden = true;
  notes.append(score.table, claimsHeading, claims);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'secondary notes-toggle';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', notes.id);
  toggle.textContent = "Read the editor's notes";
  toggle.addEventListener('click', () => {
    notes.hidden = !notes.hidden;
    toggle.setAttribute('aria-expanded', String(!notes.hidden));
    toggle.textContent = notes.hidden ? "Read the editor's notes" : "Hide the editor's notes";
  });

  // The readers react to the printed page (T-036), after the grade.
  const reactions = renderReactions(scenario, readerReactions(scenario, page, breakdown));
  const career = view.career ? [renderCareerNote(view.career)] : [];
  card.append(eyebrow, scoreTitle, verdict, ...career, reactions, toggle, notes, actions);
  screen.append(sheet, card);
  return screen;
}

/** The editor's face for each grade. */
const EDITOR_FACE: Readonly<Record<Grade, Expression>> = {
  A: 'happy',
  B: 'happy',
  C: 'neutral',
  D: 'nervous',
  RETRACTED: 'defensive',
};

const GRADE_NOTE: Readonly<Record<Grade, string>> = {
  A: 'Front-page material.',
  B: 'Solid work.',
  C: 'It needed more checking.',
  D: 'Not ready to print.',
  RETRACTED: 'The paper had to print a correction.',
};

/** The grade in words: the letter, how much of this page's best it earned, the editor's note. */
export function gradeWords(graded: GradeResult): string {
  const share = `${Math.round(graded.share * 100)}% of the best this page could score`;
  return graded.grade === 'RETRACTED'
    ? `Retracted. ${GRADE_NOTE.RETRACTED}`
    : `Grade ${graded.grade}: ${share}. ${GRADE_NOTE[graded.grade]}`;
}

/** The editor's grade, stamped across a front page (T-034). */
export function renderGradeStamp(graded: GradeResult): HTMLElement {
  const stamp = document.createElement('span');
  stamp.className = `grade-stamp grade-${graded.grade.toLowerCase()}`;
  const label = document.createElement('span');
  label.className = 'grade-stamp-label';
  label.textContent = graded.grade === 'RETRACTED' ? "Editor's verdict" : "Editor's grade";
  const letter = document.createElement('span');
  letter.className = 'grade-stamp-letter';
  letter.textContent = graded.grade === 'RETRACTED' ? 'Retracted' : graded.grade;
  stamp.append(label, ' ', letter);
  return stamp;
}

/** The story as paragraphs (blank lines split them); a placeholder when empty. */
export function storyParagraphs(story: string): string[] {
  const paragraphs = story
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p !== '');
  return paragraphs.length > 0 ? paragraphs : ['(No story text.)'];
}

/** The editor's stamp on a published claim: what it printed as, or Retracted. */
export function renderStamp(claim: ClaimScore, retracted: boolean): HTMLElement {
  const stamp = document.createElement('span');
  const [text, kind] = retracted
    ? ['Retracted', 'bad']
    : claim.state === 'DOCUMENTED'
      ? ['Documented', 'good']
      : claim.state === 'CORROBORATED'
        ? ['Corroborated', 'good']
        : claim.state === 'CONTESTED'
          ? [claim.bothSides ? 'Both sides' : 'One-sided', 'warn']
          : ['Unverified', 'warn'];
  stamp.className = `stamp stamp-${kind}`;
  stamp.textContent = text;
  return stamp;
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
export function retractionReason(retraction: Retraction, scenario: Scenario): string {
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

/**
 * What the page did for the press pass (T-039), after the grade: a promotion
 * and any new badges are announced; otherwise the stories filed and what the
 * next rank needs. A second tutorial page says it does not count again.
 */
export function renderCareerNote(update: CareerUpdate): HTMLElement {
  const note = document.createElement('section');
  note.className = 'career-note';
  note.setAttribute('aria-labelledby', 'career-note-title');
  const title = document.createElement('h3');
  title.id = 'career-note-title';
  title.textContent = 'Press pass';
  note.append(title);
  const line = (text: string, className?: string) => {
    const p = document.createElement('p');
    if (className) p.className = className;
    p.textContent = text;
    note.append(p);
    return p;
  };
  if (!update.counted) {
    line('The tutorial already counts on your press pass, so this page does not change it.');
    return note;
  }
  const promoted = update.rankAfter !== update.rankBefore;
  if (promoted) {
    const stamp = line(`Promoted: ${RANK_TITLES[update.rankAfter]}`, 'career-promoted stamp');
    stamp.setAttribute('data-rank', update.rankAfter);
  }
  if (update.newBadges.length > 0) {
    const list = document.createElement('ul');
    list.className = 'career-badges';
    for (const id of update.newBadges) {
      const item = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = `New badge: ${BADGES[id].title}.`;
      item.append(name, ` ${BADGES[id].rule}`);
      list.append(item);
    }
    note.append(list);
  }
  const stories = update.career.stories;
  line(
    `${stories} ${stories === 1 ? 'story' : 'stories'} filed. ${nextRankText(update.career)}`,
    'career-progress',
  );
  if (!promoted && update.newBadges.length === 0) note.classList.add('career-quiet');
  return note;
}
