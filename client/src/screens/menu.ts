import type { Scenario } from '@viral/engine';
import { appearanceFor } from '../art/cast';
import { renderPortrait } from '../art/portrait';
import { todayLine } from '../ui/newspaper';

// ---------------------------------------------------------------------------
// Main Menu

export interface MainMenuView {
  readonly appTitle: string;
  readonly onSingleplayer: () => void;
  readonly onMultiplayer: () => void;
  readonly onSettings: () => void;
  readonly onExit: () => void;
  /** The reporter's press pass (T-039), beside the ad. */
  readonly pressPass?: HTMLElement;
}

/** Filler for the classifieds page around the ad (decorative, hidden from screen readers). */
const CLASSIFIEDS = [
  'LOST: black umbrella near the plaza fountain. Sentimental value. Reward offered to the honest finder.',
  'FOR SALE: second-hand typewriter, ribbon included, keys stick only a little. Make an offer.',
  'ROOM FOR RENT: near the market, own entrance, water included. Students welcome. Ask for Aling Tess.',
  'NOTICE: the barangay hall will be closed on Monday for the fiesta. Offices reopen Tuesday.',
  'WANTED: tricycle driver for the morning shift. Must know every street in town. Apply at the terminal.',
  'FOUND: one brown dog, very friendly, answers to "Bantay". Now waiting at the corner store.',
  'TUTOR: math and science, Grades 7 to 10, weekday afternoons. Reasonable rates.',
  'FOR SALE: bicycle, needs new tires, bell still rings. Cash only, no rumours please.',
  'REMINDER: water interruption Thursday, 9 a.m. to 3 p.m. Store water the night before.',
  'SEEKING: witnesses to Saturday\u2019s jeepney collision on the national road. Call the desk.',
];

/**
 * Main Menu (F12), a classifieds page: the game's own ad, circled in red pen,
 * offers Singleplayer, Multiplayer (the 1v1 lobby, T-017), Settings, and Exit.
 */
export function renderMainMenu(view: MainMenuView): HTMLElement {
  const screen = document.createElement('section');
  screen.className = 'screen main-menu';
  screen.setAttribute('aria-labelledby', 'menu-title');

  const page = document.createElement('div');
  page.className = 'classifieds';
  page.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 18; i += 1) {
    const ad = document.createElement('p');
    ad.textContent = CLASSIFIEDS[i % CLASSIFIEDS.length] ?? '';
    page.append(ad);
  }

  const ad = document.createElement('div');
  ad.className = 'menu-ad';
  const title = document.createElement('h1');
  title.id = 'menu-title';
  title.className = 'menu-ad-title';
  title.textContent = view.appTitle;
  const wanted = document.createElement('p');
  wanted.className = 'menu-ad-wanted';
  wanted.textContent = 'Wanted: reporters who check the facts';

  const photo = document.createElement('div');
  photo.className = 'menu-ad-photo';
  photo.append(renderPortrait(appearanceFor('editor'), 'neutral'));

  const copy = document.createElement('div');
  copy.className = 'menu-ad-copy';
  const pitch = document.createElement('p');
  pitch.textContent =
    'Busy newsroom seeks reporters for the deadline shift. Interview sources, request records, verify every claim.';
  const warning = document.createElement('p');
  warning.textContent = 'Rumours not accepted. Retractions not tolerated.';
  const dateline = document.createElement('p');
  dateline.className = 'menu-ad-date';
  dateline.textContent = todayLine();
  copy.append(pitch, warning, dateline);

  const nav = document.createElement('nav');
  nav.className = 'menu-ad-nav';
  nav.setAttribute('aria-label', 'Main menu');
  const item = (text: string, onClick?: () => void, note?: string) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'menu-item';
    button.textContent = text;
    if (onClick) button.addEventListener('click', onClick);
    else button.disabled = true;
    if (note) {
      const tag = document.createElement('span');
      tag.className = 'stamp stamp-warn menu-soon';
      tag.textContent = note;
      button.append(' ', tag);
    }
    return button;
  };
  nav.append(
    item('Singleplayer', view.onSingleplayer),
    item('Multiplayer', view.onMultiplayer),
    item('Settings', view.onSettings),
    item('Exit', view.onExit),
  );

  const body = document.createElement('div');
  body.className = 'menu-ad-body';
  body.append(photo, copy);
  ad.append(title, wanted, body, nav);

  // The red-pen circle around the ad.
  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  circle.setAttribute('class', 'pen-circle');
  circle.setAttribute('viewBox', '0 0 100 100');
  circle.setAttribute('preserveAspectRatio', 'none');
  circle.setAttribute('aria-hidden', 'true');
  circle.innerHTML =
    '<path pathLength="1" d="M18 7 C46 -2 88 2 95 30 C102 62 84 96 48 97 C14 98 -2 74 3 44 C7 22 22 9 44 5 C58 3 70 4 78 8"/>';

  const stage = document.createElement('div');
  stage.className = 'menu-stage';
  stage.append(ad, circle);
  screen.append(page, stage);
  if (view.pressPass) {
    screen.classList.add('has-pass');
    screen.append(view.pressPass);
  }
  return screen;
}

// ---------------------------------------------------------------------------
// Singleplayer: choose the assignment

export const RANDOM = 'random';

export interface SingleplayerView {
  readonly scenarios: readonly Scenario[];
  readonly tutorial: Scenario;
  /** RANDOM or a scenario id. */
  readonly selection: string;
  readonly onSelect: (selection: string) => void;
  readonly onStart: () => void;
  readonly onTutorial: () => void;
  readonly onBack: () => void;
}

