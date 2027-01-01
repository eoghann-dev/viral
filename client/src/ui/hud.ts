import { appearanceFor } from '../art/cast';
import { renderPortrait } from '../art/portrait';
import type { HudSummary } from '@viral/engine';
import { progressText } from '../screens/newsroom';
import { renderBadge } from './claims';
import { renderClock } from './clock';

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

  const clock = renderClock(hud.timeRemaining);

  // Questions left as a reporter's notebook: one tick per question, struck once asked.
  const budget = document.createElement('p');
  budget.className = 'hud-budget';
  if (hud.budgetTotal <= 12) {
    const ticks = document.createElement('span');
    ticks.className = 'hud-ticks';
    ticks.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < hud.budgetTotal; i += 1) {
      const tick = document.createElement('span');
      tick.className = i < hud.budget ? 'hud-tick' : 'hud-tick hud-tick-used';
      ticks.append(tick);
    }
    budget.append(ticks);
  }
  const budgetText = document.createElement('span');
  budgetText.className = 'hud-budget-text';
  budgetText.textContent = `${hud.budget} of ${hud.budgetTotal} questions left`;
  budget.append(budgetText);

  // The round's places as folder tabs; the open one joins the page below.
  const nav = document.createElement('nav');
  nav.className = 'hud-nav';
  nav.setAttribute('aria-label', 'Round');
  const link = (text: string, here: boolean, onClick: () => void, className = 'hud-tab') => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    if (here) button.setAttribute('aria-current', 'page');
    button.addEventListener('click', onClick);
    nav.append(button);
    return button;
  };
  link('Newsroom', place === 'newsroom', actions.onNewsroom);
  link('Records desk', place === 'desk' || place === 'viewer', actions.onDesk);
  link('Fact-check board', place === 'board', actions.onBoard);
  const publish = link('Publish', place === 'publish', actions.onPublish, 'hud-publish');
  publish.disabled = !hud.canPublish; // F8
  if (!hud.canPublish) publish.title = 'Hear at least one claim before publishing.';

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
    meta.textContent = `${npc.reliability} · ${progressText(npc, sourceNotes)}`;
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
