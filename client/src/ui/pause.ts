import { formatTime } from './clock';
import type { GraphicsQuality } from './graphics';
import type { TextSpeed } from './textSpeed';
import { sound } from '../audio/sound';
import type { SoundSettings } from '../audio/settings';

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
  /** How fast replies type out (T-028). */
  readonly textSpeed: {
    readonly speed: TextSpeed;
    readonly onChange: (speed: TextSpeed) => void;
  };
  /** Closes the dialog (and resumes the round, if any). */
  readonly onClose: () => void;
  /** Outside a round only: the press pass can be reset, after a confirmation (T-039). */
  readonly career?: { readonly onReset: () => void };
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
  dialog.append(
    settingsHeading,
    graphicsSetting(view.graphics),
    textSpeedSetting(view.textSpeed),
    soundSetting(),
  );
  if (view.career && !view.round) dialog.append(careerSetting(view.career.onReset));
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

const TEXT_SPEEDS: readonly [TextSpeed, string, string][] = [
  ['slow', 'Slow', 'Replies type out at a relaxed pace.'],
  ['normal', 'Normal', 'Replies type out quickly.'],
  ['instant', 'Instant', 'Replies appear at once.'],
];

/** Text speed (T-028): Slow, Normal, or Instant, saved as it changes. */
function textSpeedSetting(setting: PauseView['textSpeed']): HTMLFieldSetElement {
  const fieldset = document.createElement('fieldset');
  fieldset.className = 'setting';
  const legend = document.createElement('legend');
  legend.textContent = 'Text speed';
  fieldset.append(legend);
  for (const [value, label, hint] of TEXT_SPEEDS) {
    const id = `text-speed-${value}`;
    const row = document.createElement('div');
    row.className = 'setting-option';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'text-speed';
    input.id = id;
    input.value = value;
    input.checked = setting.speed === value;
    input.addEventListener('change', () => {
      if (input.checked) setting.onChange(value);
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

const VOLUMES: readonly [keyof Omit<SoundSettings, 'muted'>, string][] = [
  ['master', 'Master volume'],
  ['effects', 'Effects'],
  ['ambience', 'Newsroom ambience'],
];

/** Sound (T-026): a mute toggle and three volume sliders, saved as they change. */
function soundSetting(): HTMLFieldSetElement {
  const fieldset = document.createElement('fieldset');
  fieldset.className = 'setting setting-sound';
  const legend = document.createElement('legend');
  legend.textContent = 'Sound';
  fieldset.append(legend);

  const muteRow = document.createElement('div');
  muteRow.className = 'setting-option';
  const mute = document.createElement('input');
  mute.type = 'checkbox';
  mute.id = 'sound-muted';
  mute.checked = sound.current.muted;
  mute.addEventListener('change', () => sound.update({ ...sound.current, muted: mute.checked }));
  const muteLabel = document.createElement('label');
  muteLabel.htmlFor = mute.id;
  const muteName = document.createElement('strong');
  muteName.textContent = 'Mute';
  muteLabel.append(muteName);
  muteRow.append(mute, muteLabel);
  fieldset.append(muteRow);

  for (const [key, label] of VOLUMES) {
    const id = `sound-${key}`;
    const row = document.createElement('div');
    row.className = 'setting-volume';
    const text = document.createElement('label');
    text.htmlFor = id;
    text.textContent = label;
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.id = id;
    slider.min = '0';
    slider.max = '100';
    slider.step = '5';
    slider.value = String(Math.round(sound.current[key] * 100));
    const value = document.createElement('output');
    value.htmlFor.add(id);
    const show = () => {
      value.textContent = `${slider.value}%`;
      slider.setAttribute('aria-valuetext', `${slider.value} percent`);
    };
    show();
    slider.addEventListener('input', () => {
      show();
      sound.update({ ...sound.current, [key]: Number(slider.value) / 100 });
    });
    // A sample at the new level once the slider is let go.
    slider.addEventListener('change', () => {
      if (key !== 'ambience') sound.play('pin');
    });
    row.append(text, slider, value);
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

/**
 * Reset the career (T-039): a first button asks, a second confirms, and the
 * answer is said in words. Nothing is cleared until the second press.
 */
function careerSetting(onReset: () => void): HTMLFieldSetElement {
  const fieldset = document.createElement('fieldset');
  fieldset.className = 'setting career-setting';
  const legend = document.createElement('legend');
  legend.textContent = 'Reporter career';
  const note = document.createElement('p');
  note.className = 'muted';
  note.textContent = 'Your rank, stories filed, and badges are saved on this device.';
  const status = document.createElement('p');
  status.className = 'career-status';
  status.setAttribute('role', 'status');
  const row = document.createElement('div');
  row.className = 'pause-actions';
  const ask = () => {
    const confirm = document.createElement('p');
    confirm.className = 'career-confirm';
    confirm.textContent =
      'Reset your press pass? This clears your rank, stories filed, and badges. It cannot be undone.';
    const yes = button('Yes, reset my career', 'danger', () => {
      onReset();
      status.textContent = 'Career reset. Your press pass starts again as an Intern.';
      showStart();
      row.querySelector('button')?.focus();
    });
    const no = button('Keep it', 'secondary', () => {
      status.textContent = '';
      showStart();
      row.querySelector('button')?.focus();
    });
    row.replaceChildren(confirm, yes, no);
    no.focus();
  };
  const showStart = () => row.replaceChildren(button('Reset career…', 'secondary', ask));
  showStart();
  fieldset.append(legend, note, row, status);
  return fieldset;
}
