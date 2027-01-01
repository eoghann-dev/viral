/** Public API of the VIRAL rules engine. */
export const ENGINE_NAME = 'VIRAL rules engine';

export * from './scenario/types';
export {
  loadScenario,
  parseScenario,
  validateScenario,
  ScenarioValidationError,
  type ScenarioIssue,
  type ScenarioResult,
} from './scenario/loader';

export {
  CLAIM_STATES,
  claimEvidence,
  claimStateOf,
  computeClaimState,
  CORROBORATION_MIN_SOURCES,
  DOCUMENTED_MIN_STRENGTH,
  hasHeardAnyClaim,
  SIDES,
  sourceStance,
  type ClaimEvidence,
  type ClaimState,
  type PlayerEvidence,
  type Side,
  type SourceEvidence,
} from './verification/claimState';
export {
  askQuestion,
  canAsk,
  isChoiceAvailable,
  isDocumentAvailable,
  isNpcAvailable,
  remainingSlots,
  startInterviews,
  wasAsked,
  type AskedQuestion,
  type Revealed,
  type InterviewRejection,
  type InterviewResult,
  type InterviewState,
} from './interview/system';
export {
  checkSide,
  CLAIM_POINTS,
  claimPoints,
  CONTESTED_POINTS,
  DOCUMENTED_CONFIDENCE,
  frontPageIssues,
  scoreFrontPage,
  type ClaimScore,
  type FrontPage,
  type FrontPageIssue,
  type ScoreBreakdown,
  type ScoreContext,
  type ScoreResult,
  type SideCheck,
} from './publish/scorer';
export {
  presentedSide,
  backingSources,
  mentionOnlySources,
  RETRACTION_CODES,
  RETRACTION_PENALTY,
  retractionCodes,
  retractionFor,
  type Retraction,
  type RetractionCode,
} from './publish/retractions';
export {
  ask,
  canCrossReference,
  canRequestDocument,
  crossReference,
  documentRequestCost,
  evidenceOf,
  isPastDeadline,
  requestDocument,
  resolveContradiction,
  ROUND_CONFIG,
  startRound,
  tick,
  type AskResult,
  type CrossReferenceRejection,
  type CrossReferenceResult,
  type DocumentRejection,
  type DocumentResult,
  type ResolveRejection,
  type ResolveResult,
  type RoundState,
} from './round/controller';
export {
  hudSummary,
  type ClaimStatus,
  type HudSummary,
  type NpcProgress,
  type NpcStatus,
} from './round/hud';
export { ethicsWarnings, SAFE_RISKS, type EthicsWarning } from './publish/ethics';
export { elapsedSeconds, postsBy, shareCount, SHARES } from './round/feed';
export {
  BADGE_IDS,
  BADGES,
  badgesFor,
  careerFrom,
  fileStory,
  FILED_EARLY_SHARE,
  NEW_CAREER,
  nextRank,
  RANK_THRESHOLDS,
  RANK_TITLES,
  rankOf,
  RANKS,
  THREE_SOURCES,
  type BadgeId,
  type Career,
  type CareerUpdate,
  type FiledStory,
  type Rank,
} from './career/career';
export {
  CORRECTION_AUTHOR,
  CORRECTION_TEXT,
  GENERIC_AUTHORS,
  GENERIC_REACTIONS,
  outcomeOf,
  REACTION_LIMIT,
  readerReactions,
  type Reaction,
} from './publish/reactions';
export {
  bestTotal,
  GRADE_BANDS,
  GRADES,
  gradeOf,
  type Grade,
  type GradeResult,
} from './publish/grade';
export {
  claimDecisionPoints,
  decisions,
  decisiveDecision,
  SECONDARY_DECISIONS,
  type Decision,
  type SecondaryDecision,
} from './publish/compare';
export {
  clampScore,
  SECONDARY_SCORING,
  secondaryScores,
  type SecondaryScores,
} from './publish/secondary';
export { playerView, type PlayerView } from './round/view';
