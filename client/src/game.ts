import {
  ask,
  badgesFor,
  crossReference,
  fileStory,
  gradeOf,
  ethicsWarnings,
  evidenceOf,
  elapsedSeconds,
  hudSummary,
  requestDocument,
  resolveContradiction,
  frontPageIssues,
  scoreFrontPage,
  startRound,
  tick,
  type ClaimState,
  type DocumentRejection,
  type EthicsWarning,
  type FrontPage,
  type FrontPageIssue,
  type Revealed,
  type RoundState,
  type Scenario,
  type ScenarioView,
} from '@viral/engine';
import type { DuelAction, OpponentStatus, ServerMessage } from '@viral/server/protocol';
import { renderBoard, type StringPair } from './screens/board';
import { renderBrief } from './screens/brief';
import { renderDocuments, renderDocumentViewer } from './screens/documents';
import { renderInterview, type InterviewView } from './screens/interview';
import { RANDOM, renderExit, renderMainMenu, renderSingleplayer } from './screens/menu';
import { progressText, renderNewsroom } from './screens/newsroom';
import { renderPublish } from './screens/publish';
import { renderResults } from './screens/results';
import { playResultsSequence } from './ui/resultsSequence';
import { updateClocks } from './ui/clock';
import { updateFeeds } from './ui/feed';
import { renderRoundLayout, resetPad, type HudActions, type HudPlace } from './ui/hud';
import { resetStamps } from './ui/claims';
import { loadGraphics, saveGraphics, webglAvailable, type GraphicsQuality } from './ui/graphics';
import { openPauseDialog } from './ui/pause';
import { DeadlinePressure, warmth } from './ui/pressure';
import { loadTextSpeed, saveTextSpeed, type TextSpeed } from './ui/textSpeed';
import { sound } from './audio/sound';
import { clearMoments, queueMoments, type Lead, type Moment } from './ui/moments';
import { appearanceFor } from './art/cast';
import { renderPortrait } from './art/portrait';
import type { NewsroomScene } from './scene/newsroomScene';
import { renderTutorialNote, TUTORIAL_ID, tutorialNote } from './tutorial';
import { MultiplayerFlow, readName, saveName, type DuelLink, type DuelStart } from './multiplayer';
import { loadCareer, resetCareer, saveCareer } from './career';
import { renderPressPass } from './ui/pressPass';
import {
  markOpponentFiled,
  renderDuelOver,
  updateRematch,
  type RematchState,
  renderDuelReveal,
  renderDuelWaiting,
  renderOpponentStrip,
  updateOpponentStrip,
} from './screens/duel';

/** Loads the Three.js room on first use, so the menu and brief load without it. */
const loadSceneModule = () => import('./scene/newsroomScene');

/**
 * Screen flow (research/figures/fig08_screen_flow_diagram.md): Main Menu →
 * Scenario Brief → Newsroom (HUD) ⇄ Interview / Records desk / Fact-Check Board
 * ⇄ Document Viewer → Publish → Results → Main Menu or replay. Pause/Settings
 * opens with Esc during the round and from the Main Menu.
 *
 * The engine (RoundController) owns every rule and the deadline; this class
 * keeps the round state, advances the clock once a second while the round runs
 * and is not paused, and re-renders after every action.
 *
 * In a 1v1 duel (T-018) the same screens run on the player's view of the
 * scenario, sent by the match server; actions go to the server, which applies
 * them and sends back the new view and round. The clock is the server's.
 */
export class Game {
  private round: RoundState;
  private npcId: string | undefined;
  /** NPC id → the last question asked of that NPC (its index) and the reply. */
  private lastReplies = new Map<string, { choiceIndex: number; reply: string }>();
  /** What the last question revealed (T-021), shown once in that interview. */
  private lastReveal: { npcId: string; revealed: Revealed } | undefined;
  /** Ticks, shouts, and warm light in the last two minutes (T-029). */
  private readonly pressure = new DeadlinePressure();
  /** The round screen shown now, if any (the editor does not shout on Publish). */
  private place: HudPlace | undefined;
  /** Set by a new reply: the next interview drawn types it out (T-028). */
  private typeNextReply = false;
  private textSpeed: TextSpeed = loadTextSpeed();
  /** The screen shown last ("screen interview", …), to play paper motion only on a change (T-028). */
  private screenKey = '';
  /** Each heard claim's state as last announced, to slam a stamp when it changes (T-027). */
  private claimStates = new Map<string, ClaimState>();
  /** Skips a results sequence still playing (T-034), when the screen changes. */
  private endSequence: (() => void) | undefined;
  /** The last red string tied on the board (T-033), to explain its result. */
  private lastString:
    | {
        readonly claimId: string;
        readonly pair: StringPair;
        readonly linkedBefore: readonly string[];
      }
    | undefined;
  /** Revealed questions not asked yet ("npcId#index"), tagged "New" (T-021). */
  private newQuestions = new Set<string>();
  /** The NPC ids the cached 3D room was built with; a revealed NPC means a rebuild. */
  private roomCast = '';
  private draft: FrontPage;
  private clock: ReturnType<typeof setInterval> | undefined;
  /** True from "Start investigating" until the front page is published. */
  private inRound = false;
  private paused = false;
  /** Re-renders the current screen when time-dependent controls may change; unset on screens with text input. */
  private refresh: (() => void) | undefined;
  /** Redraws the current round screen (e.g. when the opponent takes a source, T-019). */
  private redraw: (() => void) | undefined;

