import {
  SAFE_RISKS,
  canAsk,
  isChoiceAvailable,
  remainingSlots,
  wasAsked,
  type InterviewState,
  type NPC,
  type ScenarioView,
} from '@viral/engine';
import { renderBackdrop } from '../art/backdrop';
import { appearanceFor, expressionAfter } from '../art/cast';
import { renderPortrait } from '../art/portrait';
import type { TextSpeed } from '../ui/textSpeed';
import { renderStars } from '../ui/stars';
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
 * Interview Screen (F12) as a scene (T-032): the source stands large in front
 * of where they are interviewed (their `backdrop`), their reply in a speech
 * bubble beside them, with the expression the reply sets (T-031). The
 * questions are lines on the reporter's notepad, with the questions left for
 * this source and in the round; a risky question is marked only once asked.
 * "Thank them and leave" goes back to the newsroom.
 */
export function renderInterview(view: InterviewView): HTMLElement {
  const { scenario, state, npc } = view;
  const lastChoice =
    view.lastReply === undefined ? undefined : npc.dialogue[view.lastReply.choiceIndex];

  const screen = document.createElement('section');
  screen.className = 'screen interview';
  screen.setAttribute('aria-labelledby', 'interview-title');

  // The scene: the location, and the source standing in it with a name plate.
  const scene = document.createElement('div');
  scene.className = `interview-scene backdrop-${npc.backdrop ?? 'newsroom'}`;
  scene.append(renderBackdrop(npc.backdrop));
  const card = document.createElement('figure');
  card.className = 'scene-source';
  card.append(renderPortrait(appearanceFor(npc.id), expressionAfter(lastChoice)));
  const plate = document.createElement('figcaption');
  plate.className = 'name-plate';
  const title = document.createElement('h1');
  title.id = 'interview-title';
  title.textContent = npc.name;
  const meta = document.createElement('p');
  meta.className = 'name-plate-meta';
  meta.append(renderStars(npc.reliability), npc.anonymous ? ' · anonymous' : '');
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

  // The notepad: a heading with what is left, then one line per question.
  const firstName = npc.name.split(',')[0];
  const left = remainingSlots(npc, state);
  const choicesLabel = document.createElement('p');
  choicesLabel.className = 'choices-label';
  choicesLabel.id = 'choices-label';
  const ask = document.createElement('span');
  ask.textContent = 'Ask…';
  const tally = document.createElement('span');
  tally.className = 'notepad-tally';
  tally.textContent = `${left} of ${npc.interviewSlots} left with ${firstName} · ${state.budget} of ${scenario.interviewBudget} in the round`;
  choicesLabel.append(ask, ' ', tally);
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
    // Risk is shown only once asked, so the player judges the question first.
    if (wasAsked(state, npc.id, index) && !SAFE_RISKS.includes(choice.risk.toLowerCase())) {
      const risk = document.createElement('p');
      risk.className = 'risk-note';
      risk.id = `risk-${npc.id}-${index}`;
      const mark = document.createElement('span');
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = '⚠ ';
      risk.append(mark, riskReason(choice.risk));
      button.setAttribute('aria-describedby', risk.id);
      item.append(risk);
    }
    choices.append(item);
  });

  const out = document.createElement('p');
  out.className = 'notepad-note';
  if (exclusive?.state === 'taken') {
    out.className = 'notepad-note exclusive-notice';
    out.setAttribute('role', 'status');
    out.textContent = `${exclusive.opponent} got to ${npc.name} first: this source is exclusive to them now. None of your questions were spent.`;
  } else if (exclusive?.state === 'open' && remainingSlots(npc, state) === npc.interviewSlots) {
    out.textContent = `Exclusive source: the first reporter to ask ${npc.name} a question secures them for the rest of the duel.`;
  } else if (state.budget === 0) out.textContent = 'You have used all your interview questions.';
  else if (left === 0) out.textContent = `${firstName} has nothing more to say.`;
  else out.hidden = true;

  const notepad = document.createElement('div');
  notepad.className = 'notepad';
  notepad.append(choicesLabel, choices, out);

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'scene-leave';
  back.textContent = 'Thank them and leave';
  back.addEventListener('click', view.onBack);

  talk.append(reply, unlocked, notepad, back);
  scene.append(card, talk);
  screen.append(scene);
  return screen;
}

/** The one line shown under a risky question once it has been asked (F11). */
function riskReason(risk: string): string {
  return `Risky approach (${risk.toLowerCase()} risk): if you publish what it got you, the editor will flag how you got it.`;
}
