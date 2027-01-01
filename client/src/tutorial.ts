/**
 * The tutorial's coaching (T-025): the editor's note for the next step, read
 * from the round state, so it follows whatever the player has done. Steps:
 * interview → a second source → cross-reference → a document → publish.
 */
import {
  claimEvidence,
  claimStateOf,
  evidenceOf,
  type RoundState,
  type ScenarioView,
} from '@viral/engine';
import type { HudPlace } from './ui/hud';

export const TUTORIAL_ID = 'tutorial';

export interface TutorialNote {
  /** Step number (1–5) and how many steps there are. */
  readonly step: number;
  readonly of: number;
  readonly title: string;
  readonly text: string;
}

export function tutorialNote(
  scenario: ScenarioView,
  round: RoundState,
  place: HudPlace,
): TutorialNote {
  const evidence = evidenceOf(round);
  const states = scenario.claims.map((claim) => claimStateOf(scenario, evidence, claim.id));
  const verified = states.some((s) => s === 'CORROBORATED' || s === 'DOCUMENTED');
  const documented = states.includes('DOCUMENTED');
  const twoSources = scenario.claims.some(
    (claim) => claimEvidence(scenario, evidence, claim.id).sources.length >= 2,
  );
  const note = (step: number, title: string, text: string): TutorialNote => ({
    step,
    of: 5,
    title,
    text,
  });

  if (round.interview.asked.length === 0) {
    return note(
      1,
      'Interview a source',
      'Click a person in the newsroom, or a name under Sources, and ask a question. Start with Mika: students hear things first.',
    );
  }
  if (!twoSources && !verified) {
    return note(
      2,
      'Find a second source',
      'You heard a claim, but it is Unverified: one source is not enough, and Mika is LOW reliability (one star). Ask someone else about the same thing. Coach Dante is a good start.',
    );
  }
  if (!verified) {
    return note(
      3,
      'Cross-reference',
      place === 'board'
        ? "Tie a red string between the two people who told you the claim: drag from one photo's pin to the other, or select one photo and then the other. Cross-referencing is free. Two agreeing sources, one of them MEDIUM or HIGH, make it Corroborated; LOW plus LOW does not."
        : 'Two people told you the same claim. Pick up the corkboard on the desk edge (the Fact-check board, key 3), or click the one on the wall, and tie a red string between their photos.',
    );
  }
  if (!documented) {
    return note(
      4,
      'Get the record',
      place === 'desk'
        ? 'Request the school memo. It costs time, but a strong document makes a claim Documented, the best evidence there is.'
        : 'Corroborated is good; a record is better. Open the manila folder on the desk edge (the Records desk, key 2) and request the school memo.',
    );
  }
  return note(
    5,
    'Publish',
    place === 'publish'
      ? 'Pick the headline your evidence supports, tick only the claims you verified, and write a line or two. Leave out the group-chat rumour: publishing a false claim costs a retraction.'
      : 'Your story is documented. Press Send to print (the spike on the desk edge), choose a headline, and file your front page.',
  );
}

/**
 * The step the player folded away on a narrow screen. The round screen is
 * redrawn after every action, so this survives redraws; a new step unfolds
 * the note again, because it carries new instructions.
 */
let foldedStep: number | undefined;

/**
 * The note as the editor's sticky note: beside the round screen on wide
 * displays, above it on narrow ones, where it can be folded to its title.
 */
export function renderTutorialNote(note: TutorialNote): HTMLElement {
  const box = document.createElement('aside');
  box.className = 'tutorial-note';
  box.setAttribute('aria-label', "Editor's note");
  box.setAttribute('aria-live', 'polite');
  const head = document.createElement('div');
  head.className = 'tutorial-head';
  const step = document.createElement('p');
  step.className = 'tutorial-step';
  step.textContent = `Step ${note.step} of ${note.of}`;
  const title = document.createElement('p');
  title.className = 'tutorial-title';
  title.textContent = note.title;
  const text = document.createElement('p');
  text.className = 'tutorial-text';
  text.id = 'tutorial-text';
  text.textContent = note.text;

  // Shown only on narrow screens (CSS), where the note sits above the screen.
  const fold = document.createElement('button');
  fold.type = 'button';
  fold.className = 'tutorial-fold';
  fold.setAttribute('aria-controls', text.id);
  const setFolded = (folded: boolean) => {
    box.classList.toggle('tutorial-folded', folded);
    fold.setAttribute('aria-expanded', String(!folded));
    fold.textContent = folded ? 'Show note' : 'Hide note';
  };
  setFolded(foldedStep === note.step);
  fold.addEventListener('click', () => {
    const folded = !box.classList.contains('tutorial-folded');
    foldedStep = folded ? note.step : undefined;
    setFolded(folded);
  });

  head.append(step, fold);
  box.append(head, title, text);
  return box;
}
