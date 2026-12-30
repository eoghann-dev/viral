import type { HudSummary, NpcStatus, Scenario } from '@viral/engine';

export interface NewsroomView {
  readonly scenario: Scenario;
  readonly hud: HudSummary;
  readonly onInterview: (npcId: string) => void;
  readonly onDesk: () => void;
}

/**
 * Newsroom: the hub of the round (fig08). A placeholder list of sources and the
 * records desk until the 3D newsroom is built (T-015).
 */
export function renderNewsroom(view: NewsroomView): HTMLElement {
  const screen = document.createElement('section');
  screen.className = 'screen newsroom';
  screen.setAttribute('aria-labelledby', 'newsroom-title');

  const label = document.createElement('p');
  label.className = 'eyebrow';
  label.textContent = 'Newsroom';

  const title = document.createElement('h1');
  title.id = 'newsroom-title';
  title.textContent = view.scenario.title;

  const tip = document.createElement('blockquote');
  tip.className = 'tip';
  tip.textContent = view.scenario.tip;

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
    meta.textContent = `${npc.reliability} reliability · ${progressText(npc)}`;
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

  screen.append(label, title, tip, sourcesHeading, sources, deskHeading, desk);
  return screen;
}

/** Plain-language NPC progress, shared by the newsroom and the HUD. */
export function progressText(npc: NpcStatus): string {
  switch (npc.progress) {
    case 'NOT_INTERVIEWED':
      return 'not interviewed yet';
    case 'INTERVIEWED':
      return `${npc.questionsAvailable} more question${npc.questionsAvailable === 1 ? '' : 's'}`;
    case 'DONE':
      return 'no questions left';
  }
}
