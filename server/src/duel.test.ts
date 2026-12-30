/**
 * Duels end to end (T-018): real sockets, a fake clock, and the shipped fire
 * scenario. Every message a player receives is recorded and inspected.
 */
import { claimStateOf, evidenceOf, type Scenario } from '@viral/engine';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { ServerMessage } from './protocol';
import { DUEL_SCENARIOS } from './scenarios';
import { startMatchServer, type MatchServer } from './server';

const fire = DUEL_SCENARIOS.find(
  (s) => s.id.includes('fire') || s.title.includes('Dwende'),
) as Scenario;

let server: MatchServer;
let clock = 1_000_000;
const open: WebSocket[] = [];

beforeEach(async () => {
  clock = 1_000_000;
  let draws = 0;
  // Varied numbers, so each room gets a different code; 0 every fourth draw.
  server = await startMatchServer({
    port: 0,
    random: () => ((draws++ * 7) % 23) / 23,
    now: () => clock,
  });
});

afterEach(async () => {
  for (const socket of open.splice(0)) socket.terminate();
  await server.close();
});

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;

/** A connected player that records every message and can wait for one by type. */
async function player() {
  const socket = new WebSocket(`ws://localhost:${server.port}/ws`);
  open.push(socket);
  const all: ServerMessage[] = [];
  const raw: string[] = [];
  let unread: ServerMessage[] = [];
  const waiting: { type: string; resolve: (m: ServerMessage) => void }[] = [];
  socket.on('message', (data) => {
    raw.push(data.toString());
    const message = JSON.parse(data.toString()) as ServerMessage;
    all.push(message);
    const i = waiting.findIndex((w) => w.type === message.type);
    if (i >= 0) waiting.splice(i, 1)[0]?.resolve(message);
    else unread.push(message);
  });
  await new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  });
  return {
    socket,
    all,
    raw,
    send: (message: unknown) => socket.send(JSON.stringify(message)),
    next<T extends ServerMessage['type']>(type: T): Promise<Of<T>> {
      const i = unread.findIndex((m) => m.type === type);
      if (i >= 0) {
        const [m] = unread.splice(i, 1);
        return Promise.resolve(m as Of<T>);
      }
      return new Promise((resolve) => waiting.push({ type, resolve: (m) => resolve(m as Of<T>) }));
    },
    clear: () => (unread = []),
  };
}

async function room() {
  const host = await player();
  host.send({ type: 'create', name: 'Mika' });
  const created = await host.next('room');
  const guest = await player();
  guest.send({ type: 'join', code: created.code, name: 'Dante' });
  await guest.next('room');
  await host.next('room');
  return { host, guest };
}

describe('duel start', () => {
  it('the host lists the scenarios by title, and starting gives both players the same tip and deadline', async () => {
    const { host, guest } = await room();
    expect(host.all.find((m) => m.type === 'room')).toMatchObject({
      scenarios: DUEL_SCENARIOS.map((s) => ({ id: s.id, title: s.title })),
    });
    host.send({ type: 'start', scenarioId: fire.id });
    const [a, b] = await Promise.all([host.next('duel-start'), guest.next('duel-start')]);
    expect(a.scenario.tip).toBe(fire.tip);
    expect(b.scenario.tip).toBe(fire.tip);
    expect(a.round.timeRemaining).toBe(fire.deadlineSeconds);
    expect(b.round.timeRemaining).toBe(fire.deadlineSeconds);
    expect(a.opponent).toBe('Dante');
    expect(b.opponent).toBe('Mika');
    expect(await host.next('opponent')).toEqual({
      type: 'opponent',
      status: { sources: 0, claims: 0, documents: 0 },
    });
  });

  it('Random picks one of the duel scenarios on the server', async () => {
    const { host, guest } = await room();
    host.send({ type: 'start', scenarioId: 'random' });
    const ids = DUEL_SCENARIOS.map((s) => s.id);
    expect(ids).toContain((await guest.next('duel-start')).scenario.id);
  });

  it('only the host can start, only with an opponent, only once, and only a known scenario', async () => {
    const solo = await player();
    solo.send({ type: 'create', name: 'Reyes' });
    await solo.next('room');
    solo.send({ type: 'start', scenarioId: fire.id });
    expect(await solo.next('error')).toMatchObject({ reason: 'NEED_OPPONENT' });

    const { host, guest } = await room();
    guest.send({ type: 'start', scenarioId: fire.id });
    expect(await guest.next('error')).toMatchObject({ reason: 'NOT_HOST' });
    host.send({ type: 'start', scenarioId: 'nope' });
    expect(await host.next('error')).toMatchObject({ reason: 'UNKNOWN_SCENARIO' });
    host.send({ type: 'start', scenarioId: fire.id });
    await host.next('duel-start');
    host.send({ type: 'start', scenarioId: fire.id });
    expect(await host.next('error')).toMatchObject({ reason: 'ALREADY_STARTED' });
  });
});

