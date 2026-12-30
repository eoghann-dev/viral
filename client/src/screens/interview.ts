import {
  canAsk,
  remainingSlots,
  wasAsked,
  type InterviewState,
  type NPC,
  type PlayerEvidence,
  type Scenario,
} from '@viral/engine';
import { renderClaimsList } from '../ui/claims';
import { renderClock } from '../ui/clock';

export interface InterviewView {
  readonly scenario: Scenario;
  readonly state: InterviewState;
  /** Everything gathered so far, for the claims list. */
  readonly evidence: PlayerEvidence;
  readonly timeRemaining: number;
  readonly npc: NPC;
  /** The reply to the last question asked, if any. */
  readonly lastReply?: { readonly angle: string; readonly reply: string };
  readonly onAsk: (npcId: string, choiceIndex: number) => void;
  readonly onSelectNpc: (npcId: string) => void;
  readonly onGoToDocuments: () => void;
  readonly onGoToBoard: () => void;
  readonly onGoToPublish: () => void;
}

/** Interview Screen (F12): an NPC's dialogue choices, the remaining budget, and the reply. */
export function renderInterview(view: InterviewView): HTMLElement {
  const { scenario, state, npc } = view;

  const screen = document.createElement('section');
  screen.className = 'screen interview';
  screen.setAttribute('aria-labelledby', 'interview-title');

  const label = document.createElement('p');
  label.className = 'eyebrow';
  label.textContent = 'Interview';

  const title = document.createElement('h1');
  title.id = 'interview-title';
  title.textContent = npc.name;

  const reliability = document.createElement('p');
  reliability.className = 'muted';
  reliability.textContent = `Reliability: ${npc.reliability}`;

  const tabs = document.createElement('div');
  tabs.className = 'npc-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Sources');
  for (const other of scenario.npcs) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(other.id === npc.id));
    tab.textContent = `${other.name} (${remainingSlots(other, state)} left)`;
    tab.addEventListener('click', () => view.onSelectNpc(other.id));
    tabs.append(tab);
  }

  const budget = document.createElement('p');
  budget.className = 'budget';
  budget.setAttribute('aria-live', 'polite');
  budget.textContent = `Questions left: ${state.budget} of ${scenario.interviewBudget} · ${remainingSlots(npc, state)} for ${npc.name}`;

  const reply = document.createElement('blockquote');
  reply.className = 'reply';
  reply.setAttribute('aria-live', 'polite');
  if (view.lastReply) {
    const asked = document.createElement('p');
    asked.className = 'asked';
    asked.textContent = `You: ${view.lastReply.angle}`;
    const said = document.createElement('p');
    said.textContent = view.lastReply.reply;
    reply.append(asked, said);
  } else {
    reply.classList.add('muted');
    reply.textContent = 'Choose a question to ask.';
  }

  const choices = document.createElement('ol');
  choices.className = 'choices';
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

  const main = document.createElement('div');
  main.className = 'interview-main';
  const toDocuments = document.createElement('button');
  toDocuments.type = 'button';
  toDocuments.className = 'secondary';
  toDocuments.textContent = 'Records desk';
  toDocuments.addEventListener('click', view.onGoToDocuments);

  const toBoard = document.createElement('button');
  toBoard.type = 'button';
  toBoard.className = 'secondary';
  toBoard.textContent = 'Fact-check board';
  toBoard.addEventListener('click', view.onGoToBoard);

  const toPublish = document.createElement('button');
  toPublish.type = 'button';
  toPublish.className = 'primary';
  toPublish.textContent = 'Write the front page';
  toPublish.addEventListener('click', view.onGoToPublish);

  const nav = document.createElement('div');
  nav.className = 'nav';
  nav.append(toDocuments, toBoard, toPublish);

  main.append(
    tabs,
    label,
    title,
    reliability,
    renderClock(view.timeRemaining),
    budget,
    reply,
    choices,
    out,
    nav,
  );

  screen.append(main, renderClaimsList(scenario, view.evidence));
  return screen;
}
