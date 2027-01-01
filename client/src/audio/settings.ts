/**
 * Sound settings (T-026): master, effects, and ambience volume (0 to 1) and a
 * mute toggle. Kept in localStorage so they survive reloads; anything missing
 * or malformed falls back to the defaults.
 */
export interface SoundSettings {
  readonly master: number;
  readonly effects: number;
  readonly ambience: number;
  readonly muted: boolean;
}

export const DEFAULT_SOUND: SoundSettings = {
  master: 0.8,
  effects: 0.8,
  ambience: 0.5,
  muted: false,
};

const KEY = 'viral.sound';

export function loadSoundSettings(): SoundSettings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? parseSoundSettings(JSON.parse(raw)) : DEFAULT_SOUND;
  } catch {
    return DEFAULT_SOUND;
  }
}

export function saveSoundSettings(settings: SoundSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage blocked: the settings last until the page is closed.
  }
}

/** Reads stored settings, clamping volumes to 0–1 and defaulting what is missing. */
export function parseSoundSettings(value: unknown): SoundSettings {
  const stored =
    typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  return {
    master: volume(stored.master, DEFAULT_SOUND.master),
    effects: volume(stored.effects, DEFAULT_SOUND.effects),
    ambience: volume(stored.ambience, DEFAULT_SOUND.ambience),
    muted: typeof stored.muted === 'boolean' ? stored.muted : DEFAULT_SOUND.muted,
  };
}

function volume(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : fallback;
}
