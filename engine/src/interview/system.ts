/**
 * InterviewSystem (docs/specs/architecture.md, Key Flow 2; requirements F3):
 * enforces the interview budget and each NPC's interview slots, applies trust
 * deltas, unlocks claims, and reveals hidden sources, documents, and
 * questions (T-021). Functions are pure: they return a new state and
 * never mutate the scenario or the state passed in. Interviews award no points.
 */
import type { NPC, ScenarioView } from '../scenario/types';

/** What the player has uncovered so far (T-021): ids of revealed hidden items. */
export interface Revealed {
  readonly npcs: readonly string[];
  readonly documents: readonly string[];
  readonly choices: readonly AskedQuestion[];
}

export interface AskedQuestion {
  readonly npcId: string;
  /** Index into the NPC's `dialogue` array. */
  readonly choiceIndex: number;
}

/** One player's interview progress. Holds no score: interviews award no points (F3). */
export interface InterviewState {
  /** Interview questions the player may still ask, across all NPCs. */
  readonly budget: number;
  /** NPC id → current trust (starts at 0). */
  readonly trust: Readonly<Record<string, number>>;
  /** Questions asked so far, in order. */
  readonly asked: readonly AskedQuestion[];
  /** Claim id → ids of the NPCs that told the player the claim, each once. */
  readonly heardFrom: Readonly<Record<string, readonly string[]>>;
  /** Hidden NPCs, documents, and questions revealed so far (T-021). */
  readonly revealed: Revealed;
}

export type InterviewRejection =
  | 'UNKNOWN_NPC'
  | 'UNKNOWN_CHOICE'
  | 'NOT_REVEALED'
  | 'BUDGET_EXHAUSTED'
  | 'NPC_SLOTS_EXHAUSTED'
  | 'ALREADY_ASKED';

export type InterviewResult =
  | {
      readonly ok: true;
      readonly state: InterviewState;
      /** The NPC's answer to the chosen angle. */
      readonly reply: string;
      /** Claim ids heard for the first time from any source by this question. */
      readonly newlyHeard: readonly string[];
      /** Hidden items this question revealed for the first time. */
      readonly newlyRevealed: Revealed;
    }
  | {
      readonly ok: false;
      /** The input state, unchanged. */
      readonly state: InterviewState;
      readonly reason: InterviewRejection;
    };

/** The interview state at the start of a round. */
export function startInterviews(scenario: ScenarioView): InterviewState {
  return {
    budget: scenario.interviewBudget,
    trust: Object.fromEntries(scenario.npcs.map((npc) => [npc.id, 0])),
    asked: [],
    heardFrom: {},
    revealed: { npcs: [], documents: [], choices: [] },
  };
}

/** Asks `npcId` the dialogue choice at `choiceIndex`. */
export function askQuestion(
  scenario: ScenarioView,
  state: InterviewState,
  npcId: string,
  choiceIndex: number,
): InterviewResult {
  const reject = (reason: InterviewRejection): InterviewResult => ({ ok: false, state, reason });

  const npc = findNpc(scenario, npcId);
  if (!npc) return reject('UNKNOWN_NPC');
  const choice = npc.dialogue[choiceIndex];
  if (!choice) return reject('UNKNOWN_CHOICE');
  if (
    !isNpcAvailable(scenario, state, npcId) ||
    !isChoiceAvailable(scenario, state, npcId, choiceIndex)
  ) {
    return reject('NOT_REVEALED');
  }
  if (state.budget <= 0) return reject('BUDGET_EXHAUSTED');
  if (remainingSlots(npc, state) <= 0) return reject('NPC_SLOTS_EXHAUSTED');
  if (wasAsked(state, npcId, choiceIndex)) return reject('ALREADY_ASKED');

  const heardFrom: Record<string, readonly string[]> = { ...state.heardFrom };
  const newlyHeard: string[] = [];
  for (const claimId of choice.unlocks) {
    const sources = heardFrom[claimId] ?? [];
    if (sources.length === 0) newlyHeard.push(claimId);
    if (!sources.includes(npcId)) heardFrom[claimId] = [...sources, npcId];
  }

  const reveals = choice.reveals ?? {};
  const newlyRevealed: Revealed = {
    npcs: (reveals.npcs ?? []).filter(
      (id) => !isNpcAvailable(scenario, state, id) && scenario.npcs.some((n) => n.id === id),
    ),
    documents: (reveals.documents ?? []).filter(
      (id) =>
        !isDocumentAvailable(scenario, state, id) && scenario.documents.some((d) => d.id === id),
    ),
    choices: (reveals.choices ?? [])
      .filter((ref) => !isChoiceAvailable(scenario, state, ref.npcId, ref.choiceIndex))
      .map((ref) => ({ npcId: ref.npcId, choiceIndex: ref.choiceIndex })),
  };

  return {
    ok: true,
    reply: choice.reply,
    newlyHeard,
    newlyRevealed,
    state: {
      budget: state.budget - 1,
      trust: { ...state.trust, [npcId]: (state.trust[npcId] ?? 0) + choice.trustDelta },
      asked: [...state.asked, { npcId, choiceIndex }],
      heardFrom,
      revealed: {
        npcs: [...state.revealed.npcs, ...newlyRevealed.npcs],
        documents: [...state.revealed.documents, ...newlyRevealed.documents],
        choices: [...state.revealed.choices, ...newlyRevealed.choices],
      },
    },
  };
}

/** Whether the NPC is in the newsroom: not hidden, or revealed (T-021). Unknown ids are not. */
export function isNpcAvailable(
  scenario: ScenarioView,
  state: InterviewState,
  npcId: string,
): boolean {
  const npc = findNpc(scenario, npcId);
  return npc !== undefined && (!npc.hidden || state.revealed.npcs.includes(npcId));
}

/** Whether the dialogue choice is offered: not hidden, or revealed (T-021). Ignores the NPC's own visibility. */
export function isChoiceAvailable(
  scenario: ScenarioView,
  state: InterviewState,
  npcId: string,
  choiceIndex: number,
): boolean {
  const choice = findNpc(scenario, npcId)?.dialogue[choiceIndex];
  if (!choice) return false;
  return (
    !choice.hidden ||
    state.revealed.choices.some((c) => c.npcId === npcId && c.choiceIndex === choiceIndex)
  );
}

/** Whether the document is on the records desk: not hidden, or revealed (T-021). */
export function isDocumentAvailable(
  scenario: ScenarioView,
  state: InterviewState,
  documentId: string,
): boolean {
  const doc = scenario.documents.find((d) => d.id === documentId);
  return doc !== undefined && (!doc.hidden || state.revealed.documents.includes(documentId));
}

/** Questions the player may still ask this NPC (its interview slots minus those used). */
export function remainingSlots(npc: NPC, state: InterviewState): number {
  const used = state.asked.filter((question) => question.npcId === npc.id).length;
  return Math.max(0, npc.interviewSlots - used);
}

/** Whether this dialogue choice has already been asked. */
export function wasAsked(state: InterviewState, npcId: string, choiceIndex: number): boolean {
  return state.asked.some((q) => q.npcId === npcId && q.choiceIndex === choiceIndex);
}

/** Whether `askQuestion` would accept this choice now. */
export function canAsk(
  scenario: ScenarioView,
  state: InterviewState,
  npcId: string,
  choiceIndex: number,
): boolean {
  return askQuestion(scenario, state, npcId, choiceIndex).ok;
}

function findNpc(scenario: ScenarioView, npcId: string): NPC | undefined {
  return scenario.npcs.find((npc) => npc.id === npcId);
}
