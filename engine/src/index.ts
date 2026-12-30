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
  DOCUMENTED_MIN_STRENGTH,
  hasHeardAnyClaim,
  type ClaimEvidence,
  type ClaimState,
  type PlayerEvidence,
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
  canRequestDocument,
  documentRequestCost,
  evidenceOf,
  isPastDeadline,
  requestDocument,
  ROUND_CONFIG,
  startRound,
  tick,
  type AskResult,
  type DocumentRejection,
  type DocumentResult,
  type RoundState,
} from './round/controller';
