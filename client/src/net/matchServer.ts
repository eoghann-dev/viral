/**
 * The connection to the 1v1 match server (T-017). The address comes from
 * VITE_MATCH_SERVER_URL at build time (the Render service for the deployed
 * game); without it, the dev server uses a local match server and a
 * production build assumes the server that served the page (the lab fallback,
 * `npm run lab`).
 */
import type { ClientMessage, ServerMessage } from '@viral/server/protocol';

const LOCAL_DEV_SERVER = 'http://localhost:8787';

/** The server's http(s) base address, without a trailing slash. */
export function matchServerBase(): string {
  const configured = import.meta.env.VITE_MATCH_SERVER_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (import.meta.env.DEV) return LOCAL_DEV_SERVER;
  return window.location.origin;
}

function socketUrl(base: string): string {
  return `${base.replace(/^http/, 'ws')}/ws`;
}

/**
 * Wakes the server: free hosts put it to sleep when idle, and the first request
 * can take up to a minute. Resolves true when it answers within `timeoutMs`.
 */
export async function wakeMatchServer(timeoutMs = 75_000): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${matchServerBase()}/health`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** One WebSocket to the match server, with typed messages. */
export class MatchConnection {
  private socket: WebSocket | undefined;
  private readonly listeners = new Set<(message: ServerMessage) => void>();
  /** Called once when an open connection is lost (not after close()). */
  onLost: (() => void) | undefined;

  get connected(): boolean {
    return this.socket?.readyState === WebSocket.OPEN;
  }

  /** Opens the connection, or resolves at once if it is already open. */
  connect(timeoutMs = 75_000): Promise<void> {
    if (this.connected) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(socketUrl(matchServerBase()));
      const timer = setTimeout(() => {
        socket.close();
        reject(new Error('timeout'));
      }, timeoutMs);
      socket.addEventListener('open', () => {
        clearTimeout(timer);
        this.socket = socket;
        resolve();
      });
      socket.addEventListener('error', () => {
        clearTimeout(timer);
        reject(new Error('unreachable'));
      });
      socket.addEventListener('message', (event) => {
        let message: ServerMessage;
        try {
          message = JSON.parse(String(event.data)) as ServerMessage;
        } catch {
          return;
        }
        for (const listener of this.listeners) listener(message);
      });
      socket.addEventListener('close', () => {
        if (this.socket !== socket) return;
        this.socket = undefined;
        this.onLost?.();
      });
    });
  }

  send(message: ClientMessage): void {
    if (this.connected) this.socket?.send(JSON.stringify(message));
  }

  /** Listens for server messages; returns a function that stops listening. */
  listen(listener: (message: ServerMessage) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  close(): void {
    const socket = this.socket;
    this.socket = undefined;
    socket?.close();
  }
}
