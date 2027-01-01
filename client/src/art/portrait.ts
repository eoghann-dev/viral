/**
 * Illustrated character portraits (SVG), head and shoulders, built from the
 * character's appearance (./cast.ts) with a few expressions. Two styles:
 * `ink` (default), a newspaper caricature: a big head on a small body, inked
 * outlines, and tones as halftone dots and hatching on newsprint; and `color`,
 * the flat storybook version. Decorative: the name is always given as text.
 */
import { COLORS, type Appearance, type Expression } from './cast';

const SVG = 'http://www.w3.org/2000/svg';

/** Lightens or darkens a #rrggbb colour by `amount` (−1…1). */
export function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const value = (n >> shift) & 0xff;
    const target = amount < 0 ? 0 : 255;
    return Math.round(value + (target - value) * Math.abs(amount));
  };
  return `#${((channel(16) << 16) | (channel(8) << 8) | channel(0)).toString(16).padStart(6, '0')}`;
}

export type PortraitStyle = 'ink' | 'color';

/** Newsprint paper and ink for the `ink` style. */
export const NEWSPRINT = { paper: '#ecdcb4', ink: '#1d140c' } as const;

let patternCount = 0;

export function renderPortrait(
  look: Appearance,
  expression: Expression = 'neutral',
  className = 'portrait',
  style: PortraitStyle = 'ink',
): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 200 240');
  svg.setAttribute('class', `${className} portrait-${style}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const neck = `<rect x="88" y="138" width="24" height="26" rx="6" fill="${shade(look.skin, -0.12)}"/>`;
  const head = [
    hairBack(look),
    ears(look),
    `<ellipse cx="100" cy="108" rx="40" ry="46" fill="${look.skin}"/>`,
    hairFront(look),
    face(look, expression, style === 'color'),
    style === 'ink' ? inkNose() : '',
    facialHair(look),
    look.glasses ? glasses() : '',
    headwear(look),
  ].join('');
  if (style === 'color') {
    svg.innerHTML = [body(look), neck, head, accessory(look)].join('');
    return svg;
  }
  // Caricature: a head a fifth bigger, kept on its neck, over a narrower body.
  patternCount += 1;
  const id = `ink${patternCount}`;
  svg.innerHTML = [
    inkPatterns(id),
    `<g transform="translate(100 240) scale(0.86 0.9) translate(-100 -240)">${body(look)}${accessory(look)}</g>`,
    `<g transform="translate(100 150) scale(1.2) translate(-100 -150)">${neck}${head}</g>`,
  ].join('');
  inkOver(svg, id, [look.skin, shade(look.skin, -0.12), shade(look.skin, -0.08)]);
  return svg;
}

/** Halftone dots and hatching for the ink style (ids are unique per portrait). */
function inkPatterns(id: string): string {
  const { ink, paper } = NEWSPRINT;
  const dots = (name: string, gap: number, r: number) =>
    `<pattern id="${id}-${name}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${gap}" height="${gap}" fill="${paper}"/><circle cx="${gap / 2}" cy="${gap / 2}" r="${r}" fill="${ink}"/></pattern>`;
  const hatch = `<pattern id="${id}-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="${paper}"/><line x1="0" y1="0" x2="0" y2="5" stroke="${ink}" stroke-width="2.4"/></pattern>`;
  const cross = `<pattern id="${id}-cross" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="${paper}"/><path d="M0 0 V5 M0 0 H5" stroke="${ink}" stroke-width="2.4"/></pattern>`;
  return `<defs>${dots('light', 5, 0.9)}${dots('mid', 4.5, 1.5)}${hatch}${cross}</defs>`;
}

/**
 * Turns the colour drawing into ink: each fill becomes paper, halftone, hatching,
 * or solid ink by its lightness, and every shape gets an inked outline.
 */
