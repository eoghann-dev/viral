/**
 * VerificationEngine (docs/specs/architecture.md): derives a claim's evidence
 * state from what the player has gathered. The player never sets a state.
 *
 * Vocabulary: research/tables/tbl03_claim_state_vocabulary.md. Precedence
 * rules are recorded in docs/specs/decisions.md.
 */
import type { Reliability, ScenarioView, Stance } from '../scenario/types';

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

/** Independent agreeing sources needed for CORROBORATED (F5). */
export const CORROBORATION_MIN_SOURCES = 2;

/** One NPC's evidence on a claim. */
export interface SourceEvidence {
  readonly sourceId: string;
  readonly reliability: Reliability;
  readonly stance: Stance;
  /** Whether the player has linked this source to the claim by cross-referencing. */
  readonly crossReferenced: boolean;
}

/** The gathered evidence on one claim. */
export interface ClaimEvidence {
  /** NPCs the player heard the claim from. */
  readonly sources: readonly SourceEvidence[];
  /** Requested documents that take a stance on the claim. */
  readonly documents: readonly { readonly strength: number; readonly stance: Stance }[];
}

/**
 * Computes a claim's state from its gathered evidence, in precedence order:
 * 1. CONTESTED: the gathered evidence includes at least one piece supporting
 *    the claim and one contradicting it, from heard sources or requested
 *    documents. Strength, reliability, and cross-referencing do not matter:
 *    a conflict wins even over a strength-3 supporting document.
 * 2. DOCUMENTED: a supporting document of strength >= 3. Documentary
 *    precedence: this wins even when the claim is also corroborated.
 * 3. CORROBORATED: at least two different cross-referenced sources support the
 *    claim, and at least one of them is MEDIUM or HIGH reliability. The same
 *    NPC counts once; LOW + LOW does not corroborate.
 * 4. HEARD_SINGLE_SOURCE: any source, or any document that supports or
 *    contradicts the claim.
 * 5. UNHEARD otherwise. A neutral document is not evidence.
 */
export function computeClaimState(evidence: ClaimEvidence): ClaimState {
  const takesStance = evidence.documents.filter((doc) => doc.stance !== 'neutral');
  if (isConflicting(evidence)) return 'CONTESTED';
  if (
    takesStance.some((doc) => doc.stance === 'support' && doc.strength >= DOCUMENTED_MIN_STRENGTH)
  ) {
    return 'DOCUMENTED';
  }
  if (isCorroborated(evidence.sources)) return 'CORROBORATED';
  if (evidence.sources.length > 0 || takesStance.length > 0) return 'HEARD_SINGLE_SOURCE';
  return 'UNHEARD';
}

function isConflicting(evidence: ClaimEvidence): boolean {
  const stances = new Set<Stance>([
    ...evidence.sources.map((source) => source.stance),
    ...evidence.documents.map((doc) => doc.stance),
  ]);
  return stances.has('support') && stances.has('contradict');
}

function isCorroborated(sources: readonly SourceEvidence[]): boolean {
  const linked = new Map<string, Reliability>();
  for (const source of sources) {
    if (source.crossReferenced && source.stance === 'support') {
      linked.set(source.sourceId, source.reliability);
    }
  }
  const reliabilities = [...linked.values()];
  return (
    reliabilities.length >= CORROBORATION_MIN_SOURCES &&
    reliabilities.some((reliability) => reliability !== 'LOW')
  );
}

/** What a player has gathered, as the VerificationEngine and PublishScorer read it. */
export interface PlayerEvidence {
  /** Claim id → ids of the NPCs that told the player the claim, each once. */
  readonly heardFrom: Readonly<Record<string, readonly string[]>>;
  /** Ids of the documents the player has requested, in order. */
  readonly documents: readonly string[];
  /** Claim id → ids of the NPC sources the player has linked by cross-referencing. */
  readonly crossReferenced: Readonly<Record<string, readonly string[]>>;
  /**
   * Claim id → the side the player chose when resolving a contradiction.
   * Recorded for scoring; it never changes the evidence state.
   */
  readonly chosenSides: Readonly<Record<string, Side>>;
}

/** A side of a contested claim: the claim is true, or it is false. */
export const SIDES = ['TRUE', 'FALSE'] as const;
export type Side = (typeof SIDES)[number];

/**
 * An NPC's stance on a claim it told the player: the claim's evidence entry for
 * that NPC, or `support` when the scenario lists none.
 */
export function sourceStance(scenario: ScenarioView, claimId: string, sourceId: string): Stance {
  const claim = scenario.claims.find((c) => c.id === claimId);
  return claim?.evidence.find((e) => e.sourceId === sourceId)?.stance ?? 'support';
}

/** Collects the evidence on one claim from everything the player has gathered. */
export function claimEvidence(
  scenario: ScenarioView,
  evidence: PlayerEvidence,
  claimId: string,
): ClaimEvidence {
  const linked = evidence.crossReferenced[claimId] ?? [];
  const sources = (evidence.heardFrom[claimId] ?? []).flatMap((sourceId): SourceEvidence[] => {
    const npc = scenario.npcs.find((n) => n.id === sourceId);
    if (!npc) return [];
    return [
      {
        sourceId,
        reliability: npc.reliability,
        stance: sourceStance(scenario, claimId, sourceId),
        crossReferenced: linked.includes(sourceId),
      },
    ];
  });
  const documents = evidence.documents.flatMap((docId) => {
    const doc = scenario.documents.find((d) => d.id === docId);
    const stance = doc?.stanceMap[claimId];
    return doc && stance ? [{ strength: doc.strength, stance }] : [];
  });
  return { sources, documents };
}

/** The evidence state of a claim, from what the player has gathered. */
export function claimStateOf(
  scenario: ScenarioView,
  evidence: PlayerEvidence,
  claimId: string,
): ClaimState {
  return computeClaimState(claimEvidence(scenario, evidence, claimId));
}

/** Whether the player has heard at least one claim (F8: publishing is enabled). */
export function hasHeardAnyClaim(scenario: ScenarioView, evidence: PlayerEvidence): boolean {
  return scenario.claims.some((claim) => claimStateOf(scenario, evidence, claim.id) !== 'UNHEARD');
}
