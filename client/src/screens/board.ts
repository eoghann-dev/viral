import {
  canCrossReference,
  claimEvidence,
  claimStateOf,
  type ClaimState,
  type PlayerEvidence,
  type RoundState,
  type ScenarioView,
  type Side,
  type SourceEvidence,
} from '@viral/engine';
import { appearanceFor } from '../art/cast';
import { renderPortrait } from '../art/portrait';
import { renderBadge } from '../ui/claims';
import { renderStars } from '../ui/stars';

/** Two testimonies on one claim that the player tied with a string. */
export type StringPair = readonly [string, string];

export interface BoardView {
  readonly scenario: ScenarioView;
  readonly round: RoundState;
  readonly evidence: PlayerEvidence;
  /** The outcome of the last cross-reference, shown on its claim, with the pair tied. */
  readonly lastLinked?: {
    readonly claimId: string;
    readonly claimState: ClaimState;
    readonly pair?: StringPair;
    /** Sources linked before this string, to name the ones that came along. */
    readonly linkedBefore?: readonly string[];
  };
  /** Ties two testimonies on a claim: the engine cross-references the claim (F7). */
  readonly onCrossReference: (claimId: string, pair: StringPair) => void;
  readonly onResolve: (claimId: string, side: Side) => void;
  readonly onOpenDocument: (documentId: string) => void;
  readonly onBack: () => void;
}

const SVG = 'http://www.w3.org/2000/svg';

/** How far the pointer must travel before a press on a pin becomes a drag. */
const DRAG_THRESHOLD = 6;

/**
 * Fact-Check Board (F12) as a red-string corkboard (T-033): each heard claim
 * is an index card, with polaroids of the people who said it and clipped
 * papers for the documents that take a stance. Tying a string from one
 * testimony to another on the same claim is the free cross-reference (F7):
 * drag from a photo's pin to another photo, or select one photo and then the
 * other (keyboard and touch). The engine decides; the card's stamp shows the
 * result (T-027), or one line says why the string did not count. Strings stay
 * drawn between the linked testimonies.
 */
