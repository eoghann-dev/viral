/**
 * Reporter career (T-039): badges earned from a finished round, and a rank
 * that rises with stories filed and the editor's grades. Pure: the client
 * saves the career on the device (it works offline) and passes it back in.
 * The thresholds are recorded in docs/specs/decisions.md.
 */
import { gradeOf, type Grade } from '../publish/grade';
import type { ScoreBreakdown } from '../publish/scorer';
import type { Scenario } from '../scenario/types';
import { claimEvidence, type PlayerEvidence } from '../verification/claimState';

export const BADGE_IDS = [
  'NO_RETRACTIONS',
  'THREE_SOURCES',
  'FILED_EARLY',
  'ON_THE_RECORD',
  'BOTH_SIDES',
  'NO_BAIT',
  'FRONT_PAGE',
] as const;
export type BadgeId = (typeof BADGE_IDS)[number];

/** Each badge's name and what earns it, as the press pass and Results show them. */
export const BADGES: Readonly<Record<BadgeId, { readonly title: string; readonly rule: string }>> =
  {
    NO_RETRACTIONS: { title: 'No retractions', rule: 'File a page with nothing to correct.' },
    THREE_SOURCES: {
      title: 'Three-source story',
      rule: 'Publish a claim backed by three or more sources or records.',
    },
    FILED_EARLY: {
      title: 'Filed early, still accurate',
      rule: 'File with at least half the deadline left and earn the speed bonus.',
    },
    ON_THE_RECORD: { title: 'On the record', rule: 'Make every claim on the page Documented.' },
    BOTH_SIDES: { title: 'Both sides', rule: 'Publish a disputed claim with both sides.' },
    NO_BAIT: {
      title: "Didn't take the bait",
      rule: 'Keep every false rumour in the story off the page as fact.',
    },
    FRONT_PAGE: { title: 'Front-page material', rule: 'Earn an A from the editor.' },
  };

/** Supporting sources or records a claim needs for the Three-source badge. */
export const THREE_SOURCES = 3;
/** Share of the deadline still left for Filed early. */
export const FILED_EARLY_SHARE = 0.5;

/** What a filed page has earned, in BADGE_IDS order. */
export function badgesFor(
  scenario: Scenario,
  evidence: PlayerEvidence,
  breakdown: ScoreBreakdown,
  timeRemaining: number,
): BadgeId[] {
  const earned = new Set<BadgeId>();
  const { claims, retractions, secondary } = breakdown;
  if (retractions.length === 0) earned.add('NO_RETRACTIONS');

  const backing = (claimId: string) => {
    const gathered = claimEvidence(scenario, evidence, claimId);
    return (
      gathered.sources.filter((s) => s.stance === 'support').length +
      gathered.documents.filter((d) => d.stance === 'support').length
    );
  };
  if (claims.some((c) => backing(c.claimId) >= THREE_SOURCES)) earned.add('THREE_SOURCES');

  if (timeRemaining >= scenario.deadlineSeconds * FILED_EARLY_SHARE && secondary.speedBonus > 0) {
    earned.add('FILED_EARLY');
  }
  if (claims.length > 0 && claims.every((c) => c.state === 'DOCUMENTED')) {
    earned.add('ON_THE_RECORD');
  }
  if (claims.some((c) => c.bothSides)) earned.add('BOTH_SIDES');

  // Only a story with a false rumour in it can be resisted.
  const hasRumour = scenario.claims.some((c) => c.truthStatus === 'FALSE');
  if (hasRumour && !retractions.some((r) => r.code === 'FALSE_PUBLISHED_AS_TRUE')) {
    earned.add('NO_BAIT');
  }
  if (gradeOf(breakdown).grade === 'A') earned.add('FRONT_PAGE');
  return BADGE_IDS.filter((id) => earned.has(id));
}

export const RANKS = ['INTERN', 'STAFF', 'SENIOR', 'EDITOR'] as const;
export type Rank = (typeof RANKS)[number];

export const RANK_TITLES: Readonly<Record<Rank, string>> = {
  INTERN: 'Intern',
  STAFF: 'Staff reporter',
  SENIOR: 'Senior reporter',
  EDITOR: 'Editor',
};

/**
 * What each rank above Intern needs: stories filed, stories graded B or
 * better ("good"), and stories graded A. A retracted story counts as filed
 * but never as good.
 */
