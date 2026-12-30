import ayuda from '@viral/scenarios/ayuda_bagong_pagasa.json';
import fire from '@viral/scenarios/fire_talahiban.json';
import ghost from '@viral/scenarios/ghost_malinis.json';
import hazing from '@viral/scenarios/hazing_bagwis.json';
import missing from '@viral/scenarios/missing_dorm.json';
import mvp from '@viral/scenarios/mvp.json';
import rice from '@viral/scenarios/plastic_rice.json';
import putok from '@viral/scenarios/putok_sta_elena.json';
import tutorial from '@viral/scenarios/tutorial.json';

/** Scenario files offered in Singleplayer, in menu order (and the pool for a random assignment). */
export const SCENARIO_FILES: readonly unknown[] = [
  mvp,
  fire,
  ghost,
  putok,
  ayuda,
  missing,
  rice,
  hazing,
];

/** The guided tutorial scenario (T-025); not in the random pool. */
export const TUTORIAL_FILE: unknown = tutorial;
