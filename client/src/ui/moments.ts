import type { ClaimState } from '@viral/engine';
import { sound } from '../audio/sound';
import { renderBadge } from './claims';

/**
 * Moments (T-027): the big beats of an action, shown one at a time over the
 * screen. A claim whose state changed gets a large stamp slammed onto it, which
 * then shrinks into the claim's place in the sidebar; a reply that reveals a
 * lead gets a card that slides in and waits to be dismissed.
 *
 * The overlay lives outside the game's root, so the redraw after every action
 * does not remove it. While a moment shows, the next click or key press skips
 * a stamp or dismisses a lead and goes no further (Esc does not also pause).
 */
export type Moment =
  | {
      readonly kind: 'stamp';
      readonly claimId: string;
      readonly text: string;
      readonly state: Exclude<ClaimState, 'UNHEARD'>;
    }
  | { readonly kind: 'lead'; readonly lead: Lead };

export type Lead =
  | {
      readonly type: 'source';
      readonly name: string;
      /** The source's caricature, drawn by the caller. */
      readonly picture: () => Element;
    }
  | { readonly type: 'document'; readonly title: string }
  | {
      readonly type: 'question';
      readonly angle: string;
      /** Whose question it is; absent when it is for the source being interviewed. */
      readonly forName?: string;
    };

/** When the slam lands (matches the stamp sound's delay in audio/sound.ts). */
const HIT_MS = 240;
const HOLD_MS = 950;
const FLY_MS = 420;
const FADE_MS = 160;

interface Playing {
  /** Ends the moment now: removes it without its exit animation. */
  readonly finish: () => void;
}

const queue: Moment[] = [];
let playing: Playing | undefined;
/** While above zero, moments wait (a reply is typing out, T-028). */
let holds = 0;

/** Adds moments to the queue; they play one after another, never overlapping. */
export function queueMoments(moments: readonly Moment[]): void {
  queue.push(...moments);
  if (!playing && holds === 0) playNext();
}

/** Makes queued moments wait until `releaseMoments` is called as many times. */
export function holdMoments(): void {
  holds += 1;
}

export function releaseMoments(): void {
  holds = Math.max(0, holds - 1);
  if (!playing && holds === 0) playNext();
}

/** Drops every waiting moment and ends the one showing (a new round, the menu, Results). */
export function clearMoments(): void {
  queue.length = 0;
  const current = playing;
  playing = undefined;
  current?.finish();
}

function playNext(): void {
  if (holds > 0) {
    playing = undefined;
    return;
  }
  const moment = queue.shift();
  if (!moment) {
    playing = undefined;
    return;
  }
  const done = () => {
    if (playing !== current) return;
    playNext();
  };
  const current: Playing =
    moment.kind === 'stamp' ? playStamp(moment, done) : playLead(moment.lead, done);
  playing = current;
}

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/**
 * The overlay for one moment, and the input it takes while showing: the next
 * click or key press (other than a lone modifier) calls `onInput` and is not
 * passed on to the page.
 */
function overlay(
  className: string,
  onInput: () => void,
): {
  readonly layer: HTMLDivElement;
  readonly remove: () => void;
} {
  const layer = document.createElement('div');
  layer.className = `moment ${className}`;
  const swallow = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  const onKey = (event: KeyboardEvent) => {
    if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(event.key)) return;
    swallow(event);
    if (!event.repeat) onInput();
  };
  const onClick = (event: MouseEvent) => {
    swallow(event);
    onInput();
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('click', onClick, true);
  // Keep the press that started a click from reaching the page underneath too.
  window.addEventListener('pointerdown', swallow, true);
  document.body.append(layer);
  return {
    layer,
    remove: () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('pointerdown', swallow, true);
      layer.remove();
    },
  };
}

// ---------------------------------------------------------------------------
// Stamp slam

const STATE_NAMES: Record<Exclude<ClaimState, 'UNHEARD'>, string> = {
  HEARD_SINGLE_SOURCE: 'Unverified',
  CORROBORATED: 'Corroborated',
  DOCUMENTED: 'Documented',
  CONTESTED: 'Contested',
};

