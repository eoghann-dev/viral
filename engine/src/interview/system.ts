/**
 * InterviewSystem (docs/specs/architecture.md, Key Flow 2; requirements F3):
 * enforces the interview budget and each NPC's interview slots, applies trust
 * deltas, and unlocks claims. Functions are pure: they return a new state and
 * never mutate the scenario or the state passed in. Interviews award no points.
 */
import type { NPC, Scenario } from '../scenario/types';
import { computeClaimState, type ClaimState } from '../verification/claimState';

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
  /** Claim id → ids of the sources that told the player the claim, each once. */
  readonly heardFrom: Readonly<Record<string, readonly string[]>>;
}

export type InterviewRejection =
  'UNKNOWN_NPC' | 'UNKNOWN_CHOICE' | 'BUDGET_EXHAUSTED' | 'NPC_SLOTS_EXHAUSTED' | 'ALREADY_ASKED';

export type InterviewResult =
  | {
      readonly ok: true;
      readonly state: InterviewState;
      /** The NPC's answer to the chosen angle. */
      readonly reply: string;
      /** Claim ids heard for the first time from any source by this question. */
      readonly newlyHeard: readonly string[];
    }
  | {
      readonly ok: false;
      /** The input state, unchanged. */
      readonly state: InterviewState;
      readonly reason: InterviewRejection;
    };

/** The interview state at the start of a round. */
export function startInterviews(scenario: Scenario): InterviewState {
  return {
    budget: scenario.interviewBudget,
    trust: Object.fromEntries(scenario.npcs.map((npc) => [npc.id, 0])),
    asked: [],
    heardFrom: {},
  };
}

/** Asks `npcId` the dialogue choice at `choiceIndex`. */
export function askQuestion(
  scenario: Scenario,
  state: InterviewState,
  npcId: string,
  choiceIndex: number,
): InterviewResult {
  const reject = (reason: InterviewRejection): InterviewResult => ({ ok: false, state, reason });

  const npc = findNpc(scenario, npcId);
  if (!npc) return reject('UNKNOWN_NPC');
  const choice = npc.dialogue[choiceIndex];
  if (!choice) return reject('UNKNOWN_CHOICE');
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

  return {
    ok: true,
    reply: choice.reply,
    newlyHeard,
    state: {
      budget: state.budget - 1,
      trust: { ...state.trust, [npcId]: (state.trust[npcId] ?? 0) + choice.trustDelta },
      asked: [...state.asked, { npcId, choiceIndex }],
      heardFrom,
    },
  };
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
  scenario: Scenario,
  state: InterviewState,
  npcId: string,
  choiceIndex: number,
): boolean {
  return askQuestion(scenario, state, npcId, choiceIndex).ok;
}

/** The evidence state of a claim, from the sources the player has heard it from. */
export function claimStateOf(state: InterviewState, claimId: string): ClaimState {
  return computeClaimState(state.heardFrom[claimId] ?? []);
}

function findNpc(scenario: Scenario, npcId: string): NPC | undefined {
  return scenario.npcs.find((npc) => npc.id === npcId);
}
