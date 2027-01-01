import { appearanceFor } from '../art/cast';
import { renderPortrait } from '../art/portrait';
import type { HudSummary } from '@viral/engine';
import { progressText } from '../screens/newsroom';
import { renderBadge } from './claims';
import { renderClock } from './clock';
import { renderDeskObject } from './deskObjects';
import { renderStars } from './stars';

export type HudPlace = 'newsroom' | 'interview' | 'desk' | 'board' | 'viewer' | 'publish';

export interface HudActions {
  readonly onNewsroom: () => void;
  readonly onInterview: (npcId: string) => void;
  readonly onDesk: () => void;
  readonly onBoard: () => void;
  readonly onPublish: () => void;
  readonly onPause: () => void;
}

/**
 * Newsroom HUD (F12, F13): deadline, interview budget, each NPC's status, each
 * heard claim's colour state, and Fact-Check Board / Publish controls. Every
 * value comes from the engine's `hudSummary`; the round screen is rendered
 * inside it.
 */
export function renderRoundLayout(
  hud: HudSummary,
  place: HudPlace,
  actions: HudActions,
  content: HTMLElement,
  current?: { readonly npcId?: string },
  /** Shown beside the screen (above it on narrow displays), e.g. the tutorial's editor's note. */
  note?: HTMLElement,
  /** Extra words per source, e.g. a duel's "exclusive" tag (T-019). */
  sourceNotes?: ReadonlyMap<string, string>,
): HTMLElement {
  const layout = document.createElement('div');
  layout.className = 'round';

  const bar = document.createElement('header');
  bar.className = 'hud-bar';
  bar.setAttribute('aria-label', 'Newsroom HUD');

  const clock = renderClock(hud.timeRemaining, false, hud.deadlineSeconds);

  // Questions left as a reporter's notepad (T-037): a page for each, torn off as asked.
  const budget = document.createElement('p');
  budget.className = 'hud-budget';
  budget.append(renderPad(hud.budget, hud.budgetTotal));
  const budgetText = document.createElement('span');
  budgetText.className = 'hud-budget-text';
  budgetText.textContent = `${hud.budget} of ${hud.budgetTotal} questions left`;
  budget.append(budgetText);

  // The round's places as objects on the desk edge (T-038), keys 1 to 3, and
  // Publish as the "Send to print" spike, apart from them.
  const nav = document.createElement('nav');
  nav.className = 'hud-nav';
  nav.setAttribute('aria-label', 'Round');
  nav.append(
    renderDeskObject('key', 'Newsroom', {
      shortcut: '1',
      here: place === 'newsroom',
      onClick: actions.onNewsroom,
    }),
    renderDeskObject('folder', 'Records desk', {
      shortcut: '2',
      here: place === 'desk' || place === 'viewer',
      onClick: actions.onDesk,
    }),
    renderDeskObject('corkboard', 'Fact-check board', {
      shortcut: '3',
      here: place === 'board',
      onClick: actions.onBoard,
    }),
  );
  const publish = renderDeskObject('spike', 'Send to print', {
    here: place === 'publish',
    onClick: actions.onPublish,
  });
  publish.classList.add('hud-publish');
  publish.disabled = !hud.canPublish; // F8
  if (!hud.canPublish) publish.title = 'Hear at least one claim before publishing.';
  nav.append(publish);

  const pause = document.createElement('button');
  pause.type = 'button';
  pause.className = 'hud-pause';
  pause.setAttribute('aria-keyshortcuts', 'Escape');
  const key = document.createElement('kbd');
  key.textContent = 'Esc';
  pause.append('Pause ', key);
  pause.addEventListener('click', actions.onPause);

  bar.append(clock, budget, nav, pause);

  const side = document.createElement('aside');
  side.className = 'hud-side';

  const sourcesHeading = document.createElement('h2');
  sourcesHeading.textContent = 'Sources';
  const sources = document.createElement('ul');
  sources.className = 'hud-sources';
  for (const npc of hud.npcs) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `hud-source hud-${npc.progress.toLowerCase()}`;
    if (place === 'interview' && current?.npcId === npc.npcId) {
      button.setAttribute('aria-current', 'page');
    }
    const avatar = document.createElement('span');
    avatar.className = 'hud-avatar';
    avatar.append(renderPortrait(appearanceFor(npc.npcId), 'neutral', 'portrait portrait-small'));
    const text = document.createElement('span');
    text.className = 'hud-source-text';
    const name = document.createElement('span');
    name.textContent = npc.name;
    const meta = document.createElement('small');
    meta.append(renderStars(npc.reliability), ` · ${progressText(npc, sourceNotes)}`);
    text.append(name, meta);
    button.append(avatar, text);
    button.addEventListener('click', () => actions.onInterview(npc.npcId));
    item.append(button);
    sources.append(item);
  }

  const claimsHeading = document.createElement('h2');
  claimsHeading.textContent = 'Claims';
  const claims = document.createElement('ul');
  claims.className = 'hud-claims';
  for (const claim of hud.claims) {
    const item = document.createElement('li');
    item.className = 'claim';
    item.dataset.claimId = claim.claimId; // where a slammed stamp lands (T-027)
    const text = document.createElement('span');
    text.textContent = claim.text;
    item.append(renderBadge(claim.state, { place: 'hud', claimId: claim.claimId }), text);
    claims.append(item);
  }
  side.append(sourcesHeading, sources, claimsHeading);
  if (hud.claims.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'No claims yet. Interview a source to hear one.';
    side.append(empty);
  } else {
    side.append(claims);
  }

  const main = document.createElement('div');
  main.className = 'round-main';
  main.append(content);

  // The note (the editor's note, or a duel's opponent strip) has its own grid
  // area: beside the screen on wide displays, above it on narrow ones.
  if (note) {
    const noteArea = document.createElement('div');
    noteArea.className = 'round-note';
    noteArea.append(note);
    layout.append(bar, noteArea, main, side);
  } else {
    layout.append(bar, main, side);
  }
  return layout;
}

