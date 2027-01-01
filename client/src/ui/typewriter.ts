import { sound } from '../audio/sound';
import { holdMoments, releaseMoments } from './moments';
import type { TextSpeed } from './textSpeed';

/** Milliseconds per letter, and the extra pause after a sentence or a clause. */
const PACE: Record<
  Exclude<TextSpeed, 'instant'>,
  { letter: number; sentence: number; clause: number }
> = {
  slow: { letter: 38, sentence: 380, clause: 120 },
  normal: { letter: 18, sentence: 240, clause: 70 },
};

/** A key sound every few letters: one per letter would blur into a buzz. */
const KEY_EVERY = 3;

/**
 * Types `text` into `host` letter by letter (T-028). The whole text is laid out
 * from the start, the untyped part invisible, so the speech bubble does not
 * grow as it types. Screen readers are given the full text at once by the
 * caller; this part is hidden from them.
 *
 * A click (not on a control) or a key press shows the rest at once; Enter and
 * Space then do nothing else, other keys and clicks on controls carry on as
 * usual. Moments (stamps and lead cards, T-027) wait until the text is shown.
 * `onDone` runs once, when the text is complete or the screen has gone.
 */
export function typeOut(
  host: HTMLElement,
  text: string,
  speed: TextSpeed,
  onDone: () => void,
): void {
  if (speed === 'instant') {
    host.textContent = text;
    sound.play('typewriter', { length: text.length });
    onDone();
    return;
  }
  const pace = PACE[speed];
  const typed = document.createElement('span');
  const rest = document.createElement('span');
  rest.className = 'untyped';
  rest.textContent = text;
  host.replaceChildren(typed, rest);
  holdMoments();

  let shown = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let finished = false;
  const finish = (complete: boolean) => {
    if (finished) return;
    finished = true;
    if (timer !== undefined) clearTimeout(timer);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('click', onClick, true);
    host.textContent = text;
    if (complete && host.isConnected) sound.play('bell');
    releaseMoments();
    onDone();
  };
  const step = () => {
    if (!host.isConnected) return finish(false);
    shown += 1;
    typed.textContent = text.slice(0, shown);
    rest.textContent = text.slice(shown);
    const letter = text[shown - 1] ?? '';
    if (letter.trim() && shown % KEY_EVERY === 0) sound.play('key');
    if (shown >= text.length) return finish(true);
    const next = text[shown] ?? '';
    let wait = pace.letter;
    if (/[.!?…]/.test(letter) && /\s/.test(next)) wait += pace.sentence;
    else if (/[,;:—]/.test(letter)) wait += pace.clause;
    timer = setTimeout(step, wait);
  };

  const onKey = (event: KeyboardEvent) => {
    if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(event.key)) return;
    const onControl = document.activeElement?.closest('button, a, input, select, textarea');
    if ((event.key === 'Enter' || event.key === ' ') && !onControl) {
      event.preventDefault();
      event.stopPropagation();
    }
    finish(false);
  };
  const onClick = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target?.closest('button, a, input, select, textarea, label, summary')) {
      event.preventDefault();
      event.stopPropagation();
    }
    finish(false);
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('click', onClick, true);
  // Start once the screen is on the page (it is rendered before it is shown).
  timer = setTimeout(step, pace.letter);
}
