/**
 * The editor's grade for a scored front page (T-034): A, B, C, or D by how
 * much of what this page could earn it did earn, or Retracted when any claim
 * on it is retracted. Bands are recorded in docs/specs/decisions.md.
 *
 * "Could earn" is the page's own best: every published claim Documented
 * (the top claim state) plus every secondary score at its maximum. So the
 * grade rewards verifying what you print, not printing more.
 */
import { CLAIM_POINTS, type ScoreBreakdown } from './scorer';
import { SECONDARY_SCORING } from './secondary';

export const GRADES = ['A', 'B', 'C', 'D', 'RETRACTED'] as const;
export type Grade = (typeof GRADES)[number];

/** Lowest share of the page's best total for each letter; below C is D. */
export const GRADE_BANDS = { A: 0.85, B: 0.7, C: 0.5 } as const;

export interface GradeResult {
  readonly grade: Grade;
  /** The total as a share of the page's best total (0–1; 0 when it is negative). */
  readonly share: number;
  /** The page's best total: all published claims Documented, all secondary scores full. */
  readonly best: number;
}

/** The most a page with `claimCount` published claims can score. */
export function bestTotal(claimCount: number): number {
  const secondary =
    SECONDARY_SCORING.verificationDepth.max +
    SECONDARY_SCORING.sourceQuality.max +
    SECONDARY_SCORING.newsworthiness.max +
    SECONDARY_SCORING.speedBonus.max;
  return claimCount * CLAIM_POINTS.DOCUMENTED + secondary;
}

export function gradeOf(
  breakdown: Pick<ScoreBreakdown, 'claims' | 'retractions' | 'total'>,
): GradeResult {
  const best = bestTotal(breakdown.claims.length);
  const share = Math.min(1, Math.max(0, breakdown.total / best));
  if (breakdown.retractions.length > 0) return { grade: 'RETRACTED', share, best };
  const grade: Grade =
    share >= GRADE_BANDS.A
      ? 'A'
      : share >= GRADE_BANDS.B
        ? 'B'
        : share >= GRADE_BANDS.C
          ? 'C'
          : 'D';
  return { grade, share, best };
}
