import {
  askQuestion,
  scoreFrontPage,
  startInterviews,
  type FrontPage,
  type FrontPageIssue,
  type InterviewState,
  type Scenario,
} from '@viral/engine';
import { renderBrief } from './screens/brief';
import { renderInterview } from './screens/interview';
import { renderPublish } from './screens/publish';
import { renderResults } from './screens/results';

/**
 * Screen flow Brief → Interview → Publish → Results. The engine owns every rule;
 * this class only keeps the current engine state and re-renders it.
 */
export class Game {
  private interview: InterviewState;
  private lastReply: { angle: string; reply: string } | undefined;
  private draft: FrontPage;

  constructor(
    private readonly root: HTMLElement,
    private readonly scenario: Scenario,
  ) {
    this.interview = startInterviews(scenario);
    this.draft = this.emptyDraft();
  }

  showBrief(): void {
    this.root.replaceChildren(renderBrief(this.scenario, () => this.showInterview()));
  }

  private showInterview(): void {
    const npc = this.scenario.npcs[0];
    if (!npc) return;
    this.root.replaceChildren(
      renderInterview({
        scenario: this.scenario,
        state: this.interview,
        npc,
        ...(this.lastReply ? { lastReply: this.lastReply } : {}),
        onAsk: (npcId, choiceIndex) => {
          const result = askQuestion(this.scenario, this.interview, npcId, choiceIndex);
          if (!result.ok) return;
          this.interview = result.state;
          this.lastReply = { angle: npc.dialogue[choiceIndex]?.angle ?? '', reply: result.reply };
          this.showInterview();
        },
        onGoToPublish: () => this.showPublish([]),
      }),
    );
  }

  private showPublish(issues: readonly FrontPageIssue[]): void {
    this.root.replaceChildren(
      renderPublish({
        scenario: this.scenario,
        evidence: this.interview,
        draft: this.draft,
        issues,
        onChange: (draft) => (this.draft = draft),
        onBack: () => this.showInterview(),
        onPublish: (draft) => {
          this.draft = draft;
          const result = scoreFrontPage(this.scenario, this.interview, draft);
          if (!result.ok) {
            this.showPublish(result.issues);
            return;
          }
          this.root.replaceChildren(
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

  private restart(): void {
    this.interview = startInterviews(this.scenario);
    this.lastReply = undefined;
    this.draft = this.emptyDraft();
    this.showBrief();
  }

  private emptyDraft(): FrontPage {
    return { headline: this.scenario.publishOptions[0]?.headline ?? '', story: '', claimIds: [] };
  }
}
