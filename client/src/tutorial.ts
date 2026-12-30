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
      'You heard a claim, but it is Unverified: one source is not enough, and Mika is LOW reliability. Ask someone else about the same thing. Coach Dante is a good start.',
    );
  }
  if (!verified) {
    return note(
      3,
      'Cross-reference',
      place === 'board'
        ? 'Press "Cross-reference sources" on the claim two people told you. Two agreeing sources, one of them MEDIUM or HIGH, make it Corroborated.'
        : 'Two people told you the same claim. Open the Fact-check board and link them with "Cross-reference sources".',
    );
  }
  if (!documented) {
    return note(
      4,
      'Get the record',
      place === 'desk'
        ? 'Request the school memo. It costs time, but a strong document makes a claim Documented, the best evidence there is.'
        : 'Corroborated is good; a record is better. Go to the Records desk and request the school memo.',
    );
  }
  return note(
    5,
    'Publish',
    place === 'publish'
      ? 'Pick the headline your evidence supports, tick only the claims you verified, and write a line or two. Leave out the group-chat rumour: publishing a false claim costs a retraction.'
      : 'Your story is documented. Press Publish, choose a headline, and file your front page.',
  );
}

/** The note as the editor's sticky note above the round screen. */
export function renderTutorialNote(note: TutorialNote): HTMLElement {
  const box = document.createElement('aside');
  box.className = 'tutorial-note';
  box.setAttribute('aria-label', 'Tutorial');
  box.setAttribute('aria-live', 'polite');
  const head = document.createElement('p');
  head.className = 'tutorial-step';
  head.textContent = `Editor's note · step ${note.step} of ${note.of}`;
  const title = document.createElement('p');
  title.className = 'tutorial-title';
  title.textContent = note.title;
  const text = document.createElement('p');
  text.textContent = note.text;
  box.append(head, title, text);
  return box;
}
