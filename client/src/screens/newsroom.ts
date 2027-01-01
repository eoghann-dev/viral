import type { HudSummary, NpcStatus, ScenarioView } from '@viral/engine';
import { renderFeed } from '../ui/feed';
import { renderStars } from '../ui/stars';

export interface NewsroomView {
  readonly scenario: ScenarioView;
  readonly hud: HudSummary;
  /** Seconds into the round, for the rumour feed (T-035). */
  readonly elapsed: number;
  readonly onInterview: (npcId: string) => void;
  /** Extra words per source, e.g. a duel's "exclusive" tag (T-019). */
  readonly sourceNotes?: ReadonlyMap<string, string> | undefined;
  readonly onDesk: () => void;
  /**
   * Puts the 3D room into `host` (T-015). It may finish later; if the room
   * cannot be shown (no WebGL), it calls `fallback` to show the list instead.
   */
  readonly mountRoom?: (host: HTMLElement, fallback: () => void) => void;
}

/**
 * Newsroom: the hub of the round (fig08). The 3D room (T-015) when the browser
 * can draw it; otherwise a list of the sources and the records desk. A phone
 * beside the room shows the rumour feed (T-035).
 */
export function renderNewsroom(view: NewsroomView): HTMLElement {
  const screen = document.createElement('section');
  screen.className = 'screen newsroom';
  screen.setAttribute('aria-labelledby', 'newsroom-title');

  const title = document.createElement('h1');
  title.id = 'newsroom-title';
  title.textContent = view.scenario.title;

  const tip = document.createElement('blockquote');
  tip.className = 'tip telegram';
  const tipLabel = document.createElement('span');
  tipLabel.className = 'telegram-label';
  tipLabel.textContent = 'Telegram';
  const tipText = document.createElement('span');
  tipText.className = 'telegram-text';
  tipText.textContent = view.scenario.tip;
  tip.append(tipLabel, tipText);

  const phone = renderFeed(view.scenario, view.elapsed);
  screen.append(title, tip);
  if (!view.mountRoom) {
    screen.append(phone, ...renderNewsroomList(view));
    return screen;
  }
  screen.classList.add('newsroom-3d');
  const row = document.createElement('div');
  row.className = 'room-row';
  const host = document.createElement('div');
  host.className = 'room-host';
  row.append(host, phone);
  const hint = document.createElement('p');
  hint.className = 'muted room-hint';
  hint.textContent =
    'Click a source to interview them, the records desk to request documents, or the corkboard to cross-reference.';
  screen.append(row, hint);
  view.mountRoom(host, () => {
    screen.classList.remove('newsroom-3d');
    row.remove();
    hint.remove();
    screen.append(phone, ...renderNewsroomList(view));
  });
  return screen;
}

/** The list form of the newsroom: source cards and the records desk. */
function renderNewsroomList(view: NewsroomView): HTMLElement[] {
  const sourcesHeading = document.createElement('h2');
  sourcesHeading.textContent = 'Sources';
  const sources = document.createElement('ul');
  sources.className = 'cards';
  for (const npc of view.hud.npcs) {
    const card = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = npc.name;
    const meta = document.createElement('span');
    meta.className = 'muted';
    meta.append(renderStars(npc.reliability), ` · ${progressText(npc, view.sourceNotes)}`);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = 'Interview';
    button.addEventListener('click', () => view.onInterview(npc.npcId));
    card.append(name, meta, button);
    sources.append(card);
  }

  const deskHeading = document.createElement('h2');
  deskHeading.textContent = 'Records desk';
  const desk = document.createElement('div');
  desk.className = 'cards-single';
  const deskText = document.createElement('span');
  deskText.className = 'muted';
  deskText.textContent = 'Request official documents. Each request costs time.';
  const deskButton = document.createElement('button');
  deskButton.type = 'button';
  deskButton.className = 'secondary';
  deskButton.textContent = 'Go to records desk';
  deskButton.addEventListener('click', view.onDesk);
  desk.append(deskText, deskButton);

  return [sourcesHeading, sources, deskHeading, desk];
}

/** Plain-language NPC progress, shared by the newsroom and the HUD. */
export function progressText(npc: NpcStatus, notes?: ReadonlyMap<string, string>): string {
  const note = notes?.get(npc.npcId);
  const progress = progressOnly(npc);
  return note ? `${progress} · ${note}` : progress;
}

function progressOnly(npc: NpcStatus): string {
  switch (npc.progress) {
    case 'NOT_INTERVIEWED':
      return 'not interviewed yet';
    case 'INTERVIEWED':
      return `${npc.questionsAvailable} more question${npc.questionsAvailable === 1 ? '' : 's'}`;
    case 'DONE':
      return 'no questions left';
  }
}
