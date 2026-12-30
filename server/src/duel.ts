/**
 * One duel (T-018): two players, the same scenario, the same start and
 * deadline. The server keeps each player's round and applies only that
 * player's actions to it (F4: players cannot change each other's state).
 * Requesting a document costs time on that player's clock only.
 *
 * Exclusive sources (T-019): the first player whose question to an exclusive
 * source is accepted secures it. The server handles one message at a time, so
 * of two questions sent together exactly one is first; the other is refused
 * with SOURCE_TAKEN before the engine runs, so that player spends nothing.
 */
import {
  ask,
  crossReference,
  documentRequestCost,
  evidenceOf,
  claimStateOf,
  decisiveDecision,
  isNpcAvailable,
  scoreFrontPage,
  playerView,
  requestDocument,
  resolveContradiction,
  startRound,
  type FrontPage,
  type FrontPageIssue,
  type PlayerView,
  type RoundState,
  type Scenario,
  type ScoreBreakdown,
} from '@viral/engine';
import type {
  ActionOutcome,
  DuelAction,
  OpponentStatus,
  RevealedPage,
  ServerMessage,
} from './protocol';

export type ActResult =
  | {
      readonly ok: true;
      readonly outcome: ActionOutcome;
      readonly view: PlayerView;
      /** The exclusive source this action secured, if any. */
      readonly secured?: string;
    }
  | { readonly ok: false; readonly reason: string };

export class Duel {
  private readonly rounds = new Map<string, RoundState>();
  /** Seconds each player's document requests have cost. */
  private readonly spent = new Map<string, number>();
  /** Exclusive source id → the player who secured it. */
  private readonly owners = new Map<string, string>();
  /** Filed front pages, scored on filing (T-020). */
  private readonly filed = new Map<string, { page: FrontPage; breakdown: ScoreBreakdown }>();
  /** Players who are done: filed, or out of time. */
  private readonly finished = new Set<string>();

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
    if (this.filed.has(playerId)) return { ok: false, reason: 'ALREADY_FILED' };
    const round = this.roundAt(playerId, now);
    if (round.timeRemaining <= 0) {
      this.finished.add(playerId);
      return { ok: false, reason: 'TIME_UP' };
    }
    const { scenario } = this;
    let next: RoundState;
    let outcome: ActionOutcome;
    let secured: string | undefined;
    switch (action.type) {
      case 'ask': {
        const exclusive = scenario.npcs.find((n) => n.id === action.npcId)?.exclusive === true;
        const owner = this.owners.get(action.npcId);
        if (exclusive && owner !== undefined && owner !== playerId) {
          return { ok: false, reason: 'SOURCE_TAKEN' };
        }
        const result = ask(scenario, round, action.npcId, action.choiceIndex);
        if (!result.ok) return { ok: false, reason: result.reason };
        next = result.state;
        if (exclusive && owner === undefined) {
          this.owners.set(action.npcId, playerId);
          secured = action.npcId;
        }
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
    const view = this.view(playerId, now);
    return secured ? { ok: true, outcome, view, secured } : { ok: true, outcome, view };
  }

  /**
   * Exclusive sources secured by someone else, among those this player can see
   * (a hidden source's id is not given away before it is revealed).
   */
  taken(playerId: string): string[] {
    const round = this.rounds.get(playerId);
    if (!round) return [];
    return [...this.owners]
      .filter(
        ([npcId, owner]) =>
          owner !== playerId && isNpcAvailable(this.scenario, round.interview, npcId),
      )
      .map(([npcId]) => npcId);
  }

  /**
   * Files the player's front page (T-020), scored with the engine's
   * PublishScorer against the full scenario, with their time left for the
   * speed bonus. A page with issues is refused and can be fixed and filed again.
   */
  publish(
    playerId: string,
    page: FrontPage,
    now: number,
  ):
    | { readonly ok: true }
    | { readonly ok: false; readonly reason: string; readonly issues?: readonly FrontPageIssue[] } {
    if (!this.rounds.has(playerId)) return { ok: false, reason: 'NO_DUEL' };
    if (this.filed.has(playerId)) return { ok: false, reason: 'ALREADY_FILED' };
    const round = this.roundAt(playerId, now);
    if (round.timeRemaining <= 0) {
      this.finished.add(playerId);
      return { ok: false, reason: 'TIME_UP' };
    }
    const result = scoreFrontPage(this.scenario, evidenceOf(round), page, {
      timeRemaining: round.timeRemaining,
    });
    if (!result.ok) return { ok: false, reason: 'BAD_PAGE', issues: result.issues };
    this.filed.set(playerId, { page, breakdown: result.breakdown });
    this.finished.add(playerId);
    return { ok: true };
  }

  /** The player's deadline passed: they are done, with or without a page. */
  expire(playerId: string): void {
    if (this.rounds.has(playerId)) this.finished.add(playerId);
  }

  hasFiled(playerId: string): boolean {
    return this.filed.has(playerId);
  }

  /** Every player has filed or run out of time: time for the reveal. */
  get over(): boolean {
    return this.playerIds.every((id) => this.finished.has(id));
  }

  /** The reveal for one player: their page first, then the opponent's. */
  reveal(
    playerId: string,
    names: (id: string) => string,
  ): Extract<ServerMessage, { type: 'reveal' }> {
    const opponentId = this.playerIds.find((id) => id !== playerId) ?? '';
    const side = (id: string): RevealedPage => {
      const filed = this.filed.get(id);
      return filed
        ? { name: names(id), page: filed.page, breakdown: filed.breakdown }
        : { name: names(id) };
    };
    const decisive = decisiveDecision(
      this.scenario,
      this.filed.get(playerId)?.breakdown,
      this.filed.get(opponentId)?.breakdown,
    );
    return {
      type: 'reveal',
      scenario: this.scenario,
      you: side(playerId),
      opponent: side(opponentId),
      ...(decisive ? { decisive } : {}),
    };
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
