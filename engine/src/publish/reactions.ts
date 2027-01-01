/**
 * Reader reactions after publishing (T-036): what the feed says once the page
 * has printed, chosen from each claim's outcome. Flavour and debrief only: it
 * never changes the score. The pick is a pure function of the scenario and the
 * scored page, so a replay of the same page and both screens of a duel show
 * the same reactions.
 */
import type { Claim, ReactionOutcome, Scenario, TruthStatus } from '../scenario/types';
import type { RetractionCode } from './retractions';
import type { FrontPage, ScoreBreakdown } from './scorer';

export interface Reaction {
  /** A correction the paper prints for a retraction, or a reader's post. */
  readonly kind: 'correction' | 'reader';
  readonly claimId: string;
  readonly outcome: ReactionOutcome;
  readonly author: string;
  readonly text: string;
}

/** At most this many reactions; corrections are always kept, whatever the limit. */
export const REACTION_LIMIT = 6;

/** Who prints a correction: the paper itself. */
export const CORRECTION_AUTHOR = 'The Viral Gazette';

/** The paper's correction for each retraction reason: always shown (T-036). */
export const CORRECTION_TEXT: Readonly<Record<RetractionCode, string>> = {
  FALSE_PUBLISHED_AS_TRUE:
    'Correction: we reported this as fact. It is false. We regret the error.',
  WRONG_SIDE:
    'Correction: we reported one side of a disputed claim as fact, and it was the wrong side. We regret the error.',
  SINGLE_LOW_SOURCE:
    'Correction: we reported this on the word of one unreliable source, without checking it. We have withdrawn it.',
};

/**
 * Generic reader lines, used when a scenario writes none for a claim and
 * outcome. What was stated (PUBLISHED_TRUE) and what was left out read
 * differently for a true claim, a false one, and one still contested.
 */
export const GENERIC_REACTIONS: Readonly<Record<string, readonly string[]>> = {
  // Whether the page checked it is the editor's verdict, not the readers' (T-036).
  'PUBLISHED_TRUE:TRUE': [
    'So that is what really happened. Sharing this one.',
    'Saved. This is the version I am sending to the family group chat.',
    'This matches what my neighbours saw.',
  ],
  'PUBLISHED_TRUE:FALSE': [
    'So it was fake all along. Glad someone looked into it.',
    'Thank you for checking. I almost shared the rumour.',
    'Sending this to everyone who forwarded the original post.',
  ],
  PUBLISHED_FALSE: [
    'Hmm, that is not the whole story. I heard the other side too.',
    'Only one side again? People on our street say otherwise.',
    'Is this settled? It still sounds disputed to me.',
  ],
  RETRACTED: [
    'I already shared this to three group chats. Now what?',
    'Deleted my share. Check first next time, please.',
    'A correction is fine, but people already believed it.',
  ],
  BOTH_SIDES: [
    'At least they showed both sides instead of picking one.',
    'Fair. It is still disputed, and they said so.',
    'Both sides, with sources. I can decide for myself.',
  ],
  'LEFT_OUT:TRUE': [
    'Why is nobody reporting this part? It really happened.',
    'Still waiting for someone to write about this.',
    'They missed something important here.',
  ],
  'LEFT_OUT:FALSE': [
    'Good that they did not run that rumour.',
    'Notice how the serious papers did not print that one.',
    'No story on it? Makes sense. It never checked out.',
  ],
  'LEFT_OUT:CONTESTED': [
    'Nothing on this yet. Probably still being checked.',
    'I guess nobody could confirm it either way.',
    'Still unclear. I will wait for a proper report.',
  ],
};

/** Readers, for lines without an author. */
export const GENERIC_AUTHORS = [
  '@tita.baby',
  '@kuya.mark',
  '@ate.joy',
  '@lolo.ben',
  '@mang.tonyo',
  '@iskolar.ng.bayan',
  '@nanay.cel',
  '@jomar.rides',
] as const;

/** What became of `claim` on this page (the outcomes are described in types.ts). */
export function outcomeOf(claim: Claim, breakdown: ScoreBreakdown): ReactionOutcome {
  const published = breakdown.claims.find((c) => c.claimId === claim.id);
  if (!published) return 'LEFT_OUT';
  if (breakdown.retractions.some((r) => r.claimId === claim.id)) return 'RETRACTED';
  if (published.bothSides) return 'BOTH_SIDES';
  // A one-sided page presents the side chosen on the board, or else states the claim.
  const presented = published.sideCheck?.chosen ?? 'TRUE';
  return presented === claim.truthStatus ? 'PUBLISHED_TRUE' : 'PUBLISHED_FALSE';
}

/**
 * The feed's reactions to a printed page: first the paper's correction for
 * each retraction, then one reader post per published claim (front-page
 * order), then one per claim left out (scenario order), at most
 * REACTION_LIMIT in all, corrections always included.
 */
export function readerReactions(
  scenario: Scenario,
  page: FrontPage,
  breakdown: ScoreBreakdown,
): Reaction[] {
  const seed = [
    scenario.id,
    page.headline,
    page.claimIds.join(','),
    (page.bothSides ?? []).join(','),
  ].join('|');
  const claim = (id: string) => scenario.claims.find((c) => c.id === id);

  const corrections: Reaction[] = breakdown.retractions.map((retraction) => ({
    kind: 'correction',
    claimId: retraction.claimId,
    outcome: 'RETRACTED',
    author: CORRECTION_AUTHOR,
    text: CORRECTION_TEXT[retraction.code],
  }));

  const published = breakdown.claims.map((c) => claim(c.claimId));
  const leftOut = scenario.claims.filter((c) => !breakdown.claims.some((p) => p.claimId === c.id));
  const readers = [...published, ...leftOut]
    .filter((c): c is Claim => c !== undefined)
    .map((c) => readerPost(c, outcomeOf(c, breakdown), seed));

  return [...corrections, ...readers.slice(0, Math.max(0, REACTION_LIMIT - corrections.length))];
}

function readerPost(claim: Claim, outcome: ReactionOutcome, seed: string): Reaction {
  const key = `${seed}|${claim.id}|${outcome}`;
  const written = (claim.reactions ?? []).filter((line) => line.outcome === outcome);
  if (written.length > 0) {
    const line = written[hash(key) % written.length]!;
    return {
      kind: 'reader',
      claimId: claim.id,
      outcome,
      author: line.author ?? pickAuthor(key),
      text: line.text,
    };
  }
  const lines = GENERIC_REACTIONS[genericKey(outcome, claim.truthStatus)]!;
  return {
    kind: 'reader',
    claimId: claim.id,
    outcome,
    author: pickAuthor(key),
    text: lines[hash(key) % lines.length]!,
  };
}

function genericKey(outcome: ReactionOutcome, truth: TruthStatus): string {
  if (outcome === 'LEFT_OUT') return `LEFT_OUT:${truth}`;
  // PUBLISHED_TRUE is never reached by a still-contested claim (types.ts).
  if (outcome === 'PUBLISHED_TRUE')
    return truth === 'FALSE' ? 'PUBLISHED_TRUE:FALSE' : 'PUBLISHED_TRUE:TRUE';
  return outcome;
}

function pickAuthor(key: string): string {
  return GENERIC_AUTHORS[hash(`${key}|author`) % GENERIC_AUTHORS.length]!;
}

/** FNV-1a, 32-bit: a small, stable string hash, so the pick has no randomness (NFR 1). */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
