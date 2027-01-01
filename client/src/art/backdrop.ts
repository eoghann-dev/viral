/**
 * Interview backdrops (T-032): where each source is interviewed, drawn flat in
 * the scene palette (cast.ts COLORS) behind the ink caricature. Placeholder art
 * drawn in code, like the cast; the team's own art can replace it later.
 *
 * The drawing is 800 × 400 with the floor at y = 300. The source stands on the
 * left, so most props sit on the right, behind the speech bubble; the art is
 * kept quiet (no text, little contrast) so the figure and the paper lead.
 */
import type { Backdrop } from '@viral/engine';
import { COLORS } from './cast';
import { shade } from './portrait';

const SVG = 'http://www.w3.org/2000/svg';
const { ink, cream, paper, wood, teal, brick, navy } = COLORS;

/** A window with a sky and horizontal blinds. */
function blindWindow(x: number, y: number, w: number, h: number, sky = shade(teal, 0.55)): string {
  const blinds = Array.from(
    { length: Math.floor(h / 14) },
    (_, i) =>
      `<rect x="${x}" y="${y + 6 + i * 14}" width="${w}" height="4" fill="${shade(cream, -0.05)}" opacity="0.7"/>`,
  ).join('');
  return `<rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}" fill="${shade(wood, -0.2)}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${sky}"/>${blinds}`;
}

/** The floor from y = 300 down, with boards or tiles. */
function floor(color: string, lines = 0): string {
  const seams = Array.from(
    { length: lines },
    (_, i) =>
      `<path d="M${(i + 1) * (800 / (lines + 1))} 300 L${(i + 1) * (800 / (lines + 1)) * 1.3 - 120} 400" stroke="${shade(color, -0.15)}" stroke-width="2"/>`,
  ).join('');
  return `<rect y="300" width="800" height="100" fill="${color}"/>${seams}<rect y="296" width="800" height="6" fill="${shade(color, -0.3)}"/>`;
}

