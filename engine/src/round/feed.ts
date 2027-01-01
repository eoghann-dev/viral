/**
 * The rumour feed during the round (T-035): which posts have gone up, and how
 * many times the tip has been shared. Flavour only: nothing here is scored.
 * Both depend only on the scenario and the seconds gone, so two duel players
 * on the same clock see the same feed.
 */
import type { Rumour, ScenarioView } from '../scenario/types';

/** Shares when the round starts, and how many times that grows by the deadline. */
export const SHARES = { start: 40, growthByDeadline: 500 } as const;

/** Seconds into the round, from the clock's time remaining (never below 0). */
export function elapsedSeconds(scenario: ScenarioView, timeRemaining: number): number {
  return Math.max(0, scenario.deadlineSeconds - timeRemaining);
}

/** The posts up by `elapsed` seconds, oldest first (posts at the same time keep their order). */
export function postsBy(scenario: ScenarioView, elapsed: number): readonly Rumour[] {
  return (scenario.rumours ?? [])
    .map((post, index) => ({ post, index }))
    .filter(({ post }) => post.at <= elapsed)
    .sort((a, b) => a.post.at - b.post.at || a.index - b.index)
    .map(({ post }) => post);
}

/**
 * How many times the tip has been shared after `elapsed` seconds: it spreads
 * like a rumour, slowly and then fast, from 40 to 20,000 at the deadline, and
 * stays there after. Whole numbers, never falling as the clock runs.
 */
export function shareCount(scenario: ScenarioView, elapsed: number): number {
  const t = Math.min(1, Math.max(0, elapsed / scenario.deadlineSeconds));
  return Math.round(SHARES.start * SHARES.growthByDeadline ** t);
}
