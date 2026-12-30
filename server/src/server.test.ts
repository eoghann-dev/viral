/** The match server end to end (T-017): real sockets on a random port. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { ServerMessage } from './protocol';
import { DUEL_SCENARIOS } from './scenarios';
import { startMatchServer, type MatchServer } from './server';

/** The shipped duel scenarios, as the host's list shows them. */
const TITLES = DUEL_SCENARIOS.map((s) => ({ id: s.id, title: s.title }));

let server: MatchServer;
const open: WebSocket[] = [];

beforeEach(async () => {
  server = await startMatchServer({ port: 0, random: () => 0 });
});

afterEach(async () => {
  for (const socket of open.splice(0)) socket.terminate();
  await server.close();
});

/** A connected client that queues the server's messages. */
async function client() {
  const socket = new WebSocket(`ws://localhost:${server.port}/ws`);
  open.push(socket);
  const inbox: ServerMessage[] = [];
  const waiters: ((m: ServerMessage) => void)[] = [];
  socket.on('message', (data) => {
    const message = JSON.parse(data.toString()) as ServerMessage;
    const waiter = waiters.shift();
    if (waiter) waiter(message);
    else inbox.push(message);
  });
  await new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  });
  return {
    socket,
    send: (message: unknown) =>
      socket.send(typeof message === 'string' ? message : JSON.stringify(message)),
    next: () =>
      new Promise<ServerMessage>((resolve) => {
        const queued = inbox.shift();
        if (queued) resolve(queued);
        else waiters.push(resolve);
      }),
  };
}

describe('match server', () => {
  it('host creates a room, guest joins by code, both see the opponent', async () => {
    const host = await client();
    host.send({ type: 'create', name: 'Mika' });
    const created = await host.next();
    expect(created).toMatchObject({ type: 'room', code: 'AAAA', you: 'host' });

    const guest = await client();
    guest.send({ type: 'join', code: 'aaaa', name: 'Dante' });
    const players = [
      { name: 'Mika', host: true },
      { name: 'Dante', host: false },
    ];
    expect(await guest.next()).toEqual({
      type: 'room',
      code: 'AAAA',
      you: 'guest',
      players,
      scenarios: TITLES,
    });
    expect(await host.next()).toEqual({
      type: 'room',
      code: 'AAAA',
      you: 'host',
      players,
      scenarios: TITLES,
    });
  });

  it('a wrong or full code gives a clear error', async () => {
    const host = await client();
    host.send({ type: 'create', name: 'Mika' });
    await host.next();

    const lost = await client();
    lost.send({ type: 'join', code: 'ZZZZ', name: 'Dante' });
    expect(await lost.next()).toEqual({
      type: 'error',
      reason: 'NO_SUCH_ROOM',
      message: 'No room has that code. Check it with the host.',
    });

    lost.send({ type: 'join', code: 'AAAA', name: 'Dante' });
    await lost.next();
    const third = await client();
    third.send({ type: 'join', code: 'AAAA', name: 'Reyes' });
    expect(await third.next()).toMatchObject({ type: 'error', reason: 'ROOM_FULL' });
  });

  it('a host who disconnects closes the room for the guest', async () => {
    const host = await client();
    host.send({ type: 'create', name: 'Mika' });
    await host.next();
    const guest = await client();
    guest.send({ type: 'join', code: 'AAAA', name: 'Dante' });
    await guest.next();
    host.socket.close();
    expect(await guest.next()).toEqual({ type: 'closed', reason: 'HOST_LEFT' });
  });

  it('answers malformed messages with BAD_MESSAGE and keeps the connection', async () => {
    const player = await client();
    player.send('not json');
    expect(await player.next()).toMatchObject({ type: 'error', reason: 'BAD_MESSAGE' });
    player.send({ type: 'teleport' });
    expect(await player.next()).toMatchObject({ type: 'error', reason: 'BAD_MESSAGE' });
    player.send({ type: 'create', name: 'Mika' });
    expect(await player.next()).toMatchObject({ type: 'room' });
  });

  it('serves /health with CORS so the game can wake it', async () => {
    const response = await fetch(`http://localhost:${server.port}/health`);
    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(await response.json()).toEqual({ ok: true, rooms: 0 });
  });
});

describe('lab fallback: serving the game', () => {
  it('serves the built game and refuses paths outside it', async () => {
    const { mkdtempSync, writeFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const dir = mkdtempSync(join(tmpdir(), 'viral-static-'));
    writeFileSync(join(dir, 'index.html'), '<!doctype html><title>VIRAL</title>');
    const lab = await startMatchServer({ port: 0, staticDir: dir });
    try {
      const page = await fetch(`http://localhost:${lab.port}/`);
      expect(page.headers.get('content-type')).toContain('text/html');
      expect(await page.text()).toContain('<title>VIRAL</title>');
      const escape = await fetch(`http://localhost:${lab.port}/..%2Fpackage.json`);
      expect([403, 404]).toContain(escape.status);
    } finally {
      await lab.close();
    }
  });
});
