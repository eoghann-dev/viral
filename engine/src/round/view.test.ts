/**
 * The player view (T-018): on every step of a playthrough of each shipped
 * scenario, the rules give the same answers on the view as on the full
 * scenario, and the view holds nothing the player has not unlocked.
 */
import fire from '@viral/scenarios/fire_talahiban.json';
import mvp from '@viral/scenarios/mvp.json';
import tutorial from '@viral/scenarios/tutorial.json';
import { describe, expect, it } from 'vitest';
import { canAsk, isChoiceAvailable, isNpcAvailable, wasAsked } from '../interview/system';
import { ethicsWarnings } from '../publish/ethics';
import { frontPageIssues, type FrontPage } from '../publish/scorer';
import { loadScenario } from '../scenario/loader';
import type { Scenario } from '../scenario/types';
import { claimStateOf } from '../verification/claimState';
import {
  ask,
  canCrossReference,
  canRequestDocument,
  crossReference,
  evidenceOf,
  requestDocument,
  startRound,
  type RoundState,
} from './controller';
import { hudSummary } from './hud';
import { playerView } from './view';

const SCENARIOS = [mvp, fire, tutorial].map((file) => loadScenario(file));

/** A deterministic playthrough: every question in order, then documents, then cross-references. */
function* playthrough(scenario: Scenario): Generator<RoundState> {
  let round = startRound(scenario);
  yield round;
  for (let pass = 0; pass < 3; pass += 1) {
    for (const npc of scenario.npcs) {
      npc.dialogue.forEach((_, index) => {
        if (canAsk(scenario, round.interview, npc.id, index))
          round = ask(scenario, round, npc.id, index).state;
      });
      yield round;
    }
    for (const doc of scenario.documents) {
      if (canRequestDocument(scenario, round, doc.id)) {
        round = requestDocument(scenario, round, doc.id).state;
        yield round;
      }
    }
    for (const claim of scenario.claims) {
      if (canCrossReference(scenario, round, claim.id)) {
        round = crossReference(scenario, round, claim.id).state;
        yield round;
      }
    }
  }
}

describe.each(SCENARIOS.map((s) => [s.id, s] as const))('playerView on %s', (_, scenario) => {
  it('never carries reader reactions, which can give away the ground truth (T-036)', () => {
    for (const round of playthrough(scenario)) {
      for (const claim of playerView(scenario, round).scenario.claims) {
        expect(claim).not.toHaveProperty('reactions');
      }
    }
  });

  it('carries the whole rumour feed at every step, so both duel players see the same posts (T-035)', () => {
    for (const round of playthrough(scenario)) {
      expect(playerView(scenario, round).scenario.rumours).toEqual(scenario.rumours);
    }
  });

  it('gives the same HUD and claim states as the full scenario at every step', () => {
    for (const round of playthrough(scenario)) {
      const view = playerView(scenario, round);
      expect(hudSummary(view.scenario, view.round)).toEqual(hudSummary(scenario, round));
      for (const claim of scenario.claims) {
        const full = claimStateOf(scenario, evidenceOf(round), claim.id);
        const seen = view.scenario.claims.some((c) => c.id === claim.id)
          ? claimStateOf(view.scenario, evidenceOf(view.round), claim.id)
          : 'UNHEARD';
        expect(seen).toBe(full);
      }
      // The same actions are allowed on the view.
      for (const doc of view.scenario.documents) {
        expect(canRequestDocument(view.scenario, view.round, doc.id)).toBe(
          canRequestDocument(scenario, round, doc.id),
        );
      }
      for (const claim of view.scenario.claims) {
        expect(canCrossReference(view.scenario, view.round, claim.id)).toBe(
          canCrossReference(scenario, round, claim.id),
        );
      }
      // The same checks before publishing (T-020), for a page of every heard claim under each headline.
      const heard = view.scenario.claims.map((c) => c.id);
      for (const option of scenario.publishOptions) {
        const page: FrontPage = {
          headline: option.headline,
          story: '',
          claimIds: heard,
          bothSides: [],
        };
        expect(frontPageIssues(view.scenario, evidenceOf(view.round), page)).toEqual(
          frontPageIssues(scenario, evidenceOf(round), page),
        );
        expect(ethicsWarnings(view.scenario, view.round, page)).toEqual(
          ethicsWarnings(scenario, round, page),
        );
      }
    }
  });

  it('holds nothing the player has not unlocked, at every step', () => {
    for (const round of playthrough(scenario)) {
      const view = playerView(scenario, round);
      const json = JSON.stringify(view);
      expect(json).not.toContain('truthStatus');
      expect(json).not.toContain('verificationRequired');
      const evidence = evidenceOf(round);
      // Every headline, with only the claims heard.
      expect(view.scenario.publishOptions.map((o) => o.headline)).toEqual(
        scenario.publishOptions.map((o) => o.headline),
      );
      for (const option of view.scenario.publishOptions) {
        for (const id of option.claimIds)
          expect(claimStateOf(scenario, evidence, id)).not.toBe('UNHEARD');
      }
      for (const claim of scenario.claims) {
        if (claimStateOf(scenario, evidence, claim.id) === 'UNHEARD')
          expect(json).not.toContain(claim.text);
      }
      for (const npc of scenario.npcs) {
        if (!isNpcAvailable(scenario, round.interview, npc.id)) {
          expect(json).not.toContain(JSON.stringify(npc.name));
          expect(json).not.toContain(JSON.stringify(npc.id));
        }
        npc.dialogue.forEach((choice, index) => {
          if (!wasAsked(round.interview, npc.id, index)) expect(json).not.toContain(choice.reply);
          // The source's expression (T-031) comes with the reply, once asked.
          const seen = view.scenario.npcs.find((n) => n.id === npc.id)?.dialogue[index];
          if (seen) {
            expect(seen.expression).toBe(
              wasAsked(round.interview, npc.id, index) ? choice.expression : undefined,
            );
          }
          if (!isChoiceAvailable(scenario, round.interview, npc.id, index)) {
            expect(json).not.toContain(choice.angle);
          }
        });
      }
      for (const doc of scenario.documents) {
        if (!round.documents.includes(doc.id)) expect(json).not.toContain(doc.text);
      }
    }
  });
});
