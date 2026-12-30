import { formatTime } from './clock';
import type { GraphicsQuality } from './graphics';

export interface PauseView {
  /** Present while a round is running: the dialog then pauses it. */
  readonly round?: {
    readonly timeRemaining: number;
    /** Not offered in a duel (T-018). */
    readonly onRestart?: () => void;
    readonly onQuit: () => void;
    /** A duel: the server's clock keeps running while the dialog is open (T-018). */
    readonly live?: boolean;
    readonly quitLabel?: string;
  };
  /** The graphics setting (T-015). */
  readonly graphics: {
    readonly quality: GraphicsQuality;
    readonly onChange: (quality: GraphicsQuality) => void;
  };
  /** Closes the dialog (and resumes the round, if any). */
  readonly onClose: () => void;
}

/**
 * Pause/Settings (F12) as a modal dialog. Esc closes it (resume); the caller
 * stops the deadline clock while it is open.
 */
export function openPauseDialog(view: PauseView): HTMLDialogElement {
  const dialog = document.createElement('dialog');
  dialog.className = 'pause';
  dialog.setAttribute('aria-labelledby', 'pause-title');

  const title = document.createElement('h2');
  title.id = 'pause-title';
  title.textContent = view.round?.live ? 'Duel menu' : view.round ? 'Paused' : 'Settings';
  dialog.append(title);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    dialog.close();
    dialog.remove();
    view.onClose();
  };

  if (view.round) {
    const { round } = view;
    const status = document.createElement('p');
    status.className = 'muted';
    status.textContent = round.live
      ? `This is a duel: the deadline clock keeps running (${formatTime(round.timeRemaining)} left).`
      : `The deadline clock is stopped at ${formatTime(round.timeRemaining)}.`;
    const actions = document.createElement('div');
    actions.className = 'pause-actions';
    const leaveWith = (action: () => void) => () => {
      closed = true;
      dialog.close();
      dialog.remove();
      action();
    };
    const { onRestart } = round;
    actions.append(
      button(round.live ? 'Back to the duel' : 'Resume', 'primary', close),
      ...(onRestart ? [button('Restart scenario', 'secondary', leaveWith(onRestart))] : []),
      button(round.quitLabel ?? 'Quit to main menu', 'secondary', leaveWith(round.onQuit)),
    );
    dialog.append(status, actions);
  }

  const settingsHeading = document.createElement('h3');
  settingsHeading.textContent = view.round ? 'Settings' : 'Game settings';
  dialog.append(settingsHeading, graphicsSetting(view.graphics));
  if (!view.round) dialog.append(button('Close', 'primary', close));

  // Esc fires `cancel` on a modal dialog: treat it as Resume/Close.
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });

  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

const GRAPHICS_OPTIONS: readonly [GraphicsQuality, string, string][] = [
  ['standard', 'Standard', 'Shadows and smooth edges.'],
  ['low', 'Low', 'For slower PCs: lower resolution, no shadows, no antialiasing.'],
];

function graphicsSetting(graphics: PauseView['graphics']): HTMLFieldSetElement {
  const fieldset = document.createElement('fieldset');
  fieldset.className = 'setting';
  const legend = document.createElement('legend');
  legend.textContent = 'Newsroom graphics';
  fieldset.append(legend);
  for (const [value, label, hint] of GRAPHICS_OPTIONS) {
    const id = `graphics-${value}`;
    const row = document.createElement('div');
    row.className = 'setting-option';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'graphics';
    input.id = id;
    input.value = value;
    input.checked = graphics.quality === value;
    input.addEventListener('change', () => {
      if (input.checked) graphics.onChange(value);
    });
    const text = document.createElement('label');
    text.htmlFor = id;
    const name = document.createElement('strong');
    name.textContent = label;
    const note = document.createElement('span');
    note.className = 'muted';
    note.textContent = ` ${hint}`;
    text.append(name, note);
    row.append(input, text);
    fieldset.append(row);
  }
  return fieldset;
}

function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.textContent = text;
  element.addEventListener('click', onClick);
  return element;
}
