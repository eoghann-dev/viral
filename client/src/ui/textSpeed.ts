/**
 * Text speed (T-028): how fast an NPC's reply types out. Slow and Normal type
 * it letter by letter; Instant shows it at once. Kept in localStorage; with
 * nothing saved, players who ask for reduced motion start on Instant.
 */
export type TextSpeed = 'slow' | 'normal' | 'instant';

const KEY = 'viral.textSpeed';
const SPEEDS: readonly TextSpeed[] = ['slow', 'normal', 'instant'];

export function loadTextSpeed(): TextSpeed {
  try {
    const saved = localStorage.getItem(KEY);
    if (SPEEDS.includes(saved as TextSpeed)) return saved as TextSpeed;
  } catch {
    // Storage blocked: use the default below.
  }
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  return reduce ? 'instant' : 'normal';
}

export function saveTextSpeed(speed: TextSpeed): void {
  try {
    localStorage.setItem(KEY, speed);
  } catch {
    // Storage blocked: the setting lasts until the page is closed.
  }
}
