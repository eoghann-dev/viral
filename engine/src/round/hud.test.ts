import { describe, expect, it } from 'vitest';
import mvp from '@viral/scenarios/mvp.json';
import { loadScenario } from '../scenario/loader';
import { ask, crossReference, requestDocument, startRound, tick } from './controller';
import { hudSummary } from './hud';

const scenario = loadScenario(mvp);

describe('hudSummary', () => {
  it('at the start: full clock and budget, every NPC not interviewed, no claims, publish disabled', () => {
    const hud = hudSummary(scenario, startRound(scenario));
    expect(hud).toMatchObject({
      timeRemaining: 300,
      deadlineSeconds: 300,
      pastDeadline: false,
      budget: 6,
      budgetTotal: 6,
      claims: [],
      canPublish: false,
    });
    expect(hud.npcs.map((npc) => [npc.npcId, npc.progress, npc.questionsAvailable])).toEqual([
      ['npc_ana', 'NOT_INTERVIEWED', 2],
      ['npc_ramon', 'NOT_INTERVIEWED', 2],
    ]);
  });

  it('after each action: budget, NPC status, claim states, and publish follow the round state', () => {
    let round = ask(scenario, startRound(scenario), 'npc_ramon', 0).state;
    let hud = hudSummary(scenario, round);
    expect(hud.budget).toBe(5);
    expect(hud.npcs[1]).toMatchObject({
      progress: 'INTERVIEWED',
      questionsAsked: 1,
      questionsAvailable: 1,
    });
    expect(hud.claims).toEqual([
      {
        claimId: 'claim_lifted_early',
        text: 'The water advisory was lifted before confirmatory testing.',
        state: 'HEARD_SINGLE_SOURCE',
      },
    ]);
    expect(hud.canPublish).toBe(true);

    round = ask(scenario, round, 'npc_ana', 0).state;
    round = crossReference(scenario, round, 'claim_lifted_early').state;
    hud = hudSummary(scenario, round);
    expect(hud.npcs[0]).toMatchObject({ progress: 'INTERVIEWED', questionsAvailable: 1 });
    expect(hud.claims[0]?.state).toBe('CORROBORATED');

    round = requestDocument(scenario, round, 'doc_lift_notice').state;
    hud = hudSummary(scenario, round);
    expect(hud.timeRemaining).toBe(300 - 45);
    expect(hud.claims.map((claim) => [claim.claimId, claim.state])).toEqual([
      ['claim_lifted_early', 'CORROBORATED'],
      ['claim_water_safe', 'HEARD_SINGLE_SOURCE'],
    ]);
  });

  it('marks every NPC DONE when the budget is spent', () => {
    const tight = loadScenario({ ...mvp, interviewBudget: 1 });
    const round = ask(tight, startRound(tight), 'npc_ana', 0).state;
    expect(hudSummary(tight, round).npcs.map((npc) => npc.progress)).toEqual(['DONE', 'DONE']);
  });

  it('reports the deadline as passed at 0', () => {
    const hud = hudSummary(scenario, tick(startRound(scenario), 999));
    expect(hud).toMatchObject({ timeRemaining: 0, pastDeadline: true });
  });
});
