import { describe, expect, it } from 'vitest';
import mvp from '@viral/scenarios/mvp.json';
import { ask, crossReference, evidenceOf, requestDocument, startRound } from '../round/controller';
import { loadScenario } from '../scenario/loader';
import type { Scenario } from '../scenario/types';
import type { PlayerEvidence } from '../verification/claimState';
import {
  claimPoints,
  DOCUMENTED_CONFIDENCE,
  frontPageIssues,
  scoreFrontPage,
  type FrontPage,
} from './scorer';

const scenario: Scenario = loadScenario({
  id: 'fixture',
  title: 'Fixture',
  brief: 'A test scenario.',
  tip: 'Something happened.',
  deadlineSeconds: 300,
  interviewBudget: 6,
  npcs: [
    {
      id: 'npc_a',
      name: 'A',
      reliability: 'MEDIUM',
      interviewSlots: 2,
      dialogue: [
        {
          angle: 'Ask',
          reply: 'Yes.',
          trustDelta: 0,
          unlocks: ['claim_a', 'claim_b'],
          risk: 'low',
        },
      ],
    },
    {
      id: 'npc_b',
      name: 'B',
      reliability: 'HIGH',
      interviewSlots: 1,
      dialogue: [{ angle: 'Ask', reply: 'Hm.', trustDelta: 0, unlocks: ['claim_c'], risk: 'low' }],
    },
  ],
  documents: [],
  claims: ['claim_a', 'claim_b', 'claim_c'].map((id) => ({
    id,
    text: `${id} is true.`,
    truthStatus: 'TRUE',
    evidence: [],
    verificationRequired: false,
  })),
  publishOptions: [
    { headline: 'A and B happened', claimIds: ['claim_a', 'claim_b'] },
    { headline: 'C happened', claimIds: ['claim_c'] },
  ],
});

/** Heard claim_a and claim_b from npc_a; claim_c is unheard. */
const evidence: PlayerEvidence = {
  heardFrom: { claim_a: ['npc_a'], claim_b: ['npc_a'] },
  documents: [],
  crossReferenced: {},
  chosenSides: {},
};

function page(claimIds: string[], headline = 'A and B happened'): FrontPage {
  return { headline, story: 'Our story.', claimIds };
}

describe('PublishScorer: claim points', () => {
  it('scores HEARD_SINGLE_SOURCE at 10', () => {
    expect(claimPoints('HEARD_SINGLE_SOURCE')).toBe(10);
  });

  it('scores UNHEARD at 0', () => {
    expect(claimPoints('UNHEARD')).toBe(0);
  });

  it('scores CORROBORATED at 30', () => {
    expect(claimPoints('CORROBORATED')).toBe(30);
  });

  it('scores DOCUMENTED at 40 × 1.0', () => {
    expect(DOCUMENTED_CONFIDENCE).toBe(1.0);
    expect(claimPoints('DOCUMENTED')).toBe(40);
  });
});

describe('PublishScorer: scoreFrontPage', () => {
  it('returns points per claim, the secondary scores, and the total', () => {
    expect(scoreFrontPage(scenario, evidence, page(['claim_a', 'claim_b']))).toMatchObject({
      ok: true,
      breakdown: {
        headline: 'A and B happened',
        claims: [
          { claimId: 'claim_a', state: 'HEARD_SINGLE_SOURCE', bothSides: false, points: 10 },
          { claimId: 'claim_b', state: 'HEARD_SINGLE_SOURCE', bothSides: false, points: 10 },
        ],
        claimPoints: 20,
        retractions: [],
        accuracyPoints: 20,
        // Nothing verified (0); best source MEDIUM (15 × 2/3 = 10); both headline claims
        // published (10); accurate but no time left passed in (speed 0).
        secondary: { verificationDepth: 0, sourceQuality: 10, newsworthiness: 10, speedBonus: 0 },
        total: 40,
      },
    });
  });

  it('is pure: the same input gives the same result and nothing is mutated', () => {
    const input = page(['claim_a']);
    const before = JSON.stringify([scenario, evidence, input]);
    const first = scoreFrontPage(scenario, evidence, input);
    expect(scoreFrontPage(scenario, evidence, input)).toEqual(first);
    expect(JSON.stringify([scenario, evidence, input])).toBe(before);
  });
});

