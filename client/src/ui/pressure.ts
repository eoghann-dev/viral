import { sound } from '../audio/sound';
import { FINAL, LATE } from './clock';

/**
 * Deadline pressure (T-029): in the last two minutes the clock ticks, faster
 * as the deadline nears, the editor shouts at one minute and at thirty
 * seconds, and the newsroom's light warms. The timer and its rules are the
 * engine's and unchanged; this only reacts to the time left, once a second.
 */

/** Clock ticks per second for the time left: none before the last two minutes. */
export function ticksPerSecond(seconds: number): number {
  if (seconds <= 0 || seconds > LATE) return 0;
  if (seconds > 60) return 1;
  if (seconds > FINAL) return 2;
  return 3;
}

/** How warm the room's light is: 0 until the last two minutes, 1 at the deadline. */
export function warmth(seconds: number): number {
  return Math.min(1, Math.max(0, (LATE - seconds) / LATE));
}

const SHOUTS: readonly { readonly at: number; readonly text: string }[] = [
  { at: 60, text: 'Where’s my copy? One minute!' },
  { at: 30, text: 'Thirty seconds! File it or we go to print without you!' },
];

/** The shout for the moment the time left crosses one of its marks, if it just did. */
export function shoutBetween(before: number, now: number): string | undefined {
  return SHOUTS.find((shout) => before > shout.at && now <= shout.at)?.text;
}

const SHOUT_MS = 6000;

export class DeadlinePressure {
  private timers: ReturnType<typeof setTimeout>[] = [];
  private last: number | undefined;
  private shout: { element: HTMLElement; timer: ReturnType<typeof setTimeout> } | undefined;

  /**
   * One second of the round has passed. `quiet` (the Publish screen) keeps the
   * editor from shouting; the ticks go on.
   */
  second(seconds: number, quiet: boolean): void {
    this.clearTicks();
    const before = this.last ?? seconds;
    this.last = seconds;
    const text = shoutBetween(before, seconds);
    if (text && !quiet) this.showShout(text);

    const ticks = ticksPerSecond(seconds);
    for (let i = 0; i < ticks; i += 1) {
      const play = () => sound.play(i % 2 === 0 ? 'tick' : 'tock');
      if (i === 0) play();
      else this.timers.push(setTimeout(play, (1000 / ticks) * i));
    }
  }

  /** Pause, publishing, or the round ending: silence and clear everything. */
  stop(): void {
    this.clearTicks();
    this.hideShout();
  }

  /** A new round: forget the last time seen, so its marks are crossed afresh. */
  reset(): void {
    this.stop();
    this.last = undefined;
  }

  private clearTicks(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  /** The editor's shout: a red-pen note under the HUD, read out once, gone after a few seconds. */
  private showShout(text: string): void {
    this.hideShout();
    const element = document.createElement('aside');
    element.className = 'desk-shout';
    element.setAttribute('role', 'alert');
    const from = document.createElement('p');
    from.className = 'desk-shout-from';
    from.textContent = 'The desk';
    const words = document.createElement('p');
    words.className = 'desk-shout-text';
    words.textContent = text;
    element.append(from, words);
    document.body.append(element);
    sound.play('stamp');
    const timer = setTimeout(() => this.hideShout(), SHOUT_MS);
    this.shout = { element, timer };
  }

  private hideShout(): void {
    if (!this.shout) return;
    clearTimeout(this.shout.timer);
    this.shout.element.remove();
    this.shout = undefined;
  }
}
