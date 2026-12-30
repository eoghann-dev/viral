/**
 * Messages between the game and the 1v1 match server (T-017), sent as JSON
 * over one WebSocket. The client imports these types only (`import type`), so
 * no server code reaches the browser.
 */

/** Reporter names: trimmed, 1 to 20 characters. */
export const NAME_MAX = 20;
/** Room codes: four letters, without look-alikes (no I, L, O, or 0/1). */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 4;
/** Players per room: a 1v1 duel. */
export const ROOM_SIZE = 2;

export type ClientMessage =
  | { readonly type: 'create'; readonly name: string }
  | { readonly type: 'join'; readonly code: string; readonly name: string }
  | { readonly type: 'leave' };

export interface PlayerInfo {
  readonly name: string;
  readonly host: boolean;
}

export type ErrorReason =
  'NO_SUCH_ROOM' | 'ROOM_FULL' | 'BAD_NAME' | 'BAD_CODE' | 'ALREADY_IN_ROOM' | 'BAD_MESSAGE';

export type ServerMessage =
  /** You are in a room: its code, your role, and everyone in it (you included). */
  | {
      readonly type: 'room';
      readonly code: string;
      readonly you: 'host' | 'guest';
      readonly players: readonly PlayerInfo[];
    }
  /** The room was closed: the host left. */
  | { readonly type: 'closed'; readonly reason: 'HOST_LEFT' }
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
};
