/**
 * Head-to-head comparison (T-020; requirements F15): which decision made the
 * biggest point difference between two front pages.
 *
 * The decisions compared are each claim (its claim points plus any retraction
 * penalty for it; a claim a player did not publish counts 0 for them) and each
 * of the four secondary scores. The biggest absolute difference wins; ties go
 * to the earlier decision: claims in scenario order, then verification depth,
 * source quality, newsworthiness, speed bonus. A player who did not file a
 * page scores 0 on every decision. When nothing differs there is no decisive
 * decision.
 */
import type { ScenarioView } from '../scenario/types';
import type { ScoreBreakdown } from './scorer';

export const SECONDARY_DECISIONS = [
  'verificationDepth',
  'sourceQuality',
  'newsworthiness',
  'speedBonus',
] as const;
export type SecondaryDecision = (typeof SECONDARY_DECISIONS)[number];

export type Decision =
  | {
      readonly kind: 'claim';
      readonly claimId: string;
      /** Points each player got from it: [first, second]. */
      readonly points: readonly [number, number];
    }
  | {
      readonly kind: 'secondary';
      readonly score: SecondaryDecision;
      readonly points: readonly [number, number];
    };

/** Points one page got from one claim: claim points plus its retraction penalty. */
export function claimDecisionPoints(
  breakdown: ScoreBreakdown | undefined,
  claimId: string,
): number {
  if (!breakdown) return 0;
  const claim = breakdown.claims.find((c) => c.claimId === claimId)?.points ?? 0;
  const retraction = breakdown.retractions
    .filter((r) => r.claimId === claimId)
    .reduce((sum, r) => sum + r.points, 0);
  return claim + retraction;
}

/** Every decision, in tie-break order, with the points each player got from it. */
export function decisions(
  scenario: ScenarioView,
  first: ScoreBreakdown | undefined,
  second: ScoreBreakdown | undefined,
): Decision[] {
  const claims = scenario.claims.map((claim): Decision => ({
    kind: 'claim',
    claimId: claim.id,
    points: [claimDecisionPoints(first, claim.id), claimDecisionPoints(second, claim.id)],
  }));
  const secondary = SECONDARY_DECISIONS.map((score): Decision => ({
    kind: 'secondary',
    score,
    points: [first?.secondary[score] ?? 0, second?.secondary[score] ?? 0],
  }));
  return [...claims, ...secondary];
}

/** The decision with the biggest point difference, or undefined if the pages score the same on every one. */
export function decisiveDecision(
  scenario: ScenarioView,
  first: ScoreBreakdown | undefined,
  second: ScoreBreakdown | undefined,
): Decision | undefined {
  let best: Decision | undefined;
  let bestGap = 0;
  for (const decision of decisions(scenario, first, second)) {
    const gap = Math.abs(decision.points[0] - decision.points[1]);
    if (gap > bestGap) {
      best = decision;
      bestGap = gap;
    }
  }
  return best;
}
