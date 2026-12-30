/**
 * Multiplayer screens (T-017, F14): the press pass (reporter name), the lobby
 * (host or join a duel), and the room (code and opponent). Rendering only; the
 * flow lives in `client/src/multiplayer.ts`.
 */
import {
  CODE_LENGTH,
  NAME_MAX,
  RANDOM_SCENARIO,
  type PlayerInfo,
  type ScenarioChoice,
} from '@viral/server/protocol';

export type ServerStatus = 'waking' | 'ready' | 'unreachable';

const STATUS_TEXT: Readonly<Record<ServerStatus, string>> = {
  waking:
    'Waking the match server… the free server sleeps when nobody is playing, so this can take up to a minute.',
  ready: 'Match server ready.',
  unreachable:
    "Can't reach the match server. Check the internet connection, or ask your teacher to start the lab server.",
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', className, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

/** The sheet every multiplayer screen sits on, with a "Front Page Duel" masthead. */
function sheet(
  titleId: string,
  title: string,
  kicker: string,
): { screen: HTMLElement; body: HTMLElement } {
  const screen = el('section', 'screen multiplayer');
  screen.setAttribute('aria-labelledby', titleId);
  const paper = el('div', 'newspaper duel-sheet');
  const masthead = el('header', 'masthead');
  const ears = el('div', 'masthead-ears');
  ears.append(el('span', undefined, 'Multiplayer'), el('span', undefined, 'Front Page Duel'));
  const h1 = el('h1', 'masthead-name', title);
  h1.id = titleId;
  const dateline = el('div', 'masthead-dateline');
  dateline.append(
    el('span', undefined, kicker),
    el('span', undefined, 'Same tip. Same deadline. Best front page wins.'),
  );
  masthead.append(ears, h1, dateline);
  paper.append(masthead);
  screen.append(paper);
  return { screen, body: paper };
}

/** The server status line; the flow updates it in place as the server wakes. */
export function renderServerStatus(status: ServerStatus): HTMLElement {
  const line = el('p', `server-status server-${status}`, STATUS_TEXT[status]);
  line.setAttribute('role', 'status');
  line.dataset.status = status;
  return line;
}

export function updateServerStatus(root: ParentNode, status: ServerStatus): void {
  const line = root.querySelector<HTMLElement>('.server-status');
  if (!line) return;
  line.className = `server-status server-${status}`;
  line.dataset.status = status;
  line.textContent = STATUS_TEXT[status];
}

function errorLine(message: string | undefined): HTMLElement {
  const line = el('p', 'duel-error', message ?? '');
  line.setAttribute('role', 'alert');
  line.hidden = !message;
  return line;
}

// ---------------------------------------------------------------------------

export interface PressPassView {
  readonly name: string;
  readonly status: ServerStatus;
  readonly error?: string;
  readonly onContinue: (name: string) => void;
  readonly onBack: () => void;
}

/** Step 1: the reporter's name, on a press pass. */
export function renderPressPass(view: PressPassView): HTMLElement {
  const { screen, body } = sheet('duel-title', 'Press pass', 'Step 1 of 3: your name');
  const form = el('form', 'press-pass');
  form.noValidate = true;
  const badge = el('p', 'press-pass-badge', 'PRESS');
  badge.setAttribute('aria-hidden', 'true');
  const label = el('label', undefined, 'Reporter name');
  label.htmlFor = 'reporter-name';
  const input = el('input');
  input.id = 'reporter-name';
  input.name = 'reporter-name';
  input.maxLength = NAME_MAX;
  input.setAttribute('autocomplete', 'nickname');
  input.required = true;
  input.value = view.name;
  const hint = el('p', 'muted', `Your opponent sees this name. 1 to ${NAME_MAX} characters.`);
  hint.id = 'reporter-name-hint';
  input.setAttribute('aria-describedby', 'reporter-name-hint');
  const actions = el('div', 'menu-actions');
  const submit = el('button', 'primary', 'Continue');
  submit.type = 'submit';
  actions.append(submit, button('Back', 'secondary', view.onBack));
  form.append(badge, label, input, hint, errorLine(view.error), actions);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    view.onContinue(input.value);
  });
  body.append(form, renderServerStatus(view.status));
  queueMicrotask(() => input.focus());
  return screen;
}

// ---------------------------------------------------------------------------

export interface LobbyView {
  readonly name: string;
  readonly status: ServerStatus;
  readonly busy: boolean;
  readonly error?: string;
  readonly onCreate: () => void;
  readonly onJoin: (code: string) => void;
  readonly onChangeName: () => void;
  readonly onBack: () => void;
}

