/**
 * Newsroom HUD values (requirements F12, F13), derived from the round state so
 * the client only displays them.
 */
import { canAsk, isNpcAvailable } from '../interview/system';
import type { Reliability, ScenarioView } from '../scenario/types';
import { claimStateOf, hasHeardAnyClaim, type ClaimState } from '../verification/claimState';
import { evidenceOf, isPastDeadline, type RoundState } from './controller';

/** Where the player stands with an NPC. */
export type NpcProgress = 'NOT_INTERVIEWED' | 'INTERVIEWED' | 'DONE';

export interface NpcStatus {
  readonly npcId: string;
  readonly name: string;
  readonly reliability: Reliability;
  readonly questionsAsked: number;
  /** Questions the player could ask this NPC right now (slots, unasked choices, and budget). */
  readonly questionsAvailable: number;
  /** DONE when no question can be asked now, else INTERVIEWED once asked, else NOT_INTERVIEWED. */
  readonly progress: NpcProgress;
}

export interface ClaimStatus {
  readonly claimId: string;
  readonly text: string;
  readonly state: ClaimState;
}

export interface HudSummary {
  readonly timeRemaining: number;
  readonly deadlineSeconds: number;
  readonly pastDeadline: boolean;
  readonly budget: number;
  readonly budgetTotal: number;
  /** Every NPC in the newsroom (hidden ones once revealed, T-021), in scenario order. */
  readonly npcs: readonly NpcStatus[];
  /** Heard claims only, in scenario order (F13: unheard claims are hidden). */
  readonly claims: readonly ClaimStatus[];
  /** F8: publishing is enabled once at least one claim is heard. */
  readonly canPublish: boolean;
}

export function hudSummary(scenario: ScenarioView, round: RoundState): HudSummary {
  const evidence = evidenceOf(round);
  const visible = scenario.npcs.filter((npc) => isNpcAvailable(scenario, round.interview, npc.id));
  const npcs = visible.map((npc): NpcStatus => {
    const questionsAsked = round.interview.asked.filter((q) => q.npcId === npc.id).length;
    const questionsAvailable = npc.dialogue.filter((_, index) =>
      canAsk(scenario, round.interview, npc.id, index),
    ).length;
    const progress: NpcProgress =
      questionsAvailable === 0 ? 'DONE' : questionsAsked > 0 ? 'INTERVIEWED' : 'NOT_INTERVIEWED';
    return {
      npcId: npc.id,
      name: npc.name,
      reliability: npc.reliability,
      questionsAsked,
      questionsAvailable,
      progress,
    };
  });
  const claims = scenario.claims.flatMap((claim): ClaimStatus[] => {
    const state = claimStateOf(scenario, evidence, claim.id);
    return state === 'UNHEARD' ? [] : [{ claimId: claim.id, text: claim.text, state }];
  });
  return {
    timeRemaining: round.timeRemaining,
    deadlineSeconds: scenario.deadlineSeconds,
    pastDeadline: isPastDeadline(round),
    budget: round.interview.budget,
    budgetTotal: scenario.interviewBudget,
    npcs,
    claims,
    canPublish: hasHeardAnyClaim(scenario, evidence),
  };
}
