/**
 * The preview panel beside the form (T-012): what the hypothetical player did,
 * and each claim's state as the engine computes it, in the F13 colours.
 */
import { SIDES, type ClaimState, type Scenario, type Side } from '@viral/engine';
import type { ScenarioDraft } from './draft';
import { previewId, runPreview, type PreviewSelection } from './preview';

/** F13 wording per state, as the game shows it (research/tables/tbl03_claim_state_vocabulary.md). */
const BADGE_LABEL: Record<ClaimState, string> = {
  UNHEARD: 'Unheard',
  HEARD_SINGLE_SOURCE: 'Unverified',
  CORROBORATED: 'Corroborated',
  DOCUMENTED: 'Documented',
  CONTESTED: 'Contested',
};

/** What the engine's rejection codes mean, in the author's words. */
const REJECTION: Record<string, string> = {
  BUDGET_EXHAUSTED: 'Refused: over the interview budget.',
  NOT_REVEALED: 'Refused: still hidden; tick the question that reveals it.',
  NPC_SLOTS_EXHAUSTED: 'Refused: more questions than this NPC allows.',
  ALREADY_ASKED: 'Refused: already asked.',
  NOT_ENOUGH_TIME: 'Refused: not enough time left before the deadline.',
  ALREADY_REQUESTED: 'Refused: already requested.',
  NOT_ENOUGH_SOURCES: 'Refused: needs two different NPCs who told the player this claim.',
  NOTHING_NEW: 'Refused: nothing new to link.',
  NOT_CONTESTED: 'Not recorded: the claim is not contested.',
};

const SIDE_LABEL: Record<Side, string> = { TRUE: 'True', FALSE: 'False' };