/** Step 2: host a new duel or join one by code. */
export function renderLobby(view: LobbyView): HTMLElement {
  const { screen, body } = sheet('duel-title', 'Duel lobby', 'Step 2 of 3: host or join');
  const who = el('p', 'duel-reporter');
  who.append('Reporter: ', el('strong', undefined, view.name), ' ');
  who.append(button('Change name', 'link-button', view.onChangeName));

  const cards = el('div', 'duel-cards');
  const host = el('section', 'duel-card');
  host.setAttribute('aria-labelledby', 'host-heading');
  const hostHeading = el('h2', undefined, 'Host a duel');
  hostHeading.id = 'host-heading';
  const create = button('Create a room', 'primary', view.onCreate);
  create.disabled = view.busy;
  host.append(hostHeading, el('p', undefined, 'Get a room code to give to your opponent.'), create);

  const join = el('section', 'duel-card');
  join.setAttribute('aria-labelledby', 'join-heading');
  const joinHeading = el('h2', undefined, 'Join a duel');
  joinHeading.id = 'join-heading';
  const form = el('form', 'join-form');
  form.noValidate = true;
  const label = el('label', undefined, 'Room code');
  label.htmlFor = 'room-code';
  const input = el('input', 'room-code-input');
  input.id = 'room-code';
  input.maxLength = CODE_LENGTH * 2; // room for spaces between letters
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('autocapitalize', 'characters');
  input.placeholder = 'ABCD';
  const submit = el('button', 'primary', 'Join room');
  submit.type = 'submit';
  submit.disabled = view.busy;
  form.append(label, input, submit);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    view.onJoin(input.value);
  });
  join.append(joinHeading, el('p', undefined, 'Type the code the host gave you.'), form);
  cards.append(host, join);

  const actions = el('div', 'menu-actions');
  actions.append(button('Back to the main menu', 'secondary', view.onBack));
  body.append(who, errorLine(view.error), cards, renderServerStatus(view.status), actions);
  return screen;
}

// ---------------------------------------------------------------------------

export interface RoomView {
  readonly code: string;
  readonly you: 'host' | 'guest';
  readonly players: readonly PlayerInfo[];
  /** The host picks one of these, or RANDOM_SCENARIO (the default). */
  readonly scenarios: readonly ScenarioChoice[];
  readonly selection: string;
  readonly error?: string;
  readonly onSelect: (scenarioId: string) => void;
  readonly onStart: () => void;
  readonly onLeave: () => void;
}

/** Step 3: the room code and who is in the room. */
export function renderRoom(view: RoomView): HTMLElement {
  const { screen, body } = sheet('duel-title', 'Duel room', 'Step 3 of 3: wait for your opponent');
  const codeBox = el('div', 'room-code');
  codeBox.append(el('p', 'eyebrow', 'Room code'));
  const code = el('p', 'room-code-letters', view.code);
  code.setAttribute('aria-label', `Room code ${[...view.code].join(' ')}`);
  codeBox.append(code);
  codeBox.append(
    el(
      'p',
      'muted',
      view.you === 'host' ? 'Give this code to your opponent.' : 'You joined with this code.',
    ),
  );

  const opponent = view.players.find((p) => p.host !== (view.you === 'host'));
  const me = view.players.find((p) => p.host === (view.you === 'host'));
  const roster = el('ul', 'duel-roster');
  roster.setAttribute('aria-label', 'Reporters in this room');
  const badge = (player: PlayerInfo | undefined, mine: boolean) => {
    const li = el('li', `duel-badge${player ? '' : ' duel-badge-empty'}`);
    li.append(el('span', 'duel-badge-role', mine ? 'You' : 'Opponent'));
    li.append(el('span', 'duel-badge-name', player ? player.name : 'Waiting…'));
    if (player?.host) li.append(el('span', 'stamp stamp-good', 'Host'));
    return li;
  };
  roster.append(badge(me, true), badge(opponent, false));

  const status = el(
    'p',
    `duel-status${opponent ? ' duel-status-ready' : ''}`,
    opponent ? `Opponent connected: ${opponent.name}` : 'Waiting for an opponent to join…',
  );
  status.setAttribute('role', 'status');

  const actions = el('div', 'menu-actions');
  const parts: HTMLElement[] = [codeBox, roster, status, errorLine(view.error)];
  if (view.you === 'host') {
    // The host picks the story (T-018): Random by default.
    const choice = el('fieldset', 'duel-story');
    choice.append(el('legend', undefined, 'Story for the duel'));
    const options: ScenarioChoice[] = [
      { id: RANDOM_SCENARIO, title: 'Random assignment' },
      ...view.scenarios,
    ];
    for (const option of options) {
      const id = `duel-story-${option.id}`;
      const row = el('div', 'duel-story-option');
      const input = el('input');
      input.type = 'radio';
      input.name = 'duel-story';
      input.id = id;
      input.value = option.id;
      input.checked = option.id === view.selection;
      input.addEventListener('change', () => input.checked && view.onSelect(option.id));
      const label = el('label', undefined, option.title);
      label.htmlFor = id;
      row.append(input, label);
      choice.append(row);
    }
    const start = button('Start the duel', 'primary', view.onStart);
    start.disabled = !opponent;
    parts.push(choice);
    parts.push(
      el(
        'p',
        'muted',
        opponent
          ? 'Both reporters get the same tip and the same deadline.'
          : 'Keep this screen open. You can start once an opponent joins.',
      ),
    );
    actions.append(start);
  } else {
    const host = view.players.find((p) => p.host)?.name ?? 'The host';
    parts.push(el('p', 'muted', `Waiting for ${host} to choose a story and start the duel.`));
  }
  actions.append(button('Leave the room', 'secondary', view.onLeave));
  body.append(...parts, actions);
  return screen;
}
