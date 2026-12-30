/**
 * Graphics setting (T-015; NFR 3): "standard" or "low" for slower lab PCs.
 * Low renders at a lower pixel ratio with no shadows and no antialiasing.
 * Kept in localStorage so it survives reloads; falls back to standard.
 */
export type GraphicsQuality = 'standard' | 'low';

const KEY = 'viral.graphics';

export function loadGraphics(): GraphicsQuality {
  try {
    return localStorage.getItem(KEY) === 'low' ? 'low' : 'standard';
  } catch {
    return 'standard';
  }
}

export function saveGraphics(quality: GraphicsQuality): void {
  try {
    localStorage.setItem(KEY, quality);
  } catch {
    // Storage blocked: the setting lasts until the page is closed.
  }
}

/** Whether this browser can create a WebGL context at all. */
export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}
