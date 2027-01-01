import { loadSoundSettings, saveSoundSettings, type SoundSettings } from './settings';

/**
 * Sound effects and newsroom ambience (T-026), synthesized with the Web Audio
 * API: there are no sound files to download, license, or cache, so the game
 * sounds the same offline (NFR 6) and adds no download (see CREDITS.md).
 *
 * Browsers only allow audio after the player interacts with the page, so the
 * AudioContext is created on the first click or key press; until then every
 * call is a silent no-op. If audio is unavailable or blocked, the game stays
 * silent with no errors.
 */
export type Effect =
  'click' | 'key' | 'bell' | 'tick' | 'tock' | 'typewriter' | 'stamp' | 'folder' | 'pin' | 'print';

export interface PlayOptions {
  /** For 'typewriter': how much text is being typed (more text, more keys). */
  readonly length?: number;
}

/** When the stamp animation (style.css, stamp-down) visibly hits the paper. */
const STAMP_HIT_MS = 240;
/** Several badges stamp in one redraw (HUD and board): one thud for all of them. */
const STAMP_DEDUPE_MS = 200;
/** The crossfade at the end of the ambience loop. */
const LOOP_FADE_S = 0.05;

class SoundBoard {
  private settings: SoundSettings = loadSoundSettings();
  private ctx: AudioContext | undefined;
  private master: GainNode | undefined;
  private effects: GainNode | undefined;
  private ambienceBus: GainNode | undefined;
  private noise: AudioBuffer | undefined;
  private ambienceWanted = false;
  private ambience: { stop: () => void } | undefined;
  private lastStamp = 0;

  get current(): SoundSettings {
    return this.settings;
  }

  /** Changes and saves the settings; they apply at once. */
  update(settings: SoundSettings): void {
    this.settings = settings;
    saveSoundSettings(settings);
    this.applyVolumes();
  }

  /** Creates the audio graph. Call only from a user gesture (autoplay rules). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {});
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    try {
      const ctx = new AudioContext();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      this.effects = ctx.createGain();
      this.effects.connect(this.master);
      this.ambienceBus = ctx.createGain();
      this.ambienceBus.connect(this.master);
      this.noise = whiteNoise(ctx, 2);
      this.applyVolumes();
      ctx.resume().catch(() => {});
      if (this.ambienceWanted) this.startAmbience();
    } catch {
      this.ctx = undefined;
    }
  }

  /** Pauses all audio while the tab is hidden. */
  setHidden(hidden: boolean): void {
    if (!this.ctx) return;
    (hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
  }

  /** The newsroom murmur: on during a round, off on Pause, Results, and menus. */
  setAmbience(on: boolean): void {
    this.ambienceWanted = on;
    if (on) this.startAmbience();
    else this.stopAmbience();
  }

  play(effect: Effect, options: PlayOptions = {}): void {
    const { ctx, effects, noise } = this;
    if (!ctx || !effects || !noise || ctx.state !== 'running') return;
    if (this.settings.muted || this.settings.master === 0 || this.settings.effects === 0) return;
    const now = ctx.currentTime;
    const voice: Voice = { ctx, out: effects, noise };
    switch (effect) {
      case 'click':
        return keyClack(voice, now, 0.35);
      case 'key': // one letter of a reply typing out (T-028)
        return keyClack(voice, now, 0.45 + Math.random() * 0.3);
      case 'bell':
        return bell(voice, now, 0.16);
      case 'tick': // the deadline clock in the last two minutes (T-029)
        return clockTick(voice, now, 1);
      case 'tock':
        return clockTick(voice, now, 0.8);
      case 'typewriter':
        return typewriter(voice, now, options.length ?? 40);
      case 'stamp': {
        const at = performance.now();
        if (at - this.lastStamp < STAMP_DEDUPE_MS) return;
        this.lastStamp = at;
        return stamp(voice, now + (reducedMotion() ? 0 : STAMP_HIT_MS / 1000));
      }
      case 'folder':
        return rustle(voice, now);
      case 'pin':
        return pin(voice, now);
      case 'print':
        return press(voice, now);
    }
  }

  private applyVolumes(): void {
    const { ctx, master, effects, ambienceBus } = this;
    if (!ctx || !master || !effects || !ambienceBus) return;
    const { muted } = this.settings;
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(muted ? 0 : this.settings.master, now, 0.02);
    effects.gain.setTargetAtTime(this.settings.effects, now, 0.02);
    ambienceBus.gain.setTargetAtTime(this.settings.ambience, now, 0.02);
  }

  private startAmbience(): void {
    const { ctx, ambienceBus, noise } = this;
    if (this.ambience || !ctx || !ambienceBus || !noise) return;
    this.ambience = newsroomAmbience({ ctx, out: ambienceBus, noise });
  }

  private stopAmbience(): void {
    this.ambience?.stop();
    this.ambience = undefined;
  }
}

/** The game's one sound board. */
export const sound = new SoundBoard();

let installed = false;

/**
 * Starts audio on the first click or key press, plays a soft key clack for
 * every button press, and pauses audio while the tab is hidden.
 */
export function installSound(): void {
  if (installed) return;
  installed = true;
  const unlock = () => sound.unlock();
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('keydown', unlock, true);
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest('button, [role="button"], summary');
      if (button && !button.matches(':disabled, [aria-disabled="true"]')) sound.play('click');
    },
    true,
  );
  document.addEventListener('visibilitychange', () => sound.setHidden(document.hidden));
}

