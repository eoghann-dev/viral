import { formatTime } from './clock';

export interface PauseView {
  /** Present while a round is running: the dialog then pauses it. */
  readonly round?: {
    readonly timeRemaining: number;
    readonly onRestart: () => void;
    readonly onQuit: () => void;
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
  title.textContent = view.round ? 'Paused' : 'Settings';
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
    status.textContent = `The deadline clock is stopped at ${formatTime(round.timeRemaining)}.`;
    const actions = document.createElement('div');
    actions.className = 'pause-actions';
    actions.append(
      button('Resume', 'primary', close),
      button('Restart scenario', 'secondary', () => {
        closed = true;
        dialog.close();
        dialog.remove();
        round.onRestart();
      }),
      button('Quit to main menu', 'secondary', () => {
        closed = true;
        dialog.close();
        dialog.remove();
        round.onQuit();
      }),
    );
    dialog.append(status, actions);
  }

  const settingsHeading = document.createElement('h3');
  settingsHeading.textContent = view.round ? 'Settings' : 'Game settings';
  const settingsNote = document.createElement('p');
  settingsNote.className = 'muted';
  settingsNote.textContent =
    'No settings yet. Graphics options will appear here with the 3D newsroom.';
  dialog.append(settingsHeading, settingsNote);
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

function button(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.textContent = text;
  element.addEventListener('click', onClick);
  return element;
}