function inkOver(svg: SVGSVGElement, id: string, skins: readonly string[]): void {
  const { ink, paper } = NEWSPRINT;
  for (const node of Array.from(svg.querySelectorAll('path, rect, circle, ellipse, line'))) {
    if (node.closest('pattern')) continue;
    const fill = node.getAttribute('fill');
    const stroke = node.getAttribute('stroke');
    if (node.getAttribute('opacity') !== null) {
      node.remove(); // soft colour touches (blush) have no place in ink
      continue;
    }
    if (fill && fill !== 'none') {
      // Skin is shaded one step lighter, so faces stay readable.
      node.setAttribute('fill', tone(fill, id, skins.includes(fill) ? 0.14 : 0));
      if (!stroke) {
        node.setAttribute('stroke', ink);
        node.setAttribute('stroke-width', '2.2');
        node.setAttribute('stroke-linejoin', 'round');
      }
    }
    if (stroke && stroke !== 'none') {
      node.setAttribute('stroke', lightness(stroke) > 0.8 ? paper : ink);
    }
  }
}

function tone(hex: string, id: string, lift = 0): string {
  const l = lightness(hex) + lift;
  if (l > 0.8) return NEWSPRINT.paper;
  if (l > 0.62) return `url(#${id}-light)`;
  if (l > 0.45) return `url(#${id}-mid)`;
  if (l > 0.3) return `url(#${id}-hatch)`;
  if (l > 0.18) return `url(#${id}-cross)`;
  return NEWSPRINT.ink;
}

/** Relative lightness (0–1) of a #rrggbb colour. */
function lightness(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return 0.5;
  const n = Number.parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 0xff) + 0.587 * ((n >> 8) & 0xff) + 0.114 * (n & 0xff)) / 255;
}

/** The caricaturist's nose: bigger and drawn in line. */
function inkNose(): string {
  return `<path d="M101 100 Q90 122 96 127 Q102 130 108 125" fill="none" stroke="${COLORS.ink}" stroke-width="3.4" stroke-linecap="round"/>`;
}

function body(look: Appearance): string {
  const c = look.clothes;
  const dark = shade(c, -0.25);
  const torso = `<path d="M30 240 C30 190 55 166 100 164 C145 166 170 190 170 240 Z" fill="${c}"/>`;
  switch (look.outfit) {
    case 'shirt':
      return `${torso}<path d="M84 165 L100 186 L116 165" fill="none" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>`;
    case 'polo':
      return `${torso}<path d="M82 164 L100 180 L118 164 L112 160 L100 170 L88 160 Z" fill="${shade(c, 0.2)}"/><line x1="100" y1="180" x2="100" y2="200" stroke="${dark}" stroke-width="3"/><circle cx="100" cy="190" r="2.5" fill="${COLORS.paper}"/>`;
    case 'blazer':
      return `<path d="M30 240 C30 190 55 166 100 164 C145 166 170 190 170 240 Z" fill="${c}"/><path d="M80 166 L100 240 L120 166 Z" fill="${COLORS.paper}"/><path d="M80 166 L94 200 L86 204 L72 172 Z M120 166 L106 200 L114 204 L128 172 Z" fill="${dark}"/>`;
    case 'uniform':
      return `${torso}<path d="M84 165 L100 182 L116 165" fill="none" stroke="${COLORS.paper}" stroke-width="4"/><rect x="52" y="200" width="28" height="18" rx="3" fill="${dark}"/><rect x="120" y="200" width="28" height="18" rx="3" fill="${dark}"/><rect x="40" y="186" width="120" height="6" fill="${COLORS.brick}" opacity="0.85"/>`;
    case 'apron':
      return `${torso}<path d="M70 196 L130 196 L136 240 L64 240 Z" fill="${COLORS.cream}"/><path d="M70 196 L82 168 M130 196 L118 168" stroke="${COLORS.cream}" stroke-width="5"/><rect x="86" y="212" width="28" height="14" rx="3" fill="none" stroke="${COLORS.wood}" stroke-width="2.5"/>`;
  }
}

function ears(look: Appearance): string {
  const ear = shade(look.skin, -0.08);
  return `<ellipse cx="60" cy="112" rx="8" ry="12" fill="${ear}"/><ellipse cx="140" cy="112" rx="8" ry="12" fill="${ear}"/>`;
}

