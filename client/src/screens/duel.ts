/**
 * Duel screens (T-018, T-020): the opponent's progress strip above each round
 * screen, waiting after filing, the head-to-head reveal, and the end of a duel
 * when the opponent leaves.
 */
import {
  gradeOf,
  readerReactions,
  type Decision,
  type Scenario,
  type SecondaryDecision,
} from '@viral/engine';
import { renderReactions } from '../ui/feed';
import type { OpponentStatus, RevealedPage } from '@viral/server/protocol';
import {
  renderGradeStamp,
  renderStamp,
  retractionReason,
  storyParagraphs,
  TRUTH_LABEL,
} from './results';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "2 sources · 3 claims · 1 document": counts only, never content. */
export function statusText(status: OpponentStatus): string {
  return [
    plural(status.sources, 'source', 'sources'),
    plural(status.claims, 'claim', 'claims'),
    plural(status.documents, 'document', 'documents'),
  ].join(' · ');
}

/** The opponent strip above the round screen; updated in place as their progress arrives. */
export function renderOpponentStrip(
  name: string,
  status: OpponentStatus,
  filed = false,
): HTMLElement {
  const strip = el('aside', 'opponent-strip');
  strip.setAttribute('aria-label', 'Opponent');
  strip.append(el('span', 'opponent-label', 'Front Page Duel'));
  const who = el('span', 'opponent-name');
  who.append('Opponent: ', el('strong', undefined, name));
  const progress = el('span', 'opponent-progress', statusText(status));
  progress.setAttribute('aria-live', 'polite');
  strip.append(who, progress);
  if (filed) strip.append(filedTag());
  return strip;
}

function filedTag(): HTMLElement {
  const tag = el('span', 'opponent-filed', 'Filed their front page');
  tag.setAttribute('role', 'status');
  return tag;
}

/** The opponent filed (T-020): tag the strip in place, so a draft being typed is kept. */
export function markOpponentFiled(root: ParentNode): void {
  const strip = root.querySelector<HTMLElement>('.opponent-strip');
  if (strip && !strip.querySelector('.opponent-filed')) strip.append(filedTag());
}

export function updateOpponentStrip(root: ParentNode, status: OpponentStatus): void {
  const progress = root.querySelector<HTMLElement>('.opponent-progress');
  if (progress) progress.textContent = statusText(status);
}

export interface DuelWaitingView {
  /** Why this reporter is done: they filed, or their deadline passed first. */
  readonly reason: 'filed' | 'time-up';
  readonly opponent: string;
  readonly opponentFiled: boolean;
  readonly onLeave: () => void;
}

/** Done before the opponent: wait for the reveal (T-020). */
export function renderDuelWaiting(view: DuelWaitingView): HTMLElement {
  const screen = el('section', 'screen duel-waiting');
  screen.setAttribute('aria-labelledby', 'duel-waiting-title');
  const sheet = el('div', 'newspaper');
  const title = el('h1', 'np-headline', view.reason === 'filed' ? 'Filed!' : 'Deadline!');
  title.id = 'duel-waiting-title';
  const text = el(
    'p',
    undefined,
    view.reason === 'filed'
      ? 'Your front page is with the editor. It is scored on the server and cannot be changed now.'
      : 'Time ran out before you filed, so your paper goes out without a front page from you.',
  );
  const status = el(
    'p',
    'duel-waiting-status',
    view.opponentFiled
      ? `${view.opponent} has filed too. Revealing both front pages…`
      : `Waiting for ${view.opponent} to file or run out of time. Both front pages are revealed together.`,
  );
  status.setAttribute('role', 'status');
  const leave = el('button', 'secondary', 'Leave the duel');
  leave.type = 'button';
  leave.addEventListener('click', view.onLeave);
  sheet.append(title, text, status, leave);
  screen.append(sheet);
  return screen;
}

export interface DuelRevealView {
  /** The full scenario, ground truth included: the duel is over. */
  readonly scenario: Scenario;
  readonly you: RevealedPage;
  readonly opponent: RevealedPage;
  /** Points as [you, opponent]. */
  readonly decisive?: Decision;
  readonly rematch: RematchState;
  readonly onRematch: () => void;
  readonly onLobby: () => void;
}

/**
 * The rematch offer after the reveal: open; asked by you (waiting); asked by
 * the opponent (accept); or gone (the opponent left).
 */
export type RematchState = 'open' | 'asked' | 'invited' | 'gone';

/** The Rematch control: a different story, started once both reporters press it. */
export function renderRematch(
  state: RematchState,
  opponent: string,
  onRematch: () => void,
): HTMLElement {
  const box = el('div', 'duel-rematch');
  const note = el(
    'p',
    'duel-rematch-note',
    state === 'open'
      ? `Rematch: a different story, starting as soon as ${opponent} agrees.`
      : state === 'asked'
        ? `Waiting for ${opponent} to accept the rematch…`
        : state === 'invited'
          ? `${opponent} wants a rematch on a different story.`
          : `${opponent} left, so there is no rematch.`,
  );
  note.setAttribute('role', 'status');
  const button = el('button', 'primary', state === 'invited' ? 'Accept rematch' : 'Rematch');
  button.type = 'button';
  button.disabled = state === 'asked' || state === 'gone';
  button.addEventListener('click', onRematch);
  box.append(button, note);
  return box;
}

