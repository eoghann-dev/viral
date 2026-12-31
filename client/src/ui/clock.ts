/** Time remaining before the deadline, as m:ss. */
export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** The last minute: the clock turns red pen. */
const LATE = 60;

function fill(clock: HTMLElement, seconds: number, paused: boolean): void {
  const label = clock.querySelector<HTMLElement>('.clock-label');
  const time = clock.querySelector<HTMLElement>('.clock-time');
  if (!label || !time) return;
  if (seconds <= 0) {
    label.textContent = 'Deadline';
    time.textContent = 'passed';
  } else {
    label.textContent = paused ? 'Paused at' : 'Deadline in';
    time.textContent = formatTime(seconds);
  }
  clock.classList.toggle('clock-late', seconds <= LATE);
  clock.classList.toggle('clock-paused', paused);
}

/**
 * The deadline clock: a small label over the time, set large. `updateClocks`
 * refreshes it in place every second.
 */
export function renderClock(timeRemaining: number, paused = false): HTMLElement {
  const clock = document.createElement('p');
  clock.className = 'clock';
  clock.dataset['clock'] = '';
  clock.setAttribute('role', 'timer');
  const label = document.createElement('span');
  label.className = 'clock-label';
  const time = document.createElement('span');
  time.className = 'clock-time';
  clock.append(label, ' ', time);
  fill(clock, timeRemaining, paused);
  return clock;
}

/** Updates every clock on screen without re-rendering (keeps typed text and focus). */
export function updateClocks(root: HTMLElement, timeRemaining: number, paused = false): void {
  root.querySelectorAll<HTMLElement>('[data-clock]').forEach((clock) => {
    const wasLate = clock.classList.contains('clock-late');
    fill(clock, timeRemaining, paused);
    // Mark the moment the last minute starts (once; a re-rendered clock starts late without it).
    if (!wasLate && timeRemaining <= LATE && timeRemaining > 0)
      clock.classList.add('clock-crossed');
  });
}
