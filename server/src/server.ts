/**
 * The 1v1 match server (T-017, T-018): an HTTP server with a WebSocket
 * endpoint at /ws for rooms and duels, /health for waking it (free hosts
 * sleep when idle), and, optionally, the built game itself (the lab fallback:
 * one PC serves both, so players use plain http:// and ws:// on the school
 * network).
 *
 * In a duel the server holds the full scenario and each player's round; it
 * sends a player only their own view (never ground truth) and the opponent's
 * progress as counts.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { SIDES, type FrontPage, type Scenario, type Side } from '@viral/engine';
import { WebSocket, WebSocketServer } from 'ws';
import { Duel } from './duel';
import {
  ERROR_TEXT,
  RANDOM_SCENARIO,
  STORY_MAX,
  type ClientMessage,
  type DuelAction,
  type ErrorReason,
  type ServerMessage,
} from './protocol';
import { RoomRegistry, type Notice } from './rooms';
import { DUEL_SCENARIOS } from './scenarios';

export interface MatchServerOptions {
  /** 0 picks a free port (tests). */
  readonly port: number;
  /** Serve the built game from this folder (the lab fallback). */
  readonly staticDir?: string;
  /** How often to ping sockets, to drop dead ones and keep the host awake. */
  readonly heartbeatMs?: number;
  readonly random?: () => number;
  /** Scenarios offered for duels (default: the shipped ones). */
  readonly scenarios?: readonly Scenario[];
  /** The clock in milliseconds (default Date.now; injected in tests). */
  readonly now?: () => number;
}

export interface MatchServer {
  readonly port: number;
  readonly rooms: RoomRegistry;
  close(): Promise<void>;
}

const MAX_MESSAGE_BYTES = 4 * 1024;

const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

