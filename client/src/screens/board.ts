import {
  canCrossReference,
  claimEvidence,
  claimStateOf,
  type ClaimState,
  type PlayerEvidence,
  type RoundState,
  type ScenarioView,
  type Side,
} from '@viral/engine';
import { renderBadge } from '../ui/claims';

export interface BoardView {
  readonly scenario: ScenarioView;
  readonly round: RoundState;
  readonly evidence: PlayerEvidence;
  /** The outcome of the last cross-reference, shown next to its claim. */
  readonly lastLinked?: { readonly claimId: string; readonly claimState: ClaimState };
  readonly onCrossReference: (claimId: string) => void;
  readonly onResolve: (claimId: string, side: Side) => void;
  readonly onOpenDocument: (documentId: string) => void;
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
      // A neutral source mentions the claim but does not back it (T-022).
      const stance = source.stance === 'neutral' ? "mentions, doesn't confirm" : source.stance;
      item.textContent = `${npc?.name ?? source.sourceId} · ${source.reliability} reliability · ${stance}`;
      if (source.stance === 'neutral') item.classList.add('mention-only');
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
    if (state === 'CONTESTED') card.append(renderResolve(claim.id, evidence, view.onResolve));
    list.append(card);
  }

  const empty = document.createElement('p');
  empty.className = 'muted';
  if (list.childElementCount === 0) empty.textContent = 'No claims yet. Interview a source first.';

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'secondary';
  back.textContent = 'Back to newsroom';
  back.addEventListener('click', view.onBack);

  // Gathered documents open in the Document Viewer (fig08: Fact-Check Board ⇄ Document Viewer).
  const docsHeading = document.createElement('h2');
  docsHeading.textContent = 'Documents gathered';
  const docs = document.createElement('ul');
  docs.className = 'document-list';
  for (const docId of round.documents) {
    const doc = scenario.documents.find((d) => d.id === docId);
    if (!doc) continue;
    const item = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = doc.title;
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'secondary';
    open.textContent = 'Open';
    open.addEventListener('click', () => view.onOpenDocument(doc.id));
    item.append(name, open);
    docs.append(item);
  }
  const noDocs = document.createElement('p');
  noDocs.className = 'muted';
  if (docs.childElementCount === 0) {
    noDocs.textContent = 'No documents yet. Request them at the records desk.';
  }

  screen.append(label, title, note, list, empty, docsHeading, docs, noDocs, back);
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

/**
 * Resolve-contradiction control (F7): the player picks the side they believe.
 * The claim stays Contested; the choice is scored against what really happened.
 */
function renderResolve(
  claimId: string,
  evidence: PlayerEvidence,
  onResolve: (claimId: string, side: Side) => void,
): HTMLElement {
  const chosen = evidence.chosenSides[claimId];
  const group = document.createElement('div');
  group.className = 'resolve';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Resolve the contradiction');

  const question = document.createElement('p');
  question.textContent = 'Your sources disagree. Which side do you believe?';
  group.append(question);

  const options: [Side, string][] = [
    ['TRUE', 'The claim is true'],
    ['FALSE', 'The claim is false'],
  ];
  const buttons = document.createElement('div');
  buttons.className = 'resolve-buttons';
  for (const [side, text] of options) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = text;
    button.setAttribute('aria-pressed', String(chosen === side));
    button.addEventListener('click', () => onResolve(claimId, side));
    buttons.append(button);
  }
  group.append(buttons);

  const note = document.createElement('p');
  note.className = 'muted';
  note.textContent = chosen
    ? `You chose: the claim is ${chosen === 'TRUE' ? 'true' : 'false'}. It stays Contested; your call is checked against what really happened. You can still publish both sides.`
    : 'Choosing does not change the evidence: the claim stays Contested. You can also publish both sides.';
  group.append(note);
  return group;
}