/** The notepad's pages drawn at most: past this, the stack keeps its height. */
const PAD_PAGES = 12;
/** The budget last drawn, so a page tears off once when a question is asked. */
let padShown: number | undefined;

/** Forget the notepad between rounds, so a new round's pad does not tear. */
export function resetPad(): void {
  padShown = undefined;
}

/**
 * The question budget as a notepad (T-037): one page for each question left,
 * the top one showing how many, and a stub under the spiral for each page torn
 * off. When a question is asked, the top page flies off (not with reduced
 * motion). Decorative: the words beside it say the budget.
 */
function renderPad(left: number, total: number): HTMLElement {
  const pad = document.createElement('span');
  pad.className = left === 0 ? 'pad pad-empty' : 'pad';
  pad.setAttribute('aria-hidden', 'true');
  const stack = document.createElement('span');
  stack.className = 'pad-stack';
  const pages = Math.min(left, PAD_PAGES);
  for (let i = pages - 1; i >= 0; i -= 1) {
    const page = document.createElement('span');
    page.className = 'pad-page';
    page.style.setProperty('--depth', String(i));
    stack.append(page);
  }
  const count = document.createElement('span');
  count.className = 'pad-count';
  count.textContent = String(left);
  stack.append(count);
  pad.append(stack);
  if (total > left) {
    const stubs = document.createElement('span');
    stubs.className = 'pad-stubs';
    pad.append(stubs);
  }
  const rings = document.createElement('span');
  rings.className = 'pad-rings';
  pad.append(rings);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (padShown !== undefined && left < padShown && !still) {
    const torn = document.createElement('span');
    torn.className = 'pad-torn';
    torn.textContent = String(padShown);
    torn.addEventListener('animationend', () => torn.remove());
    pad.append(torn);
  }
  padShown = left;
  return pad;
}
