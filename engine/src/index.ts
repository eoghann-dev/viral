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
  claimStateOf,
  computeClaimState,
  hasHeardAnyClaim,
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
  frontPageIssues,
  scoreFrontPage,
  type ClaimScore,
  type FrontPage,
  type FrontPageIssue,
  type ScoreBreakdown,
  type ScoreResult,
} from './publish/scorer';