export function renderPreview(
  draft: ScenarioDraft,
  scenario: Scenario | undefined,
  selection: PreviewSelection,
  onChange: () => void,
): HTMLElement {
  const panel = document.createElement('section');
  panel.className = 'preview';
  panel.setAttribute('aria-labelledby', 'preview-title');
  const heading = document.createElement('h2');
  heading.id = 'preview-title';
  heading.textContent = 'Claim-state preview';
  const intro = document.createElement('p');
  intro.className = 'intro';
  intro.textContent =
    "Tick what a player has done. The game's rules engine works out each claim's state.";
  panel.append(heading, intro);

  if (!scenario) {
    const note = document.createElement('p');
    note.className = 'empty';
    note.textContent = 'Fix the problems above to preview claim states.';
    panel.append(note);
    return panel;
  }

  const result = runPreview(draft, scenario, selection);

  // States
  const states = document.createElement('ul');
  states.className = 'preview-states';
  states.setAttribute('aria-label', 'Claim states');
  if (result.claims.length === 0) {
    const note = document.createElement('li');
    note.className = 'empty';
    note.textContent = 'No claims yet.';
    states.append(note);
  }
  for (const claim of result.claims) {
    const item = document.createElement('li');
    const badge = document.createElement('span');
    badge.className = `badge badge-${claim.state.toLowerCase()}`;
    badge.textContent = BADGE_LABEL[claim.state];
    const id = document.createElement('span');
    id.className = 'claim-id';
    id.textContent = claim.id;
    id.title = claim.text;
    item.append(badge, id);
    states.append(item);
  }

  const round = result.round;
  const summary = document.createElement('p');
  summary.className = 'round-summary';
  summary.textContent = `Questions left: ${round.interview.budget} of ${scenario.interviewBudget} · Time left: ${clock(round.timeRemaining)}`;

  // Ticks
  const note = (id: string) => {
    const reason = result.rejections.get(id);
    if (reason === undefined) return [];
    const line = document.createElement('p');
    line.className = 'rejection';
    line.textContent = REJECTION[reason] ?? `Refused: ${reason}.`;
    return [line];
  };
  const toggle = (set: Set<string>, key: string, on: boolean) => {
    if (on) set.add(key);
    else set.delete(key);
    onChange();
  };

  const asked = group('Questions asked');
  if (draft.npcs.every((npc) => npc.dialogue.length === 0))
    asked.append(empty('No dialogue choices yet.'));
  for (const npc of draft.npcs) {
    if (npc.dialogue.length === 0) continue;
    const name = document.createElement('p');
    name.className = 'preview-npc';
    name.textContent = npc.name || npc.id;
    asked.append(name);
    for (const choice of npc.dialogue) {
      const id = previewId.ask(choice.key);
      asked.append(
        check(id, choice.angle || '(no angle)', selection.asked.has(choice.key), (on) =>
          toggle(selection.asked, choice.key, on),
        ),
        ...note(id),
      );
    }
  }

  const documents = group('Documents requested');
  if (draft.documents.length === 0) documents.append(empty('No documents yet.'));
  for (const doc of draft.documents) {
    const id = previewId.document(doc.key);
    documents.append(
      check(
        id,
        `${doc.title || doc.id} (strength ${doc.strength})`,
        selection.documents.has(doc.key),
        (on) => toggle(selection.documents, doc.key, on),
      ),
      ...note(id),
    );
  }

  const crossReferenced = group('Claims cross-referenced');
  const sides = group('Side chosen (contested claims)');
  if (draft.claims.length === 0) {
    crossReferenced.append(empty('No claims yet.'));
    sides.append(empty('No claims yet.'));
  }
  draft.claims.forEach((claim, i) => {
    const xref = previewId.crossReference(claim.key);
    crossReferenced.append(
      check(xref, claim.id, selection.crossReferenced.has(claim.key), (on) =>
        toggle(selection.crossReferenced, claim.key, on),
      ),
      ...note(xref),
    );

    const sideId = previewId.side(claim.key);
    const row = document.createElement('div');
    row.className = 'side-row';
    const label = document.createElement('label');
    label.htmlFor = sideId;
    label.textContent = claim.id;
    const select = document.createElement('select');
    select.id = sideId;
    select.dataset['previewId'] = sideId;
    const chosen = selection.sides.get(claim.key);
    select.append(new Option('No side', '', false, chosen === undefined));
    for (const side of SIDES)
      select.append(new Option(SIDE_LABEL[side], side, false, chosen === side));
    select.disabled = chosen === undefined && result.claims[i]?.state !== 'CONTESTED';
    select.addEventListener('change', () => {
      if (select.value === '') selection.sides.delete(claim.key);
      else selection.sides.set(claim.key, select.value as Side);
      onChange();
    });
    row.append(label, select);
    sides.append(row, ...note(sideId));
  });

  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'secondary';
  clear.textContent = 'Clear all ticks';
  clear.dataset['previewId'] = 'clear';
  clear.addEventListener('click', () => {
    selection.asked.clear();
    selection.documents.clear();
    selection.crossReferenced.clear();
    selection.sides.clear();
    onChange();
  });

  panel.append(states, summary, asked, documents, crossReferenced, sides, clear);
  return panel;
}

function group(title: string): HTMLFieldSetElement {
  const fieldset = document.createElement('fieldset');
  fieldset.className = 'preview-group';
  const legend = document.createElement('legend');
  legend.textContent = title;
  fieldset.append(legend);
  return fieldset;
}

function check(
  id: string,
  text: string,
  checked: boolean,
  onToggle: (on: boolean) => void,
): HTMLElement {
  const row = document.createElement('div');
  row.className = 'check';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = id;
  input.dataset['previewId'] = id;
  input.checked = checked;
  input.addEventListener('change', () => onToggle(input.checked));
  const label = document.createElement('label');
  label.htmlFor = id;
  label.textContent = text;
  row.append(input, label);
  return row;
}

function empty(text: string): HTMLElement {
  const line = document.createElement('p');
  line.className = 'empty';
  line.textContent = text;
  return line;
}

function clock(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