function hairBack(look: Appearance): string {
  if (look.hairStyle === 'long') {
    return `<path d="M56 100 C52 150 58 190 72 200 L128 200 C142 190 148 150 144 100 Z" fill="${look.hair}"/>`;
  }
  if (look.hairStyle === 'bun') {
    return `<circle cx="100" cy="56" r="18" fill="${look.hair}"/>`;
  }
  return '';
}

function hairFront(look: Appearance): string {
  const h = look.hair;
  switch (look.hairStyle) {
    case 'bald':
      return `<path d="M62 104 C60 92 62 86 66 84 L70 108 Z M138 104 C140 92 138 86 134 84 L130 108 Z" fill="${h}"/>`;
    case 'short':
      return `<path d="M60 108 C56 66 82 56 100 56 C122 56 146 66 140 108 C136 92 128 82 118 80 C106 88 86 88 72 82 C66 88 62 96 60 108 Z" fill="${h}"/>`;
    case 'side':
      return `<path d="M60 112 C54 70 80 54 102 56 C126 58 146 72 140 112 C138 96 132 86 124 82 C110 80 90 76 70 92 C64 98 62 104 60 112 Z" fill="${h}"/><path d="M70 92 C84 74 112 72 126 82" fill="none" stroke="${shade(h, 0.2)}" stroke-width="3"/>`;
    case 'long':
      return `<path d="M58 118 C52 68 80 56 100 56 C122 56 148 68 142 118 C138 92 124 76 100 74 C82 76 70 84 64 100 Z" fill="${h}"/>`;
    case 'bun':
      return `<path d="M60 106 C58 70 82 60 100 60 C120 60 142 70 140 106 C134 86 118 76 100 76 C82 76 66 86 60 106 Z" fill="${h}"/>`;
  }
}

function face(look: Appearance, expression: Expression, withNose = true): string {
  const ink = COLORS.ink;
  // Under a cap or helmet brim the brows drop, and the eyes a little, so the
  // brows still show (T-031): they carry most of an expression.
  const hat = look.headwear !== 'none';
  const browsDown = hat ? 5 : 0;
  const eyesDown = hat ? 3 : 0;
  const brows: Record<Expression, string> = {
    neutral: 'M76 92 L92 91 M108 91 L124 92',
    happy: 'M76 90 Q84 86 92 89 M108 89 Q116 86 124 90',
    // Raised in the middle: worried.
    nervous: 'M76 94 L92 88 M108 88 L124 94',
    // Pulled down in the middle: guarded, cross.
    defensive: 'M76 88 L92 94 M108 94 L124 88',
  };
  const mouths: Record<Expression, string> = {
    neutral: `<path d="M90 133 Q100 137 110 133" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`,
    happy: `<path d="M86 128 Q100 146 114 128 Z" fill="${shade(COLORS.brick, -0.2)}"/>`,
    nervous: `<path d="M88 137 Q94 131 100 135 Q106 139 112 133" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`,
    defensive: `<path d="M89 135 L111 133" fill="none" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>`,
  };
  const pupils = (dx: number, rx: number, ry: number, cy = 104) =>
    `<ellipse cx="${84 + dx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${ink}"/><ellipse cx="${116 + dx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${ink}"/><circle cx="${86 + dx}" cy="${cy - 2}" r="1.6" fill="${COLORS.paper}"/><circle cx="${118 + dx}" cy="${cy - 2}" r="1.6" fill="${COLORS.paper}"/>`;
  const eyes: Record<Expression, string> = {
    neutral: pupils(0, 5, 6),
    // Closed and curved up: a grin.
    happy: `<path d="M78 105 Q84 99 90 105 M110 105 Q116 99 122 105" fill="none" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>`,
    // Smaller, glancing away.
    nervous: pupils(-3, 4, 5.5),
    // Narrowed under a heavy lid.
    defensive: `${pupils(0, 5, 3.5, 106)}<path d="M77 102 L91 103 M109 103 L123 102" fill="none" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>`,
  };
  const cheeks =
    expression === 'happy'
      ? `<ellipse cx="74" cy="120" rx="8" ry="4.5" fill="${COLORS.brick}" opacity="0.3"/><ellipse cx="126" cy="120" rx="8" ry="4.5" fill="${COLORS.brick}" opacity="0.3"/>`
      : '';
  const sweat =
    expression === 'nervous'
      ? `<path d="M138 ${84 + browsDown} Q134 ${92 + browsDown} 138 ${96 + browsDown} Q142 ${92 + browsDown} 138 ${84 + browsDown} Z" fill="#9fd0e0"/>`
      : '';
  return [
    `<path d="${brows[expression]}" transform="translate(0 ${browsDown})" fill="none" stroke="${shade(look.hair, -0.1)}" stroke-width="4" stroke-linecap="round"/>`,
    `<g transform="translate(0 ${eyesDown})">${eyes[expression]}</g>`,
    withNose
      ? `<path d="M100 108 Q96 120 101 122" fill="none" stroke="${shade(look.skin, -0.3)}" stroke-width="3" stroke-linecap="round"/>`
      : '',
    cheeks,
    mouths[expression],
    sweat,
  ].join('');
}

