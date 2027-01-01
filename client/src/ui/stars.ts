/**
 * Source reliability as stars (T-037): one for LOW, two for MEDIUM, three for
 * HIGH. The word stays for screen readers and as a tooltip, so the stars are
 * never the only way to tell.
 */
import type { Reliability } from '@viral/engine';

export const STARS: Readonly<Record<Reliability, number>> = { LOW: 1, MEDIUM: 2, HIGH: 3 };

const SVG = 'http://www.w3.org/2000/svg';
/** A five-pointed star in a 20×20 box. */
const STAR_PATH = 'M10 1.6l2.5 5.4 5.9.7-4.4 4 1.2 5.8L10 14.6l-5.2 2.9 1.2-5.8-4.4-4 5.9-.7z';

/** "MEDIUM reliability": what the stars say in words. */
export function reliabilityWords(reliability: Reliability): string {
  return `${reliability} reliability`;
}

/** Three stars, `STARS[reliability]` of them filled, with the word for screen readers. */
export function renderStars(reliability: Reliability): HTMLElement {
  const stars = document.createElement('span');
  stars.className = `stars stars-${STARS[reliability]}`;
  stars.title = reliabilityWords(reliability);
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'stars-icon');
  svg.setAttribute('viewBox', '0 0 62 20');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (let i = 0; i < 3; i += 1) {
    const star = document.createElementNS(SVG, 'path');
    star.setAttribute('d', STAR_PATH);
    star.setAttribute('transform', `translate(${i * 21} 0)`);
    star.setAttribute('class', i < STARS[reliability] ? 'star star-on' : 'star');
    svg.append(star);
  }
  const words = document.createElement('span');
  words.className = 'visually-hidden';
  words.textContent = reliabilityWords(reliability);
  stars.append(svg, words);
  return stars;
}