function playStamp(moment: Extract<Moment, { kind: 'stamp' }>, done: () => void): Playing {
  const reduce = reducedMotion();
  const timers: ReturnType<typeof setTimeout>[] = [];
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    timers.forEach(clearTimeout);
    remove();
    done();
  };
  const { layer, remove } = overlay('moment-stamp', end);

  const card = document.createElement('div');
  card.className = 'moment-card';
  const text = document.createElement('p');
  text.className = 'moment-claim';
  text.textContent = moment.text;
  // The same F13 stamp as everywhere else, only bigger.
  const stamp = renderBadge(moment.state);
  stamp.classList.add('moment-badge');
  card.append(text, stamp);
  const announce = document.createElement('p');
  announce.className = 'visually-hidden';
  announce.setAttribute('role', 'status');
  announce.textContent = `${STATE_NAMES[moment.state]}: ${moment.text}`;
  layer.append(card, announce);
  if (reduce) layer.classList.add('moment-calm');

  sound.play('stamp');
  timers.push(
    setTimeout(
      () => {
        if (!reduce) card.classList.add('moment-shake');
      },
      reduce ? 0 : HIT_MS,
    ),
    setTimeout(() => leave(), (reduce ? 0 : HIT_MS) + HOLD_MS),
  );

  /** Shrinks the stamp into the claim's badge in the sidebar, or fades if it is not on screen. */
  const leave = () => {
    const target = sidebarBadge(moment.claimId);
    layer.classList.add('moment-leaving');
    if (reduce || !target) {
      timers.push(setTimeout(end, FADE_MS));
      return;
    }
    const from = stamp.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const scale = Math.max(0.2, to.width / Math.max(1, from.width));
    stamp.animate(
      [
        { transform: 'rotate(-3deg) translate(0, 0) scale(1)' },
        { transform: `translate(${dx}px, ${dy}px) rotate(-1.5deg) scale(${scale})` },
      ],
      { duration: FLY_MS, easing: 'cubic-bezier(0.5, 0, 0.75, 0.4)', fill: 'forwards' },
    );
    timers.push(
      setTimeout(() => {
        restamp(target);
        end();
      }, FLY_MS),
    );
  };

  return { finish: end };
}

/** The claim's badge in the HUD sidebar, if it is on screen. */
function sidebarBadge(claimId: string): HTMLElement | undefined {
  const badge = document.querySelector<HTMLElement>(
    `.hud-claims [data-claim-id="${CSS.escape(claimId)}"] .badge`,
  );
  if (!badge) return undefined;
  const rect = badge.getBoundingClientRect();
  const visible =
    rect.width > 0 &&
    rect.bottom > 0 &&
    rect.right > 0 &&
    rect.top < window.innerHeight &&
    rect.left < window.innerWidth;
  return visible ? badge : undefined;
}

/** Plays a badge's small stamp again, as the big one lands on it. */
function restamp(badge: HTMLElement): void {
  badge.classList.remove('badge-stamp');
  void badge.offsetWidth; // restart the CSS animation
  badge.classList.add('badge-stamp');
}

// ---------------------------------------------------------------------------
// New-lead card

function playLead(lead: Lead, done: () => void): Playing {
  const reduce = reducedMotion();
  const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    if (timer !== undefined) clearTimeout(timer);
    remove();
    if (returnFocus?.isConnected) returnFocus.focus();
    done();
  };
  const dismiss = () => {
    if (ended || layer.classList.contains('moment-leaving')) return;
    layer.classList.add('moment-leaving');
    timer = setTimeout(end, reduce ? 0 : FADE_MS);
  };
  const { layer, remove } = overlay('moment-lead', dismiss);
  if (reduce) layer.classList.add('moment-calm');

  const card = document.createElement('div');
  card.className = `lead-card lead-${lead.type}`;
  card.setAttribute('role', 'alertdialog');
  card.setAttribute('aria-labelledby', 'lead-title');
  card.setAttribute('aria-describedby', 'lead-what');

  const title = document.createElement('p');
  title.className = 'lead-title';
  title.id = 'lead-title';
  title.textContent = 'New lead';

  const body = document.createElement('div');
  body.className = 'lead-body';
  const what = document.createElement('p');
  what.className = 'lead-what';
  what.id = 'lead-what';
  const name = document.createElement('p');
  name.className = 'lead-name';
  switch (lead.type) {
    case 'source': {
      const frame = document.createElement('div');
      frame.className = 'lead-picture';
      frame.append(lead.picture());
      what.textContent = 'New source in the newsroom';
      name.textContent = lead.name;
      body.append(frame);
      break;
    }
    case 'document': {
      const folder = document.createElement('div');
      folder.className = 'lead-folder';
      folder.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.textContent = lead.title;
      folder.append(label);
      what.textContent = 'New document at the records desk';
      name.textContent = lead.title;
      body.append(folder);
      break;
    }
    case 'question':
      what.textContent = lead.forName ? `A new question for ${lead.forName}` : 'A new question';
      name.textContent = `“${lead.angle}”`;
      name.classList.add('lead-question');
      break;
  }
  const words = document.createElement('div');
  words.className = 'lead-words';
  words.append(what, name);
  body.append(words);

  const ok = document.createElement('button');
  ok.type = 'button';
  ok.className = 'primary lead-ok';
  ok.textContent = 'Noted';
  const hint = document.createElement('p');
  hint.className = 'lead-hint';
  hint.textContent = 'Click or press any key';
  const foot = document.createElement('div');
  foot.className = 'lead-foot';
  foot.append(ok, hint);

  card.append(title, body, foot);
  layer.append(card);
  ok.focus({ preventScroll: true });
  sound.play('folder');
  return { finish: end };
}
