/**
 * Retraction penalties (requirements F7, F9; research/tables/tbl04_scoring_rubric.md).
 * The rules and the no-stacking decision are recorded in docs/specs/decisions.md.
 */
import type { Scenario, ScenarioView, TruthStatus } from '../scenario/types';
import {
  claimEvidence,
  claimStateOf,
  type PlayerEvidence,
  type Side,
  type SourceEvidence,
} from '../verification/claimState';

/** Points for one retraction (tbl04). */
export const RETRACTION_PENALTY = -25;

/**
 * Why a published claim is retracted, in priority order: when several apply to
 * one claim, only the first is charged (penalties do not stack on a claim).
 */
export const RETRACTION_CODES = [
  /** The claim's ground truth is FALSE and the front page presents it as true. */
  'FALSE_PUBLISHED_AS_TRUE',
  /** A CONTESTED claim published one-sided, presenting a side that is not the ground truth. */
  'WRONG_SIDE',
  /** Published as fact on the strength of a single LOW-reliability source alone. */
  'SINGLE_LOW_SOURCE',
] as const;
export type RetractionCode = (typeof RETRACTION_CODES)[number];

export interface Retraction {
  readonly claimId: string;
  readonly code: RetractionCode;
  readonly points: number;
  /** The side the front page presented (one-sided publication only). */
  readonly presented: Side;
  readonly truthStatus: TruthStatus;
  /** SINGLE_LOW_SOURCE only: NPCs who mentioned the claim without confirming it (T-022). */
  readonly mentionedBy?: readonly string[];
}

/**
 * The side a one-sided front page presents for a claim: the side the player
 * chose for a contested claim, otherwise TRUE (publishing a claim states it).
 * Both-sides publication presents no side.
 */
export function presentedSide(
  evidence: PlayerEvidence,
  claimId: string,
  bothSides: boolean,
): Side | undefined {
  if (bothSides) return undefined;
  return evidence.chosenSides[claimId] ?? 'TRUE';
}

/** Every retraction rule a published claim triggers, in priority order. */
export function retractionCodes(
  scenario: Scenario,
  evidence: PlayerEvidence,
  claimId: string,
  bothSides: boolean,
): RetractionCode[] {
  const claim = scenario.claims.find((c) => c.id === claimId);
  const presented = presentedSide(evidence, claimId, bothSides);
  if (!claim || presented === undefined) return [];

  const state = claimStateOf(scenario, evidence, claimId);
  const codes: RetractionCode[] = [];
  if (claim.truthStatus === 'FALSE' && presented === 'TRUE') codes.push('FALSE_PUBLISHED_AS_TRUE');
  if (state === 'CONTESTED' && presented !== claim.truthStatus) codes.push('WRONG_SIDE');
  if (state === 'HEARD_SINGLE_SOURCE' && restsOnSingleLowSource(scenario, evidence, claimId)) {
    codes.push('SINGLE_LOW_SOURCE');
  }
  return codes;
}

/** The one retraction charged for a published claim, if any. */
export function retractionFor(
  scenario: Scenario,
  evidence: PlayerEvidence,
  claimId: string,
  bothSides: boolean,
): Retraction | undefined {
  const [code] = retractionCodes(scenario, evidence, claimId, bothSides);
  const claim = scenario.claims.find((c) => c.id === claimId);
  const presented = presentedSide(evidence, claimId, bothSides);
  if (!code || !claim || presented === undefined) return undefined;
  const mentionedBy =
    code === 'SINGLE_LOW_SOURCE' ? mentionOnlySources(scenario, evidence, claimId) : [];
  return {
    claimId,
    code,
    points: RETRACTION_PENALTY,
    presented,
    truthStatus: claim.truthStatus,
    ...(mentionedBy.length > 0 ? { mentionedBy } : {}),
  };
}

/**
 * The NPC sources that back a claim, for the one-source rules (T-022): those
 * that support or contradict it. A neutral source still makes a claim heard,
 * but mentioning a claim without confirming it is not backing.
 */
export function backingSources(
  scenario: ScenarioView,
  evidence: PlayerEvidence,
  claimId: string,
): SourceEvidence[] {
  return claimEvidence(scenario, evidence, claimId).sources.filter((s) => s.stance !== 'neutral');
}

/** Ids of the NPCs the player heard the claim from who stayed neutral on it (T-022). */
export function mentionOnlySources(
  scenario: ScenarioView,
  evidence: PlayerEvidence,
  claimId: string,
): string[] {
  return claimEvidence(scenario, evidence, claimId)
    .sources.filter((s) => s.stance === 'neutral')
    .map((s) => s.sourceId);
}

/**
 * The claim's only backing is one NPC of LOW reliability: no other source that
 * takes a side, no document. Neutral sources do not count (T-022).
 */
export function restsOnSingleLowSource(
  scenario: ScenarioView,
  evidence: PlayerEvidence,
  claimId: string,
): boolean {
  const gathered = claimEvidence(scenario, evidence, claimId);
  const documents = gathered.documents.filter((doc) => doc.stance !== 'neutral');
  const [only, ...others] = backingSources(scenario, evidence, claimId);
  return (
    only !== undefined &&
    others.length === 0 &&
    documents.length === 0 &&
    only.reliability === 'LOW'
  );
}