export function renderBoard(view: BoardView): HTMLElement {
  const { scenario, round, evidence } = view;

  const screen = document.createElement('section');
  screen.className = 'screen board';
  screen.setAttribute('aria-labelledby', 'board-title');

  const head = document.createElement('div');
  head.className = 'board-head';
  const title = document.createElement('h1');
  title.id = 'board-title';
  title.textContent = 'Check your claims';
  head.append(title, renderHelp());

  /** The testimony selected on the keyboard and touch path, if any. */
  let selected: { readonly claimId: string; readonly sourceId: string } | undefined;
  const results = new Map<string, HTMLElement>();
  const say = (claimId: string, text: string) => {
    const line = results.get(claimId);
    if (line) line.textContent = text;
  };
  const clearSelection = () => {
    selected = undefined;
    for (const photo of screen.querySelectorAll<HTMLButtonElement>('.polaroid')) {
      photo.setAttribute('aria-pressed', 'false');
    }
  };

  /** Tries a string from a testimony to a photo or paper; only a valid pair reaches the engine. */
  const tie = (claimId: string, from: string, to: Target) => {
    clearSelection();
    if (to.kind === 'document') {
      return say(
        to.claimId,
        'A document backs a claim on its own: strings join what two people told you.',
      );
    }
    if (to.claimId !== claimId) {
      return say(to.claimId, 'Strings only join testimony on the same claim.');
    }
    if (to.sourceId === from) {
      return say(claimId, "That's the same source: a claim needs two different people.");
    }
    const linked = evidence.crossReferenced[claimId] ?? [];
    if (linked.includes(from) && linked.includes(to.sourceId)) {
      return say(claimId, 'These two are already tied.');
    }
    if (!canCrossReference(scenario, round, claimId)) {
      return say(claimId, 'Every source on this claim is already tied.');
    }
    view.onCrossReference(claimId, [from, to.sourceId]);
  };

  const list = document.createElement('ul');
  list.className = 'board-claims';
  for (const claim of scenario.claims) {
    const state = claimStateOf(scenario, evidence, claim.id);
    if (state === 'UNHEARD') continue;
    const gathered = claimEvidence(scenario, evidence, claim.id);
    const name = (id: string) => shortName(scenario, id);

    const card = document.createElement('li');
    card.className = 'board-claim';

    const header = document.createElement('div');
    header.className = 'claim';
    const text = document.createElement('span');
    text.textContent = claim.text;
    header.append(renderBadge(state, { place: 'board', claimId: claim.id }), text);

    const saidBy = document.createElement('p');
    saidBy.className = 'said-by';
    saidBy.textContent = `Said by: ${gathered.sources.map((s) => name(s.sourceId)).join(', ')}`;

    // The pinned evidence: polaroids, clipped papers, and the strings between them.
    const pinned = document.createElement('div');
    pinned.className = 'pinned';
    const strings = document.createElementNS(SVG, 'svg');
    strings.setAttribute('class', 'strings');
    strings.setAttribute('aria-hidden', 'true');
    const items = document.createElement('ul');
    items.className = 'pinned-items';
    items.setAttribute('aria-label', `Evidence on: ${claim.text}`);

    for (const source of gathered.sources) {
      const photo = renderPolaroid(scenario, source, claim.id);
      photo.addEventListener('click', () => {
        if (photo.dataset['dragged'] === 'true') {
          delete photo.dataset['dragged'];
          return;
        }
        if (!selected) {
          clearSelection();
          selected = { claimId: claim.id, sourceId: source.sourceId };
          photo.setAttribute('aria-pressed', 'true');
          return say(
            claim.id,
            `${name(source.sourceId)} selected. Now choose another person on this claim to tie a string to.`,
          );
        }
        if (selected.claimId === claim.id && selected.sourceId === source.sourceId) {
          clearSelection();
          return say(claim.id, '');
        }
        tie(selected.claimId, selected.sourceId, {
          kind: 'source',
          claimId: claim.id,
          sourceId: source.sourceId,
        });
      });
      enableDrag(photo, strings, pinned, (target) => tie(claim.id, source.sourceId, target));
      const item = document.createElement('li');
      item.append(photo);
      items.append(item);
    }
    for (const docId of evidence.documents) {
      const doc = scenario.documents.find((d) => d.id === docId);
      const stance = doc?.stanceMap[claim.id];
      if (!doc || !stance || stance === 'neutral') continue;
      const paper = document.createElement('button');
      paper.type = 'button';
      paper.className = 'clip';
      paper.dataset['claimId'] = claim.id;
      paper.dataset['documentId'] = doc.id;
      const docTitle = document.createElement('span');
      docTitle.className = 'clip-title';
      docTitle.textContent = doc.title;
      const meta = document.createElement('span');
      meta.className = 'clip-meta';
      meta.textContent = `Document · strength ${doc.strength} · ${stanceWord(stance)}`;
      paper.append(docTitle, meta);
      paper.addEventListener('click', () => {
        if (selected) {
          tie(selected.claimId, selected.sourceId, { kind: 'document', claimId: claim.id });
        } else view.onOpenDocument(doc.id);
      });
      const item = document.createElement('li');
      item.append(paper);
      items.append(item);
    }
    pinned.append(items, strings);
    drawStringsWhenLaidOut(pinned, strings, gathered.sources);

    const result = document.createElement('p');
    result.className = 'board-result';
    result.setAttribute('aria-live', 'polite');
    results.set(claim.id, result);
    const last = view.lastLinked;
    if (last?.claimId === claim.id) {
      result.textContent = stringOutcome(scenario, last, gathered.sources, evidence, claim.id);
    } else if (gathered.sources.length < 2) {
      result.textContent = 'Hear this claim from a second person to tie a string.';
    }

    card.append(header, saidBy, pinned, result);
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
    const docName = document.createElement('span');
    docName.textContent = doc.title;
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'secondary';
    open.textContent = 'Open';
    open.addEventListener('click', () => view.onOpenDocument(doc.id));
    item.append(docName, open);
    docs.append(item);
  }
  const noDocs = document.createElement('p');
  noDocs.className = 'muted';
  if (docs.childElementCount === 0) {
    noDocs.textContent = 'No documents yet. Request them at the records desk.';
  }

  screen.append(head, list, empty, docsHeading, docs, noDocs, back);
  return screen;
}

/** Where a string was dropped: a person's photo or a document's paper, on some claim. */
type Target =
  | { readonly kind: 'source'; readonly claimId: string; readonly sourceId: string }
  | { readonly kind: 'document'; readonly claimId: string };

function targetOf(element: Element | null): Target | undefined {
  const photo = element?.closest<HTMLElement>('.polaroid');
  if (photo?.dataset['claimId'] && photo.dataset['sourceId']) {
    return {
      kind: 'source',
      claimId: photo.dataset['claimId'],
      sourceId: photo.dataset['sourceId'],
    };
  }
  const paper = element?.closest<HTMLElement>('.clip');
  if (paper?.dataset['claimId']) return { kind: 'document', claimId: paper.dataset['claimId'] };
  return undefined;
}