describe('during a duel', () => {
  it('never sends ground truth or content a player has not unlocked', async () => {
    const { host, guest } = await room();
    host.send({ type: 'start', scenarioId: fire.id });
    await host.next('duel-start');
    await guest.next('duel-start');

    // The host investigates; the guest asks one question.
    const actions = [
      ...fire.npcs
        .filter((n) => !n.hidden)
        .flatMap((n) => [{ type: 'ask', npcId: n.id, choiceIndex: 0 }]),
      ...fire.documents
        .filter((d) => !d.hidden)
        .map((d) => ({ type: 'request-document', documentId: d.id })),
      ...fire.claims.map((c) => ({ type: 'cross-reference', claimId: c.id })),
    ];
    for (const action of actions) {
      host.send(action);
      await new Promise((r) => setTimeout(r, 5));
    }
    const firstNpc = fire.npcs.find((n) => !n.hidden);
    guest.send({ type: 'ask', npcId: firstNpc?.id, choiceIndex: 1 });
    await guest.next('update');
    host.send({ type: 'ask', npcId: firstNpc?.id, choiceIndex: 1 });
    await new Promise((r) => setTimeout(r, 100));
    const lastUpdate = (p: { all: ServerMessage[] }) =>
      p.all.filter((m): m is Of<'update'> => m.type === 'update').at(-1) as Of<'update'>;

    for (const p of [host, guest]) {
      const text = p.raw.join('\n');
      expect(text).not.toContain('truthStatus');
      expect(text).not.toContain('verificationRequired');
    }
    // Claims, replies, and documents only once that player unlocked them
    // (checked against each player's final round: nothing is ever un-heard).
    const hostRound = lastUpdate(host).round;
    for (const [p, round] of [
      [host, hostRound],
      [guest, lastUpdate(guest).round],
    ] as const) {
      const text = p.raw.join('\n');
      const evidence = evidenceOf(round);
      for (const claim of fire.claims) {
        if (claimStateOf(fire, evidence, claim.id) === 'UNHEARD')
          expect(text).not.toContain(claim.text);
      }
      for (const npc of fire.npcs) {
        npc.dialogue.forEach((choice, index) => {
          const asked = round.interview.asked.some(
            (q) => q.npcId === npc.id && q.choiceIndex === index,
          );
          if (!asked) expect(text).not.toContain(choice.reply);
        });
      }
      for (const doc of fire.documents) {
        if (!round.documents.includes(doc.id)) expect(text).not.toContain(doc.text);
      }
    }
    // The guest heard the opponent's progress as counts only.
    const statuses = guest.all.filter((m): m is Of<'opponent'> => m.type === 'opponent');
    expect(statuses.length).toBeGreaterThan(1);
    for (const s of statuses)
      expect(Object.keys(s.status).sort()).toEqual(['claims', 'documents', 'sources']);
    expect(statuses.at(-1)?.status.documents).toBe(hostRound.documents.length);
  });

  it('players cannot change each other\u2019s state, and a document costs only the requester\u2019s time', async () => {
    const { host, guest } = await room();
    host.send({ type: 'start', scenarioId: fire.id });
    await host.next('duel-start');
    await guest.next('duel-start');
    const doc = fire.documents.find((d) => !d.hidden);
    const npc = fire.npcs.find((n) => !n.hidden);

    clock += 10_000; // 10 s in
    host.send({ type: 'request-document', documentId: doc?.id });
    const hostUpdate = await host.next('update');
    const cost = fire.documentRequestSeconds ?? 45;
    expect(hostUpdate.round.timeRemaining).toBe(fire.deadlineSeconds - 10 - cost);
    expect(hostUpdate.round.documents).toEqual([doc?.id]);

    guest.send({ type: 'ask', npcId: npc?.id, choiceIndex: 0 });
    const guestUpdate = await guest.next('update');
    expect(guestUpdate.round.timeRemaining).toBe(fire.deadlineSeconds - 10);
    expect(guestUpdate.round.documents).toEqual([]);
    expect(guestUpdate.round.interview.budget).toBe(fire.interviewBudget - 1);

    host.send({ type: 'ask', npcId: npc?.id, choiceIndex: 0 });
    const hostAgain = await host.next('update');
    expect(hostAgain.round.interview.budget).toBe(fire.interviewBudget - 1);
    // The host's document was not added to the guest's view.
    expect(guestUpdate.scenario.documents.find((d) => d.id === doc?.id)?.text).toBe('');
  });

  it('after the deadline, actions are refused with TIME_UP', async () => {
    const { host, guest } = await room();
    host.send({ type: 'start', scenarioId: fire.id });
    await host.next('duel-start');
    await guest.next('duel-start');
    clock += (fire.deadlineSeconds + 1) * 1000;
    host.send({ type: 'ask', npcId: fire.npcs[0]?.id, choiceIndex: 0 });
    expect(await host.next('rejected')).toEqual({
      type: 'rejected',
      action: 'ask',
      reason: 'TIME_UP',
    });
    expect(await host.next('time-up')).toEqual({ type: 'time-up' });
  });

  it('refused actions carry the engine reason, and malformed actions are BAD_MESSAGE', async () => {
    const { host, guest } = await room();
    host.send({ type: 'start', scenarioId: fire.id });
    await host.next('duel-start');
    await guest.next('duel-start');
    host.send({ type: 'cross-reference', claimId: fire.claims[0]?.id });
    expect(await host.next('rejected')).toMatchObject({
      action: 'cross-reference',
      reason: 'NOT_ENOUGH_SOURCES',
    });
    host.send({ type: 'ask', npcId: 'npc_nobody', choiceIndex: 0 });
    expect(await host.next('rejected')).toMatchObject({ reason: 'UNKNOWN_NPC' });
    host.send({ type: 'ask', npcId: fire.npcs[0]?.id, choiceIndex: 'zero' });
    expect(await host.next('error')).toMatchObject({ reason: 'BAD_MESSAGE' });
  });

  it('an action outside a duel is refused with NO_DUEL', async () => {
    const lone = await player();
    lone.send({ type: 'ask', npcId: fire.npcs[0]?.id, choiceIndex: 0 });
    expect(await lone.next('rejected')).toMatchObject({ reason: 'NO_DUEL' });
  });

  it('when a player leaves mid-duel, the other is told', async () => {
    const { host, guest } = await room();
    host.send({ type: 'start', scenarioId: fire.id });
    await guest.next('duel-start');
    guest.socket.close();
    expect(await host.next('opponent-left')).toEqual({ type: 'opponent-left' });
  });
});
