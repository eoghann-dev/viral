/**
 * The multiplayer flow (T-017, T-018): press pass (name) → lobby (host or
 * join) → room (code, opponent, the host's story choice) → the duel, which
 * the game runs on the same connection. Owns the connection to the match
 * server and closes it when the player goes back to the main menu.
 */
import {
  ERROR_TEXT,
  RANDOM_SCENARIO,
  normalizeCode,
  normalizeName,
  type ClientMessage,
  type DuelAction,
  type ServerMessage,
} from '@viral/server/protocol';
import { MatchConnection, wakeMatchServer } from './net/matchServer';
import {
  renderLobby,
  renderPressPass,
  renderRoom,
  updateServerStatus,
  type ServerStatus,
} from './screens/multiplayer';

const NAME_KEY = 'viral.reporterName';

/** What the game gets to run a duel: send actions, hear the server, leave. */
export interface DuelLink {
  readonly send: (
    action: DuelAction | Extract<ClientMessage, { type: 'publish' | 'rematch' }>,
  ) => void;
  readonly listen: (listener: (message: ServerMessage) => void) => () => void;
  /** Leaves the room and goes back to the lobby. */
  readonly leave: () => void;
  /**
   * The duel is over and the room changed (the opponent left, or the room
   * closed): the multiplayer screens take over again, showing `note` in the room.
   */
  readonly release: (message: ServerMessage, note?: string) => void;
}

export type DuelStart = Extract<ServerMessage, { type: 'duel-start' }>;

export interface MultiplayerHost {
  /** Shows a screen in the game's root. */
  readonly show: (screen: HTMLElement) => void;
  readonly root: HTMLElement;
  /** Back to the main menu. */
  readonly onExit: () => void;
  /** The duel started: the game runs the round from here (T-018). */
  readonly startDuel: (start: DuelStart, link: DuelLink) => void;
  /** The connection was lost mid-duel: the game stops the round. */
  readonly stopDuel: () => void;
}

export class MultiplayerFlow {
  private readonly connection = new MatchConnection();
  private name = readName();
  private status: ServerStatus = 'waking';
  private busy = false;
  private place: 'pass' | 'lobby' | 'room' | 'duel' = 'pass';
  /** The last room message, to redraw the room (e.g. with an error). */
  private room: Extract<ServerMessage, { type: 'room' }> | undefined;
  /** The host's story choice for the duel. */
  private selection: string = RANDOM_SCENARIO;
  private stopListening: (() => void) | undefined;

  constructor(private readonly host: MultiplayerHost) {}

  start(): void {
    // Wake the server while the player types their name (free hosts sleep).
    void wakeMatchServer().then((ok) => this.setStatus(ok ? 'ready' : 'unreachable'));
    this.stopListening = this.connection.listen((message) => this.receive(message));
    this.connection.onLost = () => {
      if (this.place === 'duel') this.host.stopDuel();
      this.showLobby('Lost the connection to the match server. Try again.');
    };
    if (this.name) this.showLobby();
    else this.showPressPass();
  }

  /** Leaves any room and closes the connection. */
  dispose(): void {
    this.stopListening?.();
    this.connection.onLost = undefined;
    this.connection.send({ type: 'leave' });
    this.connection.close();
  }

  private exit(): void {
    this.dispose();
    this.host.onExit();
  }

  private setStatus(status: ServerStatus): void {
    this.status = status;
    if (this.place === 'pass' || this.place === 'lobby') updateServerStatus(this.host.root, status);
  }

  private showPressPass(error?: string): void {
    this.place = 'pass';
    this.host.show(
      renderPressPass({
        name: this.name,
        status: this.status,
        ...(error ? { error } : {}),
        onContinue: (raw) => {
          const name = normalizeName(raw);
          if (!name) return this.showPressPass(ERROR_TEXT.BAD_NAME);
          this.name = name;
          saveName(name);
          this.showLobby();
        },
        onBack: () => this.exit(),
      }),
    );
  }

  private showLobby(error?: string): void {
    this.place = 'lobby';
    this.busy = false;
    this.host.show(
      renderLobby({
        name: this.name,
        status: this.status,
        busy: this.busy,
        ...(error ? { error } : {}),
        onCreate: () => void this.request({ type: 'create', name: this.name }),
        onJoin: (raw) => {
          const code = normalizeCode(raw);
          if (!code) return this.showLobby(ERROR_TEXT.BAD_CODE);
          void this.request({ type: 'join', code, name: this.name });
        },
        onChangeName: () => this.showPressPass(),
        onBack: () => this.exit(),
      }),
    );
  }

  /** Connects if needed, then sends; the answer arrives in receive(). */
  private async request(message: Extract<ClientMessage, { type: 'create' | 'join' }>) {
    if (this.busy) return;
    this.busy = true;
    for (const b of this.host.root.querySelectorAll<HTMLButtonElement>('.duel-card button'))
      b.disabled = true;
    if (!this.connection.connected) this.setStatus('waking');
    try {
      await this.connection.connect();
      this.setStatus('ready');
      this.connection.send(message);
    } catch {
      this.setStatus('unreachable');
      this.showLobby("Couldn't connect to the match server.");
    }
  }

  private showRoom(error?: string): void {
    const room = this.room;
    if (!room) return this.showLobby();
    this.place = 'room';
    this.busy = false;
    this.host.show(
      renderRoom({
        code: room.code,
        you: room.you,
        players: room.players,
        scenarios: room.scenarios,
        selection: this.selection,
        ...(error ? { error } : {}),
        onSelect: (id) => (this.selection = id),
        onStart: () => this.connection.send({ type: 'start', scenarioId: this.selection }),
        onLeave: () => {
          this.connection.send({ type: 'leave' });
          this.room = undefined;
          this.showLobby();
        },
      }),
    );
  }

  private receive(message: ServerMessage): void {
    // During a duel the game handles the messages.
    if (this.place === 'duel') return;
    switch (message.type) {
      case 'room':
        this.room = message;
        this.showRoom();
        return;
      case 'closed':
        this.room = undefined;
        this.showLobby('The host left, so the room closed.');
        return;
      case 'error':
        if (this.place === 'room') this.showRoom(message.message);
        else this.showLobby(message.message);
        return;
      case 'duel-start':
        this.place = 'duel';
        this.host.startDuel(message, {
          send: (action) => this.connection.send(action),
          listen: (listener) => this.connection.listen(listener),
          leave: () => {
            this.connection.send({ type: 'leave' });
            this.room = undefined;
            this.showLobby();
          },
          release: (released, note) => {
            this.place = 'room';
            if (released.type === 'room') {
              this.room = released;
              this.showRoom(note);
            } else {
              this.receive(released);
            }
          },
        });
        return;
      default:
        return;
    }
  }
}

/** The saved reporter name, shared by the duel lobby and the press pass (T-039). */
export function readName(): string {
  try {
    return normalizeName(localStorage.getItem(NAME_KEY)) ?? '';
  } catch {
    return '';
  }
}

export function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // Private browsing: the name lasts for this visit only.
  }
}