/** A polaroid of the source's caricature, with a pin to drag a string from. */
function renderPolaroid(
  scenario: ScenarioView,
  source: SourceEvidence,
  claimId: string,
): HTMLButtonElement {
  const npc = scenario.npcs.find((n) => n.id === source.sourceId);
  const photo = document.createElement('button');
  photo.type = 'button';
  photo.className = 'polaroid';
  if (source.stance === 'neutral') photo.classList.add('mention-only');
  if (source.crossReferenced) photo.classList.add('tied');
  photo.dataset['claimId'] = claimId;
  photo.dataset['sourceId'] = source.sourceId;
  photo.setAttribute('aria-pressed', 'false');
  const pin = document.createElement('span');
  pin.className = 'pin';
  pin.setAttribute('aria-hidden', 'true');
  const picture = document.createElement('span');
  picture.className = 'polaroid-picture';
  picture.append(
    renderPortrait(appearanceFor(source.sourceId), 'neutral', 'portrait portrait-small'),
  );
  const caption = document.createElement('span');
  caption.className = 'polaroid-name';
  caption.textContent = npc?.name.split(',')[0] ?? source.sourceId;
  const meta = document.createElement('span');
  meta.className = 'polaroid-meta';
  meta.append(renderStars(source.reliability), ` · ${stanceWord(source.stance)}`);
  photo.append(pin, picture, caption, meta);
  if (source.crossReferenced) {
    const tied = document.createElement('span');
    tied.className = 'visually-hidden';
    tied.textContent = ' (tied)';
    photo.append(tied);
  }
  return photo;
}

function stanceWord(stance: string): string {
  if (stance === 'neutral') return "mentions, doesn't confirm";
  if (stance === 'contradict') return 'says it is not so';
  return 'supports';
}

/**
 * Drag a string from the photo's pin (pointer: mouse, pen, or touch). Only the
 * pin starts a drag, so a finger elsewhere still scrolls the page; a press
 * that does not travel is a plain click (the select path).
 */
function enableDrag(
  photo: HTMLButtonElement,
  strings: SVGSVGElement,
  pinned: HTMLElement,
  onDrop: (target: Target) => void,
): void {
  const pin = photo.querySelector<HTMLElement>('.pin');
  if (!pin) return;
  pin.addEventListener('pointerdown', (down) => {
    if (down.button !== 0) return;
    down.preventDefault();
    pin.setPointerCapture(down.pointerId);
    const start = centreOf(pin, pinned);
    let live: SVGPathElement | undefined;
    const move = (event: PointerEvent) => {
      const box = pinned.getBoundingClientRect();
      const end = { x: event.clientX - box.left, y: event.clientY - box.top };
      if (!live) {
        if (Math.hypot(end.x - start.x, end.y - start.y) < DRAG_THRESHOLD) return;
        live = document.createElementNS(SVG, 'path');
        live.setAttribute('class', 'string string-live');
        strings.append(live);
        pinned.classList.add('tying');
      }
      live.setAttribute('d', sag(start, end));
    };
    const up = (event: PointerEvent) => {
      pin.removeEventListener('pointermove', move);
      pin.removeEventListener('pointerup', up);
      pin.removeEventListener('pointercancel', up);
      pinned.classList.remove('tying');
      if (!live) return;
      live.remove();
      // The click that follows this press is the end of a drag, not a selection.
      photo.dataset['dragged'] = 'true';
      setTimeout(() => delete photo.dataset['dragged'], 0);
      if (event.type === 'pointercancel') return;
      const target = targetOf(document.elementFromPoint(event.clientX, event.clientY));
      if (target) onDrop(target);
    };
    pin.addEventListener('pointermove', move);
    pin.addEventListener('pointerup', up);
    pin.addEventListener('pointercancel', up);
  });
}

interface Point {
  readonly x: number;
  readonly y: number;
}

function centreOf(element: Element, within: Element): Point {
  const box = element.getBoundingClientRect();
  const origin = within.getBoundingClientRect();
  return { x: box.left + box.width / 2 - origin.left, y: box.top + box.height / 2 - origin.top };
}

/** A string between two points, sagging a little under its own weight. */
function sag(a: Point, b: Point): string {
  const droop = Math.min(40, 10 + Math.hypot(b.x - a.x, b.y - a.y) / 6);
  return `M${a.x} ${a.y} Q${(a.x + b.x) / 2} ${Math.max(a.y, b.y) + droop} ${b.x} ${b.y}`;
}

