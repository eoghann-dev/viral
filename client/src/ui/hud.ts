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
  /** Shown above the screen, e.g. the tutorial's editor's note. */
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
  const budget = document.createElement('p');
  budget.className = 'hud-budget';
  budget.textContent = `Questions left: ${hud.budget} of ${hud.budgetTotal}`;

  const nav = document.createElement('nav');
  nav.className = 'hud-nav';
  nav.setAttribute('aria-label', 'Round');
  const link = (text: string, here: boolean, onClick: () => void, className = 'secondary') => {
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
  link('Records desk', place === 'desk', actions.onDesk);
  link('Fact-check board', place === 'board', actions.onBoard);
  const publish = link('Publish', place === 'publish', actions.onPublish, 'primary');
  publish.disabled = !hud.canPublish; // F8
  if (!hud.canPublish) publish.title = 'Hear at least one claim before publishing.';
  const pause = link('Pause (Esc)', false, actions.onPause);
  pause.classList.add('hud-pause');

  bar.append(clock, budget, nav);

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
    const text = document.createElement('span');
    text.textContent = claim.text;
    item.append(renderBadge(claim.state), text);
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
  if (note) main.append(note);
  main.append(content);

  layout.append(bar, main, side);
  return layout;
}
