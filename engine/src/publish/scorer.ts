/**
 * PublishScorer (docs/specs/architecture.md, Key Flow 5; requirements F8, F9;
 * research/tables/tbl04_scoring_rubric.md): a pure function of the front page,
 * the scenario, and the player's evidence that returns a score breakdown.
 *
 * Per-claim points cover every claim state; retraction penalties are in
 * ./retractions.ts and secondary scores in ./secondary.ts. Total = claim
 * points + retraction penalties + secondary scores (tbl04).
 */
import type { Scenario, ScenarioView, TruthStatus } from '../scenario/types';
import { retractionFor, type Retraction } from './retractions';
import { secondaryScores, type SecondaryScores } from './secondary';
import {
  claimStateOf,
  type ClaimState,
  type PlayerEvidence,
  type Side,
} from '../verification/claimState';

/** What the player submits (Data Model: front page). */
export interface FrontPage {
  /** One of the scenario's publish-option headlines. */
  readonly headline: string;
  readonly story: string;
  /** Claims the player publishes, each once. */
  readonly claimIds: readonly string[];
  /**
   * Published CONTESTED claims presented with both sides; every other
   * published claim is presented one-sided. Each id must also be in `claimIds`.
   */
  readonly bothSides?: readonly string[];
}

/** Base points per claim state, for the states scored so far (F9). */
export const CLAIM_POINTS = {
  UNHEARD: 0,
  HEARD_SINGLE_SOURCE: 10,
  CORROBORATED: 30,
  DOCUMENTED: 40,
} as const satisfies Partial<Record<ClaimState, number>>;

/** Points for a CONTESTED claim, by how it is presented (F9). */
export const CONTESTED_POINTS = { bothSides: 5, oneSided: 0 } as const;

/**
 * Confidence multiplier for DOCUMENTED claims: fixed at 1.0 for a verified
 * primary document (docs/specs/decisions.md).
 */
export const DOCUMENTED_CONFIDENCE = 1.0;

/**
 * Points a published claim earns in `state`. A CONTESTED claim earns 5 with
 * both sides and 0 one-sided; `bothSides` is ignored for other states.
 */
export function claimPoints(state: ClaimState, bothSides = false): number {
  if (state === 'CONTESTED') {
    return bothSides ? CONTESTED_POINTS.bothSides : CONTESTED_POINTS.oneSided;
  }
  const points = (CLAIM_POINTS as Partial<Record<ClaimState, number>>)[state];
  if (points === undefined) throw new Error(`No points are defined yet for claim state ${state}`);
  return state === 'DOCUMENTED' ? points * DOCUMENTED_CONFIDENCE : points;
}

export type FrontPageIssue =
  | { readonly code: 'UNKNOWN_HEADLINE'; readonly headline: string }
  | { readonly code: 'NO_CLAIMS' }
  | { readonly code: 'UNKNOWN_CLAIM'; readonly claimId: string }
  | { readonly code: 'UNHEARD_CLAIM'; readonly claimId: string }
  | { readonly code: 'DUPLICATE_CLAIM'; readonly claimId: string }
  | { readonly code: 'BOTH_SIDES_NOT_PUBLISHED'; readonly claimId: string }
  | { readonly code: 'BOTH_SIDES_NOT_CONTESTED'; readonly claimId: string };

/** The player's chosen side of a contested claim, checked against ground truth. */
export interface SideCheck {
  readonly chosen: Side;
  readonly truthStatus: TruthStatus;
  /**
   * Whether the chosen side matches the ground truth. When the ground truth is
   * itself CONTESTED, neither side is correct.
   */
  readonly correct: boolean;
}

export interface ClaimScore {
  readonly claimId: string;
  readonly state: ClaimState;
  readonly bothSides: boolean;
  readonly points: number;
  /** Present when the player chose a side of this claim on the Fact-Check Board. */
  readonly sideCheck?: SideCheck;
}

export interface ScoreBreakdown {
  readonly headline: string;
  /** One entry per published claim, in front-page order. */
  readonly claims: readonly ClaimScore[];
  /** Sum of the claims' points. */
  readonly claimPoints: number;
  /** At most one per claim, in front-page order. */
  readonly retractions: readonly Retraction[];
  /** Claim points plus retraction penalties (fig06: per-claim accuracy and penalty). */
  readonly accuracyPoints: number;
  readonly secondary: SecondaryScores;
  /** Claim points + retraction penalties + the four secondary scores. */
  readonly total: number;
}

/** What the scorer needs to know about the round besides the evidence. */
export interface ScoreContext {
  /** Seconds left on the deadline when the page was published (for the speed bonus); default 0. */
  readonly timeRemaining?: number;
}

export type ScoreResult =
  | { readonly ok: true; readonly breakdown: ScoreBreakdown }
  | { readonly ok: false; readonly issues: readonly FrontPageIssue[] };

/**
 * Why `page` cannot be published, or an empty list if it can. An unheard claim
 * cannot be selected (F8, tbl03).
 */
export function frontPageIssues(
  scenario: ScenarioView,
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

  for (const claimId of new Set(page.bothSides ?? [])) {
    if (!page.claimIds.includes(claimId)) {
      issues.push({ code: 'BOTH_SIDES_NOT_PUBLISHED', claimId });
    } else if (claimStateOf(scenario, evidence, claimId) !== 'CONTESTED') {
      issues.push({ code: 'BOTH_SIDES_NOT_CONTESTED', claimId });
    }
  }
  return issues;
}

/** Scores a front page, or returns why it cannot be published. */
export function scoreFrontPage(
  scenario: Scenario,
  evidence: PlayerEvidence,
  page: FrontPage,
  context: ScoreContext = {},
): ScoreResult {
  const issues = frontPageIssues(scenario, evidence, page);
  if (issues.length > 0) return { ok: false, issues };

  const claims = page.claimIds.map((claimId): ClaimScore => {
    const state = claimStateOf(scenario, evidence, claimId);
    const bothSides = page.bothSides?.includes(claimId) ?? false;
    const score = { claimId, state, bothSides, points: claimPoints(state, bothSides) };
    const sideCheck = checkSide(scenario, evidence, claimId);
    return sideCheck ? { ...score, sideCheck } : score;
  });
  const retractions = claims.flatMap((claim) => {
    const retraction = retractionFor(scenario, evidence, claim.claimId, claim.bothSides);
    return retraction ? [retraction] : [];
  });
  const claimTotal = claims.reduce((sum, claim) => sum + claim.points, 0);
  const accuracyPoints =
    claimTotal + retractions.reduce((sum, retraction) => sum + retraction.points, 0);
  const secondary = secondaryScores({
    scenario,
    evidence,
    page,
    claims,
    retractions,
    timeRemaining: context.timeRemaining ?? 0,
  });
  const secondaryTotal =
    secondary.verificationDepth +
    secondary.sourceQuality +
    secondary.newsworthiness +
    secondary.speedBonus;
  return {
    ok: true,
    breakdown: {
      headline: page.headline,
      claims,
      claimPoints: claimTotal,
      retractions,
      accuracyPoints,
      secondary,
      total: accuracyPoints + secondaryTotal,
    },
  };
}

/** Compares the player's chosen side of a claim, if any, with the ground truth. */
export function checkSide(
  scenario: Scenario,
  evidence: PlayerEvidence,
  claimId: string,
): SideCheck | undefined {
  const chosen = evidence.chosenSides[claimId];
  const claim = scenario.claims.find((c) => c.id === claimId);
  if (!chosen || !claim) return undefined;
  return { chosen, truthStatus: claim.truthStatus, correct: chosen === claim.truthStatus };
}
