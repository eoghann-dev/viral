/**
 * Source expressions (T-031): every shipped scenario shows each source with
 * at least one face that is not neutral, so the interview reads as a scene.
 */
import ayuda from '@viral/scenarios/ayuda_bagong_pagasa.json';
import fire from '@viral/scenarios/fire_talahiban.json';
import ghost from '@viral/scenarios/ghost_malinis.json';
import hazing from '@viral/scenarios/hazing_bagwis.json';
import missing from '@viral/scenarios/missing_dorm.json';
import mvp from '@viral/scenarios/mvp.json';
import rice from '@viral/scenarios/plastic_rice.json';
import putok from '@viral/scenarios/putok_sta_elena.json';
import tutorial from '@viral/scenarios/tutorial.json';
import { describe, expect, it } from 'vitest';
import { loadScenario } from './loader';

const SHIPPED = [mvp, tutorial, fire, ghost, putok, ayuda, missing, rice, hazing].map((file) =>
  loadScenario(file),
);

describe('Shipped scenarios: source expressions (T-031)', () => {
  it.each(SHIPPED.map((scenario) => [scenario.id, scenario] as const))(
    '%s sets at least one non-neutral expression for every source',
    (_id, scenario) => {
      for (const npc of scenario.npcs) {
        const faces = npc.dialogue.map((choice) => choice.expression ?? 'neutral');
        expect(
          faces.some((face) => face !== 'neutral'),
          npc.id,
        ).toBe(true);
      }
    },
  );
});
