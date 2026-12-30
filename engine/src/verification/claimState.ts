/**
 * VerificationEngine (docs/specs/architecture.md): derives a claim's evidence
 * state from what the player has gathered. The player never sets a state.
 *
 * Vocabulary: research/tables/tbl03_claim_state_vocabulary.md. So far only
 * UNHEARD and HEARD_SINGLE_SOURCE are computed; DOCUMENTED (T-004),
 * CORROBORATED (T-005), and CONTESTED (T-006) are added by later tickets.
 */

export const CLAIM_STATES = [
  'UNHEARD',
  'HEARD_SINGLE_SOURCE',
  'CORROBORATED',
  'DOCUMENTED',
  'CONTESTED',
] as const;
export type ClaimState = (typeof CLAIM_STATES)[number];

/**
 * Computes a claim's state from the ids of the sources the player has heard
 * it from (each source listed once).
 */
export function computeClaimState(heardFrom: readonly string[]): ClaimState {
  return heardFrom.length === 0 ? 'UNHEARD' : 'HEARD_SINGLE_SOURCE';
}
