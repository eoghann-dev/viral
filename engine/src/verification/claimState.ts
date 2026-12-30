/**
 * VerificationEngine (docs/specs/architecture.md): derives a claim's evidence
 * state from what the player has gathered. The player never sets a state.
 *
 * Vocabulary: research/tables/tbl03_claim_state_vocabulary.md. Computed so far:
 * UNHEARD, HEARD_SINGLE_SOURCE, and DOCUMENTED. CORROBORATED (T-005) and
 * CONTESTED (T-006) are added by later tickets.
 */
import type { Scenario, Stance } from '../scenario/types';

export const CLAIM_STATES = [
  'UNHEARD',
  'HEARD_SINGLE_SOURCE',
  'CORROBORATED',
  'DOCUMENTED',
  'CONTESTED',
] as const;
export type ClaimState = (typeof CLAIM_STATES)[number];

/** Minimum document strength that establishes DOCUMENTED (F6, tbl03 rule 3). */
export const DOCUMENTED_MIN_STRENGTH = 3;

/** The gathered evidence on one claim. */
export interface ClaimEvidence {
  /** Ids of the NPCs the player heard the claim from, each once. */
  readonly sources: readonly string[];
  /** Requested documents that take a stance on the claim. */
  readonly documents: readonly { readonly strength: number; readonly stance: Stance }[];
}

/**
 * Computes a claim's state from its gathered evidence:
 * - a supporting document of strength >= 3 makes it DOCUMENTED;
 * - otherwise any source, or any document that supports or contradicts it,
 *   makes it HEARD_SINGLE_SOURCE (contradictions become CONTESTED in T-006);
 * - otherwise it is UNHEARD. A neutral document is not evidence.
 */
export function computeClaimState(evidence: ClaimEvidence): ClaimState {
  const takesStance = evidence.documents.filter((doc) => doc.stance !== 'neutral');
  if (
    takesStance.some((doc) => doc.stance === 'support' && doc.strength >= DOCUMENTED_MIN_STRENGTH)
  ) {
    return 'DOCUMENTED';
  }
  if (evidence.sources.length > 0 || takesStance.length > 0) return 'HEARD_SINGLE_SOURCE';
  return 'UNHEARD';
}

/** What a player has gathered, as the VerificationEngine and PublishScorer read it. */
export interface PlayerEvidence {
  /** Claim id → ids of the NPCs that told the player the claim, each once. */
  readonly heardFrom: Readonly<Record<string, readonly string[]>>;
  /** Ids of the documents the player has requested, in order. */
  readonly documents: readonly string[];
}

/** Collects the evidence on one claim from everything the player has gathered. */
export function claimEvidence(
  scenario: Scenario,
  evidence: PlayerEvidence,
  claimId: string,
): ClaimEvidence {
  const documents = evidence.documents.flatMap((docId) => {
    const doc = scenario.documents.find((d) => d.id === docId);
    const stance = doc?.stanceMap[claimId];
    return doc && stance ? [{ strength: doc.strength, stance }] : [];
  });
  return { sources: evidence.heardFrom[claimId] ?? [], documents };
}

/** The evidence state of a claim, from what the player has gathered. */
export function claimStateOf(
  scenario: Scenario,
  evidence: PlayerEvidence,
  claimId: string,
): ClaimState {
  return computeClaimState(claimEvidence(scenario, evidence, claimId));
}

/** Whether the player has heard at least one claim (F8: publishing is enabled). */
export function hasHeardAnyClaim(scenario: Scenario, evidence: PlayerEvidence): boolean {
  return scenario.claims.some((claim) => claimStateOf(scenario, evidence, claim.id) !== 'UNHEARD');
}