describe('PublishScorer: front-page rules', () => {
  it('rejects an unheard claim', () => {
    expect(scoreFrontPage(scenario, evidence, page(['claim_a', 'claim_c']))).toEqual({
      ok: false,
      issues: [{ code: 'UNHEARD_CLAIM', claimId: 'claim_c' }],
    });
  });

  it('rejects a front page with no claims', () => {
    expect(frontPageIssues(scenario, evidence, page([]))).toEqual([{ code: 'NO_CLAIMS' }]);
  });

  it('rejects a headline that is not a publish option', () => {
    expect(frontPageIssues(scenario, evidence, page(['claim_a'], 'Made up'))).toEqual([
      { code: 'UNKNOWN_HEADLINE', headline: 'Made up' },
    ]);
  });

  it('rejects an undefined or repeated claim', () => {
    expect(frontPageIssues(scenario, evidence, page(['claim_x', 'claim_a', 'claim_a']))).toEqual([
      { code: 'UNKNOWN_CLAIM', claimId: 'claim_x' },
      { code: 'DUPLICATE_CLAIM', claimId: 'claim_a' },
    ]);
  });

  it('accepts any publish-option headline with any heard claims', () => {
    expect(frontPageIssues(scenario, evidence, page(['claim_a'], 'C happened'))).toEqual([]);
  });
});

describe('PublishScorer on scenarios/mvp.json', () => {
  const mvpScenario = loadScenario(mvp);
  const frontPage: FrontPage = {
    headline: mvpScenario.publishOptions[0]!.headline,
    story: 'The advisory was lifted before testing.',
    claimIds: ['claim_lifted_early'],
  };

  it('scores 10 for the claim heard from Ana alone, minus 25 for resting on one LOW source', () => {
    const round = ask(mvpScenario, startRound(mvpScenario), 'npc_ana', 0).state;
    const result = scoreFrontPage(mvpScenario, evidenceOf(round), frontPage);
    expect(result.ok && result.breakdown).toMatchObject({
      claimPoints: 10,
      retractions: [{ claimId: 'claim_lifted_early', code: 'SINGLE_LOW_SOURCE', points: -25 }],
      accuracyPoints: -15,
    });
  });

  it('scores 10 with no retraction when Ramon (MEDIUM) is the only source', () => {
    const round = ask(mvpScenario, startRound(mvpScenario), 'npc_ramon', 0).state;
    const result = scoreFrontPage(mvpScenario, evidenceOf(round), frontPage);
    expect(result.ok && result.breakdown).toMatchObject({ retractions: [], accuracyPoints: 10 });
  });

  it('scores 30 once Ana and Ramon are cross-referenced', () => {
    let round = ask(mvpScenario, startRound(mvpScenario), 'npc_ana', 0).state;
    round = ask(mvpScenario, round, 'npc_ramon', 0).state;
    round = crossReference(mvpScenario, round, 'claim_lifted_early').state;
    const result = scoreFrontPage(mvpScenario, evidenceOf(round), frontPage);
    expect(result.ok && result.breakdown.claims).toEqual([
      { claimId: 'claim_lifted_early', state: 'CORROBORATED', bothSides: false, points: 30 },
    ]);
  });

  it('scores 40 when the claim is both corroborated and documented (document trumps)', () => {
    let round = ask(mvpScenario, startRound(mvpScenario), 'npc_ana', 0).state;
    round = ask(mvpScenario, round, 'npc_ramon', 0).state;
    round = crossReference(mvpScenario, round, 'claim_lifted_early').state;
    round = requestDocument(mvpScenario, round, 'doc_lab_log').state;
    const result = scoreFrontPage(mvpScenario, evidenceOf(round), frontPage);
    expect(result.ok && result.breakdown.accuracyPoints).toBe(40);
  });

  it('scores 40 once the lab log documents the claim', () => {
    let round = ask(mvpScenario, startRound(mvpScenario), 'npc_ana', 0).state;
    round = requestDocument(mvpScenario, round, 'doc_lab_log').state;
    const result = scoreFrontPage(mvpScenario, evidenceOf(round), frontPage);
    expect(result.ok && result.breakdown.claims).toEqual([
      { claimId: 'claim_lifted_early', state: 'DOCUMENTED', bothSides: false, points: 40 },
    ]);
  });
});
