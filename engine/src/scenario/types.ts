/**
 * Scenario data model (docs/specs/architecture.md, Data Model;
 * research/tables/tbl02_scenario_schema_fields.md). Objects are read-only:
 * the engine never mutates a loaded scenario.
 */

export const RELIABILITIES = ['LOW', 'MEDIUM', 'HIGH'] as const;
export type Reliability = (typeof RELIABILITIES)[number];

export const TRUTH_STATUSES = ['TRUE', 'FALSE', 'CONTESTED'] as const;
export type TruthStatus = (typeof TRUTH_STATUSES)[number];

export const STANCES = ['support', 'contradict', 'neutral'] as const;
export type Stance = (typeof STANCES)[number];

/** How a source looks while giving a reply (T-031); presentation only, never scored. */
export const EXPRESSIONS = ['neutral', 'happy', 'nervous', 'defensive'] as const;
export type Expression = (typeof EXPRESSIONS)[number];

/**
 * Where a source is interviewed (T-032): a simple location drawn behind them.
 * Presentation only, never scored; missing means the newsroom.
 */
export const BACKDROPS = [
  'newsroom',
  'classroom',
  'office',
  'gym',
  'street',
  'store',
  'home',
  'clinic',
  'field',
] as const;
export type Backdrop = (typeof BACKDROPS)[number];

/** A dialogue choice, named by its NPC and its index in that NPC's `dialogue`. */
export interface ChoiceRef {
  readonly npcId: string;
  readonly choiceIndex: number;
}

/** What asking a dialogue choice reveals (T-021). Each target must start `hidden`. */
export interface Reveals {
  readonly npcs?: readonly string[];
  readonly documents?: readonly string[];
  readonly choices?: readonly ChoiceRef[];
}

export interface DialogueChoice {
  readonly angle: string;
  /** What the NPC says when the player chooses this angle. */
  readonly reply: string;
  readonly trustDelta: number;
  /** Claim ids unlocked by choosing this angle. */
  readonly unlocks: readonly string[];
  /** Risk marker for ethics warnings and balancing (e.g. low, medium, high). */
  readonly risk: string;
  /** Not offered until another choice reveals it (T-021). */
  readonly hidden?: boolean;
  /** Sources, documents, and questions this choice reveals when asked (T-021). */
  readonly reveals?: Reveals;
  /** The source's expression for this reply (T-031); missing means neutral. */
  readonly expression?: Expression;
}

export interface NPC {
  readonly id: string;
  readonly name: string;
  readonly reliability: Reliability;
  readonly interviewSlots: number;
  /** 1v1 only: the first player to claim this NPC secures the source. */
  readonly exclusive?: boolean;
  /** Speaks only on condition of anonymity; relying on them alone raises an ethics warning (F11). */
  readonly anonymous?: boolean;
  /** Not in the newsroom until a dialogue choice reveals them (T-021). */
  readonly hidden?: boolean;
  /** Where the interview takes place (T-032); missing means the newsroom. */
  readonly backdrop?: Backdrop;
  readonly dialogue: readonly DialogueChoice[];
}

export interface Document {
  readonly id: string;
  /** Short name shown before the document is requested (e.g. "Health office lab log"). */
  readonly title: string;
  readonly text: string;
  /** Documentary strength, 1–3; 3 establishes DOCUMENTED. */
  readonly strength: number;
  /** Claim id → this document's stance on it. */
  readonly stanceMap: Readonly<Record<string, Stance>>;
  /** Not on the records desk until a dialogue choice reveals it (T-021). */
  readonly hidden?: boolean;
}

export interface Evidence {
  /** Id of the NPC or Document providing the evidence. */
  readonly sourceId: string;
  readonly stance: Stance;
  readonly strength: number;
}

/** A claim as a player may see it: no ground truth (T-018). */
export interface ClaimView {
  readonly id: string;
  readonly text: string;
  readonly evidence: readonly Evidence[];
}

export interface Claim extends ClaimView {
  /** Ground truth; read only by the scorer. */
  readonly truthStatus: TruthStatus;
  readonly verificationRequired: boolean;
  /**
   * Reader reactions written for this claim (T-036), by outcome; outcomes
   * without a line use generic ones. Not in a duel's view: a line can give
   * away the ground truth.
   */
  readonly reactions?: readonly ReactionLine[];
}

/**
 * What became of a claim once the page printed (T-036), for reader reactions:
 * - PUBLISHED_TRUE: published, and what the page said is the ground truth
 *   (a true claim stated, or a false one published as false);
 * - PUBLISHED_FALSE: published with no retraction, but what the page said is
 *   not the ground truth (a still-contested claim printed one-sided without
 *   the conflict in the player's evidence);
 * - RETRACTED: published, and a retraction applies;
 * - BOTH_SIDES: a contested claim published with both sides;
 * - LEFT_OUT: not on the page.
 */
export const REACTION_OUTCOMES = [
  'PUBLISHED_TRUE',
  'PUBLISHED_FALSE',
  'RETRACTED',
  'BOTH_SIDES',
  'LEFT_OUT',
] as const;
export type ReactionOutcome = (typeof REACTION_OUTCOMES)[number];

/** A reaction a scenario writes for one of its claims (T-036). */
export interface ReactionLine {
  readonly outcome: ReactionOutcome;
  readonly text: string;
  /** Who posts it; missing means a generic reader. */
  readonly author?: string;
}

/**
 * A post in the rumour feed during the round (T-035): flavour only, it never
 * changes the score. `at` is seconds into the round.
 */
export interface Rumour {
  readonly at: number;
  readonly text: string;
  /** Who posted it, e.g. a page or a handle; shown above the text. */
  readonly author?: string;
}

/** The longest a rumour post's text may be (the feed is a small phone). */
export const RUMOUR_MAX_LENGTH = 200;
/** The longest a rumour post's author may be. */
export const RUMOUR_AUTHOR_MAX_LENGTH = 40;

export interface PublishOption {
  readonly headline: string;
  readonly claimIds: readonly string[];
}

/**
 * What the verification and round rules need to run (T-018): a full
 * `Scenario` is one, and so is a player's view of a scenario in a 1v1 duel,
 * which holds only what that player has unlocked (`round/view.ts`).
 */
export interface ScenarioView {
  readonly id: string;
  readonly title: string;
  readonly brief: string;
  readonly tip: string;
  readonly deadlineSeconds: number;
  readonly interviewBudget: number;
  readonly documentRequestSeconds?: number;
  readonly npcs: readonly NPC[];
  readonly documents: readonly Document[];
  readonly claims: readonly ClaimView[];
  readonly publishOptions: readonly PublishOption[];
  /** The rumour feed (T-035); public flavour, so a duel's view carries it whole. */
  readonly rumours?: readonly Rumour[];
}

export interface Scenario extends ScenarioView {
  readonly id: string;
  readonly title: string;
  readonly brief: string;
  readonly tip: string;
  readonly deadlineSeconds: number;
  readonly interviewBudget: number;
  /** Time cost of the request-document action (tunable). */
  readonly documentRequestSeconds?: number;
  /** Accuracy needed for the speed bonus (tunable). */
  readonly accuracyThreshold?: number;
  readonly npcs: readonly NPC[];
  readonly documents: readonly Document[];
  readonly claims: readonly Claim[];
  readonly publishOptions: readonly PublishOption[];
}
