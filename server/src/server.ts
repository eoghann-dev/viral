/**
 * The 1v1 match server (T-017): an HTTP server with a WebSocket endpoint at
 * /ws for rooms, /health for waking it (free hosts sleep when idle), and,
 * optionally, the built game itself (the lab fallback: one PC serves both, so
 * players use plain http:// and ws:// on the school network).
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import { ERROR_TEXT, type ClientMessage, type ErrorReason, type ServerMessage } from './protocol';
import { RoomRegistry, type Notice } from './rooms';

export interface MatchServerOptions {
  /** 0 picks a free port (tests). */
  readonly port: number;
  /** Serve the built game from this folder (the lab fallback). */
  readonly staticDir?: string;
  /** How often to ping sockets, to drop dead ones and keep the host awake. */
  readonly heartbeatMs?: number;
  readonly random?: () => number;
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
  const rooms = new RoomRegistry(options.random);
  const sockets = new Map<string, WebSocket>();
  let nextId = 1;

  const http = createServer((req, res) => handleHttp(req, res, options.staticDir, rooms));
  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: MAX_MESSAGE_BYTES });

  const send = (socket: WebSocket | undefined, message: ServerMessage) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };
  const deliver = (notices: readonly Notice[]) => {
    for (const notice of notices) send(sockets.get(notice.to), notice.message);
  };
  const fail = (socket: WebSocket, reason: ErrorReason) =>
    send(socket, { type: 'error', reason, message: ERROR_TEXT[reason] });

  const alive = new WeakSet<WebSocket>();
  wss.on('connection', (socket) => {
    const id = `p${nextId++}`;
    sockets.set(id, socket);
    alive.add(socket);
    socket.on('pong', () => alive.add(socket));
    socket.on('message', (data) => {
      const message = parse(data.toString());
      if (!message) return fail(socket, 'BAD_MESSAGE');
      if (message.type === 'leave') return deliver(rooms.leave(id));
      const result =
        message.type === 'create'
          ? rooms.create(id, message.name)
          : rooms.join(id, message.code, message.name);
      if (result.ok) deliver(result.notices);
      else fail(socket, result.reason);
    });
    socket.on('close', () => {
      sockets.delete(id);
      deliver(rooms.leave(id));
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
        close: () => closeAll(http, wss, heartbeat),
      });
    });
  });
}

function parse(text: string): ClientMessage | undefined {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof value !== 'object' || value === null) return undefined;
  const message = value as Record<string, unknown>;
  switch (message.type) {
    case 'create':
      return { type: 'create', name: String(message.name ?? '') };
    case 'join':
      return { type: 'join', code: String(message.code ?? ''), name: String(message.name ?? '') };
    case 'leave':
      return { type: 'leave' };
    default:
      return undefined;
  }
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