export function updateRematch(
  root: ParentNode,
  state: RematchState,
  opponent: string,
  onRematch: () => void,
): void {
  root.querySelector('.duel-rematch')?.replaceWith(renderRematch(state, opponent, onRematch));
}

const SECONDARY_NAME: Record<SecondaryDecision, string> = {
  verificationDepth: 'Verification depth',
  sourceQuality: 'Source quality',
  newsworthiness: 'Newsworthiness',
  speedBonus: 'Speed bonus',
};

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** How one page used one claim, in a few words. */
function usedClaim(side: RevealedPage, claimId: string): string {
  if (!side.breakdown) return 'did not file';
  const claim = side.breakdown.claims.find((c) => c.claimId === claimId);
  if (!claim) return 'left it out';
  const retracted = side.breakdown.retractions.some((r) => r.claimId === claimId);
  const how =
    claim.state === 'CONTESTED'
      ? claim.bothSides
        ? 'published both sides'
        : 'published one side'
      : `published it ${claim.state === 'HEARD_SINGLE_SOURCE' ? 'unverified' : claim.state.toLowerCase()}`;
  return retracted ? `${how}, then had to retract it` : how;
}

/** The decision that made the biggest point difference, in words. */
export function describeDecision(
  decision: Decision,
  scenario: Scenario,
  you: RevealedPage,
  opponent: RevealedPage,
): string {
  const [mine, theirs] = decision.points;
  if (decision.kind === 'secondary') {
    return `${SECONDARY_NAME[decision.score]}: you scored ${mine}, ${opponent.name} scored ${theirs}.`;
  }
  const claim = scenario.claims.find((c) => c.id === decision.claimId);
  const truth = claim ? TRUTH_LABEL[claim.truthStatus].toLowerCase() : '';
  return `“${claim?.text ?? decision.claimId}” (${truth}): you ${usedClaim(you, decision.claimId)} (${signed(mine)}); ${opponent.name} ${usedClaim(opponent, decision.claimId)} (${signed(theirs)}).`;
}

/** The head-to-head reveal (T-020; F15): both front pages, both scores, and what decided it. */
export function renderDuelReveal(view: DuelRevealView): HTMLElement {
  const { scenario, you, opponent } = view;
  const mine = you.breakdown?.total ?? 0;
  const theirs = opponent.breakdown?.total ?? 0;
  const screen = el('section', 'screen duel-reveal');
  screen.setAttribute('aria-labelledby', 'duel-reveal-title');

  const head = el('header', 'newspaper duel-reveal-head');
  head.append(el('p', 'eyebrow', `Front Page Duel · ${scenario.title}`));
  const title = el(
    'h1',
    'np-headline',
    mine === theirs
      ? 'Dead heat'
      : mine > theirs
        ? `You win by ${mine - theirs} point${mine - theirs === 1 ? '' : 's'}`
        : `${opponent.name} wins by ${theirs - mine} point${theirs - mine === 1 ? '' : 's'}`,
  );
  title.id = 'duel-reveal-title';
  head.append(title);
  const decided = el('p', 'duel-decisive');
  decided.append(
    el('strong', undefined, 'What decided it: '),
    view.decisive
      ? describeDecision(view.decisive, scenario, you, opponent)
      : 'nothing: both pages scored the same on every claim and score.',
  );
  head.append(decided);

  const pages = el('div', 'duel-pages');
  pages.append(renderSide(scenario, you, 'You'), renderSide(scenario, opponent, opponent.name));

  // The truth, claim by claim, with how each reporter used it.
  const truth = el('section', 'newspaper duel-truth');
  truth.setAttribute('aria-labelledby', 'duel-truth-title');
  const truthTitle = el('h2', undefined, 'The truth, claim by claim');
  truthTitle.id = 'duel-truth-title';
  const table = el('table', 'duel-truth-table');
  const header = el('tr');
  for (const text of ['Claim', 'Truth', 'You', opponent.name]) {
    const th = el('th', undefined, text);
    th.scope = 'col';
    header.append(th);
  }
  table.createTHead().append(header);
  const body = table.createTBody();
  for (const claim of scenario.claims) {
    const row = body.insertRow();
    const th = el('th', undefined, claim.text);
    th.scope = 'row';
    row.append(th);
    row.insertCell().textContent = TRUTH_LABEL[claim.truthStatus];
    row.insertCell().textContent = usedClaim(you, claim.id);
    row.insertCell().textContent = usedClaim(opponent, claim.id);
  }
  truth.append(truthTitle, table);

  const back = el('button', 'secondary', 'Back to the lobby');
  back.type = 'button';
  back.addEventListener('click', view.onLobby);
  const actions = el('div', 'duel-reveal-actions');
  actions.append(renderRematch(view.rematch, opponent.name, view.onRematch), back);
  screen.append(head, pages, truth, actions);
  return screen;
}