  /**
   * The scenario the round screens show: the full scenario in single-player,
   * or the player's view of it in a duel (no ground truth, T-018).
   */
  private scenario: ScenarioView;
  /** The full single-player scenario, for scoring; kept while a duel runs. */
  private full: Scenario;
  /** The duel being played, if any (T-018). */
  private duel:
    | {
        readonly link: DuelLink;
        readonly opponent: string;
        status: OpponentStatus;
        /** Exclusive sources the opponent has secured (T-019), as the server says. */
        taken: ReadonlySet<string>;
        /** This player is done (T-020): filed, or out of time. */
        done?: 'filed' | 'time-up';
        opponentFiled: boolean;
        /** Set once both pages are revealed: the rematch offer (after the reveal only). */
        rematch?: RematchState;
        readonly stopListening: () => void;
        over: boolean;
        /**
         * When the server started both clocks, in this browser's Date.now()
         * (T-035): the rumour feed runs on it, so both players see the same posts.
         */
        readonly startedAt: number;
      }
    | undefined;
  private graphics: GraphicsQuality = loadGraphics();
  /** The 3D room, kept between visits to the newsroom; rebuilt for a new scenario or setting. */
  private room: NewsroomScene | undefined;
  /** Set once the 3D room has failed to start: the newsroom then stays a list. */
  private roomUnavailable = !webglAvailable();
  /** Whether the newsroom is the screen shown now (to redraw it when the setting changes). */
  private onNewsroom = false;

