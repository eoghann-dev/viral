/**
 * Duels end to end (T-018): real sockets, a fake clock, and the shipped fire
 * scenario. Every message a player receives is recorded and inspected.
 */
import {
  ask,
  claimStateOf,
  decisiveDecision,
  evidenceOf,
  scoreFrontPage,
  startRound,
  type Scenario,
} from '@viral/engine';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { ServerMessage } from './protocol';
import { DUEL_SCENARIOS } from './scenarios';
import { Duel } from './duel';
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
  const waiting: { types: readonly string[]; resolve: (m: ServerMessage) => void }[] = [];
  socket.on('message', (data) => {
    raw.push(data.toString());
    const message = JSON.parse(data.toString()) as ServerMessage;
    all.push(message);
    const i = waiting.findIndex((w) => w.types.includes(message.type));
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
      return this.first([type]);
    },
    /** The first unread message of any of these types. */
    first<T extends ServerMessage['type']>(types: readonly T[]): Promise<Of<T>> {
      const i = unread.findIndex((m) => (types as readonly string[]).includes(m.type));
      if (i >= 0) {
        const [m] = unread.splice(i, 1);
        return Promise.resolve(m as Of<T>);
      }
      return new Promise((resolve) => waiting.push({ types, resolve: (m) => resolve(m as Of<T>) }));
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

describe('exclusive sources (T-019)', () => {
  const exclusive = fire.npcs.find((n) => n.exclusive);
  const open = fire.npcs.find((n) => !n.exclusive && !n.hidden);

  async function duel() {
    const { host, guest } = await room();
    host.send({ type: 'start', scenarioId: fire.id });
    const [a, b] = await Promise.all([host.next('duel-start'), guest.next('duel-start')]);
    expect(a.taken).toEqual([]);
    expect(b.taken).toEqual([]);
    return { host, guest };
  }

  it('the fire scenario has an exclusive source to race for', () => {
    expect(exclusive).toBeDefined();
  });

  it('two questions sent together give exactly one winner, and the loser spends nothing', async () => {
    const { host, guest } = await duel();
    const npcId = exclusive?.id;
    // Both send before either reply arrives.
    host.send({ type: 'ask', npcId, choiceIndex: 0 });
    guest.send({ type: 'ask', npcId, choiceIndex: 0 });
    const settle = (p: Awaited<ReturnType<typeof player>>) => p.first(['update', 'rejected']);
    const results = await Promise.all([settle(host), settle(guest)]);
    const winners = results.filter((m) => m.type === 'update');
    const losers = results.filter((m) => m.type === 'rejected');
    expect(winners).toHaveLength(1);
    expect(losers).toEqual([{ type: 'rejected', action: 'ask', reason: 'SOURCE_TAKEN' }]);

    const loser = results[0]?.type === 'rejected' ? host : guest;
    const winner = loser === host ? guest : host;
    // The loser is told the source is taken, and their next view still has the full budget.
    expect(await loser.next('taken')).toEqual({ type: 'taken', sources: [npcId] });
    loser.send({ type: 'ask', npcId: open?.id, choiceIndex: 0 });
    const update = await loser.next('update');
    expect(update.round.interview.budget).toBe(fire.interviewBudget - 1);
    expect(update.round.interview.asked.some((q) => q.npcId === npcId)).toBe(false);
    expect(update.taken).toEqual([npcId]);

    // The winner keeps the source: a second question to it is accepted.
    winner.send({ type: 'ask', npcId, choiceIndex: 1 });
    const again = await winner.next('update');
    expect(again.outcome).toMatchObject({ type: 'ask', npcId, choiceIndex: 1 });
    expect(again.taken).toEqual([]);
    // And the loser stays refused.
    loser.send({ type: 'ask', npcId, choiceIndex: 1 });
    expect(await loser.next('rejected')).toMatchObject({ reason: 'SOURCE_TAKEN' });
  });

  it('many races in a row still give one winner each time', async () => {
    for (let i = 0; i < 5; i++) {
      const { host, guest } = await duel();
      host.send({ type: 'ask', npcId: exclusive?.id, choiceIndex: 0 });
      guest.send({ type: 'ask', npcId: exclusive?.id, choiceIndex: 0 });
      const settle = (p: Awaited<ReturnType<typeof player>>) =>
        p.first(['update', 'rejected']).then((m) => m.type);
      const types = await Promise.all([settle(host), settle(guest)]);
      expect(types.sort()).toEqual(['rejected', 'update']);
    }
  });

  it('a source that is not exclusive can be interviewed by both', async () => {
    const { host, guest } = await duel();
    host.send({ type: 'ask', npcId: open?.id, choiceIndex: 0 });
    guest.send({ type: 'ask', npcId: open?.id, choiceIndex: 0 });
    expect((await host.next('update')).taken).toEqual([]);
    expect((await guest.next('update')).taken).toEqual([]);
  });

  it('a hidden exclusive source is not named to the opponent until they find it', () => {
    // Aling Nena is hidden until Mang Berto mentions her; make her exclusive here.
    const scenario: Scenario = {
      ...fire,
      npcs: fire.npcs.map((n) => (n.id === 'npc_nena' ? { ...n, exclusive: true } : n)),
    };
    const duel = new Duel(scenario, ['a', 'b'], 0);
    expect(duel.act('a', { type: 'ask', npcId: 'npc_berto', choiceIndex: 0 }, 0).ok).toBe(true);
    const secured = duel.act('a', { type: 'ask', npcId: 'npc_nena', choiceIndex: 0 }, 0);
    expect(secured).toMatchObject({ ok: true, secured: 'npc_nena' });
    expect(duel.taken('b')).toEqual([]);
    expect(duel.act('b', { type: 'ask', npcId: 'npc_berto', choiceIndex: 0 }, 0).ok).toBe(true);
    expect(duel.taken('b')).toEqual(['npc_nena']);
    expect(duel.act('b', { type: 'ask', npcId: 'npc_nena', choiceIndex: 0 }, 0)).toEqual({
      ok: false,
      reason: 'SOURCE_TAKEN',
    });
  });
});

describe('filing and the reveal (T-020)', () => {
  const children = 'claim_children';
  const dwende = 'claim_dwende';
  const headline = (claimId: string) =>
    fire.publishOptions.find((o) => o.claimIds.length === 1 && o.claimIds[0] === claimId)
      ?.headline ?? '';
  const hostPage = {
    headline: headline(children),
    story: 'Mga bata.',
    claimIds: [children],
    bothSides: [],
  };
  const guestPage = {
    headline: headline(dwende),
    story: 'Dwende!',
    claimIds: [dwende],
    bothSides: [],
  };

  /** The host hears the children claim from Mang Berto; the guest hears the dwende claim from Mang Oscar. */
  async function investigated() {
    const { host, guest } = await room();
    host.send({ type: 'start', scenarioId: fire.id });
    await host.next('duel-start');
    await guest.next('duel-start');
    host.send({ type: 'ask', npcId: 'npc_berto', choiceIndex: 0 });
    guest.send({ type: 'ask', npcId: 'npc_oscar', choiceIndex: 0 });
    await host.next('update');
    await guest.next('update');
    return { host, guest };
  }

  /** What the shared PublishScorer gives for one question and a page, at full time. */
  function expected(npcId: string, page: typeof hostPage) {
    const round = ask(fire, startRound(fire), npcId, 0).state;
    const result = scoreFrontPage(fire, evidenceOf(round), page, {
      timeRemaining: fire.deadlineSeconds,
    });
    if (!result.ok) throw new Error('test page should be valid');
    return result.breakdown;
  }

  it('scores each page with the shared PublishScorer and reveals both together once both have filed', async () => {
    const { host, guest } = await investigated();
    host.send({ type: 'publish', page: hostPage });
    expect(await host.next('filed')).toEqual({ type: 'filed' });
    expect(await guest.next('opponent-filed')).toEqual({ type: 'opponent-filed' });
    // Nothing is revealed while the guest is still working.
    guest.send({ type: 'ask', npcId: 'npc_kapitana', choiceIndex: 0 });
    await guest.next('update');
    expect([...host.all, ...guest.all].some((m) => m.type === 'reveal')).toBe(false);

    guest.send({ type: 'publish', page: guestPage });
    const [a, b] = await Promise.all([host.next('reveal'), guest.next('reveal')]);
    const hostScore = expected('npc_berto', hostPage);
    // The guest asked a second question; score their page from their real round.
    let guestRound = ask(fire, startRound(fire), 'npc_oscar', 0).state;
    guestRound = ask(fire, guestRound, 'npc_kapitana', 0).state;
    const guestResult = scoreFrontPage(fire, evidenceOf(guestRound), guestPage, {
      timeRemaining: fire.deadlineSeconds,
    });
    expect(guestResult.ok).toBe(true);
    if (!guestResult.ok) return;

    expect(a.you).toEqual({ name: 'Mika', page: hostPage, breakdown: hostScore });
    expect(a.opponent).toEqual({
      name: 'Dante',
      page: guestPage,
      breakdown: guestResult.breakdown,
    });
    expect(b.you).toEqual(a.opponent);
    expect(b.opponent).toEqual(a.you);
    expect(a.decisive).toEqual(decisiveDecision(fire, hostScore, guestResult.breakdown));
    // The same decision, seen from the other side.
    expect(b.decisive?.points).toEqual([...(a.decisive?.points ?? [])].reverse());
    // The debrief gets the full scenario, ground truth included, only now.
    expect(a.scenario.claims.find((c) => c.id === dwende)?.truthStatus).toBe('FALSE');
  });

  it('refuses a page with issues (it can be fixed), a second filing, and actions after filing', async () => {
    const { host, guest } = await investigated();
    host.send({ type: 'publish', page: { ...hostPage, claimIds: [dwende] } });
    expect(await host.next('rejected')).toEqual({
      type: 'rejected',
      action: 'publish',
      reason: 'BAD_PAGE',
      issues: [{ code: 'UNHEARD_CLAIM', claimId: dwende }],
    });
    host.send({ type: 'publish', page: hostPage });
    await host.next('filed');
    host.send({ type: 'publish', page: hostPage });
    expect(await host.next('rejected')).toMatchObject({ reason: 'ALREADY_FILED' });
    host.send({ type: 'ask', npcId: 'npc_kapitana', choiceIndex: 0 });
    expect(await host.next('rejected')).toMatchObject({ action: 'ask', reason: 'ALREADY_FILED' });
    host.send({ type: 'publish', page: { headline: 3, story: '', claimIds: [] } });
    expect(await host.next('error')).toMatchObject({ reason: 'BAD_MESSAGE' });
    expect(guest.all.some((m) => m.type === 'reveal')).toBe(false);
  });

  it('when the other reporter runs out of time, both pages are revealed, theirs as not filed', async () => {
    const { host, guest } = await investigated();
    host.send({ type: 'publish', page: hostPage });
    await host.next('filed');
    clock += (fire.deadlineSeconds + 1) * 1000;
    guest.send({ type: 'publish', page: guestPage });
    expect(await guest.next('rejected')).toMatchObject({ action: 'publish', reason: 'TIME_UP' });
    const [a, b] = await Promise.all([host.next('reveal'), guest.next('reveal')]);
    expect(a.opponent).toEqual({ name: 'Dante' });
    expect(b.you).toEqual({ name: 'Dante' });
    expect(b.opponent.breakdown).toEqual(expected('npc_berto', hostPage));
    expect(b.decisive).toMatchObject({ kind: 'claim', claimId: children });
  });

  it('a disconnect before publishing ends the match cleanly for the other player', async () => {
    const { host, guest } = await investigated();
    host.send({ type: 'publish', page: hostPage });
    await host.next('filed');
    guest.socket.close();
    expect(await host.next('opponent-left')).toEqual({ type: 'opponent-left' });
    expect(host.all.some((m) => m.type === 'reveal')).toBe(false);
    // The duel is over on the server.
    host.send({ type: 'publish', page: hostPage });
    expect(await host.next('rejected')).toMatchObject({ reason: 'NO_DUEL' });
  });
});

describe('the deadline timer (T-020)', () => {
  it('reveals when the deadline passes with no page filed', async () => {
    const quick: Scenario = { ...fire, deadlineSeconds: 1 };
    const own = await startMatchServer({ port: 0, scenarios: [quick] });
    const connect = async () => {
      const socket = new WebSocket(`ws://localhost:${own.port}/ws`);
      const messages: ServerMessage[] = [];
      socket.on('message', (d) => messages.push(JSON.parse(d.toString()) as ServerMessage));
      await new Promise((r) => socket.once('open', r));
      const until = async (type: string) => {
        for (let i = 0; i < 100 && !messages.some((m) => m.type === type); i++)
          await new Promise((r) => setTimeout(r, 30));
        return messages.find((m) => m.type === type);
      };
      return { socket, messages, until, send: (m: unknown) => socket.send(JSON.stringify(m)) };
    };
    try {
      const host = await connect();
      host.send({ type: 'create', name: 'Mika' });
      const created = (await host.until('room')) as Of<'room'>;
      const guest = await connect();
      guest.send({ type: 'join', code: created.code, name: 'Dante' });
      await guest.until('room');
      host.send({ type: 'start', scenarioId: quick.id });
      const reveal = (await host.until('reveal')) as Of<'reveal'> | undefined;
      expect(host.messages.some((m) => m.type === 'time-up')).toBe(true);
      expect(reveal).toMatchObject({ you: { name: 'Mika' }, opponent: { name: 'Dante' } });
      expect(reveal?.decisive).toBeUndefined();
      expect(await guest.until('reveal')).toBeDefined();
      host.socket.terminate();
      guest.socket.terminate();
    } finally {
      await own.close();
    }
  });
});

describe('rematch', () => {
  /** A fire duel that both players let run out, so it is revealed. */
  async function revealed() {
    const { host, guest } = await room();
    host.send({ type: 'start', scenarioId: fire.id });
    await host.next('duel-start');
    await guest.next('duel-start');
    clock += (fire.deadlineSeconds + 1) * 1000;
    host.send({ type: 'ask', npcId: 'npc_berto', choiceIndex: 0 });
    guest.send({ type: 'ask', npcId: 'npc_berto', choiceIndex: 0 });
    await Promise.all([host.next('reveal'), guest.next('reveal')]);
    // Drop the TIME_UP refusals and notices that led to the reveal.
    host.clear();
    guest.clear();
    return { host, guest };
  }

  it('starts once both have asked, on a different story, with fresh rounds', async () => {
    const { host, guest } = await revealed();
    host.send({ type: 'rematch' });
    expect(await guest.next('rematch-requested')).toEqual({
      type: 'rematch-requested',
      by: 'Mika',
    });
    // One request is not enough: still only the first duel's start.
    expect(host.all.filter((m) => m.type === 'duel-start')).toHaveLength(1);
    guest.send({ type: 'rematch' });
    const [a, b] = await Promise.all([host.next('duel-start'), guest.next('duel-start')]);
    expect(a.scenario.id).not.toBe(fire.id);
    expect(b.scenario.id).toBe(a.scenario.id);
    expect(a.opponent).toBe('Dante');
    expect(b.opponent).toBe('Mika');
    const next = DUEL_SCENARIOS.find((s) => s.id === a.scenario.id);
    expect(a.round.timeRemaining).toBe(next?.deadlineSeconds);
    expect(a.round.interview.budget).toBe(next?.interviewBudget);
    expect(a.round.interview.asked).toEqual([]);
    // The new duel runs: actions are accepted again.
    const npc = next?.npcs.find((n) => !n.hidden && !n.exclusive);
    host.send({ type: 'ask', npcId: npc?.id, choiceIndex: 0 });
    expect((await host.next('update')).outcome).toMatchObject({ type: 'ask', npcId: npc?.id });
    // A second rematch request mid-duel is refused.
    guest.send({ type: 'rematch' });
    expect(await guest.next('error')).toMatchObject({ reason: 'NO_REMATCH' });
  });

  it('asking twice does not count as both players', async () => {
    const { host, guest } = await revealed();
    host.send({ type: 'rematch' });
    host.send({ type: 'rematch' });
    await guest.next('rematch-requested');
    // Only one request reached the guest, and no duel started.
    guest.send({ type: 'publish', page: { headline: '', story: '', claimIds: [] } });
    expect(await guest.next('rejected')).toMatchObject({ reason: 'NO_DUEL' });
    expect(guest.all.filter((m) => m.type === 'rematch-requested')).toHaveLength(1);
  });

  it('is refused before any duel has been revealed', async () => {
    const { host } = await room();
    host.send({ type: 'rematch' });
    expect(await host.next('error')).toMatchObject({ reason: 'NO_REMATCH' });
  });

  it('is off once a player leaves after the reveal', async () => {
    const { host, guest } = await revealed();
    guest.send({ type: 'rematch' });
    await host.next('rematch-requested');
    guest.send({ type: 'leave' });
    const notice = await host.next('room');
    expect(notice.players).toHaveLength(1);
    host.send({ type: 'rematch' });
    expect(await host.next('error')).toMatchObject({ reason: 'NO_REMATCH' });
  });
});
