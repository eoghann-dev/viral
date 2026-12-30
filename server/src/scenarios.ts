/**
 * The scenarios the server can run in a duel (T-018): the same files as the
 * game's Singleplayer list, loaded and checked by the engine's loader. The
 * tutorial is single-player only.
 */
import { loadScenario, type Scenario } from '@viral/engine';
import fire from '@viral/scenarios/fire_talahiban.json';
import ghost from '@viral/scenarios/ghost_malinis.json';
import mvp from '@viral/scenarios/mvp.json';

export const DUEL_SCENARIOS: readonly Scenario[] = [mvp, fire, ghost].map((file) =>
  loadScenario(file),
);
