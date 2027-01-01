/**
 * The round's places as objects on the desk edge (T-038), in place of tabs:
 * the room key (the newsroom), a manila folder (the records desk), and a
 * corkboard (the Fact-Check Board), with keys 1 to 3; and the "Send to print"
 * spike for Publish. Each is a button whose name is its place; the drawing is
 * decoration.
 */

export type DeskObject = 'key' | 'folder' | 'corkboard' | 'spike';

const SVG = 'http://www.w3.org/2000/svg';

/** Each object drawn in a 48×36 box, as SVG markup (fixed strings, no input). */
const DRAWINGS: Readonly<Record<DeskObject, string>> = {
  // A brass room key with a paper tag on a string.
  key: `
    <path class="obj-string" d="M11 13 C9 7 15 4 19 6" />
    <rect class="obj-tag" x="17" y="2" width="12" height="8" rx="1" transform="rotate(12 23 6)" />
    <circle class="obj-brass" cx="12" cy="20" r="7.5" />
    <circle class="obj-hole" cx="12" cy="20" r="3" />
    <path class="obj-brass" d="M19 18.2 H42 V21.8 H40 V26 H37 V21.8 H35 V25 H32 V21.8 H19 Z" />`,
  // A manila folder with a tab and a sheet showing at the top.
  folder: `
    <path class="obj-manila-back" d="M4 8 H17 L20 11 H44 V32 H4 Z" />
    <rect class="obj-sheet" x="8" y="9" width="30" height="10" />
    <path class="obj-manila" d="M4 14 H44 V32 H4 Z" />
    <path class="obj-line" d="M9 20 H22" />`,
  // A corkboard in a wooden frame, two notes, and a red string between pins.
  corkboard: `
    <rect class="obj-frame" x="3" y="3" width="42" height="30" rx="1.5" />
    <rect class="obj-cork" x="6" y="6" width="36" height="24" />
    <rect class="obj-sheet" x="9" y="9" width="10" height="12" transform="rotate(-4 14 15)" />
    <rect class="obj-sheet" x="28" y="13" width="11" height="12" transform="rotate(5 33 19)" />
    <path class="obj-red-string" d="M14 10 L33 15" />
    <circle class="obj-pin" cx="14" cy="10" r="2" />
    <circle class="obj-pin" cx="33" cy="15" r="2" />`,
  // A spike on a base with pages stuck on it: filed copy, sent to print.
  spike: `
    <ellipse class="obj-base" cx="24" cy="31" rx="15" ry="3.5" />
    <path class="obj-spike" d="M24 2 L25.4 30 H22.6 Z" />
    <path class="obj-sheet" d="M11 21 L36 18 L37 25 L12 28 Z" />
    <path class="obj-sheet" d="M12 14 L35 12 L36 19 L13 21 Z" />
    <path class="obj-line" d="M15 24 H30 M16 17 H29" />`,
};

/** The drawing of `object`, hidden from screen readers. */
export function renderDeskDrawing(object: DeskObject): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', `desk-icon desk-icon-${object}`);
  svg.setAttribute('viewBox', '0 0 48 36');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  // Parsed from fixed markup above, never from player or scenario text.
  const parsed = new DOMParser().parseFromString(
    `<svg xmlns="${SVG}">${DRAWINGS[object]}</svg>`,
    'image/svg+xml',
  );
  svg.append(...Array.from(parsed.documentElement.childNodes));
  return svg;
}

/**
 * The button that puts the open object away and goes back to the newsroom
 * (T-038), in place of "Back to newsroom": "Shut the folder", "Put the board
 * down", "Put the page away".
 */
export function renderCloseObject(
  object: DeskObject,
  label: string,
  onClick: () => void,
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `secondary close-object close-${object}`;
  button.append(renderDeskDrawing(object), label);
  button.addEventListener('click', onClick);
  return button;
}

/**
 * A desk object as a button: the drawing, then its label (shown on hover, on
 * focus, for the open place, and always on touch screens) with its number key.
 */
export function renderDeskObject(
  object: DeskObject,
  label: string,
  options: { readonly shortcut?: string; readonly here?: boolean; readonly onClick: () => void },
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `desk-object desk-${object}`;
  button.append(renderDeskDrawing(object));
  const text = document.createElement('span');
  text.className = 'desk-label';
  text.textContent = label;
  if (options.shortcut) {
    button.setAttribute('aria-keyshortcuts', options.shortcut);
    const key = document.createElement('kbd');
    key.setAttribute('aria-hidden', 'true');
    key.textContent = options.shortcut;
    text.append(' ', key);
  }
  button.append(text);
  if (options.here) button.setAttribute('aria-current', 'page');
  button.addEventListener('click', options.onClick);
  return button;
}
