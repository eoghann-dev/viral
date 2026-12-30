/** Time remaining before the deadline, as m:ss. */
export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function clockText(seconds: number, paused = false): string {
  if (seconds <= 0) return 'Deadline passed';
  return `Time left: ${formatTime(seconds)}${paused ? ' (paused)' : ''}`;
}

/** The deadline clock. `updateClocks` refreshes it in place every second. */
export function renderClock(timeRemaining: number): HTMLElement {
  const clock = document.createElement('p');
  clock.className = 'clock';
  clock.dataset['clock'] = '';
  clock.setAttribute('role', 'timer');
  clock.textContent = clockText(timeRemaining);
  return clock;
}

/** Updates every clock on screen without re-rendering (keeps typed text and focus). */
export function updateClocks(root: HTMLElement, timeRemaining: number, paused = false): void {
  root.querySelectorAll<HTMLElement>('[data-clock]').forEach((clock) => {
    clock.textContent = clockText(timeRemaining, paused);
    clock.classList.toggle('clock-late', timeRemaining <= 60);
  });
}
