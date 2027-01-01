/**
 * The press pass on the Main Menu (T-039): the reporter's name, rank, stories
 * filed, what the next rank needs, and the badges, earned ones inked and the
 * rest faint. Everything comes from the saved career and the engine.
 */
import { BADGE_IDS, BADGES, nextRank, RANK_TITLES, rankOf, type Career } from '@viral/engine';
import { NAME_MAX, normalizeName } from '@viral/server/protocol';
import { appearanceFor } from '../art/cast';
import { renderPortrait } from '../art/portrait';
import { PAPER_NAME } from './newspaper';

export interface PressPassView {
  readonly career: Career;
  /** The saved reporter name, '' when none is set. */
  readonly name: string;
  readonly onRename: (name: string) => void;
}

/** "2 more stories and 1 more graded B or better" for the next rank, or the top. */
export function nextRankText(career: Career): string {
  const next = nextRank(career);
  if (!next) return 'Top of the masthead: there is no rank above Editor.';
  const parts: string[] = [];
  if (next.stories > 0)
    parts.push(`${next.stories} more ${next.stories === 1 ? 'story' : 'stories'}`);
  if (next.good > 0) parts.push(`${next.good} more graded B or better`);
  if (next.top > 0) parts.push(`${next.top} more graded A`);
  return `Next: ${RANK_TITLES[next.rank]}, with ${parts.join(' and ')}.`;
}

export function renderPressPass(view: PressPassView): HTMLElement {
  const { career } = view;
  const pass = document.createElement('section');
  pass.className = 'press-pass';
  pass.setAttribute('aria-labelledby', 'pass-title');

  const band = document.createElement('div');
  band.className = 'pass-band';
  const title = document.createElement('h2');
  title.id = 'pass-title';
  title.textContent = 'Press pass';
  const paper = document.createElement('span');
  paper.className = 'pass-paper';
  paper.textContent = PAPER_NAME;
  band.append(title, paper);

  const body = document.createElement('div');
  body.className = 'pass-body';
  const photo = document.createElement('span');
  photo.className = 'pass-photo';
  photo.append(renderPortrait(appearanceFor('reporter'), 'happy', 'portrait portrait-small'));

  const facts = document.createElement('dl');
  facts.className = 'pass-facts';
  const fact = (term: string, value: Node | string) => {
    const dt = document.createElement('dt');
    dt.textContent = term;
    const dd = document.createElement('dd');
    dd.append(value);
    facts.append(dt, dd);
    return dd;
  };
  const nameValue = fact('Name', '');
  renderName(nameValue, view);
  fact('Rank', RANK_TITLES[rankOf(career)]);
  fact('Stories filed', String(career.stories));
  body.append(photo, facts);

  const next = document.createElement('p');
  next.className = 'pass-next';
  next.textContent = nextRankText(career);

  const badgesTitle = document.createElement('h3');
  badgesTitle.className = 'pass-badges-title';
  badgesTitle.textContent = `Badges: ${career.badges.length} of ${BADGE_IDS.length}`;
  const badges = document.createElement('ul');
  badges.className = 'pass-badges';
  for (const id of BADGE_IDS) {
    const earned = career.badges.includes(id);
    const item = document.createElement('li');
    item.className = earned ? 'pass-badge earned' : 'pass-badge';
    item.title = BADGES[id].rule;
    item.textContent = BADGES[id].title;
    const status = document.createElement('span');
    status.className = 'visually-hidden';
    status.textContent = earned ? ' (earned)' : ` (not yet: ${BADGES[id].rule})`;
    item.append(status);
    badges.append(item);
  }

  pass.append(band, body, next, badgesTitle, badges);
  return pass;
}

/** The name, with a button to set or change it (the same name the duel lobby uses). */
function renderName(slot: HTMLElement, view: PressPassView): void {
  const show = (name: string) => {
    const text = document.createElement('span');
    text.className = name ? 'pass-name' : 'pass-name pass-name-empty';
    text.textContent = name || 'New reporter';
    const change = document.createElement('button');
    change.type = 'button';
    change.className = 'pass-rename';
    change.textContent = name ? 'Change' : 'Add your name';
    change.addEventListener('click', () => edit(name));
    slot.replaceChildren(text, ' ', change);
  };
  const edit = (name: string) => {
    const form = document.createElement('form');
    form.className = 'pass-name-form';
    const input = document.createElement('input');
    input.type = 'text';
    input.value = name;
    input.maxLength = NAME_MAX;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Reporter name');
    const save = document.createElement('button');
    save.type = 'submit';
    save.textContent = 'Save';
    const error = document.createElement('span');
    error.className = 'errors';
    error.setAttribute('role', 'alert');
    form.append(input, ' ', save, error);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const next = normalizeName(input.value);
      if (!next) {
        error.textContent = `Use 1 to ${NAME_MAX} characters.`;
        return;
      }
      view.onRename(next);
      show(next);
      slot.querySelector<HTMLButtonElement>('.pass-rename')?.focus();
    });
    slot.replaceChildren(form);
    input.focus();
  };
  show(view.name);
}
