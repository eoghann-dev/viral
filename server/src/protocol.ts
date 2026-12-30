/**
 * Messages between the game and the 1v1 match server (T-017, T-018), sent as
 * JSON over one WebSocket. The client imports these types and the name and
 * code checks below, and nothing else from the server.
 *
 * T-018: in a duel the server runs each player's round on the full scenario
 * and sends that player only their view of it (`playerView` in the engine):
 * never ground truth, and never what they have not unlocked.
 *
 * T-020: each player files a front page; the server scores it with the
 * engine's PublishScorer and, once both have filed or run out of time,
 * reveals both pages, both scores, and the full scenario together.
 */
import type {
  ClaimState,
  Decision,
  FrontPage,
  FrontPageIssue,
  Revealed,
  RoundState,
  Scenario,
  ScenarioView,
  ScoreBreakdown,
  Side,
} from '@viral/engine';

/** Reporter names: trimmed, 1 to 20 characters. */
export const NAME_MAX = 20;
/** Room codes: four letters, without look-alikes (no I, L, O, or 0/1). */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 4;
/** Players per room: a 1v1 duel. */
export const ROOM_SIZE = 2;

/** The host's choice in the duel room: a scenario id, or RANDOM_SCENARIO. */
export const RANDOM_SCENARIO = 'random';

/** Longest front-page story the server accepts, in characters. */
export const STORY_MAX = 5000;

/** The investigation actions a duel player can take (events only, never per-frame data). */
export type DuelAction =
  | { readonly type: 'ask'; readonly npcId: string; readonly choiceIndex: number }
  | { readonly type: 'request-document'; readonly documentId: string }
  | { readonly type: 'cross-reference'; readonly claimId: string }
  | { readonly type: 'resolve'; readonly claimId: string; readonly side: Side };

export type ClientMessage =
  | { readonly type: 'create'; readonly name: string }
  | { readonly type: 'join'; readonly code: string; readonly name: string }
  | { readonly type: 'leave' }
  /** Host only, with two players in the room. */
  | { readonly type: 'start'; readonly scenarioId: string }
  | DuelAction
  /** File this player's front page (T-020); it cannot be changed afterwards. */
  | { readonly type: 'publish'; readonly page: FrontPage }
  /** After the reveal: ask for a rematch; it starts once both have asked. */
  | { readonly type: 'rematch' };

/** One reporter's side of the reveal (T-020). */
export interface RevealedPage {
  readonly name: string;
  /** Absent when the reporter did not file before their deadline. */
  readonly page?: FrontPage;
  readonly breakdown?: ScoreBreakdown;
}

/** A scenario the host can pick, by title only. */
export interface ScenarioChoice {
  readonly id: string;
  readonly title: string;
}

/** What a player sees of the opponent's progress: counts, never content. */
export interface OpponentStatus {
  /** Different sources interviewed. */
  readonly sources: number;
  readonly claims: number;
  readonly documents: number;
}

/** What an accepted action produced, beyond the new view and round. */
export type ActionOutcome =
  | {
      readonly type: 'ask';
      readonly npcId: string;
      readonly choiceIndex: number;
      readonly reply: string;
      readonly newlyRevealed: Revealed;
    }
  | { readonly type: 'request-document'; readonly documentId: string }
  | { readonly type: 'cross-reference'; readonly claimId: string; readonly claimState: ClaimState }
  | { readonly type: 'resolve'; readonly claimId: string };

export interface PlayerInfo {
  readonly name: string;
  readonly host: boolean;
}

export type ErrorReason =
  | 'NO_SUCH_ROOM'
  | 'ROOM_FULL'
  | 'BAD_NAME'
  | 'BAD_CODE'
  | 'ALREADY_IN_ROOM'
  | 'BAD_MESSAGE'
  | 'NOT_HOST'
  | 'NEED_OPPONENT'
  | 'ALREADY_STARTED'
  | 'UNKNOWN_SCENARIO'
  | 'NO_REMATCH';

