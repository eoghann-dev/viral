import {
  ask,
  evidenceOf,
  requestDocument,
  scoreFrontPage,
  startRound,
  tick,
  type DocumentRejection,
  type FrontPage,
  type FrontPageIssue,
  type RoundState,
  type Scenario,
} from '@viral/engine';
import { renderBrief } from './screens/brief';
import { renderDocuments, renderDocumentViewer } from './screens/documents';
import { renderInterview } from './screens/interview';
import { renderPublish } from './screens/publish';
import { renderResults } from './screens/results';
import { updateClocks } from './ui/clock';

/**
 * Screen flow Brief → Interview ⇄ Records desk ⇄ Document Viewer, then
 * Publish → Results. The engine (RoundController) owns every rule and the
 * deadline; this class keeps the current round state, advances the clock once
 * a second, and re-renders.
 */
export class Game {
  private round: RoundState;
  private lastReply: { angle: string; reply: string } | undefined;
  private draft: FrontPage;
  private clock: ReturnType<typeof setInterval> | undefined;
  /** Re-renders the current screen when time-dependent controls may change; unset on screens with text input. */
  private refresh: (() => void) | undefined;

  constructor(
    private readonly root: HTMLElement,
    private readonly scenario: Scenario,
  ) {
    this.round = startRound(scenario);
    this.draft = this.emptyDraft();
  }

  showBrief(): void {
    this.show(
      renderBrief(this.scenario, () => {
        this.startClock();
        this.showInterview();
      }),
    );
  }

  private showInterview(): void {
    const npc = this.scenario.npcs[0];
    if (!npc) return;
    this.show(
      renderInterview({
        scenario: this.scenario,
        state: this.round.interview,
        evidence: evidenceOf(this.round),
        timeRemaining: this.round.timeRemaining,
        npc,
        ...(this.lastReply ? { lastReply: this.lastReply } : {}),
        onAsk: (npcId, choiceIndex) => {
          const result = ask(this.scenario, this.round, npcId, choiceIndex);
          if (!result.ok) return;
          this.round = result.state;
          this.lastReply = { angle: npc.dialogue[choiceIndex]?.angle ?? '', reply: result.reply };
          this.showInterview();
        },
        onGoToDocuments: () => this.showDocuments(),
        onGoToPublish: () => this.showPublish([]),
      }),
    );
  }

  private showDocuments(rejection?: DocumentRejection): void {
    this.show(
      renderDocuments({
        scenario: this.scenario,
        round: this.round,
        evidence: evidenceOf(this.round),
        ...(rejection ? { rejection } : {}),
        onRequest: (documentId) => {
          const result = requestDocument(this.scenario, this.round, documentId);
          if (!result.ok) {
            this.showDocuments(result.reason);
            return;
          }
          this.round = result.state;
          this.showDocument(documentId);
        },
        onRead: (documentId) => this.showDocument(documentId),
        onBack: () => this.showInterview(),
      }),
      () => this.showDocuments(rejection),
    );
  }

  private showDocument(documentId: string): void {
    const document = this.scenario.documents.find((doc) => doc.id === documentId);
    if (!document || !this.round.documents.includes(documentId)) return;
    this.show(
      renderDocumentViewer({
        scenario: this.scenario,
        document,
        evidence: evidenceOf(this.round),
        timeRemaining: this.round.timeRemaining,
        onBack: () => this.showDocuments(),
      }),
    );
  }

  private showPublish(issues: readonly FrontPageIssue[]): void {
    this.show(
      renderPublish({
        scenario: this.scenario,
        evidence: evidenceOf(this.round),
        timeRemaining: this.round.timeRemaining,
        draft: this.draft,
        issues,
        onChange: (draft) => (this.draft = draft),
        onBack: () => this.showInterview(),
        onPublish: (draft) => {
          this.draft = draft;
          const result = scoreFrontPage(this.scenario, evidenceOf(this.round), draft);
          if (!result.ok) {
            this.showPublish(result.issues);
            return;
          }
          this.stopClock();
          this.show(
            renderResults({
              scenario: this.scenario,
              page: draft,
              breakdown: result.breakdown,
              onPlayAgain: () => this.restart(),
            }),
          );
        },
      }),
    );
  }

  private show(screen: HTMLElement, refresh?: () => void): void {
    this.refresh = refresh;
    this.root.replaceChildren(screen);
    updateClocks(this.root, this.round.timeRemaining);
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

  private restart(): void {
    this.stopClock();
    this.round = startRound(this.scenario);
    this.lastReply = undefined;
    this.draft = this.emptyDraft();
    this.showBrief();
  }

  private emptyDraft(): FrontPage {
    return { headline: this.scenario.publishOptions[0]?.headline ?? '', story: '', claimIds: [] };
  }
}