// ---------------------------------------------------------------------------
// Recipes. Each schedules a few short-lived nodes that disconnect themselves
// when they stop, so nothing accumulates over a long round.

interface Voice {
  readonly ctx: AudioContext;
  readonly out: AudioNode;
  readonly noise: AudioBuffer;
}

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function whiteNoise(ctx: AudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A burst of noise through a filter, with a fast attack and an exponential decay. */
function noiseHit(
  { ctx, out, noise }: Voice,
  at: number,
  options: {
    readonly type: BiquadFilterType;
    readonly frequency: number;
    readonly q?: number;
    readonly gain: number;
    readonly decay: number;
  },
): void {
  const source = ctx.createBufferSource();
  source.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = options.type;
  filter.frequency.value = options.frequency;
  filter.Q.value = options.q ?? 1;
  const gain = envelope(ctx, at, options.gain, options.decay);
  source.connect(filter).connect(gain).connect(out);
  // Start somewhere random in the buffer so repeated hits do not sound identical.
  source.start(at, Math.random() * (noise.duration - 0.5));
  source.stop(at + options.decay * 6 + 0.02);
  source.onended = () => gain.disconnect();
}

/** A pitched tone that slides from one frequency to another and decays. */
function tone(
  { ctx, out }: Voice,
  at: number,
  options: {
    readonly type?: OscillatorType;
    readonly from: number;
    readonly to?: number;
    readonly glide?: number;
    readonly gain: number;
    readonly decay: number;
  },
): void {
  const osc = ctx.createOscillator();
  osc.type = options.type ?? 'sine';
  osc.frequency.setValueAtTime(options.from, at);
  if (options.to)
    osc.frequency.exponentialRampToValueAtTime(options.to, at + (options.glide ?? 0.1));
  const gain = envelope(ctx, at, options.gain, options.decay);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + options.decay * 6 + 0.02);
  osc.onended = () => gain.disconnect();
}

function envelope(ctx: AudioContext, at: number, peak: number, decay: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), at + 0.004);
  gain.gain.setTargetAtTime(0.0001, at + 0.004, decay);
  return gain;
}

/** One typewriter key: a bright clack with a small body thump. */
function keyClack(voice: Voice, at: number, level = 1): void {
  noiseHit(voice, at, {
    type: 'bandpass',
    frequency: 2600 + Math.random() * 1800,
    q: 1.6,
    gain: 0.5 * level,
    decay: 0.012,
  });
  tone(voice, at, {
    from: 190 + Math.random() * 40,
    to: 90,
    glide: 0.03,
    gain: 0.25 * level,
    decay: 0.015,
  });
}

/** A reply being typed: a run of keys at an uneven pace, then the carriage bell. */
function typewriter(voice: Voice, at: number, length: number): void {
  const keys = Math.max(4, Math.min(18, Math.ceil(length / 6)));
  let t = at;
  for (let i = 0; i < keys; i++) {
    keyClack(voice, t, 0.6 + Math.random() * 0.4);
    t += 0.045 + Math.random() * 0.05;
    if (Math.random() < 0.12) t += 0.08; // a pause, as between words
  }
  bell(voice, t + 0.03, 0.18);
}

function bell(voice: Voice, at: number, level: number): void {
  tone(voice, at, { from: 1760, gain: level, decay: 0.25 });
  tone(voice, at, { from: 2637, gain: level * 0.4, decay: 0.15 });
}

/** A wall clock: a short woody tick (pitch 1) or a slightly lower tock. */
function clockTick(voice: Voice, at: number, pitch: number): void {
  noiseHit(voice, at, {
    type: 'bandpass',
    frequency: 3200 * pitch,
    q: 4,
    gain: 0.35,
    decay: 0.006,
  });
  tone(voice, at, { from: 1300 * pitch, to: 900 * pitch, glide: 0.02, gain: 0.18, decay: 0.01 });
}