const SCENES: Record<Backdrop, () => string> = {
  // The paper's own newsroom: navy wall, a corkboard, a desk and a filing cabinet.
  newsroom: () =>
    [
      `<rect width="800" height="300" fill="${shade(navy, 0.08)}"/>`,
      blindWindow(70, 50, 170, 120, shade(navy, 0.5)),
      `<rect x="420" y="60" width="200" height="120" fill="${wood}"/><rect x="432" y="72" width="176" height="96" fill="${shade(wood, 0.25)}"/>`,
      `<rect x="450" y="84" width="46" height="34" fill="${paper}"/><rect x="510" y="96" width="40" height="50" fill="${cream}"/><rect x="562" y="80" width="34" height="28" fill="${paper}"/>`,
      `<rect x="660" y="160" width="90" height="140" fill="${teal}"/><rect x="672" y="180" width="66" height="40" fill="${shade(teal, -0.15)}"/><rect x="672" y="236" width="66" height="40" fill="${shade(teal, -0.15)}"/>`,
      `<rect x="380" y="230" width="250" height="16" fill="${shade(wood, -0.1)}"/><rect x="392" y="246" width="12" height="54" fill="${shade(wood, -0.3)}"/><rect x="606" y="246" width="12" height="54" fill="${shade(wood, -0.3)}"/>`,
      `<rect x="470" y="200" width="60" height="30" fill="${ink}"/><rect x="560" y="214" width="40" height="16" fill="${paper}"/>`,
      floor(shade(wood, -0.35), 5),
    ].join(''),

  // A chalkboard, a clock, and the backs of desks.
  classroom: () =>
    [
      `<rect width="800" height="300" fill="${shade(cream, -0.12)}"/>`,
      `<rect y="200" width="800" height="100" fill="${shade(teal, 0.35)}"/>`,
      `<rect x="330" y="50" width="400" height="160" fill="${wood}"/><rect x="342" y="62" width="376" height="136" fill="${shade(teal, -0.55)}"/>`,
      `<path d="M370 100 h120 M370 124 h180 M370 148 h90" stroke="${shade(cream, -0.1)}" stroke-width="4" stroke-linecap="round" opacity="0.6"/>`,
      `<rect x="342" y="198" width="376" height="8" fill="${shade(wood, -0.2)}"/>`,
      `<circle cx="180" cy="80" r="30" fill="${paper}" stroke="${ink}" stroke-width="5"/><path d="M180 80 V60 M180 80 H196" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`,
      `<rect x="420" y="250" width="150" height="14" fill="${shade(wood, 0.1)}"/><rect x="430" y="264" width="10" height="36" fill="${navy}"/><rect x="550" y="264" width="10" height="36" fill="${navy}"/>`,
      `<rect x="610" y="250" width="150" height="14" fill="${shade(wood, 0.1)}"/><rect x="620" y="264" width="10" height="36" fill="${navy}"/><rect x="740" y="264" width="10" height="36" fill="${navy}"/>`,
      floor(shade(cream, -0.3), 6),
    ].join(''),

  // A window with blinds, a bookshelf, a plant, and a desk with a name block.
  office: () =>
    [
      `<rect width="800" height="300" fill="${shade(cream, -0.18)}"/>`,
      `<rect y="0" width="800" height="14" fill="${shade(wood, -0.1)}"/>`,
      blindWindow(360, 50, 190, 140),
      `<rect x="600" y="40" width="150" height="260" fill="${shade(wood, -0.15)}"/>`,
      ...[70, 140, 210].map(
        (y) =>
          `<rect x="610" y="${y}" width="130" height="60" fill="${shade(wood, -0.4)}"/><rect x="616" y="${y + 14}" width="14" height="46" fill="${brick}"/><rect x="632" y="${y + 8}" width="12" height="52" fill="${navy}"/><rect x="646" y="${y + 18}" width="16" height="42" fill="${teal}"/><rect x="664" y="${y + 10}" width="12" height="50" fill="${cream}"/><rect x="700" y="${y + 30}" width="34" height="30" fill="${paper}"/>`,
      ),
      `<rect x="330" y="236" width="240" height="18" fill="${wood}"/><rect x="340" y="254" width="220" height="46" fill="${shade(wood, -0.25)}"/>`,
      `<rect x="470" y="218" width="70" height="18" fill="${shade(wood, 0.3)}"/>`,
      `<path d="M280 300 L268 240 H312 L300 300 Z" fill="${brick}"/><path d="M290 240 C270 210 250 200 256 180 M290 240 C300 200 320 190 316 170 M290 240 C290 210 280 190 290 160" stroke="${shade(teal, -0.2)}" stroke-width="10" fill="none" stroke-linecap="round"/>`,
      floor(shade(navy, 0.25), 0),
    ].join(''),

  // A covered court: bleachers, a hoop, and a polished floor.
  gym: () =>
    [
      `<rect width="800" height="300" fill="${shade(brick, 0.35)}"/>`,
      ...[0, 1, 2, 3].map(
        (i) =>
          `<rect x="0" y="${200 + i * 25}" width="800" height="12" fill="${shade(wood, -0.1 - i * 0.05)}"/>`,
      ),
      `<path d="M0 60 H800" stroke="${shade(brick, 0.1)}" stroke-width="10"/>`,
      `<rect x="560" y="40" width="140" height="90" fill="${paper}" stroke="${ink}" stroke-width="5"/><rect x="608" y="80" width="44" height="34" fill="none" stroke="${brick}" stroke-width="5"/>`,
      `<path d="M606 126 H654 L646 166 H614 Z" fill="none" stroke="${paper}" stroke-width="3"/><path d="M606 126 L620 166 M630 126 L630 166 M654 126 L640 166" stroke="${paper}" stroke-width="2"/>`,
      `<rect x="626" y="130" width="8" height="8" fill="${ink}"/>`,
      `<rect y="300" width="800" height="100" fill="${shade(wood, 0.2)}"/><path d="M0 300 H800" stroke="${shade(wood, -0.2)}" stroke-width="6"/><ellipse cx="560" cy="360" rx="160" ry="30" fill="none" stroke="${paper}" stroke-width="5" opacity="0.7"/>`,
    ].join(''),

  // Outdoors in town: low buildings, wires, a lamp post, and the road.
  street: () =>
    [
      `<rect width="800" height="300" fill="${shade(teal, 0.6)}"/>`,
      `<rect x="300" y="90" width="170" height="210" fill="${shade(brick, 0.15)}"/>`,
      `<rect x="480" y="130" width="150" height="170" fill="${shade(cream, -0.1)}"/>`,
      `<rect x="640" y="70" width="160" height="230" fill="${shade(navy, 0.3)}"/>`,
      `<rect x="0" y="150" width="290" height="150" fill="${shade(wood, 0.25)}"/>`,
      ...[
        [320, 120],
        [400, 120],
        [320, 200],
        [400, 200],
        [500, 160],
        [570, 160],
        [660, 100],
        [730, 100],
        [660, 180],
        [730, 180],
      ].map(
        ([x, y]) =>
          `<rect x="${x}" y="${y}" width="44" height="50" fill="${shade(teal, 0.35)}"/><rect x="${x}" y="${y}" width="44" height="8" fill="${ink}" opacity="0.2"/>`,
      ),
      `<path d="M0 60 Q200 90 400 64 T800 70" stroke="${ink}" stroke-width="2" fill="none"/><path d="M0 80 Q250 110 500 84 T800 96" stroke="${ink}" stroke-width="2" fill="none"/>`,
      `<rect x="250" y="40" width="10" height="260" fill="${shade(navy, -0.2)}"/><rect x="230" y="40" width="40" height="12" fill="${shade(navy, -0.2)}"/>`,
      `<rect y="296" width="800" height="104" fill="${shade(navy, -0.1)}"/><rect y="296" width="800" height="14" fill="${shade(cream, -0.3)}"/><path d="M120 360 H220 M340 360 H440 M560 360 H660" stroke="${shade(cream, -0.1)}" stroke-width="6"/>`,
    ].join(''),

  // A sari-sari store: shelves of packs, hanging snack strips, the counter grille.
  store: () =>
    [
      `<rect width="800" height="300" fill="${shade(wood, 0.15)}"/>`,
      `<rect x="300" y="30" width="470" height="200" fill="${shade(wood, -0.3)}"/>`,
      ...[50, 110, 170].map(
        (y, row) =>
          Array.from({ length: 9 }, (_, i) => {
            const colors = [brick, teal, cream, navy, paper];
            const c = colors[(i + row * 2) % colors.length]!;
            return `<rect x="${316 + i * 50}" y="${y + (i % 2) * 6}" width="38" height="${46 - (i % 2) * 6}" fill="${c}"/>`;
          }).join('') +
          `<rect x="300" y="${y + 46}" width="470" height="6" fill="${shade(wood, -0.5)}"/>`,
      ),
      ...Array.from(
        { length: 7 },
        (_, i) =>
          `<rect x="${330 + i * 64}" y="0" width="16" height="${70 + (i % 3) * 16}" fill="${i % 2 ? brick : shade(teal, 0.2)}"/>`,
      ),
      `<rect x="280" y="236" width="520" height="64" fill="${shade(brick, -0.15)}"/>`,
      ...Array.from(
        { length: 14 },
        (_, i) =>
          `<rect x="${290 + i * 36}" y="236" width="4" height="64" fill="${shade(brick, -0.4)}"/>`,
      ),
      floor(shade(cream, -0.35), 0),
    ].join(''),

  // A living room: a curtained window, a framed photo, and a sofa.
  home: () =>
    [
      `<rect width="800" height="300" fill="${shade(teal, 0.45)}"/>`,
      `<rect y="200" width="800" height="100" fill="${shade(teal, 0.3)}"/><rect y="196" width="800" height="6" fill="${paper}"/>`,
      blindWindow(420, 50, 160, 120, shade(navy, 0.55)),
      `<path d="M406 38 H594" stroke="${ink}" stroke-width="5"/><path d="M406 40 Q430 120 418 190 H440 Q450 110 454 40 Z" fill="${brick}"/><path d="M594 40 Q570 120 582 190 H560 Q550 110 546 40 Z" fill="${brick}"/>`,
      `<rect x="660" y="70" width="80" height="64" fill="${wood}"/><rect x="668" y="78" width="64" height="48" fill="${cream}"/><circle cx="700" cy="98" r="11" fill="${shade(navy, 0.3)}"/>`,
      `<rect x="380" y="220" width="330" height="60" rx="14" fill="${navy}"/><rect x="380" y="250" width="330" height="40" rx="10" fill="${shade(navy, 0.15)}"/><rect x="360" y="230" width="36" height="66" rx="12" fill="${shade(navy, -0.15)}"/><rect x="694" y="230" width="36" height="66" rx="12" fill="${shade(navy, -0.15)}"/>`,
      `<rect x="460" y="232" width="60" height="34" rx="8" fill="${cream}"/>`,
      floor(shade(wood, -0.1), 5),
    ].join(''),

  // A clinic or lab: pale walls, a curtain rail, a cabinet, and a chart.
  clinic: () =>
    [
      `<rect width="800" height="300" fill="${shade(teal, 0.7)}"/>`,
      `<rect y="170" width="800" height="130" fill="${shade(teal, 0.55)}"/>`,
      `<path d="M300 40 H780" stroke="${shade(navy, 0.2)}" stroke-width="6"/>`,
      `<path d="M320 44 Q335 150 322 300 H400 Q386 150 400 44 Z" fill="${shade(teal, 0.2)}"/><path d="M340 44 V300 M370 44 V300" stroke="${shade(teal, 0.05)}" stroke-width="3"/>`,
      `<rect x="470" y="70" width="70" height="90" fill="${paper}" stroke="${shade(navy, 0.2)}" stroke-width="4"/><path d="M482 92 H528 M482 110 H520 M482 128 H528" stroke="${shade(navy, 0.3)}" stroke-width="4"/>`,
      `<path d="M600 60 h24 v24 h24 v24 h-24 v24 h-24 v-24 h-24 v-24 h24 Z" fill="${teal}"/>`,
      `<rect x="600" y="180" width="160" height="120" fill="${paper}"/><rect x="612" y="194" width="64" height="44" fill="${shade(teal, 0.4)}"/><rect x="684" y="194" width="64" height="44" fill="${shade(teal, 0.4)}"/><rect x="612" y="246" width="136" height="44" fill="${shade(cream, -0.05)}"/>`,
      floor(shade(cream, -0.05), 7),
    ].join(''),

  // Open land: a wide sky, distant trees, tall dry grass, and a fence.
  field: () =>
    [
      `<rect width="800" height="300" fill="${shade(teal, 0.6)}"/>`,
      `<rect y="150" width="800" height="150" fill="${shade(teal, 0.25)}"/>`,
      ...[
        [380, 150, 40],
        [450, 140, 52],
        [540, 150, 36],
        [700, 146, 46],
      ].map(
        ([x, y, r]) =>
          `<rect x="${x! - 4}" y="${y}" width="8" height="30" fill="${shade(wood, -0.3)}"/><circle cx="${x}" cy="${y! - r! / 2}" r="${r}" fill="${shade(teal, -0.2)}"/>`,
      ),
      `<rect y="200" width="800" height="100" fill="${shade(wood, 0.35)}"/>`,
      ...Array.from({ length: 40 }, (_, i) => {
        const x = 300 + i * 13;
        return `<path d="M${x} 300 Q${x - 6} ${240 - (i % 4) * 10} ${x + 4} ${210 - (i % 5) * 8}" stroke="${shade(wood, i % 2 ? 0.1 : -0.1)}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      }),
      ...[320, 440, 560, 680].map(
        (x) => `<rect x="${x}" y="230" width="10" height="70" fill="${shade(wood, -0.4)}"/>`,
      ),
      `<path d="M300 246 H800 M300 272 H800" stroke="${shade(wood, -0.4)}" stroke-width="5"/>`,
      floor(shade(wood, -0.05), 0),
    ].join(''),
};

/** The backdrop behind an interview (decorative: hidden from screen readers). */
export function renderBackdrop(backdrop: Backdrop = 'newsroom'): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 800 400');
  svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
  svg.setAttribute('class', `scene-backdrop backdrop-${backdrop}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = SCENES[backdrop]();
  return svg;
}
