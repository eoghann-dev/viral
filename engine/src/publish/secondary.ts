/**
 * Secondary scores (requirements F10; research/tables/tbl04_scoring_rubric.md;
 * research/figures/fig06_scoring_breakdown.md). Every formula's constants live
 * in SECONDARY_SCORING; they are starting values, tunable after playtesting,
 * and are written down in docs/specs/decisions.md.
 */
import type { Reliability, Scenario } from '../scenario/types';
import {
  claimEvidence,
  claimStateOf,
  type ClaimState,
  type PlayerEvidence,
} from '../verification/claimState';
import { presentedSide, type Retraction } from './retractions';
import type { ClaimScore, FrontPage } from './scorer';

export const SECONDARY_SCORING = {
  verificationDepth: {
    max: 25,
    /** States that count as verified. A CONTESTED claim counts once the player has chosen a side. */
    verifiedStates: ['CORROBORATED', 'DOCUMENTED'] as readonly ClaimState[],
  },
  sourceQuality: {
    max: 15,
    /** Weight of an NPC source by reliability. */
    reliabilityWeight: { LOW: 1 / 3, MEDIUM: 2 / 3, HIGH: 1 } as Readonly<
      Record<Reliability, number>
    >,
    /** A document weighs its strength (1–3) times this. */
    documentWeightPerStrength: 1 / 3,
  },
  newsworthiness: { max: 10 },
  speedBonus: {
    max: 10,
    /** Used when the scenario sets no `accuracyThreshold`. Accuracy must exceed it. */
    defaultAccuracyThreshold: 0.8,
  },
} as const;

export interface SecondaryScores {
  /** 0–25: share of heard claims the player verified. */
  readonly verificationDepth: number;
  /** 0–15: average quality of the best source behind each published claim. */
  readonly sourceQuality: number;
  /** 0–10: share of the headline's claims that the front page publishes. */
  readonly newsworthiness: number;
  /** 0–10: share of the deadline left, only when accuracy exceeds the threshold. */
  readonly speedBonus: number;
  /** 0–1: share of published claims presented as they really are, with no retraction. */
  readonly accuracy: number;
  readonly accuracyThreshold: number;
  /** Whether accuracy exceeded the threshold, so the speed bonus applies. */
  readonly speedBonusEligible: boolean;
  /** Inputs, for the debrief. */
  readonly detail: {
    readonly heardClaims: number;
    readonly verifiedClaims: number;
    readonly headlineClaims: number;
    readonly headlineClaimsPublished: number;
    readonly accurateClaims: number;
    readonly publishedClaims: number;
    readonly timeRemaining: number;
  };
}

/** Rounds `value` and clamps it to 0…`max`. */
export function clampScore(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.round(value)));
}

export function secondaryScores(input: {
  readonly scenario: Scenario;
  readonly evidence: PlayerEvidence;
  readonly page: FrontPage;
  readonly claims: readonly ClaimScore[];
  readonly retractions: readonly Retraction[];
  readonly timeRemaining: number;
}): SecondaryScores {
  const { scenario, evidence, page, claims, retractions, timeRemaining } = input;
  const config = SECONDARY_SCORING;

  // Verification depth: verified heard claims / heard claims.
  const heard = scenario.claims.filter(
    (claim) => claimStateOf(scenario, evidence, claim.id) !== 'UNHEARD',
  );
  const verified = heard.filter((claim) => {
    const state = claimStateOf(scenario, evidence, claim.id);
    return (
      config.verificationDepth.verifiedStates.includes(state) ||
      (state === 'CONTESTED' && evidence.chosenSides[claim.id] !== undefined)
    );
  });
  const verificationDepth = clampScore(
    heard.length === 0 ? 0 : (config.verificationDepth.max * verified.length) / heard.length,
    config.verificationDepth.max,
  );

  // Source quality: mean over published claims of the best evidence weight.
  const bestWeights = claims.map((claim) => bestSourceWeight(scenario, evidence, claim.claimId));
  const sourceQuality = clampScore(
    bestWeights.length === 0
      ? 0
      : (config.sourceQuality.max * bestWeights.reduce((a, b) => a + b, 0)) / bestWeights.length,
    config.sourceQuality.max,
  );

  // Newsworthiness: the headline's claims that the page publishes.
  const option = scenario.publishOptions.find((o) => o.headline === page.headline);
  const headlineClaims = option?.claimIds ?? [];
  const headlineClaimsPublished = headlineClaims.filter((id) => page.claimIds.includes(id)).length;
  const newsworthiness = clampScore(
    headlineClaims.length === 0
      ? config.newsworthiness.max
      : (config.newsworthiness.max * headlineClaimsPublished) / headlineClaims.length,
    config.newsworthiness.max,
  );

  // Accuracy gate and speed bonus.
  const accurate = claims.filter((claim) => isAccurate(scenario, evidence, claim, retractions));
  const accuracy = claims.length === 0 ? 0 : accurate.length / claims.length;
  const accuracyThreshold =
    scenario.accuracyThreshold ?? config.speedBonus.defaultAccuracyThreshold;
  const speedBonusEligible = accuracy > accuracyThreshold;
  const speedBonus = speedBonusEligible
    ? clampScore(
        (config.speedBonus.max * timeRemaining) / scenario.deadlineSeconds,
        config.speedBonus.max,
      )
    : 0;

  return {
    verificationDepth,
    sourceQuality,
    newsworthiness,
    speedBonus,
    accuracy,
    accuracyThreshold,
    speedBonusEligible,
    detail: {
      heardClaims: heard.length,
      verifiedClaims: verified.length,
      headlineClaims: headlineClaims.length,
      headlineClaimsPublished,
      accurateClaims: accurate.length,
      publishedClaims: claims.length,
      timeRemaining,
    },
  };
}

/** The highest weight among the claim's gathered, non-neutral evidence (0 if none). */
function bestSourceWeight(scenario: Scenario, evidence: PlayerEvidence, claimId: string): number {
  const { reliabilityWeight, documentWeightPerStrength } = SECONDARY_SCORING.sourceQuality;
  const gathered = claimEvidence(scenario, evidence, claimId);
  const weights = [
    ...gathered.sources
      .filter((source) => source.stance !== 'neutral')
      .map((source) => reliabilityWeight[source.reliability]),
    ...gathered.documents
      .filter((doc) => doc.stance !== 'neutral')
      .map((doc) => doc.strength * documentWeightPerStrength),
  ];
  return Math.min(1, Math.max(0, ...weights));
}

/**
 * A published claim is accurate when it is not retracted and its presentation
 * matches the ground truth: one-sided presenting the true side, or both sides
 * of a claim whose ground truth is CONTESTED.
 */
function isAccurate(
  scenario: Scenario,
  evidence: PlayerEvidence,
  claim: ClaimScore,
  retractions: readonly Retraction[],
): boolean {
  if (retractions.some((r) => r.claimId === claim.claimId)) return false;
  const truth = scenario.claims.find((c) => c.id === claim.claimId)?.truthStatus;
  const presented = presentedSide(evidence, claim.claimId, claim.bothSides);
  return presented === undefined ? truth === 'CONTESTED' : presented === truth;
}
