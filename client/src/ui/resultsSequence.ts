/**
 * The results sequence (T-034): a short printing-press moment, the front page
 * spinning in and landing, the editor's grade stamp, and the total counting
 * up. A click or any key skips to the end; with reduced motion it is shown at
 * its end at once. The page is fully built before the sequence starts, so a
 * screen reader reads the finished page (the counting number is hidden from
 * it; the final total is in the text).
 */

/** How long each beat lasts, in milliseconds. */
export const SEQUENCE_TIMING = { press: 1300, land: 750, stamp: 450, count: 900 } as const;

export interface ResultsSequenceOptions {
  /** The final total the counter lands on. */
  readonly total: number;
  /** Called as the grade stamp hits the page (for its sound). */
  readonly onStamp?: () => void;
}

/**
 * Plays the sequence on a Results screen already on the page. Returns a
 * function that skips to the end (also used when the screen is left).
 */
export function playResultsSequence(
  screen: HTMLElement,
  options: ResultsSequenceOptions,
): () => void {
  const counter = screen.querySelector<HTMLElement>('.score-count');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timers: number[] = [];
  let frame = 0;
  let done = false;

  const press = renderPress();
  const skipLayer = document.createElement('div');
  skipLayer.className = 'results-skip';
  const hint = document.createElement('p');
  hint.className = 'results-skip-hint';
  hint.textContent = 'Click or press any key to skip';
  skipLayer.append(hint);

  const setCount = (value: number) => {
    if (counter) counter.textContent = String(Math.round(value));
  };

  const finish = () => {
    if (done) return;
    done = true;
    timers.forEach((id) => window.clearTimeout(id));
    window.cancelAnimationFrame(frame);
    window.removeEventListener('keydown', onKey, true);
    press.remove();
    skipLayer.remove();
    screen.classList.remove('seq-running', 'seq-press', 'seq-land', 'seq-stamp', 'seq-count');
    screen.classList.add('seq-done');
    setCount(options.total);
  };

  const onKey = (event: KeyboardEvent) => {
    // The key that skips does nothing else (it would press a focused button).
    event.preventDefault();
    event.stopPropagation();
    finish();
  };

  if (reduced) {
    finish();
    return finish;
  }

  const at = (delay: number, step: () => void) => {
    timers.push(window.setTimeout(step, delay));
  };

  screen.classList.add('seq-running', 'seq-press');
  setCount(0);
  document.body.append(press, skipLayer);
  skipLayer.addEventListener('click', finish);
  window.addEventListener('keydown', onKey, true);

  const { press: pressTime, land, stamp, count } = SEQUENCE_TIMING;
  at(pressTime, () => {
    press.remove();
    screen.classList.replace('seq-press', 'seq-land');
  });
  at(pressTime + land, () => {
    screen.classList.add('seq-stamp');
    options.onStamp?.();
  });
  at(pressTime + land + stamp, () => {
    screen.classList.add('seq-count');
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / count);
      // Ease out: fast at first, settling on the total.
      setCount(options.total * (1 - (1 - t) ** 3));
      if (t < 1) frame = window.requestAnimationFrame(step);
      else finish();
    };
    frame = window.requestAnimationFrame(step);
  });
  return finish;
}

/** A printing press: two turning rollers and sheets running through them. */
function renderPress(): HTMLElement {
  const press = document.createElement('div');
  press.className = 'press-moment';
  press.setAttribute('aria-hidden', 'true');
  const roller = (cls: string) =>
    `<g class="roller ${cls}"><circle r="46" fill="#3a3a3a" stroke="#1d140c" stroke-width="6"/><path d="M-40 0 H40 M0 -40 V40 M-28 -28 L28 28 M-28 28 L28 -28" stroke="#8a8a8a" stroke-width="5"/><circle r="10" fill="#d9a441"/></g>`;
  press.innerHTML = `<svg viewBox="0 0 400 240" class="press-art">
    <rect x="20" y="20" width="360" height="200" rx="10" fill="#33456b" stroke="#1d140c" stroke-width="6"/>
    <g class="press-sheets">${[0, 1, 2]
      .map(
        (i) =>
          `<rect class="press-sheet" x="-160" y="104" width="150" height="32" fill="#faf1da" stroke="#1d140c" stroke-width="3" style="animation-delay:${i * 0.33}s"/>`,
      )
      .join('')}</g>
    <g transform="translate(150 120)">${roller('roller-a')}</g>
    <g transform="translate(250 120)">${roller('roller-b')}</g>
  </svg>
  <p class="press-caption">Stop the presses…</p>`;
  return press;
}