/** One reporter's front page and score card. */
function renderSide(scenario: Scenario, side: RevealedPage, label: string): HTMLElement {
  const column = el('article', 'newspaper duel-page');
  column.setAttribute('aria-label', `${label}: front page`);
  const who = el('p', 'duel-page-who');
  who.append(el('strong', undefined, label === 'You' ? `You (${side.name})` : side.name));
  const total = el('p', 'score-total');
  if (!side.breakdown || !side.page) {
    total.textContent = 'Did not file';
    column.append(
      who,
      total,
      el('p', 'muted', 'The deadline passed before a front page was filed: 0 points.'),
    );
    return column;
  }
  const { page, breakdown } = side;
  total.append(el('strong', undefined, String(breakdown.total)), ' points');
  // The same grade as singleplayer, from the same scored result (T-034).
  total.append(' ', renderGradeStamp(gradeOf(breakdown)));
  const headline = el('h2', 'np-headline duel-page-headline', breakdown.headline);
  const story = el('div', 'np-story');
  for (const paragraph of storyParagraphs(page.story)) story.append(el('p', undefined, paragraph));

  const claims = el('ul', 'np-briefs');
  for (const claim of breakdown.claims) {
    const item = el('li');
    const retracted = breakdown.retractions.some((r) => r.claimId === claim.claimId);
    const text = scenario.claims.find((c) => c.id === claim.claimId)?.text ?? claim.claimId;
    item.append(el('p', undefined, text), renderStamp(claim, retracted));
    claims.append(item);
  }

  const score = el('table', 'score-table duel-score');
  score.append(el('caption', undefined, `${label === 'You' ? 'Your' : `${side.name}'s`} score`));
  const body = score.createTBody();
  const row = (name: string, points: number, note?: string) => {
    const tr = body.insertRow();
    const th = el('th', undefined, name);
    th.scope = 'row';
    tr.append(th);
    tr.insertCell().textContent = note ?? '';
    const cell = tr.insertCell();
    cell.className = 'points';
    cell.textContent = String(points);
    return tr;
  };
  row('Claim points', breakdown.claimPoints);
  for (const retraction of breakdown.retractions) {
    row('Retraction', retraction.points, retractionReason(retraction, scenario)).className =
      'retraction';
  }
  for (const key of [
    'verificationDepth',
    'sourceQuality',
    'newsworthiness',
    'speedBonus',
  ] as const) {
    row(SECONDARY_NAME[key], breakdown.secondary[key]);
  }
  const foot = score.createTFoot().insertRow();
  const totalLabel = el('th', undefined, 'Total');
  totalLabel.scope = 'row';
  totalLabel.colSpan = 2;
  foot.append(totalLabel);
  const totalCell = foot.insertCell();
  totalCell.className = 'points';
  totalCell.textContent = String(breakdown.total);

  // The same readers' reactions as singleplayer, from the same page (T-036).
  const reactions = renderReactions(
    scenario,
    readerReactions(scenario, page, breakdown),
    `reactions-${label === 'You' ? 'you' : 'opponent'}`,
  );
  column.append(who, total, headline, story, claims, reactions, score);
  return column;
}

export interface DuelOverView {
  readonly reason: 'time-up' | 'opponent-left';
  readonly opponent: string;
  readonly you: OpponentStatus;
  readonly them: OpponentStatus;
  readonly onLobby: () => void;
}

/** The end of a duel: the deadline passed, or the opponent left. */
export function renderDuelOver(view: DuelOverView): HTMLElement {
  const screen = el('section', 'screen duel-over');
  screen.setAttribute('aria-labelledby', 'duel-over-title');
  const sheet = el('div', 'newspaper');
  const title = el(
    'h1',
    'np-headline',
    view.reason === 'time-up' ? 'Deadline!' : `${view.opponent} left the duel`,
  );
  title.id = 'duel-over-title';
  const text = el(
    'p',
    undefined,
    view.reason === 'time-up'
      ? 'Time is up. The head-to-head reveal of both front pages arrives in the next update.'
      : 'Your opponent left before the deadline, so the duel is over.',
  );
  const table = el('table', 'duel-tally');
  const caption = el('caption', undefined, 'How far each reporter got');
  const head = el('tr');
  head.append(el('th'), el('th', undefined, 'You'), el('th', undefined, view.opponent));
  table.append(caption, head);
  const row = (label: string, key: keyof OpponentStatus) => {
    const tr = el('tr');
    const th = el('th', undefined, label);
    th.scope = 'row';
    tr.append(
      th,
      el('td', undefined, String(view.you[key])),
      el('td', undefined, String(view.them[key])),
    );
    table.append(tr);
  };
  row('Sources interviewed', 'sources');
  row('Claims heard', 'claims');
  row('Documents requested', 'documents');
  const back = el('button', 'primary', 'Back to the lobby');
  back.type = 'button';
  back.addEventListener('click', view.onLobby);
  sheet.append(title, text, table, back);
  screen.append(sheet);
  return screen;
}