  constructor(
    private readonly root: HTMLElement,
    private readonly scenarios: readonly Scenario[],
    private readonly appTitle: string,
    /** The guided tutorial (T-025), started from Singleplayer; not in the random pool. */
    private readonly tutorial: Scenario,
  ) {
    const first = scenarios[0];
    if (!first) throw new Error('No scenarios to play.');
    this.scenario = first;
    this.full = first;
    this.setTitle();
    this.round = startRound(first);
    this.draft = this.emptyDraft();
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.inRound && !this.paused) {
        event.preventDefault();
        this.pause();
        return;
      }
      this.placeKey(event);
    });
  }

  /**
   * Number keys 1 to 3 go to the newsroom, the records desk, and the
   * Fact-Check Board (T-038): only in a round that is not paused, not while a
   * moment is on screen (its key skips it), and never while typing.
   */
  private placeKey(event: KeyboardEvent): void {
    if (!this.inRound || this.paused) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    const go = { '1': 'newsroom', '2': 'desk', '3': 'board' }[event.key];
    if (!go) return;
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || target.closest('input, textarea, select'))
    ) {
      return;
    }
    // Only where the desk objects are on screen: the round screens, not a duel's wait.
    if (!this.root.querySelector('.hud-nav') || document.querySelector('.moment')) return;
    event.preventDefault();
    if (go === 'newsroom') this.showNewsroom();
    else if (go === 'desk') this.showDesk();
    else this.showBoard();
  }

  start(): void {
    this.showMenu();
  }

  /** Singleplayer's choice: RANDOM (the default) or a scenario id. */
  private selection: string = RANDOM;

  /** The open multiplayer flow (T-017), if any. */
  private multiplayer: MultiplayerFlow | undefined;

  // -------------------------------------------------------------------------
  // Screens outside the round

  private showMenu(): void {
    this.show(
      renderMainMenu({
        appTitle: this.appTitle,
        onSingleplayer: () => this.showSingleplayer(),
        onMultiplayer: () => this.showMultiplayer(),
        onSettings: () =>
          openPauseDialog({
            graphics: this.graphicsSetting(),
            textSpeed: this.textSpeedSetting(),
            onClose: () => undefined,
            career: {
              onReset: () => {
                resetCareer();
                this.showMenu();
              },
            },
          }),
        onExit: () => this.exit(),
        pressPass: renderPressPass({
          career: loadCareer(),
          name: readName(),
          onRename: saveName,
        }),
      }),
    );
  }

  private showMultiplayer(): void {
    this.multiplayer?.dispose();
    this.multiplayer = new MultiplayerFlow({
      root: this.root,
      show: (screen) => this.show(screen),
      onExit: () => {
        this.multiplayer = undefined;
        this.showMenu();
      },
      startDuel: (start, link) => this.startDuel(start, link),
      stopDuel: () => this.stopDuel(),
    });
    this.multiplayer.start();
  }

  private showSingleplayer(): void {
    this.show(
      renderSingleplayer({
        scenarios: this.scenarios,
        tutorial: this.tutorial,
        selection: this.selection,
        onSelect: (selection) => (this.selection = selection),
        onStart: () => {
          this.selectScenario(this.selection === RANDOM ? this.randomScenarioId() : this.selection);
          this.showBrief();
        },
        onTutorial: () => {
          this.selectScenario(this.tutorial.id);
          this.showBrief();
        },
        onBack: () => this.showMenu(),
      }),
    );
  }

  private randomScenarioId(): string {
    const pick = this.scenarios[Math.floor(Math.random() * this.scenarios.length)];
    return (pick ?? this.scenario).id;
  }

  /** Closes the tab if the browser allows it (only tabs a script opened); otherwise says goodbye. */
  private exit(): void {
    window.close();
    this.show(renderExit(this.appTitle, () => this.showMenu()));
  }

  /** Switches to another scenario; only offered outside a round. */
  private selectScenario(id: string): void {
    const next = [...this.scenarios, this.tutorial].find((scenario) => scenario.id === id);
    if (!next || next === this.scenario) return;
    this.scenario = next;
    this.full = next;
    this.setTitle();
    this.disposeRoom();
    this.restart(() => undefined);
  }

  private setTitle(): void {
    document.title = `${this.scenario.title} · ${this.appTitle}`;
  }

  private showBrief(): void {
    this.show(
      renderBrief(this.scenario, () => {
        this.inRound = true;
        sound.setAmbience(true);
        this.startClock();
        this.showNewsroom();
      }),
    );
  }

  // -------------------------------------------------------------------------
  // Round screens, each inside the HUD

  private showNewsroom(): void {
    this.showInRound('newsroom', () =>
      renderNewsroom({
        scenario: this.scenario,
        hud: hudSummary(this.scenario, this.round),
        elapsed: this.feedSeconds(),
        sourceNotes: this.sourceNotes(),
        onInterview: (npcId) => this.showInterview(npcId),
        onDesk: () => this.showDesk(),
        ...(this.roomUnavailable
          ? {}
          : {
              mountRoom: (host: HTMLElement, fallback: () => void) =>
                this.mountRoom(host, fallback),
            }),
      }),
    );
    this.onNewsroom = true;
  }

  /** Shows the 3D room in `host`, creating it on first use; falls back to the list if it fails. */
  private mountRoom(host: HTMLElement, fallback: () => void): void {
    const npcs = hudSummary(this.scenario, this.round).npcs.map((npc) => ({
      id: npc.npcId,
      name: npc.name,
      detail: progressText(npc, this.sourceNotes()),
      reliability: npc.reliability,
    }));
    const cast = npcs.map((npc) => npc.id).join(' ');
    if (this.room && this.roomCast !== cast) this.disposeRoom();
    const attach = (room: NewsroomScene) => {
      room.updateNpcs(npcs);
      room.setWarmth(warmth(this.round.timeRemaining));
      host.replaceChildren(room.element);
    };
    if (this.room) {
      attach(this.room);
      return;
    }
    const loading = document.createElement('p');
    loading.className = 'muted room-loading';
    loading.textContent = 'Loading the newsroom…';
    host.replaceChildren(loading);
    const scenario = this.scenario;
    const quality = this.graphics;
    loadSceneModule()
      .then(({ NewsroomScene }) => {
        if (this.scenario !== scenario || this.graphics !== quality) return;
        this.roomCast = cast;
        this.room ??= new NewsroomScene({
          quality,
          npcs,
          onNpc: (npcId) => this.showInterview(npcId),
          onDesk: () => this.showDesk(),
          onBoard: () => this.showBoard(),
          measureFps: new URLSearchParams(window.location.search).has('fps'),
        });
        if (host.isConnected) attach(this.room);
      })
      .catch((error: unknown) => {
        console.warn('The 3D newsroom could not start; showing the list instead.', error);
        this.roomUnavailable = true;
        if (host.isConnected) fallback();
      });
  }

  private disposeRoom(): void {
    this.room?.dispose();
    this.room = undefined;
  }

  private graphicsSetting() {
    return {
      quality: this.graphics,
      onChange: (quality: GraphicsQuality) => {
        this.graphics = quality;
        saveGraphics(quality);
        this.disposeRoom();
        if (this.onNewsroom) this.showNewsroom();
      },
    };
  }

  private textSpeedSetting() {
    return {
      speed: this.textSpeed,
      onChange: (speed: TextSpeed) => {
        this.textSpeed = speed;
        saveTextSpeed(speed);
      },
    };
  }

  private showInterview(npcId: string | undefined = this.npcId): void {
    const npc = this.scenario.npcs.find((n) => n.id === npcId) ?? this.scenario.npcs[0];
    if (!npc) return;
    this.npcId = npc.id;
    const lastReply = this.lastReplies.get(npc.id);
    const reveal = this.lastReveal?.npcId === npc.id ? this.lastReveal.revealed : undefined;
    this.lastReveal = undefined;
    // Only the first drawing of a new reply types it; redraws show it whole.
    let typeReply = this.typeNextReply && lastReply !== undefined;
    this.typeNextReply = false;
    this.showInRound(
      'interview',
      () =>
        renderInterview({
          scenario: this.scenario,
          state: this.round.interview,
          npc,
          ...(lastReply ? { lastReply } : {}),
          ...(typeReply ? { typeReply: this.textSpeed } : {}),
          ...(reveal
            ? {
                unlocked: describeReveal(this.scenario, npc.id, reveal),
              }
            : {}),
          ...this.exclusiveOf(npc.id),
          newChoices: npc.dialogue
            .map((_, index) => index)
            .filter((index) => this.newQuestions.has(`${npc.id}#${index}`)),
          onAsk: (id, choiceIndex) => {
            if (this.duel) return this.sendDuel({ type: 'ask', npcId: id, choiceIndex });
            const result = ask(this.scenario, this.round, id, choiceIndex);
            if (!result.ok) return;
            this.round = result.state;
            this.afterAsk(id, choiceIndex, result.reply, result.newlyRevealed);
          },
          onBack: () => this.showNewsroom(),
        }),
      { npcId: npc.id },
      false,
      () => (typeReply = false),
    );
  }

  /** Shows the reply and what it revealed (after a local or a duel question). */
  private afterAsk(npcId: string, choiceIndex: number, reply: string, revealed: Revealed): void {
    this.lastReplies.set(npcId, { choiceIndex, reply });
    this.typeNextReply = true;
    this.lastReveal = { npcId, revealed };
    this.newQuestions.delete(`${npcId}#${choiceIndex}`);
    for (const c of revealed.choices) this.newQuestions.add(`${c.npcId}#${c.choiceIndex}`);
    this.showInterview(npcId);
    queueMoments(leadMoments(this.scenario, npcId, revealed));
  }

  private showDesk(rejection?: DocumentRejection): void {
    this.showInRound(
      'desk',
      () =>
        renderDocuments({
          scenario: this.scenario,
          round: this.round,
          ...(rejection ? { rejection } : {}),
          onRequest: (documentId) => {
            if (this.duel) return this.sendDuel({ type: 'request-document', documentId });
            const result = requestDocument(this.scenario, this.round, documentId);
            if (!result.ok) {
              this.showDesk(result.reason);
              return;
            }
            this.round = result.state;
            this.showDocument(documentId, 'desk');
          },
          onRead: (documentId) => this.showDocument(documentId, 'desk'),
          onBack: () => this.showNewsroom(),
        }),
      undefined,
      true,
    );
  }

  private showDocument(documentId: string, from: 'desk' | 'board'): void {
    const doc = this.scenario.documents.find((d) => d.id === documentId);
    if (!doc || !this.round.documents.includes(documentId)) return;
    sound.play('folder');
    this.showInRound('viewer', () =>
      renderDocumentViewer({
        scenario: this.scenario,
        document: doc,
        backLabel: from === 'desk' ? 'records desk' : 'fact-check board',
        onBack: () => (from === 'desk' ? this.showDesk() : this.showBoard()),
      }),
    );
  }

  private showBoard(lastLinked?: { claimId: string; claimState: ClaimState }): void {
    // The string the player tied (T-033), if this result is for it.
    const string = this.lastString?.claimId === lastLinked?.claimId ? this.lastString : undefined;
    this.showInRound('board', () =>
      renderBoard({
        scenario: this.scenario,
        round: this.round,
        evidence: evidenceOf(this.round),
        ...(lastLinked
          ? {
              lastLinked: {
                ...lastLinked,
                ...(string ? { pair: string.pair, linkedBefore: string.linkedBefore } : {}),
              },
            }
          : {}),
        onCrossReference: (claimId, pair) => {
          const linkedBefore = this.round.crossReferenced[claimId] ?? [];
          this.lastString = { claimId, pair, linkedBefore };
          if (this.duel) return this.sendDuel({ type: 'cross-reference', claimId });
          const result = crossReference(this.scenario, this.round, claimId);
          if (!result.ok) return;
          this.round = result.state;
          sound.play('pin');
          this.showBoard({ claimId, claimState: result.claimState });
        },
        onResolve: (claimId, side) => {
          if (this.duel) return this.sendDuel({ type: 'resolve', claimId, side });
          const result = resolveContradiction(this.scenario, this.round, claimId, side);
          if (!result.ok) return;
          this.round = result.state;
          sound.play('pin');
          this.showBoard();
        },
        onOpenDocument: (documentId) => this.showDocument(documentId, 'board'),
        onBack: () => this.showNewsroom(),
      }),
    );
  }

  private showPublish(
    issues: readonly FrontPageIssue[] = [],
    warnings: readonly EthicsWarning[] = [],
  ): void {
    this.showInRound('publish', () =>
      renderPublish({
        scenario: this.scenario,
        evidence: evidenceOf(this.round),
        draft: this.draft,
        issues,
        warnings,
        onChange: (draft) => (this.draft = draft),
        onBack: () => this.showNewsroom(),
        onPublish: (draft) => {
          this.draft = draft;
          // The same checks on a duel view as on the full scenario (T-020).
          const issues = frontPageIssues(this.scenario, evidenceOf(this.round), draft);
          if (issues.length > 0) {
            this.showPublish(issues);
            return;
          }
          const found = ethicsWarnings(this.scenario, this.round, draft);
          if (found.length > 0) {
            this.showPublish([], found); // F11: confirm step
            return;
          }
          this.publish(draft);
        },
        onPublishAnyway: (draft) => this.publish(draft),
        onEdit: () => this.showPublish(),
      }),
    );
  }

  /** Scores the front page and shows Results; the round ends. In a duel the server scores it. */
  private publish(draft: FrontPage): void {
    this.draft = draft;
    if (this.duel) {
      this.duel.link.send({ type: 'publish', page: draft });
      return;
    }
    const result = scoreFrontPage(this.full, evidenceOf(this.round), draft, {
      timeRemaining: this.round.timeRemaining,
    });
    if (!result.ok) {
      this.showPublish(result.issues);
      return;
    }
    const evidence = evidenceOf(this.round);
    // The press pass (T-039): badges from this page, then the saved career.
    const career = fileStory(loadCareer(), {
      grade: gradeOf(result.breakdown).grade,
      badges: badgesFor(this.full, evidence, result.breakdown, this.round.timeRemaining),
      tutorial: this.full.id === this.tutorial.id,
    });
    saveCareer(career.career);
    this.endRound();
    sound.play('print');
    const screen = renderResults({
      scenario: this.full,
      evidence,
      page: draft,
      breakdown: result.breakdown,
      career,
      onPlayAgain: () => this.restart(() => this.showBrief()),
      onMainMenu: () => this.restart(() => this.showMenu()),
    });
    this.show(screen);
    // The press, the page landing, the grade stamp, and the count-up (T-034).
    this.endSequence = playResultsSequence(screen, {
      total: result.breakdown.total,
      onStamp: () => sound.play('stamp'),
    });
  }

  // -------------------------------------------------------------------------
  // Rendering, clock, and pause

  /**
   * Renders a round screen inside the HUD. `refreshOnTick` re-renders it every
   * second (for controls that depend on time); other screens only get their
   * clock updated, so typed text and focus are kept.
   */
  private showInRound(
    place: HudPlace,
    render: () => HTMLElement,
    current?: { npcId?: string },
    refreshOnTick = false,
    /** Runs after each drawing (the interview uses it to type a reply only once). */
    afterDraw?: () => void,
  ): void {
    const draw = () => {
      this.show(
        renderRoundLayout(
          hudSummary(this.scenario, this.round),
          place,
          this.hudActions(),
          render(),
          current,
          this.duel
            ? renderOpponentStrip(this.duel.opponent, this.duel.status, this.duel.opponentFiled)
            : this.scenario.id === TUTORIAL_ID
              ? renderTutorialNote(tutorialNote(this.scenario, this.round, place))
              : undefined,
          this.sourceNotes(),
        ),
        refreshOnTick ? draw : undefined,
      );
      afterDraw?.();
    };
    draw();
    this.redraw = draw;
    this.place = place;
    this.announceClaims();
  }

  /** Slams a stamp for every claim whose state changed since the last action (T-027). */
  private announceClaims(): void {
    const moments: Moment[] = [];
    for (const claim of hudSummary(this.scenario, this.round).claims) {
      const { state } = claim;
      if (state === 'UNHEARD' || this.claimStates.get(claim.claimId) === state) continue;
      this.claimStates.set(claim.claimId, state);
      moments.push({ kind: 'stamp', claimId: claim.claimId, text: claim.text, state });
    }
    queueMoments(moments);
  }

  private hudActions(): HudActions {
    return {
      onNewsroom: () => this.showNewsroom(),
      onInterview: (npcId) => this.showInterview(npcId),
      onDesk: () => this.showDesk(),
      onBoard: () => this.showBoard(),
      onPublish: () => this.showPublish(),
      onPause: () => this.pause(),
    };
  }

  private show(screen: HTMLElement, refresh?: () => void): void {
    this.endSequence?.();
    this.endSequence = undefined;
    this.refresh = refresh;
    this.redraw = undefined;
    this.onNewsroom = false;
    this.place = undefined;
    // Paper motion (T-028) only when the screen changes, not on a redraw of the same one.
    const inner = screen.matches('.screen') ? screen : screen.querySelector<HTMLElement>('.screen');
    const key = inner?.className ?? '';
    if (inner && key !== this.screenKey) inner.classList.add('screen-enter');
    this.screenKey = key;
    this.root.replaceChildren(screen);
    updateClocks(this.root, this.round.timeRemaining, this.paused);
  }

  private startClock(): void {
    this.stopClock();
    this.clock = setInterval(() => {
      this.round = tick(this.round, 1);
      if (this.refresh) this.refresh();
      else updateClocks(this.root, this.round.timeRemaining);
      updateFeeds(this.root, this.scenario, this.feedSeconds());
      // In a duel the dialog does not stop the clock, but it does silence the pressure.
      if (!this.paused) this.pressure.second(this.round.timeRemaining, this.place === 'publish');
      if (this.onNewsroom) this.room?.setWarmth(warmth(this.round.timeRemaining));
      if (this.round.timeRemaining === 0) {
        this.stopClock();
        if (this.duel) this.duelDone('time-up');
      }
    }, 1000);
  }

  private stopClock(): void {
    if (this.clock !== undefined) clearInterval(this.clock);
    this.clock = undefined;
  }

  /** Opens Pause/Settings and stops the deadline clock until it closes. */
  private pause(): void {
    if (!this.inRound || this.paused) return;
    if (this.duel) {
      // The duel clock is the server's: the dialog does not stop it.
      this.paused = true;
      sound.setAmbience(false);
      this.pressure.stop();
      openPauseDialog({
        graphics: this.graphicsSetting(),
        textSpeed: this.textSpeedSetting(),
        round: {
          timeRemaining: this.round.timeRemaining,
          live: true,
          quitLabel: 'Leave the duel',
          onQuit: () => {
            this.paused = false;
            this.leaveDuel();
          },
        },
        onClose: () => {
          this.paused = false;
          if (this.inRound) sound.setAmbience(true);
        },
      });
      return;
    }
    this.paused = true;
    sound.setAmbience(false);
    this.pressure.stop();
    this.stopClock();
    updateClocks(this.root, this.round.timeRemaining, true);
    openPauseDialog({
      graphics: this.graphicsSetting(),
      textSpeed: this.textSpeedSetting(),
      round: {
        timeRemaining: this.round.timeRemaining,
        onRestart: () => {
          this.paused = false;
          this.restart(() => this.showBrief());
        },
        onQuit: () => {
          this.paused = false;
          this.restart(() => this.showMenu());
        },
      },
      onClose: () => this.resume(),
    });
  }

  private resume(): void {
    if (!this.paused) return;
    this.paused = false;
    updateClocks(this.root, this.round.timeRemaining);
    if (this.inRound) sound.setAmbience(true);
    if (this.inRound && this.round.timeRemaining > 0) this.startClock();
  }

  private endRound(): void {
    this.inRound = false;
    clearMoments();
    this.pressure.stop();
    sound.setAmbience(false);
    this.stopClock();
  }

  private restart(next: () => void): void {
    this.endRound();
    this.round = startRound(this.scenario);
    this.npcId = undefined;
    this.lastReplies.clear();
    this.claimStates.clear();
    this.lastString = undefined;
    this.pressure.reset();
    resetStamps();
    resetPad();
    this.lastReveal = undefined;
    this.newQuestions.clear();
    this.draft = this.emptyDraft();
    next();
  }

  // -------------------------------------------------------------------------
  // 1v1 duel (T-018)

  /** The duel started: the round screens now run on this player's view. */
  private startDuel(start: DuelStart, link: DuelLink): void {
    this.stopDuel();
    this.endRound();
    this.disposeRoom();
    this.scenario = start.scenario;
    this.round = start.round;
    this.npcId = undefined;
    this.lastReplies.clear();
    this.claimStates.clear();
    this.lastString = undefined;
    this.pressure.reset();
    resetStamps();
    resetPad();
    this.lastReveal = undefined;
    this.newQuestions.clear();
    this.duel = {
      link,
      opponent: start.opponent,
      status: { sources: 0, claims: 0, documents: 0 },
      taken: new Set(start.taken),
      opponentFiled: false,
      stopListening: link.listen((message) => this.onDuelMessage(message)),
      over: false,
      startedAt: Date.now() - (start.scenario.deadlineSeconds - start.round.timeRemaining) * 1000,
    };
    this.setTitle();
    // Both clocks started on the server: the brief shows the tip while it runs.
    this.inRound = true;
    sound.setAmbience(true);
    this.startClock();
    this.show(renderBrief(this.scenario, () => this.showNewsroom()));
  }

  /**
   * Seconds into the round for the rumour feed (T-035). Alone, the round's
   * clock, so time spent on a question or a records request spreads the
   * rumour too. In a duel, the seconds since the server started both clocks:
   * each player's clock also loses what that player spends, and the feed must
   * be the same for both.
   */
  private feedSeconds(): number {
    if (!this.duel) return elapsedSeconds(this.scenario, this.round.timeRemaining);
    const seconds = Math.floor((Date.now() - this.duel.startedAt) / 1000);
    return Math.min(this.scenario.deadlineSeconds, Math.max(0, seconds));
  }

  /** In a duel, each exclusive source's tag: open, yours, or taken (T-019). */
  private sourceNotes(): ReadonlyMap<string, string> | undefined {
    if (!this.duel) return undefined;
    const notes = new Map<string, string>();
    for (const npc of this.scenario.npcs) {
      const exclusive = this.exclusiveOf(npc.id).exclusive;
      if (!exclusive) continue;
      notes.set(
        npc.id,
        exclusive.state === 'taken'
          ? `taken by ${exclusive.opponent}`
          : exclusive.state === 'yours'
            ? 'exclusive to you'
            : 'exclusive',
      );
    }
    return notes;
  }

  private exclusiveOf(npcId: string): Pick<InterviewView, 'exclusive'> {
    const duel = this.duel;
    const npc = this.scenario.npcs.find((n) => n.id === npcId);
    if (!duel || !npc?.exclusive) return {};
    if (duel.taken.has(npcId)) return { exclusive: { state: 'taken', opponent: duel.opponent } };
    const yours = this.round.interview.asked.some((q) => q.npcId === npcId);
    return { exclusive: { state: yours ? 'yours' : 'open' } };
  }

  private sendDuel(action: DuelAction): void {
    this.duel?.link.send(action);
  }

  private onDuelMessage(message: ServerMessage): void {
    const duel = this.duel;
    if (!duel) return;
    if (duel.rematch) return this.afterReveal(message);
    if (duel.over) return;
    switch (message.type) {
      case 'update': {
        this.scenario = message.scenario;
        this.round = message.round;
        duel.taken = new Set(message.taken);
        const { outcome } = message;
        switch (outcome.type) {
          case 'ask':
            return this.afterAsk(
              outcome.npcId,
              outcome.choiceIndex,
              outcome.reply,
              outcome.newlyRevealed,
            );
          case 'request-document':
            return this.showDocument(outcome.documentId, 'desk');
          case 'cross-reference':
            sound.play('pin');
            return this.showBoard({ claimId: outcome.claimId, claimState: outcome.claimState });
          case 'resolve':
            sound.play('pin');
            return this.showBoard();
        }
        return;
      }
      case 'rejected':
        if (message.action === 'request-document' && message.reason !== 'TIME_UP') {
          this.showDesk(message.reason as DocumentRejection);
        }
        if (message.action === 'publish' && message.reason === 'BAD_PAGE') {
          this.showPublish(message.issues ?? []);
        }
        // The opponent got there first (T-019); the 'taken' message has already arrived.
        if (message.reason === 'SOURCE_TAKEN') this.redraw?.();
        return;
      case 'taken':
        duel.taken = new Set(message.sources);
        if (!this.paused) this.redraw?.();
        return;
      case 'opponent':
        duel.status = message.status;
        updateOpponentStrip(this.root, message.status);
        return;
      case 'time-up':
        return this.duelDone('time-up');
      case 'filed':
        sound.play('print');
        return this.duelDone('filed');
      case 'opponent-filed':
        duel.opponentFiled = true;
        if (duel.done) this.showDuelWaiting();
        else markOpponentFiled(this.root);
        return;
      case 'reveal':
        duel.over = true;
        duel.rematch = 'open';
        this.endRound();
        this.show(
          renderDuelReveal({
            scenario: message.scenario,
            you: message.you,
            opponent: message.opponent,
            ...(message.decisive ? { decisive: message.decisive } : {}),
            rematch: duel.rematch,
            onRematch: () => this.askRematch(),
            onLobby: () => this.leaveDuel(),
          }),
        );
        return;
      case 'opponent-left':
        return this.endDuel('opponent-left');
      default:
        return;
    }
  }

  /** After the reveal: the rematch offer, a new duel, or the room changing. */
  private afterReveal(message: ServerMessage): void {
    const duel = this.duel;
    if (!duel) return;
    switch (message.type) {
      case 'rematch-requested':
        if (duel.rematch === 'open') this.setRematch('invited');
        return;
      case 'duel-start':
        return this.startDuel(message, duel.link);
      case 'error':
        if (message.reason === 'NO_REMATCH') this.setRematch('gone');
        return;
      case 'room':
        // The opponent left after the reveal: back to the room, waiting for a new one.
        if (message.players.length < 2) {
          const { link, opponent } = duel;
          this.stopDuel();
          link.release(
            message,
            `${opponent} left after the duel. Wait here for a new opponent, or leave the room.`,
          );
        }
        return;
      case 'closed': {
        const { link } = duel;
        this.stopDuel();
        link.release(message);
        return;
      }
      default:
        return;
    }
  }

  private askRematch(): void {
    const duel = this.duel;
    if (!duel?.rematch || duel.rematch === 'asked' || duel.rematch === 'gone') return;
    duel.link.send({ type: 'rematch' });
    // If the opponent asked first, the new duel starts now; otherwise wait for them.
    this.setRematch('asked');
  }

  private setRematch(state: RematchState): void {
    const duel = this.duel;
    if (!duel) return;
    duel.rematch = state;
    updateRematch(this.root, state, duel.opponent, () => this.askRematch());
  }

  /** This player is done (filed, or out of time): wait for the reveal (T-020). */
  private duelDone(reason: 'filed' | 'time-up'): void {
    const duel = this.duel;
    if (!duel || duel.over || duel.done === 'filed') return;
    // A page filed just as the local clock ran out still counts as filed.
    duel.done = reason === 'filed' ? 'filed' : (duel.done ?? reason);
    this.endRound();
    this.showDuelWaiting();
  }

  private showDuelWaiting(): void {
    const duel = this.duel;
    if (!duel?.done || duel.over) return;
    this.show(
      renderDuelWaiting({
        reason: duel.done,
        opponent: duel.opponent,
        opponentFiled: duel.opponentFiled,
        onLeave: () => this.leaveDuel(),
      }),
    );
  }

  /** The opponent left: show how far each reporter got. */
  private endDuel(reason: 'time-up' | 'opponent-left'): void {
    const duel = this.duel;
    if (!duel || duel.over) return;
    duel.over = true;
    this.endRound();
    const you: OpponentStatus = {
      sources: new Set(this.round.interview.asked.map((q) => q.npcId)).size,
      claims: hudSummary(this.scenario, this.round).claims.length,
      documents: this.round.documents.length,
    };
    this.show(
      renderDuelOver({
        reason,
        opponent: duel.opponent,
        you,
        them: duel.status,
        onLobby: () => this.leaveDuel(),
      }),
    );
  }

  /** Leaves the duel's room and goes back to the lobby. */
  private leaveDuel(): void {
    const link = this.duel?.link;
    this.stopDuel();
    link?.leave();
  }

  /** Ends the duel round here and goes back to the single-player scenario (no screen change). */
  private stopDuel(): void {
    const duel = this.duel;
    if (!duel) return;
    duel.stopListening();
    this.duel = undefined;
    this.endRound();
    this.disposeRoom();
    this.scenario = this.full;
    this.round = startRound(this.full);
    this.setTitle();
  }

  private emptyDraft(): FrontPage {
    return {
      headline: this.scenario.publishOptions[0]?.headline ?? '',
      story: '',
      claimIds: [],
      bothSides: [],
    };
  }
}

