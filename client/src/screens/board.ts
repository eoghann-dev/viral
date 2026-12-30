import {
  canCrossReference,
  claimEvidence,
  claimStateOf,
  type ClaimState,
  type PlayerEvidence,
  type RoundState,
  type Scenario,
} from '@viral/engine';
import { renderBadge } from '../ui/claims';
import { renderClock } from '../ui/clock';

export interface BoardView {
  readonly scenario: Scenario;
  readonly round: RoundState;
  readonly evidence: PlayerEvidence;
  /** The outcome of the last cross-reference, shown next to its claim. */
  readonly lastLinked?: { readonly claimId: string; readonly claimState: ClaimState };
  readonly onCrossReference: (claimId: string) => void;
  readonly onBack: () => void;
}

/**
 * Fact-Check Board (F12): every heard claim with its sources and documents,
 * and the free cross-reference action (F7) that links the sources.
 */
export function renderBoard(view: BoardView): HTMLElement {
  const { scenario, round, evidence } = view;

  const screen = document.createElement('section');
  screen.className = 'screen board';
  screen.setAttribute('aria-labelledby', 'board-title');

  const label = document.createElement('p');
  label.className = 'eyebrow';
  label.textContent = 'Fact-check board';

  const title = document.createElement('h1');
  title.id = 'board-title';
  title.textContent = 'Check your claims';

  const note = document.createElement('p');
  note.className = 'muted';
  note.textContent =
    'Cross-referencing is free. Two different sources that agree, at least one of them MEDIUM or HIGH reliability, corroborate a claim.';

  const list = document.createElement('ul');
  list.className = 'board-claims';
  for (const claim of scenario.claims) {
    const state = claimStateOf(scenario, evidence, claim.id);
    if (state === 'UNHEARD') continue;
    const gathered = claimEvidence(scenario, evidence, claim.id);

    const card = document.createElement('li');
    card.className = 'board-claim';

    const header = document.createElement('div');
    header.className = 'claim';
    const text = document.createElement('span');
    text.textContent = claim.text;
    header.append(renderBadge(state), text);

    const sources = document.createElement('ul');
    sources.className = 'sources';
    for (const source of gathered.sources) {
      const npc = scenario.npcs.find((n) => n.id === source.sourceId);
      const item = document.createElement('li');
      item.textContent = `${npc?.name ?? source.sourceId} · ${source.reliability} reliability · ${source.stance}`;
      if (source.crossReferenced) {
        const linked = document.createElement('span');
        linked.className = 'linked';
        linked.textContent = 'linked';
        item.append(' ', linked);
      }
      sources.append(item);
    }
    for (const docId of evidence.documents) {
      const doc = scenario.documents.find((d) => d.id === docId);
      const stance = doc?.stanceMap[claim.id];
      if (!doc || !stance || stance === 'neutral') continue;
      const item = document.createElement('li');
      item.textContent = `${doc.title} · document, strength ${doc.strength} · ${stance}`;
      sources.append(item);
    }

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = 'Cross-reference sources';
    button.disabled = !canCrossReference(scenario, round, claim.id);
    button.addEventListener('click', () => view.onCrossReference(claim.id));

    const hint = document.createElement('p');
    hint.className = 'muted';
    hint.setAttribute('aria-live', 'polite');
    if (view.lastLinked?.claimId === claim.id) {
      hint.textContent = linkOutcome(view.lastLinked.claimState);
    } else if (gathered.sources.length < 2) {
      hint.textContent = 'Hear this claim from a second source to cross-reference it.';
    } else if (button.disabled) {
      hint.textContent = 'All sources for this claim are linked.';
    }

    card.append(header, sources, button, hint);
    list.append(card);
  }

  const empty = document.createElement('p');
  empty.className = 'muted';
  if (list.childElementCount === 0) empty.textContent = 'No claims yet. Interview a source first.';

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'secondary';
  back.textContent = 'Back to interview';
  back.addEventListener('click', view.onBack);

  screen.append(label, title, renderClock(round.timeRemaining), note, list, empty, back);
  return screen;
}

function linkOutcome(state: ClaimState): string {
  switch (state) {
    case 'CORROBORATED':
      return 'Sources linked: the claim is corroborated.';
    case 'DOCUMENTED':
      return 'Sources linked. A document already establishes this claim.';
    default:
      return 'Sources linked, but they do not corroborate the claim: at least one must be MEDIUM or HIGH reliability and support it.';
  }
}
