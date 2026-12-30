/**
 * Rooms by code (T-017), with no networking: the server maps each connection
 * to a player id and turns the returned notices into messages. Kept pure so
 * the rules (codes, full rooms, the host leaving) are tested directly.
 */
import {
  CODE_ALPHABET,
  CODE_LENGTH,
  ROOM_SIZE,
  normalizeCode,
  normalizeName,
  type ErrorReason,
  type PlayerInfo,
  type ServerMessage,
} from './protocol';

interface Player {
  readonly id: string;
  readonly name: string;
}

interface Room {
  readonly code: string;
  readonly players: Player[];
}

/** Who to tell what after a change. */
export interface Notice {
  readonly to: string;
  readonly message: ServerMessage;
}

export type RoomResult =
  | { readonly ok: true; readonly notices: readonly Notice[] }
  | { readonly ok: false; readonly reason: ErrorReason };

export class RoomRegistry {
  private readonly rooms = new Map<string, Room>();
  private readonly roomOf = new Map<string, string>();

  /** `random` returns a number in [0, 1), like Math.random (injected for tests). */
  constructor(private readonly random: () => number = Math.random) {}

  get roomCount(): number {
    return this.rooms.size;
  }

  create(playerId: string, rawName: unknown): RoomResult {
    const name = normalizeName(rawName);
    if (!name) return { ok: false, reason: 'BAD_NAME' };
    if (this.roomOf.has(playerId)) return { ok: false, reason: 'ALREADY_IN_ROOM' };
    const code = this.newCode();
    this.rooms.set(code, { code, players: [{ id: playerId, name }] });
    this.roomOf.set(playerId, code);
    return { ok: true, notices: this.roomNotices(code) };
  }

  join(playerId: string, rawCode: unknown, rawName: unknown): RoomResult {
    const name = normalizeName(rawName);
    if (!name) return { ok: false, reason: 'BAD_NAME' };
    const code = normalizeCode(rawCode);
    if (!code) return { ok: false, reason: 'BAD_CODE' };
    if (this.roomOf.has(playerId)) return { ok: false, reason: 'ALREADY_IN_ROOM' };
    const room = this.rooms.get(code);
    if (!room) return { ok: false, reason: 'NO_SUCH_ROOM' };
    if (room.players.length >= ROOM_SIZE) return { ok: false, reason: 'ROOM_FULL' };
    room.players.push({ id: playerId, name });
    this.roomOf.set(playerId, code);
    return { ok: true, notices: this.roomNotices(code) };
  }

  /**
   * The player leaves (or disconnects). If the host leaves, the room closes and
   * the guest is told; if the guest leaves, the host is told the room is open again.
   */
  leave(playerId: string): readonly Notice[] {
    const code = this.roomOf.get(playerId);
    const room = code ? this.rooms.get(code) : undefined;
    this.roomOf.delete(playerId);
    if (!code || !room) return [];
    const wasHost = room.players[0]?.id === playerId;
    const others = room.players.filter((p) => p.id !== playerId);
    if (wasHost) {
      this.rooms.delete(code);
      for (const p of others) this.roomOf.delete(p.id);
      return others.map((p) => ({ to: p.id, message: { type: 'closed', reason: 'HOST_LEFT' } }));
    }
    room.players.splice(0, room.players.length, ...others);
    return this.roomNotices(code);
  }

  private roomNotices(code: string): Notice[] {
    const room = this.rooms.get(code);
    if (!room) return [];
    const players: PlayerInfo[] = room.players.map((p, i) => ({ name: p.name, host: i === 0 }));
    return room.players.map((p, i) => ({
      to: p.id,
      message: { type: 'room', code, you: i === 0 ? 'host' : 'guest', players },
    }));
  }

  private newCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i += 1) {
        code += CODE_ALPHABET[Math.floor(this.random() * CODE_ALPHABET.length)] ?? 'A';
      }
      if (!this.rooms.has(code)) return code;
    }
  }
}
