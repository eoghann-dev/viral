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
