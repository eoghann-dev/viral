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
  type RoundState,
  type Scenario,
} from '@viral/engine';
import { renderBoard } from './screens/board';
import { renderBrief } from './screens/brief';
import { renderDocuments, renderDocumentViewer } from './screens/documents';
import { renderInterview } from './screens/interview';
import { renderMenu } from './screens/menu';
import { renderNewsroom } from './screens/newsroom';
import { renderPublish } from './screens/publish';
import { renderResults } from './screens/results';
import { updateClocks } from './ui/clock';
import { renderRoundLayout, type HudActions, type HudPlace } from './ui/hud';
import { openPauseDialog } from './ui/pause';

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
  /** NPC id → the reply to the last question asked of that NPC. */
  private lastReplies = new Map<string, { angle: string; reply: string }>();
  private draft: FrontPage;
  private clock: ReturnType<typeof setInterval> | undefined;
  /** True from "Start investigating" until the front page is published. */
  private inRound = false;
  private paused = false;
  /** Re-renders the current screen when time-dependent controls may change; unset on screens with text input. */
  private refresh: (() => void) | undefined;

  /** The scenario being played, chosen on the Main Menu. */
  private scenario: Scenario;

  constructor(
    private readonly root: HTMLElement,
    private readonly scenarios: readonly Scenario[],
    private readonly appTitle: string,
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

  // -------------------------------------------------------------------------
  // Screens outside the round

  private showMenu(): void {
    this.show(
      renderMenu({
        scenarios: this.scenarios,
        selectedId: this.scenario.id,
        appTitle: this.appTitle,
        onSelect: (id) => this.selectScenario(id),
        onStart: () => this.showBrief(),
        onSettings: () => openPauseDialog({ onClose: () => undefined }),
      }),
    );
  }

  /** Switches to another scenario; only offered on the Main Menu, outside a round. */
  private selectScenario(id: string): void {
    const next = this.scenarios.find((scenario) => scenario.id === id);
    if (!next || next === this.scenario) return;
    this.scenario = next;
    this.setTitle();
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
      }),
    );
  }

  private showInterview(npcId: string | undefined = this.npcId): void {
    const npc = this.scenario.npcs.find((n) => n.id === npcId) ?? this.scenario.npcs[0];
    if (!npc) return;
    this.npcId = npc.id;
    const lastReply = this.lastReplies.get(npc.id);
    this.showInRound(
      'interview',
      () =>
        renderInterview({
          scenario: this.scenario,
          state: this.round.interview,
          npc,
          ...(lastReply ? { lastReply } : {}),
          onAsk: (id, choiceIndex) => {
            const result = ask(this.scenario, this.round, id, choiceIndex);
            if (!result.ok) return;
            this.round = result.state;
            this.lastReplies.set(id, {
              angle: npc.dialogue[choiceIndex]?.angle ?? '',
              reply: result.reply,
            });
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
    this.endRound();
    this.show(
      renderResults({
        scenario: this.scenario,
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