function facialHair(look: Appearance): string {
  const h = look.hair;
  if (look.facialHair === 'mustache') {
    return `<path d="M84 128 Q92 122 100 126 Q108 122 116 128 Q108 130 100 128 Q92 130 84 128 Z" fill="${h}"/>`;
  }
  if (look.facialHair === 'beard') {
    return `<path d="M64 118 C66 150 84 158 100 158 C116 158 134 150 136 118 C130 136 118 142 100 142 C82 142 70 136 64 118 Z" fill="${h}"/><path d="M86 128 Q100 122 114 128" fill="none" stroke="${h}" stroke-width="5" stroke-linecap="round"/>`;
  }
  return '';
}

function glasses(): string {
  const ink = COLORS.ink;
  return `<g fill="none" stroke="${ink}" stroke-width="3"><circle cx="84" cy="104" r="11"/><circle cx="116" cy="104" r="11"/><path d="M95 104 Q100 100 105 104 M73 102 L62 98 M127 102 L138 98"/></g>`;
}

function headwear(look: Appearance): string {
  const c = look.headwearColor;
  if (look.headwear === 'cap') {
    return `<path d="M60 92 C60 62 80 52 100 52 C120 52 140 62 140 92 Z" fill="${c}"/><path d="M60 90 Q100 82 140 90 L158 96 Q108 88 60 96 Z" fill="${shade(c, -0.25)}"/>`;
  }
  if (look.headwear === 'helmet') {
    return `<path d="M56 94 C56 56 80 44 100 44 C120 44 144 56 144 94 Z" fill="${c}"/><path d="M46 92 Q100 82 154 92 L154 100 Q100 90 46 100 Z" fill="${shade(c, -0.25)}"/><rect x="92" y="54" width="16" height="22" rx="3" fill="${COLORS.cream}"/><path d="M100 46 L100 90" stroke="${shade(c, 0.2)}" stroke-width="4"/>`;
  }
  return '';
}

function accessory(look: Appearance): string {
  switch (look.accessory) {
    case 'amulet':
      return `<path d="M82 166 Q100 196 118 166" fill="none" stroke="${COLORS.cream}" stroke-width="2"/><circle cx="100" cy="196" r="8" fill="${COLORS.teal}" stroke="${COLORS.cream}" stroke-width="2.5"/><circle cx="100" cy="196" r="3" fill="${COLORS.cream}"/>`;
    case 'necklace':
      return `<path d="M84 166 Q100 184 116 166" fill="none" stroke="${COLORS.cream}" stroke-width="3" stroke-dasharray="1 5" stroke-linecap="round"/>`;
    case 'badge':
      return `<path d="M128 194 L134 190 L140 194 L139 204 L134 208 L129 204 Z" fill="${COLORS.cream}" stroke="${shade(COLORS.cream, -0.4)}" stroke-width="1.5"/>`;
    case 'earrings':
      return `<circle cx="60" cy="126" r="3.5" fill="${COLORS.cream}"/><circle cx="140" cy="126" r="3.5" fill="${COLORS.cream}"/>`;
    case 'none':
      return '';
  }
}
