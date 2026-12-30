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
  sourceStance,
  type ClaimEvidence,
  type ClaimState,
  type PlayerEvidence,
  type SourceEvidence,
} from './verification/claimState';
export {
  askQuestion,
  canAsk,
  remainingSlots,
  startInterviews,
  wasAsked,
  type AskedQuestion,
  type InterviewRejection,
  type InterviewResult,
  type InterviewState,
} from './interview/system';
export {
  CLAIM_POINTS,
  claimPoints,
  DOCUMENTED_CONFIDENCE,
  frontPageIssues,
  scoreFrontPage,
  type ClaimScore,
  type FrontPage,
  type FrontPageIssue,
  type ScoreBreakdown,
  type ScoreResult,
} from './publish/scorer';
export {
  ask,
  canCrossReference,
  canRequestDocument,
  crossReference,
  documentRequestCost,
  evidenceOf,
  isPastDeadline,
  requestDocument,
  ROUND_CONFIG,
  startRound,
  tick,
  type AskResult,
  type CrossReferenceRejection,
  type CrossReferenceResult,
  type DocumentRejection,
  type DocumentResult,
  type RoundState,
} from './round/controller';
