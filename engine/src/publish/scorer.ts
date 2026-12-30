/**
 * PublishScorer (docs/specs/architecture.md, Key Flow 5; requirements F8, F9;
 * research/tables/tbl04_scoring_rubric.md): a pure function of the front page,
 * the scenario, and the player's evidence that returns a score breakdown.
 *
 * So far only per-claim points for UNHEARD, HEARD_SINGLE_SOURCE, CORROBORATED,
 * and DOCUMENTED exist. CONTESTED (T-006), penalties
 * (T-007), and secondary scores (T-010) are added by later tickets.
 */
import type { Scenario } from '../scenario/types';
import { claimStateOf, type ClaimState, type PlayerEvidence } from '../verification/claimState';

/** What the player submits (Data Model: front page). */
export interface FrontPage {
  /** One of the scenario's publish-option headlines. */
  readonly headline: string;
  readonly story: string;
  /** Claims the player publishes, each once. */
  readonly claimIds: readonly string[];
}

/** Base points per claim state, for the states scored so far (F9). */
export const CLAIM_POINTS = {
  UNHEARD: 0,
  HEARD_SINGLE_SOURCE: 10,
  CORROBORATED: 30,
  DOCUMENTED: 40,
} as const satisfies Partial<Record<ClaimState, number>>;

/**
 * Confidence multiplier for DOCUMENTED claims: fixed at 1.0 for a verified
 * primary document (docs/specs/decisions.md).
 */
export const DOCUMENTED_CONFIDENCE = 1.0;

/** Points a published claim earns in `state`. */
export function claimPoints(state: ClaimState): number {
  const points = (CLAIM_POINTS as Partial<Record<ClaimState, number>>)[state];
  if (points === undefined) throw new Error(`No points are defined yet for claim state ${state}`);
  return state === 'DOCUMENTED' ? points * DOCUMENTED_CONFIDENCE : points;
}

export type FrontPageIssue =
  | { readonly code: 'UNKNOWN_HEADLINE'; readonly headline: string }
  | { readonly code: 'NO_CLAIMS' }
  | { readonly code: 'UNKNOWN_CLAIM'; readonly claimId: string }
  | { readonly code: 'UNHEARD_CLAIM'; readonly claimId: string }
  | { readonly code: 'DUPLICATE_CLAIM'; readonly claimId: string };

export interface ClaimScore {
  readonly claimId: string;
  readonly state: ClaimState;
  readonly points: number;
}

export interface ScoreBreakdown {
  readonly headline: string;
  /** One entry per published claim, in front-page order. */
  readonly claims: readonly ClaimScore[];
  readonly total: number;
}

export type ScoreResult =
  | { readonly ok: true; readonly breakdown: ScoreBreakdown }
  | { readonly ok: false; readonly issues: readonly FrontPageIssue[] };

/**
 * Why `page` cannot be published, or an empty list if it can. An unheard claim
 * cannot be selected (F8, tbl03).
 */
export function frontPageIssues(
  scenario: Scenario,
  evidence: PlayerEvidence,
  page: FrontPage,
): FrontPageIssue[] {
  const issues: FrontPageIssue[] = [];
  if (!scenario.publishOptions.some((option) => option.headline === page.headline)) {
    issues.push({ code: 'UNKNOWN_HEADLINE', headline: page.headline });
  }
  if (page.claimIds.length === 0) issues.push({ code: 'NO_CLAIMS' });

  const seen = new Set<string>();
  for (const claimId of page.claimIds) {
    if (seen.has(claimId)) {
      issues.push({ code: 'DUPLICATE_CLAIM', claimId });
      continue;
    }
    seen.add(claimId);
    if (!scenario.claims.some((claim) => claim.id === claimId)) {
      issues.push({ code: 'UNKNOWN_CLAIM', claimId });
    } else if (claimStateOf(scenario, evidence, claimId) === 'UNHEARD') {
      issues.push({ code: 'UNHEARD_CLAIM', claimId });
    }
  }
  return issues;
}

/** Scores a front page, or returns why it cannot be published. */
export function scoreFrontPage(
  scenario: Scenario,
  evidence: PlayerEvidence,
  page: FrontPage,
): ScoreResult {
  const issues = frontPageIssues(scenario, evidence, page);
  if (issues.length > 0) return { ok: false, issues };

  const claims = page.claimIds.map((claimId): ClaimScore => {
    const state = claimStateOf(scenario, evidence, claimId);
    return { claimId, state, points: claimPoints(state) };
  });
  return {
    ok: true,
    breakdown: {
      headline: page.headline,
      claims,
      total: claims.reduce((sum, claim) => sum + claim.points, 0),
    },
  };
}
