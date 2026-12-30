import {
  ask,
  crossReference,
  ethicsWarnings,
  evidenceOf,
  hudSummary,
  requestDocument,
  resolveContradiction,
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
} from '@viral/engine';
import { renderBoard } from './screens/board';
import { renderBrief } from './screens/brief';
import { renderDocuments, renderDocumentViewer } from './screens/documents';
import { renderInterview } from './screens/interview';
import { RANDOM, renderExit, renderMainMenu, renderSingleplayer } from './screens/menu';
import { progressText, renderNewsroom } from './screens/newsroom';
import { renderPublish } from './screens/publish';
import { renderResults } from './screens/results';
import { updateClocks } from './ui/clock';
import { renderRoundLayout, type HudActions, type HudPlace } from './ui/hud';
import { loadGraphics, saveGraphics, webglAvailable, type GraphicsQuality } from './ui/graphics';
import { openPauseDialog } from './ui/pause';
import type { NewsroomScene } from './scene/newsroomScene';
import { renderTutorialNote, TUTORIAL_ID, tutorialNote } from './tutorial';
import { MultiplayerFlow } from './multiplayer';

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
 */
export class Game {
  private round: RoundState;
  private npcId: string | undefined;
  /** NPC id → the last question asked of that NPC (its index) and the reply. */
  private lastReplies = new Map<string, { choiceIndex: number; reply: string }>();
  /** What the last question revealed (T-021), shown once in that interview. */
  private lastReveal: { npcId: string; revealed: Revealed } | undefined;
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

  /** The scenario being played, chosen on the Main Menu. */
  private scenario: Scenario;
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
    this.setTitle();
    this.round = startRound(first);
    this.draft = this.emptyDraft();
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.inRound && !this.paused) {
        event.preventDefault();
        this.pause();
      }
    });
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
          openPauseDialog({ graphics: this.graphicsSetting(), onClose: () => undefined }),
        onExit: () => this.exit(),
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
      detail: `${npc.reliability} · ${progressText(npc)}`,
    }));
    const cast = npcs.map((npc) => npc.id).join(' ');
    if (this.room && this.roomCast !== cast) this.disposeRoom();
    const attach = (room: NewsroomScene) => {
      room.updateNpcs(npcs);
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

  private showInterview(npcId: string | undefined = this.npcId): void {
    const npc = this.scenario.npcs.find((n) => n.id === npcId) ?? this.scenario.npcs[0];
    if (!npc) return;
    this.npcId = npc.id;
    const lastReply = this.lastReplies.get(npc.id);
    const reveal = this.lastReveal?.npcId === npc.id ? this.lastReveal.revealed : undefined;
    this.lastReveal = undefined;
    this.showInRound(
      'interview',
      () =>
        renderInterview({
          scenario: this.scenario,
          state: this.round.interview,
          npc,
          ...(lastReply ? { lastReply } : {}),
          ...(reveal
            ? {
                unlocked: describeReveal(this.scenario, npc.id, reveal),
              }
            : {}),
          newChoices: npc.dialogue
            .map((_, index) => index)
            .filter((index) => this.newQuestions.has(`${npc.id}#${index}`)),
          onAsk: (id, choiceIndex) => {
            const result = ask(this.scenario, this.round, id, choiceIndex);
            if (!result.ok) return;
            this.round = result.state;
            this.lastReplies.set(id, { choiceIndex, reply: result.reply });
            this.lastReveal = { npcId: id, revealed: result.newlyRevealed };
            this.newQuestions.delete(`${id}#${choiceIndex}`);
            for (const c of result.newlyRevealed.choices) {
              this.newQuestions.add(`${c.npcId}#${c.choiceIndex}`);
            }
            this.showInterview(id);
          },
          onBack: () => this.showNewsroom(),
        }),
      { npcId: npc.id },
    );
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
    this.showInRound('board', () =>
      renderBoard({
        scenario: this.scenario,
        round: this.round,
        evidence: evidenceOf(this.round),
        ...(lastLinked ? { lastLinked } : {}),
        onCrossReference: (claimId) => {
          const result = crossReference(this.scenario, this.round, claimId);
          if (!result.ok) return;
          this.round = result.state;
          this.showBoard({ claimId, claimState: result.claimState });
        },
        onResolve: (claimId, side) => {
          const result = resolveContradiction(this.scenario, this.round, claimId, side);
          if (!result.ok) return;
          this.round = result.state;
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
          const result = scoreFrontPage(this.scenario, evidenceOf(this.round), draft);
          if (!result.ok) {
            this.showPublish(result.issues);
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

  /** Scores the front page and shows Results; the round ends. */
  private publish(draft: FrontPage): void {
    this.draft = draft;
    const result = scoreFrontPage(this.scenario, evidenceOf(this.round), draft, {
      timeRemaining: this.round.timeRemaining,
    });
    if (!result.ok) {
      this.showPublish(result.issues);
      return;
    }
    const evidence = evidenceOf(this.round);
    this.endRound();
    this.show(
      renderResults({
        scenario: this.scenario,
        evidence,
        page: draft,
        breakdown: result.breakdown,
        onPlayAgain: () => this.restart(() => this.showBrief()),
        onMainMenu: () => this.restart(() => this.showMenu()),
      }),
    );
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
  ): void {
    const draw = () =>
      this.show(
        renderRoundLayout(
          hudSummary(this.scenario, this.round),
          place,
          this.hudActions(),
          render(),
          current,
          this.scenario.id === TUTORIAL_ID
            ? renderTutorialNote(tutorialNote(this.scenario, this.round, place))
            : undefined,
        ),
        refreshOnTick ? draw : undefined,
      );
    draw();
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
    this.refresh = refresh;
    this.onNewsroom = false;
    this.root.replaceChildren(screen);
    updateClocks(this.root, this.round.timeRemaining, this.paused);
  }

  private startClock(): void {
    this.stopClock();
    this.clock = setInterval(() => {
      this.round = tick(this.round, 1);
      if (this.refresh) this.refresh();
      else updateClocks(this.root, this.round.timeRemaining);
      if (this.round.timeRemaining === 0) this.stopClock();
    }, 1000);
  }

  private stopClock(): void {
    if (this.clock !== undefined) clearInterval(this.clock);
    this.clock = undefined;
  }

  /** Opens Pause/Settings and stops the deadline clock until it closes. */
  private pause(): void {
    if (!this.inRound || this.paused) return;
    this.paused = true;
    this.stopClock();
    updateClocks(this.root, this.round.timeRemaining, true);
    openPauseDialog({
      graphics: this.graphicsSetting(),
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
    if (this.inRound && this.round.timeRemaining > 0) this.startClock();
  }

  private endRound(): void {
    this.inRound = false;
    this.stopClock();
  }

  private restart(next: () => void): void {
    this.endRound();
    this.round = startRound(this.scenario);
    this.npcId = undefined;
    this.lastReplies.clear();
    this.lastReveal = undefined;
    this.newQuestions.clear();
    this.draft = this.emptyDraft();
    next();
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
function describeReveal(scenario: Scenario, askedNpcId: string, revealed: Revealed): string[] {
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