/**
 * Singleplayer (F12): a random assignment by default, or a chosen scenario;
 * new players are pointed to the tutorial. Leads to the Scenario Brief.
 */
export function renderSingleplayer(view: SingleplayerView): HTMLElement {
  const screen = document.createElement('section');
  screen.className = 'screen menu';
  screen.setAttribute('aria-labelledby', 'singleplayer-title');

  const sheet = document.createElement('div');
  sheet.className = 'newspaper newsstand';

  const masthead = document.createElement('header');
  masthead.className = 'masthead';
  const ears = document.createElement('div');
  ears.className = 'masthead-ears';
  const left = document.createElement('span');
  left.textContent = 'Singleplayer';
  const right = document.createElement('span');
  right.textContent = 'Morning edition';
  ears.append(left, right);
  const title = document.createElement('h1');
  title.id = 'singleplayer-title';
  title.className = 'masthead-name';
  title.textContent = 'Assignment desk';
  const dateline = document.createElement('div');
  dateline.className = 'masthead-dateline';
  const date = document.createElement('span');
  date.textContent = todayLine();
  const tagline = document.createElement('span');
  tagline.className = 'menu-tagline';
  tagline.textContent = 'Get the tip. Check the facts. Publish before the deadline.';
  dateline.append(date, tagline);
  masthead.append(ears, title, dateline);

  // The tutorial, offered first to new players.
  const tutorial = document.createElement('div');
  tutorial.className = 'tutorial-offer';
  const tutorialText = document.createElement('p');
  const strong = document.createElement('strong');
  strong.textContent = 'New to the newsroom? ';
  tutorialText.append(
    strong,
    `${view.tutorial.title.replace(/^Tutorial:\s*/, '')}: a short first story, with the editor guiding each step.`,
  );
  const tutorialButton = document.createElement('button');
  tutorialButton.type = 'button';
  tutorialButton.className = 'secondary';
  tutorialButton.textContent = 'Play the tutorial';
  tutorialButton.addEventListener('click', view.onTutorial);
  tutorial.append(tutorialText, tutorialButton);

  const choices = document.createElement('fieldset');
  choices.className = 'scenario-choice';
  const legend = document.createElement('legend');
  legend.textContent = "Today's assignments";
  choices.append(legend);
  const option = (
    value: string,
    kickerText: string,
    headline: string,
    deck: string,
    faces: readonly string[],
  ) => {
    const id = `scenario-${value}`;
    const box = document.createElement('div');
    box.className = 'scenario-option';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'scenario';
    input.id = id;
    input.value = value;
    input.checked = value === view.selection;
    input.addEventListener('change', () => {
      if (input.checked) view.onSelect(value);
    });
    const label = document.createElement('label');
    label.htmlFor = id;
    const kicker = document.createElement('span');
    kicker.className = 'scenario-kicker';
    kicker.textContent = kickerText;
    const name = document.createElement('span');
    name.className = 'scenario-title';
    name.textContent = headline;
    const tip = document.createElement('span');
    tip.className = 'scenario-tip';
    tip.textContent = deck;
    const cast = document.createElement('span');
    cast.className = 'scenario-cast';
    for (const npcId of faces) {
      const face = document.createElement('span');
      face.className = 'scenario-face';
      face.append(renderPortrait(appearanceFor(npcId), 'neutral', 'portrait portrait-small'));
      cast.append(face);
    }
    label.append(kicker, name, tip, cast);
    box.append(input, label);
    choices.append(box);
  };
  option(
    RANDOM,
    'Default',
    'Random assignment',
    'The desk picks a story for you. You find out what it is on the brief.',
    [],
  );
  view.scenarios.forEach((scenario, index) => {
    // The sources on the record at the start (hidden ones stay a surprise).
    const faces = scenario.npcs
      .filter((n) => !n.hidden && !n.anonymous)
      .slice(0, 5)
      .map((n) => n.id);
    option(scenario.id, `Assignment ${index + 1}`, scenario.title, scenario.tip, faces);
  });

  const start = document.createElement('button');
  start.type = 'button';
  start.className = 'primary';
  start.textContent = 'Play';
  start.addEventListener('click', view.onStart);
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'secondary';
  back.textContent = 'Back';
  back.addEventListener('click', view.onBack);
  const actions = document.createElement('div');
  actions.className = 'menu-actions';
  actions.append(start, back);

  sheet.append(masthead, tutorial, choices, actions);
  screen.append(sheet);
  return screen;
}

// ---------------------------------------------------------------------------
// Exit

/** Shown when the browser will not let the game close its own tab. */
export function renderExit(appTitle: string, onBack: () => void): HTMLElement {
  const screen = document.createElement('section');
  screen.className = 'screen exit';
  screen.setAttribute('aria-labelledby', 'exit-title');
  const sheet = document.createElement('div');
  sheet.className = 'newspaper';
  const title = document.createElement('h1');
  title.id = 'exit-title';
  title.className = 'np-headline';
  title.textContent = 'Thanks for reading';
  const text = document.createElement('p');
  text.textContent = `That's the last edition of ${appTitle} for today. You can close this tab now.`;
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'secondary';
  back.textContent = 'Back to the main menu';
  back.addEventListener('click', onBack);
  sheet.append(title, text, back);
  screen.append(sheet);
  return screen;
}
