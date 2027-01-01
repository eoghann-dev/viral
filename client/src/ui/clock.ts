/** Time remaining before the deadline, as m:ss. */
export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** The last two minutes: the clock turns red pen and pulses (T-029). */
export const LATE = 120;
/** The last thirty seconds: it pulses faster. */
export const FINAL = 30;

const SVG = 'http://www.w3.org/2000/svg';
/** The dial's centre and radius, in a 40×40 box. */
const C = 20;
const R = 15;

/** The point on the dial `share` of the way round from 12 o'clock, clockwise. */
function onDial(share: number, radius = R): [number, number] {
  const angle = share * 2 * Math.PI;
  return [C + radius * Math.sin(angle), C - radius * Math.cos(angle)];
}

/**
 * The wedge of time left (T-037), from the hand round to 12 o'clock: the whole
 * dial at the start, nothing at the deadline, like a kitchen timer.
 */
export function wedgePath(share: number): string {
  const left = Math.min(1, Math.max(0, share));
  if (left <= 0) return '';
  if (left >= 1) return `M${C} ${C - R}A${R} ${R} 0 1 1 ${C - 0.01} ${C - R}Z`;
  const [x, y] = onDial(1 - left);
  const large = left > 0.5 ? 1 : 0;
  return `M${C} ${C}L${x.toFixed(2)} ${y.toFixed(2)}A${R} ${R} 0 ${large} 1 ${C} ${C - R}Z`;
}

/** The clock face (decorative: the digits beside it carry the time). */
function renderFace(): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'clock-face');
  svg.setAttribute('viewBox', '0 0 40 40');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const shape = (name: string, attrs: Record<string, string>) => {
    const el = document.createElementNS(SVG, name);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    svg.append(el);
    return el;
  };
  shape('circle', { class: 'clock-rim', cx: String(C), cy: String(C), r: '18.5' });
  shape('path', { class: 'clock-wedge', d: '' });
  for (let h = 0; h < 12; h += 1) {
    const [x1, y1] = onDial(h / 12, h % 3 === 0 ? 12.5 : 14);
    const [x2, y2] = onDial(h / 12, 16);
    shape('line', {
      class: 'clock-mark',
      x1: x1.toFixed(2),
      y1: y1.toFixed(2),
      x2: x2.toFixed(2),
      y2: y2.toFixed(2),
    });
  }
  shape('line', { class: 'clock-hand', x1: String(C), y1: String(C), x2: String(C), y2: '7' });
  shape('line', { class: 'clock-second', x1: String(C), y1: '23', x2: String(C), y2: '5.5' });
  shape('circle', { class: 'clock-pin', cx: String(C), cy: String(C), r: '1.6' });
  return svg;
}

function fillFace(clock: HTMLElement, seconds: number): void {
  const total = Number(clock.dataset['total']);
  const face = clock.querySelector('.clock-face');
  if (!face || !(total > 0)) return;
  const left = Math.max(0, seconds) / total;
  face.querySelector('.clock-wedge')?.setAttribute('d', wedgePath(left));
  face
    .querySelector('.clock-hand')
    ?.setAttribute('transform', `rotate(${((1 - Math.min(1, left)) * 360).toFixed(2)} ${C} ${C})`);
  // The second hand ticks round once a minute, counting down.
  const whole = Math.max(0, Math.ceil(seconds));
  face
    .querySelector('.clock-second')
    ?.setAttribute('transform', `rotate(${(whole % 60) * 6} ${C} ${C})`);
}

function fill(clock: HTMLElement, seconds: number, paused: boolean): void {
  fillFace(clock, seconds);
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
  clock.classList.toggle('clock-final', seconds <= FINAL);
  clock.classList.toggle('clock-passed', seconds <= 0);
  clock.classList.toggle('clock-paused', paused);
}

/**
 * The deadline clock: with the round's length, a clock face (T-037) whose red
 * wedge is the time left, then a small label over the time, set large.
 * `updateClocks` refreshes it in place every second.
 */
export function renderClock(timeRemaining: number, paused = false, total?: number): HTMLElement {
  const clock = document.createElement('p');
  clock.className = 'clock';
  clock.dataset['clock'] = '';
  clock.setAttribute('role', 'timer');
  const label = document.createElement('span');
  label.className = 'clock-label';
  const time = document.createElement('span');
  time.className = 'clock-time';
  const digits = document.createElement('span');
  digits.className = 'clock-digits';
  digits.append(label, ' ', time);
  if (total !== undefined && total > 0) {
    clock.dataset['total'] = String(total);
    clock.append(renderFace());
  }
  clock.append(digits);
  fill(clock, timeRemaining, paused);
  return clock;
}

/** Updates every clock on screen without re-rendering (keeps typed text and focus). */
export function updateClocks(root: HTMLElement, timeRemaining: number, paused = false): void {
  root.querySelectorAll<HTMLElement>('[data-clock]').forEach((clock) => {
    fill(clock, timeRemaining, paused);
  });
}
