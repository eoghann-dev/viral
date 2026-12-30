/**
 * Newspaper pieces shared by the Publish Screen and the Results screen: the
 * masthead, and the front-page "photo", an ink caricature of the story's lead
 * source. The paper is fictional.
 */
import type { NPC, PlayerEvidence, Reliability, ScenarioView } from '@viral/engine';
import { appearanceFor } from '../art/cast';
import { renderPortrait } from '../art/portrait';

export const PAPER_NAME = 'The Viral Gazette';

const RANK: Record<Reliability, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };

/** The masthead: paper name, motto, and a dateline for today's edition. */
export function renderMasthead(scenario: ScenarioView): HTMLElement {
  const head = document.createElement('header');
  head.className = 'masthead';
  const ears = document.createElement('div');
  ears.className = 'masthead-ears';
  const left = document.createElement('span');
  left.textContent = 'Verify first. Publish second.';
  const right = document.createElement('span');
  right.textContent = 'Late edition';
  ears.append(left, right);

  const name = document.createElement('p');
  name.className = 'masthead-name';
  name.textContent = PAPER_NAME;

  const dateline = document.createElement('div');
  dateline.className = 'masthead-dateline';
  const date = document.createElement('span');
  date.textContent = todayLine();
  const desk = document.createElement('span');
  desk.textContent = scenario.title;
  const price = document.createElement('span');
  price.textContent = '₱20.00';
  dateline.append(date, desk, price);

  head.append(ears, name, dateline);
  return head;
}

/** Today's date as a dateline: "Wednesday, December 30, 2026". */
export function todayLine(): string {
  return new Date().toLocaleDateString('en-PH', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * The source pictured on the front page: of the NPCs the player heard the
 * published claims from, the most reliable (ties: the first heard). Anonymous
 * sources are never pictured. None when no such source exists.
 */
export function leadSource(
  scenario: ScenarioView,
  evidence: PlayerEvidence,
  claimIds: readonly string[],
): NPC | undefined {
  const heard = claimIds.flatMap((id) => evidence.heardFrom[id] ?? []);
  const npcs = heard.flatMap((id) => scenario.npcs.filter((n) => n.id === id && !n.anonymous));
  return npcs.reduce<NPC | undefined>(
    (best, npc) => (!best || RANK[npc.reliability] > RANK[best.reliability] ? npc : best),
    undefined,
  );
}

/** The front-page photo: the lead source as a caricature, with a caption. */
export function renderPhoto(npc: NPC | undefined, hasClaims: boolean): HTMLElement {
  const figure = document.createElement('figure');
  figure.className = 'np-photo';
  if (!npc) {
    figure.classList.add('np-photo-empty');
    const note = document.createElement('figcaption');
    note.textContent = hasClaims
      ? 'No photo: the sources for this story are not on the record.'
      : 'Photo: your lead source appears here once you add a claim.';
    figure.append(note);
    return figure;
  }
  const frame = document.createElement('div');
  frame.className = 'np-photo-frame';
  frame.append(renderPortrait(appearanceFor(npc.id), 'neutral'));
  const caption = document.createElement('figcaption');
  const [name, ...role] = npc.name.split(',');
  const strong = document.createElement('strong');
  strong.textContent = `${(name ?? npc.name).trim().toUpperCase()}:`;
  caption.append(strong, ` ${role.join(',').trim() || 'source'}`);
  figure.append(frame, caption);
  return figure;
}
