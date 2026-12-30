/**
 * RoundController (docs/specs/architecture.md): owns one player's round state:
 * the deadline clock, interview progress, requested documents,
 * cross-referenced sources, and chosen sides of contested claims. Functions
 * are pure: they return a new state and never mutate their inputs. The engine
 * keeps no timers; the client calls `tick` as real time passes.
 */
import {
  askQuestion,
  startInterviews,
  type InterviewRejection,
  type InterviewState,
  isDocumentAvailable,
  type Revealed,
} from '../interview/system';
import type { Document, ScenarioView } from '../scenario/types';
import {
  claimStateOf,
  type ClaimState,
  type PlayerEvidence,
  type Side,
} from '../verification/claimState';

/** Tunable starting values (docs/specs/architecture.md, Risks: time costs). */
export const ROUND_CONFIG = {
  /** Time cost of requesting a document when the scenario sets none (tbl02). */
  documentRequestSeconds: 45,
} as const;

export interface RoundState {
  /** Seconds left before the deadline; never below 0. */
  readonly timeRemaining: number;
  readonly interview: InterviewState;
  /** Ids of the documents the player has requested, in order. */
  readonly documents: readonly string[];
  /** Claim id → ids of the NPC sources linked by the cross-reference action. */
  readonly crossReferenced: Readonly<Record<string, readonly string[]>>;
  /** Claim id → the side chosen when resolving a contradiction. */
  readonly chosenSides: Readonly<Record<string, Side>>;
}

export type ResolveRejection = 'UNKNOWN_CLAIM' | 'NOT_CONTESTED';

export type ResolveResult =
  | { readonly ok: true; readonly state: RoundState }
  | { readonly ok: false; readonly state: RoundState; readonly reason: ResolveRejection };

export type DocumentRejection =
  'UNKNOWN_DOCUMENT' | 'NOT_REVEALED' | 'ALREADY_REQUESTED' | 'NOT_ENOUGH_TIME';

export type CrossReferenceRejection = 'UNKNOWN_CLAIM' | 'NOT_ENOUGH_SOURCES' | 'NOTHING_NEW';

export type CrossReferenceResult =
  | {
      readonly ok: true;
      readonly state: RoundState;
      /** The claim's state after linking its sources. */
      readonly claimState: ClaimState;
    }
  | { readonly ok: false; readonly state: RoundState; readonly reason: CrossReferenceRejection };

export type AskResult =
  | {
      readonly ok: true;
      readonly state: RoundState;
      readonly reply: string;
      readonly newlyHeard: readonly string[];
      /** Hidden sources, documents, and questions this question revealed (T-021). */
      readonly newlyRevealed: Revealed;
    }
  | { readonly ok: false; readonly state: RoundState; readonly reason: InterviewRejection };

export type DocumentResult =
  | {
      readonly ok: true;
      readonly state: RoundState;
      readonly document: Document;
      /** Claim ids that were UNHEARD before this document. */
      readonly newlyHeard: readonly string[];
    }
  | { readonly ok: false; readonly state: RoundState; readonly reason: DocumentRejection };

/** The round state at the start: the full deadline, no questions asked, no documents. */
export function startRound(scenario: ScenarioView): RoundState {
  return {
    timeRemaining: scenario.deadlineSeconds,
    interview: startInterviews(scenario),
    documents: [],
    crossReferenced: {},
    chosenSides: {},
  };
}

/** Advances the deadline clock by `seconds` of real time (negative values are ignored). */
export function tick(state: RoundState, seconds: number): RoundState {
  if (!(seconds > 0) || state.timeRemaining === 0) return state;
  return { ...state, timeRemaining: Math.max(0, state.timeRemaining - seconds) };
}

/** Whether the deadline has passed. */
export function isPastDeadline(state: RoundState): boolean {
  return state.timeRemaining <= 0;
}

/** Seconds the request-document action costs in this scenario. */
export function documentRequestCost(scenario: ScenarioView): number {
  return scenario.documentRequestSeconds ?? ROUND_CONFIG.documentRequestSeconds;
}

/** Asks an NPC a question (InterviewSystem rules); interviews cost no time. */
export function ask(
  scenario: ScenarioView,
  state: RoundState,
  npcId: string,
  choiceIndex: number,
): AskResult {
  const result = askQuestion(scenario, state.interview, npcId, choiceIndex);
  if (!result.ok) return { ok: false, state, reason: result.reason };
  return {
    ok: true,
    state: { ...state, interview: result.state },
    reply: result.reply,
    newlyHeard: result.newlyHeard,
    newlyRevealed: result.newlyRevealed,
  };
}