export const RANK_THRESHOLDS: Readonly<
  Record<Exclude<Rank, 'INTERN'>, { stories: number; good: number; top: number }>
> = {
  STAFF: { stories: 3, good: 2, top: 0 },
  SENIOR: { stories: 8, good: 5, top: 1 },
  EDITOR: { stories: 15, good: 10, top: 3 },
};

export interface Career {
  /** Stories filed that count (the tutorial once). */
  readonly stories: number;
  /** Of those, graded A or B. */
  readonly good: number;
  /** Of those, graded A. */
  readonly top: number;
  /** Badges earned, in the order first earned, each once. */
  readonly badges: readonly BadgeId[];
  /** Whether the tutorial has already counted. */
  readonly tutorialFiled: boolean;
}

export const NEW_CAREER: Career = { stories: 0, good: 0, top: 0, badges: [], tutorialFiled: false };

/** The highest rank whose every threshold the career meets. */
export function rankOf(career: Career): Rank {
  let rank: Rank = 'INTERN';
  for (const next of ['STAFF', 'SENIOR', 'EDITOR'] as const) {
    const need = RANK_THRESHOLDS[next];
    if (career.stories >= need.stories && career.good >= need.good && career.top >= need.top) {
      rank = next;
    }
  }
  return rank;
}

/** The next rank and what is still missing for it, or undefined at Editor. */
export function nextRank(
  career: Career,
): { rank: Rank; stories: number; good: number; top: number } | undefined {
  const index = RANKS.indexOf(rankOf(career));
  const rank = RANKS[index + 1];
  if (!rank || rank === 'INTERN') return undefined;
  const need = RANK_THRESHOLDS[rank];
  return {
    rank,
    stories: Math.max(0, need.stories - career.stories),
    good: Math.max(0, need.good - career.good),
    top: Math.max(0, need.top - career.top),
  };
}

export interface FiledStory {
  readonly grade: Grade;
  readonly badges: readonly BadgeId[];
  /** The tutorial counts once: later tutorial pages change nothing. */
  readonly tutorial: boolean;
}

export interface CareerUpdate {
  readonly career: Career;
  /** False for a tutorial page after the first: nothing changed. */
  readonly counted: boolean;
  /** Badges earned for the first time, in BADGE_IDS order. */
  readonly newBadges: readonly BadgeId[];
  readonly rankBefore: Rank;
  readonly rankAfter: Rank;
}

/** The career after filing `story`. */
export function fileStory(career: Career, story: FiledStory): CareerUpdate {
  const rankBefore = rankOf(career);
  if (story.tutorial && career.tutorialFiled) {
    return { career, counted: false, newBadges: [], rankBefore, rankAfter: rankBefore };
  }
  const newBadges = BADGE_IDS.filter(
    (id) => story.badges.includes(id) && !career.badges.includes(id),
  );
  const next: Career = {
    stories: career.stories + 1,
    good: career.good + (story.grade === 'A' || story.grade === 'B' ? 1 : 0),
    top: career.top + (story.grade === 'A' ? 1 : 0),
    badges: [...career.badges, ...newBadges],
    tutorialFiled: career.tutorialFiled || story.tutorial,
  };
  return { career: next, counted: true, newBadges, rankBefore, rankAfter: rankOf(next) };
}

/**
 * A career read back from storage: anything missing, of the wrong type, or
 * unknown becomes the new-career value, so a damaged save never breaks the
 * menu. Counts are whole and never negative; good never exceeds stories, nor
 * top good.
 */
export function careerFrom(saved: unknown): Career {
  if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) return NEW_CAREER;
  const obj = saved as Record<string, unknown>;
  const count = (value: unknown) =>
    typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0;
  const stories = count(obj['stories']);
  const good = Math.min(count(obj['good']), stories);
  const top = Math.min(count(obj['top']), good);
  const listed = Array.isArray(obj['badges']) ? obj['badges'] : [];
  const badges = listed.filter(
    (id, i): id is BadgeId =>
      (BADGE_IDS as readonly unknown[]).includes(id) && listed.indexOf(id) === i,
  );
  return { stories, good, top, badges, tutorialFiled: obj['tutorialFiled'] === true };
}
