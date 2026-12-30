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

export { CLAIM_STATES, computeClaimState, type ClaimState } from './verification/claimState';
export {
  askQuestion,
  canAsk,
  claimStateOf,
  remainingSlots,
  startInterviews,
  wasAsked,
  type AskedQuestion,
  type InterviewRejection,
  type InterviewResult,
  type InterviewState,
} from './interview/system';