/**
 * Requests a document: deducts the request cost from the time remaining and
 * adds the document to the gathered evidence. Rejected, with the state
 * unchanged, if the document is unknown or already requested, or if less time
 * remains than the request costs.
 */
export function requestDocument(
  scenario: ScenarioView,
  state: RoundState,
  documentId: string,
): DocumentResult {
  const reject = (reason: DocumentRejection): DocumentResult => ({ ok: false, state, reason });

  const document = scenario.documents.find((doc) => doc.id === documentId);
  if (!document) return reject('UNKNOWN_DOCUMENT');
  if (!isDocumentAvailable(scenario, state.interview, documentId)) return reject('NOT_REVEALED');
  if (state.documents.includes(documentId)) return reject('ALREADY_REQUESTED');
  const cost = documentRequestCost(scenario);
  if (state.timeRemaining < cost) return reject('NOT_ENOUGH_TIME');

  const next: RoundState = {
    ...state,
    timeRemaining: state.timeRemaining - cost,
    documents: [...state.documents, documentId],
  };
  const before = evidenceOf(state);
  const after = evidenceOf(next);
  const newlyHeard = scenario.claims
    .filter(
      (claim) =>
        claimStateOf(scenario, before, claim.id) === 'UNHEARD' &&
        claimStateOf(scenario, after, claim.id) !== 'UNHEARD',
    )
    .map((claim) => claim.id);
  return { ok: true, state: next, document, newlyHeard };
}

/** Whether `requestDocument` would accept this document now. */
export function canRequestDocument(
  scenario: ScenarioView,
  state: RoundState,
  documentId: string,
): boolean {
  return requestDocument(scenario, state, documentId).ok;
}

/**
 * Cross-references a claim (F7: free, costs no time): links every NPC source
 * the player has heard the claim from, so the VerificationEngine can weigh
 * them together for corroboration. Rejected, with the state unchanged, if the
 * claim is unknown, fewer than two different sources have told it, or every
 * heard source is already linked.
 */
export function crossReference(
  scenario: ScenarioView,
  state: RoundState,
  claimId: string,
): CrossReferenceResult {
  const reject = (reason: CrossReferenceRejection): CrossReferenceResult => ({
    ok: false,
    state,
    reason,
  });
  if (!scenario.claims.some((claim) => claim.id === claimId)) return reject('UNKNOWN_CLAIM');
  const heard = state.interview.heardFrom[claimId] ?? [];
  if (heard.length < 2) return reject('NOT_ENOUGH_SOURCES');
  const linked = state.crossReferenced[claimId] ?? [];
  if (heard.every((sourceId) => linked.includes(sourceId))) return reject('NOTHING_NEW');

  const next: RoundState = {
    ...state,
    crossReferenced: { ...state.crossReferenced, [claimId]: [...heard] },
  };
  return { ok: true, state: next, claimState: claimStateOf(scenario, evidenceOf(next), claimId) };
}

/** Whether `crossReference` would accept this claim now. */
export function canCrossReference(
  scenario: ScenarioView,
  state: RoundState,
  claimId: string,
): boolean {
  return crossReference(scenario, state, claimId).ok;
}

/**
 * Resolves a contradiction (F7: free): records which side of a CONTESTED claim
 * the player believes. The evidence state stays CONTESTED; the choice is
 * scored against the scenario's ground truth. Choosing again replaces the
 * earlier choice. Rejected, with the state unchanged, if the claim is unknown
 * or not CONTESTED.
 */
export function resolveContradiction(
  scenario: ScenarioView,
  state: RoundState,
  claimId: string,
  side: Side,
): ResolveResult {
  if (!scenario.claims.some((claim) => claim.id === claimId)) {
    return { ok: false, state, reason: 'UNKNOWN_CLAIM' };
  }
  if (claimStateOf(scenario, evidenceOf(state), claimId) !== 'CONTESTED') {
    return { ok: false, state, reason: 'NOT_CONTESTED' };
  }
  return { ok: true, state: { ...state, chosenSides: { ...state.chosenSides, [claimId]: side } } };
}

/** Everything the player has gathered, for the VerificationEngine and PublishScorer. */
export function evidenceOf(state: RoundState): PlayerEvidence {
  return {
    heardFrom: state.interview.heardFrom,
    documents: state.documents,
    crossReferenced: state.crossReferenced,
    chosenSides: state.chosenSides,
  };
}