/** A rubber stamp hitting the desk: a low thud with a papery slap. */
function stamp(voice: Voice, at: number): void {
  tone(voice, at, { from: 150, to: 45, glide: 0.12, gain: 0.9, decay: 0.07 });
  noiseHit(voice, at, { type: 'lowpass', frequency: 900, gain: 0.7, decay: 0.03 });
  noiseHit(voice, at + 0.005, { type: 'highpass', frequency: 3500, gain: 0.15, decay: 0.01 });
}

/** A manila folder opening: a few soft paper rustles. */
function rustle(voice: Voice, at: number): void {
  const bumps = [0, 0.06, 0.13, 0.2];
  bumps.forEach((offset, i) =>
    noiseHit(voice, at + offset + Math.random() * 0.02, {
      type: 'bandpass',
      frequency: 1400 + Math.random() * 1600,
      q: 0.7,
      gain: 0.35 - i * 0.06,
      decay: 0.03 + Math.random() * 0.02,
    }),
  );
}

/** A push pin going into cork: a tick, then a soft dull tap. */
function pin(voice: Voice, at: number): void {
  tone(voice, at, { from: 2400, to: 1500, glide: 0.02, gain: 0.3, decay: 0.012 });
  noiseHit(voice, at, { type: 'highpass', frequency: 4000, gain: 0.2, decay: 0.008 });
  noiseHit(voice, at + 0.05, { type: 'lowpass', frequency: 600, gain: 0.45, decay: 0.02 });
}

/** Sent to print: the press turns over a few times, then the bell. */
function press(voice: Voice, at: number): void {
  for (let i = 0; i < 6; i++) {
    const t = at + i * 0.11;
    tone(voice, t, { type: 'triangle', from: 95, to: 60, glide: 0.06, gain: 0.5, decay: 0.04 });
    noiseHit(voice, t, { type: 'lowpass', frequency: 1200, gain: 0.35, decay: 0.03 });
    noiseHit(voice, t + 0.05, { type: 'bandpass', frequency: 3000, q: 2, gain: 0.12, decay: 0.01 });
  }
  bell(voice, at + 6 * 0.11 + 0.05, 0.3);
}

/**
 * The newsroom: a low murmur that slowly swells, with distant typing now and
 * then. Runs until stopped; the murmur fades in and out instead of cutting.
 */
function newsroomAmbience(voice: Voice): { stop: () => void } {
  const { ctx, out } = voice;
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, ctx.currentTime);
  bus.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
  bus.connect(out);

  const murmur = ctx.createBufferSource();
  murmur.buffer = brownNoise(ctx, 4);
  murmur.loop = true;
  murmur.loopStart = 0;
  murmur.loopEnd = murmur.buffer.duration - LOOP_FADE_S;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 450;
  const level = ctx.createGain();
  level.gain.value = 0.22;
  // A slow swell, like a room of people talking on and off.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.08;
  const depth = ctx.createGain();
  depth.gain.value = 0.07;
  lfo.connect(depth).connect(level.gain);
  murmur.connect(lowpass).connect(level).connect(bus);
  murmur.start();
  lfo.start();

  // Distant typing: short runs of quiet, muffled keys every few seconds.
  const far = ctx.createBiquadFilter();
  far.type = 'lowpass';
  far.frequency.value = 1500;
  const farLevel = ctx.createGain();
  farLevel.gain.value = 0.18;
  far.connect(farLevel).connect(bus);
  const distant: Voice = { ...voice, out: far };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    timer = setTimeout(
      () => {
        if (ctx.state === 'running') {
          let t = ctx.currentTime + 0.05;
          const keys = 3 + Math.floor(Math.random() * 10);
          for (let i = 0; i < keys; i++) {
            keyClack(distant, t, 0.5 + Math.random() * 0.5);
            t += 0.06 + Math.random() * 0.08;
          }
        }
        schedule();
      },
      1500 + Math.random() * 4500,
    );
  };
  schedule();

  return {
    stop: () => {
      if (timer !== undefined) clearTimeout(timer);
      const now = ctx.currentTime;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setTargetAtTime(0.0001, now, 0.15);
      murmur.stop(now + 1);
      lfo.stop(now + 1);
      murmur.onended = () => bus.disconnect();
    },
  };
}

/** Brown noise that loops without a click: its loop ends `LOOP_FADE_S` before the buffer does. */
function brownNoise(ctx: AudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  // Blend the tail into the head: the sample after the loop end then follows on smoothly.
  const fade = Math.floor(ctx.sampleRate * LOOP_FADE_S);
  const tail = data.length - fade;
  for (let i = 0; i < fade; i++) {
    const mix = i / fade;
    data[i] = (data[i] ?? 0) * mix + (data[tail + i] ?? 0) * (1 - mix);
  }
  return buffer;
}