export type ServerMessage =
  /** You are in a room: its code, your role, and everyone in it (you included). */
  | {
      readonly type: 'room';
      readonly code: string;
      readonly you: 'host' | 'guest';
      readonly players: readonly PlayerInfo[];
      /** Scenarios the host can pick for the duel. */
      readonly scenarios: readonly ScenarioChoice[];
    }
  /** The room was closed: the host left. */
  | { readonly type: 'closed'; readonly reason: 'HOST_LEFT' }
  /** The duel starts: both players get the same scenario tip and deadline. */
  | {
      readonly type: 'duel-start';
      readonly scenario: ScenarioView;
      readonly round: RoundState;
      readonly opponent: string;
      /** Exclusive sources the opponent has (T-019), among those this player can see. */
      readonly taken: readonly string[];
    }
  /** An action was accepted: the player's new view and round. */
  | {
      readonly type: 'update';
      readonly scenario: ScenarioView;
      readonly round: RoundState;
      readonly outcome: ActionOutcome;
      /** Exclusive sources the opponent has (T-019), among those this player can see. */
      readonly taken: readonly string[];
    }
  /**
   * An action was refused: the engine's reason (e.g. BUDGET_EXHAUSTED), or
   * TIME_UP, NO_DUEL, or SOURCE_TAKEN (the opponent got that exclusive source
   * first, T-019; nothing was spent).
   */
  | {
      readonly type: 'rejected';
      readonly action: DuelAction['type'] | 'publish';
      readonly reason: string;
      /** For a refused front page (reason BAD_PAGE): what is wrong with it. */
      readonly issues?: readonly FrontPageIssue[];
    }
  /** The opponent asked for a rematch after the reveal. */
  | { readonly type: 'rematch-requested'; readonly by: string }
  /** This player's front page was filed; the scores come with the reveal. */
  | { readonly type: 'filed' }
  /** The opponent filed their front page. */
  | { readonly type: 'opponent-filed' }
  /**
   * Both reporters have filed or run out of time (T-020): both pages and
   * scores, the full scenario for the debrief, and the decision that made the
   * biggest point difference, with points as [you, opponent].
   */
  | {
      readonly type: 'reveal';
      readonly scenario: Scenario;
      readonly you: RevealedPage;
      readonly opponent: RevealedPage;
      readonly decisive?: Decision;
    }
  | { readonly type: 'opponent'; readonly status: OpponentStatus }
  /** The opponent secured an exclusive source this player can see (T-019). */
  | { readonly type: 'taken'; readonly sources: readonly string[] }
  /** This player's deadline has passed. */
  | { readonly type: 'time-up' }
  /** The opponent left during the duel. */
  | { readonly type: 'opponent-left' }
  | { readonly type: 'error'; readonly reason: ErrorReason; readonly message: string };

/** The name to use, or undefined when it is empty or too long once trimmed. */
export function normalizeName(name: unknown): string | undefined {
  if (typeof name !== 'string') return undefined;
  const trimmed = name.replace(/\s+/g, ' ').trim();
  return trimmed.length >= 1 && trimmed.length <= NAME_MAX ? trimmed : undefined;
}

/** The code as typed, upper-cased with spaces removed, or undefined when it cannot be a code. */
export function normalizeCode(code: unknown): string | undefined {
  if (typeof code !== 'string') return undefined;
  const cleaned = code.replace(/\s+/g, '').toUpperCase();
  if (cleaned.length !== CODE_LENGTH) return undefined;
  return [...cleaned].every((c) => CODE_ALPHABET.includes(c)) ? cleaned : undefined;
}

/** Human-readable text for each error, shown in the lobby as is. */
export const ERROR_TEXT: Readonly<Record<ErrorReason, string>> = {
  NO_SUCH_ROOM: 'No room has that code. Check it with the host.',
  ROOM_FULL: 'That room already has two reporters.',
  BAD_NAME: `Enter a reporter name of 1 to ${NAME_MAX} characters.`,
  BAD_CODE: `A room code is ${CODE_LENGTH} letters.`,
  ALREADY_IN_ROOM: 'You are already in a room. Leave it first.',
  BAD_MESSAGE: 'The game sent a message the server did not understand.',
  NOT_HOST: 'Only the host can start the duel.',
  NEED_OPPONENT: 'Wait for an opponent to join before starting.',
  ALREADY_STARTED: 'The duel has already started.',
  UNKNOWN_SCENARIO: 'That scenario is not available on the server.',
  NO_REMATCH: 'There is no finished duel to rematch.',
};
