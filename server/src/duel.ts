/**
 * One duel (T-018): two players, the same scenario, the same start and
 * deadline. The server keeps each player's round and applies only that
 * player's actions to it (F4: players cannot change each other's state).
 * Requesting a document costs time on that player's clock only.
 */
import {
  ask,
  crossReference,
  documentRequestCost,
  evidenceOf,
  claimStateOf,
  playerView,
  requestDocument,
  resolveContradiction,
  startRound,
  type PlayerView,
  type RoundState,
  type Scenario,
} from '@viral/engine';
import type { ActionOutcome, DuelAction, OpponentStatus } from './protocol';

export type ActResult =
  | { readonly ok: true; readonly outcome: ActionOutcome; readonly view: PlayerView }
  | { readonly ok: false; readonly reason: string };

export class Duel {
  private readonly rounds = new Map<string, RoundState>();
  /** Seconds each player's document requests have cost. */
  private readonly spent = new Map<string, number>();

  constructor(
    readonly scenario: Scenario,
    readonly playerIds: readonly string[],
    /** Start time in milliseconds (Date.now() in the server; injected in tests). */
    readonly startedAt: number,
  ) {
    for (const id of playerIds) {
      this.rounds.set(id, startRound(scenario));
      this.spent.set(id, 0);
    }
  }

  has(playerId: string): boolean {
    return this.rounds.has(playerId);
  }

  /** Seconds left on this player's deadline at `now`. */
  remaining(playerId: string, now: number): number {
    const elapsed = Math.max(0, (now - this.startedAt) / 1000);
    return Math.max(
      0,
      Math.floor(this.scenario.deadlineSeconds - elapsed - (this.spent.get(playerId) ?? 0)),
    );
  }

  /** The player's view at `now`, with their time remaining. */
  view(playerId: string, now: number): PlayerView {
    return playerView(this.scenario, this.roundAt(playerId, now));
  }

  act(playerId: string, action: DuelAction, now: number): ActResult {
    if (!this.rounds.has(playerId)) return { ok: false, reason: 'NO_DUEL' };
    const round = this.roundAt(playerId, now);
    if (round.timeRemaining <= 0) return { ok: false, reason: 'TIME_UP' };
    const { scenario } = this;
    let next: RoundState;
    let outcome: ActionOutcome;
    switch (action.type) {
      case 'ask': {
        const result = ask(scenario, round, action.npcId, action.choiceIndex);
        if (!result.ok) return { ok: false, reason: result.reason };
        next = result.state;
        outcome = {
          type: 'ask',
          npcId: action.npcId,
          choiceIndex: action.choiceIndex,
          reply: result.reply,
          newlyRevealed: result.newlyRevealed,
        };
        break;
      }
      case 'request-document': {
        const result = requestDocument(scenario, round, action.documentId);
        if (!result.ok) return { ok: false, reason: result.reason };
        next = result.state;
        this.spent.set(playerId, (this.spent.get(playerId) ?? 0) + documentRequestCost(scenario));
        outcome = { type: 'request-document', documentId: action.documentId };
        break;
      }
      case 'cross-reference': {
        const result = crossReference(scenario, round, action.claimId);
        if (!result.ok) return { ok: false, reason: result.reason };
        next = result.state;
        outcome = {
          type: 'cross-reference',
          claimId: action.claimId,
          claimState: result.claimState,
        };
        break;
      }
      case 'resolve': {
        const result = resolveContradiction(scenario, round, action.claimId, action.side);
        if (!result.ok) return { ok: false, reason: result.reason };
        next = result.state;
        outcome = { type: 'resolve', claimId: action.claimId };
        break;
      }
    }
    this.rounds.set(playerId, next);
    return { ok: true, outcome, view: this.view(playerId, now) };
  }

  /** The player's progress as their opponent sees it: counts only. */
  status(playerId: string): OpponentStatus {
    const round = this.rounds.get(playerId);
    if (!round) return { sources: 0, claims: 0, documents: 0 };
    const evidence = evidenceOf(round);
    return {
      sources: new Set(round.interview.asked.map((q) => q.npcId)).size,
      claims: this.scenario.claims.filter(
        (c) => claimStateOf(this.scenario, evidence, c.id) !== 'UNHEARD',
      ).length,
      documents: round.documents.length,
    };
  }

  private roundAt(playerId: string, now: number): RoundState {
    const round = this.rounds.get(playerId) ?? startRound(this.scenario);
    return { ...round, timeRemaining: this.remaining(playerId, now) };
  }
}
