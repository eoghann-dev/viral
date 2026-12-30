/**
 * The scenarios the server can run in a duel (T-018): the same files as the
 * game's Singleplayer list, loaded and checked by the engine's loader. The
 * tutorial is single-player only.
 */
import { loadScenario, type Scenario } from '@viral/engine';
import ayuda from '@viral/scenarios/ayuda_bagong_pagasa.json';
import fire from '@viral/scenarios/fire_talahiban.json';
import ghost from '@viral/scenarios/ghost_malinis.json';
import hazing from '@viral/scenarios/hazing_bagwis.json';
import missing from '@viral/scenarios/missing_dorm.json';
import mvp from '@viral/scenarios/mvp.json';
import rice from '@viral/scenarios/plastic_rice.json';
import putok from '@viral/scenarios/putok_sta_elena.json';

export const DUEL_SCENARIOS: readonly Scenario[] = [
  mvp,
  fire,
  ghost,
  putok,
  ayuda,
  missing,
  rice,
  hazing,
].map((file) => loadScenario(file));
