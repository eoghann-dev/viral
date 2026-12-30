import { describe, expect, it } from 'vitest';
import { CODE_ALPHABET, normalizeCode, normalizeName } from './protocol';
import { RoomRegistry, type Notice } from './rooms';

/** A fixed sequence of "random" numbers, repeated. */
function sequence(...values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length] ?? 0;
}

function codeOf(notices: readonly Notice[]): string {
  const message = notices[0]?.message;
  if (message?.type !== 'room') throw new Error('expected a room message');
  return message.code;
}

describe('RoomRegistry', () => {
  it('creates a room with a four-letter code from the look-alike-free alphabet', () => {
    const rooms = new RoomRegistry();
    const result = rooms.create('p1', 'Mika');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const code = codeOf(result.notices);
    expect(code).toMatch(/^[A-Z]{4}$/);
    expect([...code].every((c) => CODE_ALPHABET.includes(c))).toBe(true);
    expect(code).not.toMatch(/[ILO]/);
    expect(result.notices).toEqual([
      {
        to: 'p1',
        message: {
          type: 'room',
          code,
          you: 'host',
          players: [{ name: 'Mika', host: true }],
          scenarios: [],
        },
      },
    ]);
  });

  it('never hands out a code that is already in use', () => {
    // The first two codes drawn are identical; the second room must get another.
    const rooms = new RoomRegistry(sequence(0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5));
    const a = rooms.create('p1', 'A');
    const b = rooms.create('p2', 'B');
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(codeOf(a.notices)).toBe('AAAA');
    expect(codeOf(b.notices)).not.toBe('AAAA');
  });

  it('joining tells both players, with names and roles ("opponent connected")', () => {
    const rooms = new RoomRegistry(sequence(0));
    rooms.create('p1', 'Mika');
    const result = rooms.join('p2', ' aaaa ', 'Dante');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const players = [
      { name: 'Mika', host: true },
      { name: 'Dante', host: false },
    ];
    expect(result.notices).toEqual([
      { to: 'p1', message: { type: 'room', code: 'AAAA', you: 'host', players, scenarios: [] } },
      { to: 'p2', message: { type: 'room', code: 'AAAA', you: 'guest', players, scenarios: [] } },
    ]);
  });

  it('a wrong code gives NO_SUCH_ROOM; a malformed one gives BAD_CODE', () => {
    const rooms = new RoomRegistry(sequence(0));
    rooms.create('p1', 'Mika');
    expect(rooms.join('p2', 'BBBB', 'Dante')).toEqual({ ok: false, reason: 'NO_SUCH_ROOM' });
    expect(rooms.join('p2', 'AB', 'Dante')).toEqual({ ok: false, reason: 'BAD_CODE' });
    expect(rooms.join('p2', 'AA0A', 'Dante')).toEqual({ ok: false, reason: 'BAD_CODE' });
  });

  it('a full room gives ROOM_FULL', () => {
    const rooms = new RoomRegistry(sequence(0));
    rooms.create('p1', 'Mika');
    rooms.join('p2', 'AAAA', 'Dante');
    expect(rooms.join('p3', 'AAAA', 'Reyes')).toEqual({ ok: false, reason: 'ROOM_FULL' });
  });

  it('refuses a missing or too-long name, and a second room for the same player', () => {
    const rooms = new RoomRegistry(sequence(0));
    expect(rooms.create('p1', '   ')).toEqual({ ok: false, reason: 'BAD_NAME' });
    expect(rooms.create('p1', 'x'.repeat(21))).toEqual({ ok: false, reason: 'BAD_NAME' });
    rooms.create('p1', 'Mika');
    expect(rooms.create('p1', 'Mika')).toEqual({ ok: false, reason: 'ALREADY_IN_ROOM' });
    expect(rooms.join('p1', 'AAAA', 'Mika')).toEqual({ ok: false, reason: 'ALREADY_IN_ROOM' });
  });

  it('when the guest leaves, the host is told and the room takes a new guest', () => {
    const rooms = new RoomRegistry(sequence(0));
    rooms.create('p1', 'Mika');
    rooms.join('p2', 'AAAA', 'Dante');
    expect(rooms.leave('p2')).toEqual([
      {
        to: 'p1',
        message: {
          type: 'room',
          code: 'AAAA',
          you: 'host',
          players: [{ name: 'Mika', host: true }],
          scenarios: [],
        },
      },
    ]);
    expect(rooms.join('p3', 'AAAA', 'Reyes').ok).toBe(true);
  });

  it('when the host leaves, the room closes and the guest is told', () => {
    const rooms = new RoomRegistry(sequence(0));
    rooms.create('p1', 'Mika');
    rooms.join('p2', 'AAAA', 'Dante');
    expect(rooms.leave('p1')).toEqual([
      { to: 'p2', message: { type: 'closed', reason: 'HOST_LEFT' } },
    ]);
    expect(rooms.roomCount).toBe(0);
    expect(rooms.join('p3', 'AAAA', 'Reyes')).toEqual({ ok: false, reason: 'NO_SUCH_ROOM' });
    // The guest is free to host or join again.
    expect(rooms.create('p2', 'Dante').ok).toBe(true);
  });

  it('still finds a free code when the random source keeps repeating itself', () => {
    const rooms = new RoomRegistry(() => 0);
    const codes = ['p1', 'p2', 'p3'].map((id) => {
      const result = rooms.create(id, 'Reporter');
      return result.ok ? codeOf(result.notices) : '';
    });
    expect(new Set(codes).size).toBe(3);
  });

  it('leaving when not in a room does nothing', () => {
    expect(new RoomRegistry().leave('nobody')).toEqual([]);
  });
});

describe('names and codes', () => {
  it('trims and collapses spaces in names', () => {
    expect(normalizeName('  Mika   Santos ')).toBe('Mika Santos');
    expect(normalizeName('')).toBeUndefined();
    expect(normalizeName(42)).toBeUndefined();
  });

  it('accepts codes in any case, with spaces', () => {
    expect(normalizeCode('ab cd')).toBe('ABCD');
    expect(normalizeCode('ABCI')).toBeUndefined();
  });
});
