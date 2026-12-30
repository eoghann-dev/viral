import {
  canAsk,
  remainingSlots,
  wasAsked,
  type InterviewState,
  type NPC,
  type Scenario,
} from '@viral/engine';
import { appearanceFor, expressionAfter } from '../art/cast';
import { renderPortrait } from '../art/portrait';

export interface InterviewView {
  readonly scenario: Scenario;
  readonly state: InterviewState;
  readonly npc: NPC;
  /** The last question asked of this NPC (its index) and the reply, if any. */
  readonly lastReply?: { readonly choiceIndex: number; readonly reply: string };
  readonly onAsk: (npcId: string, choiceIndex: number) => void;
  readonly onBack: () => void;
}

/**
 * Interview Screen (F12), laid out like a visual novel: the source's portrait
 * and name plate, their reply in a speech box, and the questions to choose
 * from. The portrait's expression follows the last question (pleased when it
 * built trust, put out when it cost trust, uneasy after a risky one). The HUD
 * shows the budget.
 */
export function renderInterview(view: InterviewView): HTMLElement {
  const { scenario, state, npc } = view;
  const lastChoice =
    view.lastReply === undefined ? undefined : npc.dialogue[view.lastReply.choiceIndex];

  const screen = document.createElement('section');
  screen.className = 'screen interview';
  screen.setAttribute('aria-labelledby', 'interview-title');

  // Portrait and name plate.
  const stage = document.createElement('div');
  stage.className = 'interview-stage';
  const card = document.createElement('figure');
  card.className = 'portrait-card';
  card.append(renderPortrait(appearanceFor(npc.id), expressionAfter(lastChoice)));
  const plate = document.createElement('figcaption');
  plate.className = 'name-plate';
  const title = document.createElement('h1');
  title.id = 'interview-title';
  title.textContent = npc.name;
  const meta = document.createElement('p');
  meta.className = 'name-plate-meta';
  meta.textContent = `${npc.reliability} reliability${npc.anonymous ? ' · anonymous' : ''} · ${remainingSlots(npc, state)} of ${npc.interviewSlots} questions left`;
  plate.append(title, meta);
  card.append(plate);

  // Dialogue: the reply, then the questions.
  const talk = document.createElement('div');
  talk.className = 'interview-talk';
  const label = document.createElement('p');
  label.className = 'eyebrow';
  label.textContent = 'Interview';

  const reply = document.createElement('blockquote');
  reply.className = 'reply speech';
  reply.setAttribute('aria-live', 'polite');
  if (view.lastReply) {
    const asked = document.createElement('p');
    asked.className = 'asked';
    asked.textContent = `You: ${lastChoice?.angle ?? ''}`;
    const said = document.createElement('p');
    said.className = 'said';
    said.textContent = view.lastReply.reply;
    reply.append(asked, said);
  } else {
    reply.classList.add('muted');
    reply.textContent = `${npc.name.split(',')[0]} is waiting for your question.`;
  }

  const choicesLabel = document.createElement('p');
  choicesLabel.className = 'choices-label';
  choicesLabel.id = 'choices-label';
  choicesLabel.textContent = 'Ask…';
  const choices = document.createElement('ol');
  choices.className = 'choices';
  choices.setAttribute('aria-labelledby', 'choices-label');
  npc.dialogue.forEach((choice, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = choice.angle;
    button.disabled = !canAsk(scenario, state, npc.id, index);
    if (wasAsked(state, npc.id, index)) button.classList.add('asked');
    button.addEventListener('click', () => view.onAsk(npc.id, index));
    const item = document.createElement('li');
    item.append(button);
    choices.append(item);
  });

  const out = document.createElement('p');
  out.className = 'muted';
  if (state.budget === 0) out.textContent = 'You have used all your interview questions.';
  else if (remainingSlots(npc, state) === 0)
    out.textContent = `${npc.name} has nothing more to say.`;

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'secondary';
  back.textContent = 'Back to newsroom';
  back.addEventListener('click', view.onBack);

  talk.append(label, reply, choicesLabel, choices, out, back);
  stage.append(card, talk);
  screen.append(stage);
  return screen;
}