export function startMatchServer(options: MatchServerOptions): Promise<MatchServer> {
  const scenarios = options.scenarios ?? DUEL_SCENARIOS;
  const random = options.random ?? Math.random;
  const now = options.now ?? Date.now;
  const rooms = new RoomRegistry(
    random,
    scenarios.map((s) => ({ id: s.id, title: s.title })),
  );
  const sockets = new Map<string, WebSocket>();
  /** Room code → its running duel. */
  const duels = new Map<string, Duel>();
  /**
   * Room code → after a reveal: the story just played and who has asked for
   * a rematch. Cleared when the rematch starts or a player leaves.
   */
  const rematches = new Map<string, { lastScenarioId: string; wants: Set<string> }>();
  /** Player id → the timer that tells them their deadline has passed. */
  const deadlines = new Map<string, ReturnType<typeof setTimeout>>();
  let nextId = 1;

  const http = createServer((req, res) => handleHttp(req, res, options.staticDir, rooms));
  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: MAX_MESSAGE_BYTES });

  const sendTo = (playerId: string, message: ServerMessage) => {
    const socket = sockets.get(playerId);
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };
  const deliver = (notices: readonly Notice[]) => {
    for (const notice of notices) sendTo(notice.to, notice.message);
  };
  const fail = (playerId: string, reason: ErrorReason) =>
    sendTo(playerId, { type: 'error', reason, message: ERROR_TEXT[reason] });

  const duelOf = (playerId: string) => {
    const room = rooms.roomOfPlayer(playerId);
    const duel = room ? duels.get(room.code) : undefined;
    return duel?.has(playerId) ? { duel, code: room?.code ?? '' } : undefined;
  };
  const opponentOf = (duel: Duel, playerId: string) => duel.playerIds.find((id) => id !== playerId);

  /** (Re)schedules the player's time-up notice for their current deadline. */
  const scheduleDeadline = (duel: Duel, playerId: string) => {
    clearTimeout(deadlines.get(playerId));
    const seconds = duel.remaining(playerId, now());
    deadlines.set(
      playerId,
      setTimeout(() => {
        deadlines.delete(playerId);
        sendTo(playerId, { type: 'time-up' });
        duel.expire(playerId);
        revealIfOver(duel);
      }, seconds * 1000),
    );
  };

  /** Once both reporters have filed or run out of time, both see both pages (T-020). */
  const revealIfOver = (duel: Duel) => {
    if (!duel.over) return;
    const code = [...duels].find(([, d]) => d === duel)?.[0];
    if (code === undefined) return;
    endDuel(code);
    rematches.set(code, { lastScenarioId: duel.scenario.id, wants: new Set() });
    for (const id of duel.playerIds)
      sendTo(
        id,
        duel.reveal(id, (p) => rooms.nameOf(p) ?? ''),
      );
  };

  const publish = (playerId: string, page: FrontPage) => {
    const found = duelOf(playerId);
    if (!found) return sendTo(playerId, { type: 'rejected', action: 'publish', reason: 'NO_DUEL' });
    const { duel } = found;
    const result = duel.publish(playerId, page, now());
    if (!result.ok) {
      sendTo(playerId, {
        type: 'rejected',
        action: 'publish',
        reason: result.reason,
        ...(result.issues ? { issues: result.issues } : {}),
      });
      if (result.reason === 'TIME_UP') {
        sendTo(playerId, { type: 'time-up' });
        revealIfOver(duel);
      }
      return;
    }
    clearTimeout(deadlines.get(playerId));
    deadlines.delete(playerId);
    sendTo(playerId, { type: 'filed' });
    const opponent = opponentOf(duel, playerId);
    if (opponent) sendTo(opponent, { type: 'opponent-filed' });
    revealIfOver(duel);
  };

  const endDuel = (code: string) => {
    const duel = duels.get(code);
    if (!duel) return;
    for (const id of duel.playerIds) {
      clearTimeout(deadlines.get(id));
      deadlines.delete(id);
    }
    duels.delete(code);
  };

  const start = (playerId: string, scenarioId: string) => {
    const room = rooms.roomOfPlayer(playerId);
    if (!room) return fail(playerId, 'NO_SUCH_ROOM');
    if (room.playerIds[0] !== playerId) return fail(playerId, 'NOT_HOST');
    if (room.playerIds.length < 2) return fail(playerId, 'NEED_OPPONENT');
    if (duels.has(room.code)) return fail(playerId, 'ALREADY_STARTED');
    const scenario =
      scenarioId === RANDOM_SCENARIO
        ? scenarios[Math.floor(random() * scenarios.length)]
        : scenarios.find((s) => s.id === scenarioId);
    if (!scenario) return fail(playerId, 'UNKNOWN_SCENARIO');
    begin(room.code, room.playerIds, scenario);
  };

  /**
   * After a reveal, each player can ask for a rematch; when both have, a new
   * duel starts at once on a different story (any story if there is only one).
   */
  const rematch = (playerId: string) => {
    const room = rooms.roomOfPlayer(playerId);
    const pending = room ? rematches.get(room.code) : undefined;
    if (!room || !pending || room.playerIds.length < 2) return fail(playerId, 'NO_REMATCH');
    if (pending.wants.has(playerId)) return;
    pending.wants.add(playerId);
    const opponent = room.playerIds.find((id) => id !== playerId);
    if (!room.playerIds.every((id) => pending.wants.has(id))) {
      if (opponent)
        sendTo(opponent, { type: 'rematch-requested', by: rooms.nameOf(playerId) ?? '' });
      return;
    }
    rematches.delete(room.code);
    const others = scenarios.filter((s) => s.id !== pending.lastScenarioId);
    const pool = others.length > 0 ? others : scenarios;
    const scenario = pool[Math.floor(random() * pool.length)] ?? pool[0];
    if (scenario) begin(room.code, room.playerIds, scenario);
  };

  /** Starts a duel in the room: both players get the same tip and deadline. */
  const begin = (code: string, playerIds: readonly string[], scenario: Scenario) => {
    const duel = new Duel(scenario, playerIds, now());
    duels.set(code, duel);
    for (const id of duel.playerIds) {
      const view = duel.view(id, now());
      const opponent = opponentOf(duel, id);
      sendTo(id, {
        type: 'duel-start',
        scenario: view.scenario,
        round: view.round,
        opponent: (opponent && rooms.nameOf(opponent)) ?? '',
        taken: duel.taken(id),
      });
      sendTo(id, { type: 'opponent', status: { sources: 0, claims: 0, documents: 0 } });
      scheduleDeadline(duel, id);
    }
  };

  const act = (playerId: string, action: DuelAction) => {
    const found = duelOf(playerId);
    if (!found)
      return sendTo(playerId, { type: 'rejected', action: action.type, reason: 'NO_DUEL' });
    const { duel } = found;
    const result = duel.act(playerId, action, now());
    if (!result.ok) {
      sendTo(playerId, { type: 'rejected', action: action.type, reason: result.reason });
      if (result.reason === 'TIME_UP') {
        sendTo(playerId, { type: 'time-up' });
        revealIfOver(duel);
      }
      return;
    }
    sendTo(playerId, {
      type: 'update',
      scenario: result.view.scenario,
      round: result.view.round,
      outcome: result.outcome,
      taken: duel.taken(playerId),
    });
    if (action.type === 'request-document') scheduleDeadline(duel, playerId);
    const opponent = opponentOf(duel, playerId);
    if (!opponent) return;
    sendTo(opponent, { type: 'opponent', status: duel.status(playerId) });
    // Tell the opponent their way to this exclusive source is closed, if they can see it.
    if (result.secured && duel.taken(opponent).includes(result.secured)) {
      sendTo(opponent, { type: 'taken', sources: duel.taken(opponent) });
    }
  };

  /** The player leaves their room (or disconnects); a running duel ends for the other player. */
  const leave = (playerId: string) => {
    const room = rooms.roomOfPlayer(playerId);
    if (room) rematches.delete(room.code);
    const found = duelOf(playerId);
    if (found) {
      const opponent = opponentOf(found.duel, playerId);
      endDuel(found.code);
      if (opponent) sendTo(opponent, { type: 'opponent-left' });
    }
    deliver(rooms.leave(playerId));
  };

  const alive = new WeakSet<WebSocket>();
  wss.on('connection', (socket) => {
    const id = `p${nextId++}`;
    sockets.set(id, socket);
    alive.add(socket);
    socket.on('pong', () => alive.add(socket));
    socket.on('message', (data) => {
      const message = parse(data.toString());
      if (!message) return fail(id, 'BAD_MESSAGE');
      switch (message.type) {
        case 'leave':
          return leave(id);
        case 'create':
        case 'join': {
          const result =
            message.type === 'create'
              ? rooms.create(id, message.name)
              : rooms.join(id, message.code, message.name);
          if (result.ok) deliver(result.notices);
          else fail(id, result.reason);
          return;
        }
        case 'start':
          return start(id, message.scenarioId);
        case 'publish':
          return publish(id, message.page);
        case 'rematch':
          return rematch(id);
        default:
          return act(id, message);
      }
    });
    socket.on('close', () => {
      leave(id);
      sockets.delete(id);
    });
  });

  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!alive.has(socket)) {
        socket.terminate();
        continue;
      }
      alive.delete(socket);
      socket.ping();
    }
  }, options.heartbeatMs ?? 25_000);

  return new Promise((resolvePromise) => {
    http.listen(options.port, () => {
      const address = http.address();
      const port = typeof address === 'object' && address ? address.port : options.port;
      resolvePromise({
        port,
        rooms,
        close: () => {
          for (const code of [...duels.keys()]) endDuel(code);
          return closeAll(http, wss, heartbeat);
        },
      });
    });
  });
}