/**
 * Draws a string between each pair of neighbouring tied photos, once the card
 * is laid out, and again whenever it changes size (a wrap, a wider window).
 */
function drawStringsWhenLaidOut(
  pinned: HTMLElement,
  strings: SVGSVGElement,
  sources: readonly SourceEvidence[],
): void {
  const tied = sources.filter((s) => s.crossReferenced).map((s) => s.sourceId);
  if (tied.length < 2) return;
  const draw = () => {
    strings.querySelectorAll('.string-tied').forEach((path) => path.remove());
    const pins = tied.flatMap((id) => {
      const pin = pinned.querySelector(`.polaroid[data-source-id="${CSS.escape(id)}"] .pin`);
      return pin ? [centreOf(pin, pinned)] : [];
    });
    for (let i = 1; i < pins.length; i += 1) {
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('class', 'string string-tied');
      path.setAttribute('d', sag(pins[i - 1]!, pins[i]!));
      strings.append(path);
    }
  };
  // A card that leaves the page reports a size of zero: stop watching it then.
  const observer = new ResizeObserver(() => (pinned.isConnected ? draw() : observer.disconnect()));
  observer.observe(pinned);
}

/** The one line after a string: the result, or why it did not count. */
function stringOutcome(
  scenario: ScenarioView,
  last: NonNullable<BoardView['lastLinked']>,
  sources: readonly SourceEvidence[],
  evidence: PlayerEvidence,
  claimId: string,
): string {
  const name = (id: string) => shortName(scenario, id);
  const pair = last.pair ? sources.filter((s) => last.pair!.includes(s.sourceId)) : [];
  const linked = evidence.crossReferenced[claimId] ?? [];
  const before = new Set([...(last.linkedBefore ?? []), ...(last.pair ?? [])]);
  const along = linked.filter((id) => !before.has(id)).map(name);
  const alongNote =
    along.length === 0
      ? ''
      : ` ${along.join(' and ')} ${along.length === 1 ? 'is' : 'are'} tied in too: a cross-reference checks everyone on the claim.`;
  let outcome: string;
  switch (last.claimState) {
    case 'CORROBORATED':
      outcome = 'Tied: two different sources agree, one of them MEDIUM or HIGH. Corroborated.';
      break;
    case 'DOCUMENTED':
      outcome = 'Tied. A document already establishes this claim.';
      break;
    case 'CONTESTED':
      outcome = 'Tied, but your sources disagree: the claim stays Contested.';
      break;
    default: {
      const neutral = pair.find((s) => s.stance === 'neutral');
      if (neutral) {
        outcome = `Didn't count: ${name(neutral.sourceId)} mentions it but doesn't confirm it.`;
      } else if (pair.length === 2 && pair.every((s) => s.stance === 'contradict')) {
        outcome = "Didn't count: both say it is not so, and strings only corroborate a claim.";
      } else if (pair.length === 2 && pair.every((s) => s.reliability === 'LOW')) {
        outcome = "Didn't count: LOW plus LOW. Find a MEDIUM or HIGH source who agrees.";
      } else {
        outcome =
          "Didn't count: two sources must back the claim, one of them MEDIUM or HIGH reliability.";
      }
    }
  }
  return outcome + alongNote;
}

function shortName(scenario: ScenarioView, id: string): string {
  return scenario.npcs.find((n) => n.id === id)?.name.split(',')[0] ?? id;
}

/** The rules, folded into a "?" note (T-033); the tutorial teaches them first. */
function renderHelp(): HTMLElement {
  const help = document.createElement('details');
  help.className = 'board-help';
  const summary = document.createElement('summary');
  summary.setAttribute('aria-label', 'How the board works');
  summary.textContent = '?';
  const text = document.createElement('div');
  text.className = 'board-help-text';
  for (const line of [
    'Tie a red string between two people who told you the same claim: drag from one photo\u2019s pin to another photo, or select one photo and then the other.',
    'Cross-referencing is free. Two different sources that agree, at least one of them MEDIUM or HIGH reliability, corroborate a claim. LOW plus LOW does not, and a source who only mentions a claim cannot back it.',
    'A document of strength 3 establishes a claim on its own. Tap a clipped paper to read it.',
  ]) {
    const p = document.createElement('p');
    p.textContent = line;
    text.append(p);
  }
  help.append(summary, text);
  return help;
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