/** Sentences for what a question revealed (T-021), shown under the reply. */
function describeReveal(scenario: ScenarioView, askedNpcId: string, revealed: Revealed): string[] {
  const npcName = (id: string) => scenario.npcs.find((n) => n.id === id)?.name ?? id;
  return [
    ...revealed.npcs.map((id) => `New source in the newsroom: ${npcName(id)}.`),
    ...revealed.documents.map(
      (id) =>
        `New document at the records desk: ${scenario.documents.find((d) => d.id === id)?.title ?? id}.`,
    ),
    ...revealed.choices.map((c) =>
      c.npcId === askedNpcId ? 'A new question below.' : `A new question for ${npcName(c.npcId)}.`,
    ),
  ];
}

/** A "New lead" card for each source, document, and question a reply revealed (T-027). */
function leadMoments(scenario: ScenarioView, askedNpcId: string, revealed: Revealed): Moment[] {
  const npc = (id: string) => scenario.npcs.find((n) => n.id === id);
  const leads: Lead[] = [
    ...revealed.npcs.map((id): Lead => ({
      type: 'source',
      name: npc(id)?.name ?? id,
      picture: () => renderPortrait(appearanceFor(id), 'neutral'),
    })),
    ...revealed.documents.map((id): Lead => ({
      type: 'document',
      title: scenario.documents.find((d) => d.id === id)?.title ?? id,
    })),
    ...revealed.choices.map((c): Lead => ({
      type: 'question',
      angle: npc(c.npcId)?.dialogue[c.choiceIndex]?.angle ?? '',
      ...(c.npcId === askedNpcId ? {} : { forName: npc(c.npcId)?.name ?? c.npcId }),
    })),
  ];
  return leads.map((lead) => ({ kind: 'lead', lead }));
}