/** Reads a client message, keeping only the fields each type allows. */
function parse(text: string): ClientMessage | undefined {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof value !== 'object' || value === null) return undefined;
  const m = value as Record<string, unknown>;
  const str = (key: string) => (typeof m[key] === 'string' ? m[key] : undefined);
  switch (m.type) {
    case 'create':
      return { type: 'create', name: String(m.name ?? '') };
    case 'join':
      return { type: 'join', code: String(m.code ?? ''), name: String(m.name ?? '') };
    case 'leave':
      return { type: 'leave' };
    case 'start': {
      const scenarioId = str('scenarioId');
      return scenarioId === undefined ? undefined : { type: 'start', scenarioId };
    }
    case 'ask': {
      const npcId = str('npcId');
      const choiceIndex = m.choiceIndex;
      return npcId !== undefined && Number.isInteger(choiceIndex)
        ? { type: 'ask', npcId, choiceIndex: choiceIndex as number }
        : undefined;
    }
    case 'request-document': {
      const documentId = str('documentId');
      return documentId === undefined ? undefined : { type: 'request-document', documentId };
    }
    case 'cross-reference': {
      const claimId = str('claimId');
      return claimId === undefined ? undefined : { type: 'cross-reference', claimId };
    }
    case 'resolve': {
      const claimId = str('claimId');
      const side = str('side');
      return claimId !== undefined && SIDES.includes(side as Side)
        ? { type: 'resolve', claimId, side: side as Side }
        : undefined;
    }
    case 'publish':
      return parsePage(m.page);
    case 'rematch':
      return { type: 'rematch' };
    default:
      return undefined;
  }
}

/** A front page with the right shape and sane sizes, keeping only its fields. */
function parsePage(value: unknown): ClientMessage | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const p = value as Record<string, unknown>;
  const ids = (list: unknown) =>
    Array.isArray(list) && list.length <= 50 && list.every((id) => typeof id === 'string')
      ? (list as string[])
      : undefined;
  const claimIds = ids(p.claimIds);
  const bothSides = p.bothSides === undefined ? [] : ids(p.bothSides);
  if (
    typeof p.headline !== 'string' ||
    p.headline.length > 500 ||
    typeof p.story !== 'string' ||
    p.story.length > STORY_MAX ||
    !claimIds ||
    !bothSides
  ) {
    return undefined;
  }
  return {
    type: 'publish',
    page: { headline: p.headline, story: p.story, claimIds, bothSides },
  };
}

function handleHttp(
  req: IncomingMessage,
  res: ServerResponse,
  staticDir: string | undefined,
  rooms: RoomRegistry,
): void {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === '/health') {
    // The game calls this from another origin (GitHub Pages) to wake the server.
    res.writeHead(200, {
      'content-type': 'application/json',
      'access-control-allow-origin': '*',
      'cache-control': 'no-store',
    });
    res.end(JSON.stringify({ ok: true, rooms: rooms.roomCount }));
    return;
  }
  if (!staticDir) {
    res
      .writeHead(404, { 'content-type': 'text/plain' })
      .end('VIRAL match server. The game connects to /ws.');
    return;
  }
  const root = resolve(staticDir);
  let file = resolve(join(root, normalize(decodeURIComponent(url.pathname))));
  if (!file.startsWith(root)) {
    res.writeHead(403).end();
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) {
    res.writeHead(404).end('Not found');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}

function closeAll(http: Server, wss: WebSocketServer, heartbeat: NodeJS.Timeout): Promise<void> {
  clearInterval(heartbeat);
  for (const socket of wss.clients) socket.terminate();
  return new Promise((resolvePromise) => {
    wss.close(() => http.close(() => resolvePromise()));
  });
}
