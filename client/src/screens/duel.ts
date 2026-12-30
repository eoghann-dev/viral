/**
 * Duel screens (T-018): the opponent's progress strip above each round
 * screen, the notice in place of Publish (scored on the server in T-020), and
 * the end of the duel (deadline, or the opponent left).
 */
import type { OpponentStatus } from '@viral/server/protocol';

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
export function renderOpponentStrip(name: string, status: OpponentStatus): HTMLElement {
  const strip = el('aside', 'opponent-strip');
  strip.setAttribute('aria-label', 'Opponent');
  strip.append(el('span', 'opponent-label', 'Front Page Duel'));
  const who = el('span', 'opponent-name');
  who.append('Opponent: ', el('strong', undefined, name));
  const progress = el('span', 'opponent-progress', statusText(status));
  progress.setAttribute('aria-live', 'polite');
  strip.append(who, progress);
  return strip;
}

export function updateOpponentStrip(root: ParentNode, status: OpponentStatus): void {
  const progress = root.querySelector<HTMLElement>('.opponent-progress');
  if (progress) progress.textContent = statusText(status);
}

/** Shown for Publish during a duel: filing is scored on the server (T-020). */
export function renderDuelPublishNotice(onBack: () => void): HTMLElement {
  const screen = el('section', 'screen duel-notice');
  screen.setAttribute('aria-labelledby', 'duel-notice-title');
  const sheet = el('div', 'newspaper');
  const title = el('h1', 'np-headline', 'Hold the presses');
  title.id = 'duel-notice-title';
  const text = el(
    'p',
    undefined,
    'In a duel, both front pages are scored on the server and revealed side by side. Filing arrives with the head-to-head reveal in the next update; until then, keep investigating before the deadline.',
  );
  const back = el('button', 'secondary', 'Back to the newsroom');
  back.type = 'button';
  back.addEventListener('click', onBack);
  sheet.append(title, text, back);
  screen.append(sheet);
  return screen;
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
