import {
  canAsk,
  isChoiceAvailable,
  remainingSlots,
  wasAsked,
  type InterviewState,
  type NPC,
  type ScenarioView,
} from '@viral/engine';
import { appearanceFor, expressionAfter } from '../art/cast';
import { renderPortrait } from '../art/portrait';
import type { TextSpeed } from '../ui/textSpeed';
import { typeOut } from '../ui/typewriter';

export interface InterviewView {
  readonly scenario: ScenarioView;
  readonly state: InterviewState;
  readonly npc: NPC;
  /** The last question asked of this NPC (its index) and the reply, if any. */
  readonly lastReply?: { readonly choiceIndex: number; readonly reply: string };
  /** Set when the reply is new: it types out at this speed (T-028). */
  readonly typeReply?: TextSpeed;
  /** What the last question revealed (T-021), as sentences for the player. */
  readonly unlocked?: readonly string[];
  /** Indexes of this NPC's revealed questions not asked yet, marked "New". */
  readonly newChoices?: readonly number[];
  /**
   * In a duel, if this source is exclusive (T-019): still open, secured by
   * this player, or taken by the opponent (named), which closes the questions.
   */
  readonly exclusive?:
    { readonly state: 'open' | 'yours' } | { readonly state: 'taken'; readonly opponent: string };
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
  const exclusive = view.exclusive;
  if (exclusive) {
    const stamp = document.createElement('p');
    stamp.className = `exclusive-stamp exclusive-${exclusive.state}`;
    stamp.textContent =
      exclusive.state === 'open'
        ? 'Exclusive'
        : exclusive.state === 'yours'
          ? 'Exclusive: yours'
          : 'Taken';
    plate.append(stamp);
  }
  const taken = exclusive?.state === 'taken';
  card.append(plate);

  // Dialogue: the reply, then the questions.
  const talk = document.createElement('div');
  talk.className = 'interview-talk';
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
    if (view.typeReply) {
      // Screen readers get the whole reply at once; the typing is for the eyes.
      said.replaceChildren();
      const full = document.createElement('span');
      full.className = 'visually-hidden';
      full.textContent = view.lastReply.reply;
      const typing = document.createElement('span');
      typing.setAttribute('aria-hidden', 'true');
      said.append(full, typing);
      talk.classList.add('typing');
      typeOut(typing, view.lastReply.reply, view.typeReply, () => {
        talk.classList.remove('typing');
        // Keyboard players land on the first question they can still ask.
        const active = document.activeElement;
        if (talk.isConnected && (!active || active === document.body)) {
          talk.querySelector<HTMLButtonElement>('.choices button:not(:disabled)')?.focus({
            preventScroll: true,
          });
        }
      });
    }
    reply.append(asked, said);
  } else {
    reply.classList.add('muted');
    reply.textContent = `${npc.name.split(',')[0]} is waiting for your question.`;
  }

  const unlocked = document.createElement('div');
  unlocked.className = 'unlocks';
  unlocked.setAttribute('role', 'status');
  if (view.unlocked && view.unlocked.length > 0) {
    const heading = document.createElement('p');
    heading.className = 'unlocks-title';
    heading.textContent = 'New lead';
    const items = document.createElement('ul');
    for (const text of view.unlocked) {
      const item = document.createElement('li');
      item.textContent = text;
      items.append(item);
    }
    unlocked.append(heading, items);
  } else {
    unlocked.hidden = true;
  }

  const choicesLabel = document.createElement('p');
  choicesLabel.className = 'choices-label';
  choicesLabel.id = 'choices-label';
  choicesLabel.textContent = 'Ask…';
  const choices = document.createElement('ol');
  choices.className = 'choices';
  choices.setAttribute('aria-labelledby', 'choices-label');
  npc.dialogue.forEach((choice, index) => {
    // Hidden questions are not offered until another answer reveals them (T-021).
    if (!isChoiceAvailable(scenario, state, npc.id, index)) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = choice.angle;
    if (view.newChoices?.includes(index) && !wasAsked(state, npc.id, index)) {
      const tag = document.createElement('span');
      tag.className = 'new-tag';
      tag.textContent = 'New';
      button.append(' ', tag);
    }
    button.disabled = taken || !canAsk(scenario, state, npc.id, index);
    if (wasAsked(state, npc.id, index)) {
      // The pencil tick is drawn in CSS; screen readers get the word.
      button.classList.add('asked');
      const done = document.createElement('span');
      done.className = 'visually-hidden';
      done.textContent = ' (asked)';
      button.append(done);
    }
    button.addEventListener('click', () => view.onAsk(npc.id, index));
    const item = document.createElement('li');
    item.append(button);
    choices.append(item);
  });

  const out = document.createElement('p');
  out.className = 'muted';
  if (exclusive?.state === 'taken') {
    out.className = 'exclusive-notice';
    out.setAttribute('role', 'status');
    out.textContent = `${exclusive.opponent} got to ${npc.name} first: this source is exclusive to them now. None of your questions were spent.`;
  } else if (exclusive?.state === 'open' && remainingSlots(npc, state) === npc.interviewSlots) {
    out.textContent = `Exclusive source: the first reporter to ask ${npc.name} a question secures them for the rest of the duel.`;
  } else if (state.budget === 0) out.textContent = 'You have used all your interview questions.';
  else if (remainingSlots(npc, state) === 0)
    out.textContent = `${npc.name} has nothing more to say.`;

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'secondary';
  back.textContent = 'Back to newsroom';
  back.addEventListener('click', view.onBack);

  talk.append(reply, unlocked, choicesLabel, choices, out, back);
  stage.append(card, talk);
  screen.append(stage);
  return screen;
}
