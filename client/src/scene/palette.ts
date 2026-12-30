/**
 * Newsroom palette (NFR 5), as Three.js colours: the seven scene and clothing
 * colours of the cast (../art/cast.ts) plus the one interaction accent.
 */
import { ACCENT_COLOR, COLORS } from '../art/cast';

const hex = (value: string) => Number.parseInt(value.slice(1), 16);

export const PALETTE = {
  ink: hex(COLORS.ink),
  cream: hex(COLORS.cream),
  paper: hex(COLORS.paper),
  wood: hex(COLORS.wood),
  teal: hex(COLORS.teal),
  brick: hex(COLORS.brick),
  navy: hex(COLORS.navy),
} as const;

/** The one interaction accent: rings under NPCs and the records desk. */
export const ACCENT = hex(ACCENT_COLOR);

export { hex };
