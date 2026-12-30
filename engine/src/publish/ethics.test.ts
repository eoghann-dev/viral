import { describe, expect, it } from 'vitest';
import mvp from '@viral/scenarios/mvp.json';
import { loadScenario } from '../scenario/loader';
import { ask, requestDocument, startRound, type RoundState } from '../round/controller';
import { ethicsWarnings } from './ethics';
import type { FrontPage } from './scorer';

const scenario = loadScenario({
  id: 'ethics',
  title: 'Ethics fixture',
  brief: 'A test scenario.',
  tip: 'Something happened.',
  deadlineSeconds: 300,
  interviewBudget: 6,
  npcs: [
    {
      id: 'npc_med',
      name: 'Med',
      reliability: 'MEDIUM',
      interviewSlots: 2,
      dialogue: [
        { angle: 'Ask politely', reply: 'Yes.', trustDelta: 0, unlocks: ['claim_a'], risk: 'low' },
        {
          angle: 'Promise anonymity',
          reply: 'Fine.',
          trustDelta: 0,
          unlocks: ['claim_a'],
          risk: 'High',
        },
      ],
    },
    {
      id: 'npc_anon',
      name: 'Anon',
      reliability: 'HIGH',
      interviewSlots: 1,
      anonymous: true,
      dialogue: [
        {
          angle: 'Ask',
          reply: 'Off the record…',
          trustDelta: 0,
          unlocks: ['claim_b'],
          risk: 'low',
        },
      ],
    },
    {
      id: 'npc_low',
      name: 'Low',
      reliability: 'LOW',
      interviewSlots: 1,
      dialogue: [
        {
          angle: 'Ask',
          reply: 'I heard…',
          trustDelta: 0,
          unlocks: ['claim_b', 'claim_c'],
          risk: 'low',
        },
      ],
    },
  ],
  documents: [
    { id: 'doc_b', title: 'B record', text: 'B.', strength: 2, stanceMap: { claim_b: 'support' } },
  ],
  claims: ['claim_a', 'claim_b', 'claim_c'].map((id) => ({
    id,
    text: `${id}.`,
    truthStatus: 'TRUE',
    evidence: [],
    verificationRequired: true,
  })),
  publishOptions: [{ headline: 'It happened', claimIds: ['claim_a'] }],
});

function asked(...questions: [string, number][]): RoundState {
  return questions.reduce((round, [npcId, index]) => {
    const result = ask(scenario, round, npcId, index);
    if (!result.ok) throw new Error(result.reason);
    return result.state;
  }, startRound(scenario));
}

function page(claimIds: string[]): FrontPage {
  return { headline: 'It happened', story: 'S.', claimIds };
}

describe('ethicsWarnings on scenarios/mvp.json', () => {
  it('warns about pushing Ana to name the official (risk high)', () => {
    const mvpScenario = loadScenario(mvp);
    let round = ask(mvpScenario, startRound(mvpScenario), 'npc_ana', 1).state;
    round = ask(mvpScenario, round, 'npc_ramon', 0).state;
    const draft: FrontPage = {
      headline: mvpScenario.publishOptions[0]!.headline,
      story: 'S.',
      claimIds: ['claim_lifted_early'],
    };
    expect(ethicsWarnings(mvpScenario, round, draft)).toMatchObject([
      { code: 'RISKY_DIALOGUE', npcId: 'npc_ana', risk: 'high' },
    ]);
  });
});

describe('ethicsWarnings', () => {
  it('returns no warnings for a clean draft', () => {
    expect(ethicsWarnings(scenario, asked(['npc_med', 0]), page(['claim_a']))).toEqual([]);
  });

  it('warns when a selected claim was heard through a risky dialogue choice', () => {
    expect(ethicsWarnings(scenario, asked(['npc_med', 1]), page(['claim_a']))).toEqual([
      {
        code: 'RISKY_DIALOGUE',
        claimId: 'claim_a',
        npcId: 'npc_med',
        angle: 'Promise anonymity',
        risk: 'High',
      },
    ]);
  });

  it('does not warn about a risky choice the player never asked', () => {
    expect(ethicsWarnings(scenario, asked(['npc_med', 0]), page(['claim_a']))).toEqual([]);
  });

  it('does not warn about risk on a claim that is not selected', () => {
    const round = asked(['npc_med', 1], ['npc_anon', 0], ['npc_low', 0]);
    expect(ethicsWarnings(scenario, round, page(['claim_c'])).map((w) => w.code)).toEqual([
      'SINGLE_LOW_SOURCE',
    ]);
  });

  it('warns when a selected claim relies on a single anonymous source', () => {
    expect(ethicsWarnings(scenario, asked(['npc_anon', 0]), page(['claim_b']))).toEqual([
      { code: 'SINGLE_ANONYMOUS_SOURCE', claimId: 'claim_b', npcId: 'npc_anon' },
    ]);
  });

  it('does not warn about an anonymous source backed by another source or a document', () => {
    expect(
      ethicsWarnings(scenario, asked(['npc_anon', 0], ['npc_low', 0]), page(['claim_b'])),
    ).toEqual([]);
    const documented = requestDocument(scenario, asked(['npc_anon', 0]), 'doc_b').state;
    expect(ethicsWarnings(scenario, documented, page(['claim_b']))).toEqual([]);
  });

  it('warns before publishing a claim resting on a single LOW source as fact (tbl04)', () => {
    expect(ethicsWarnings(scenario, asked(['npc_low', 0]), page(['claim_c']))).toEqual([
      { code: 'SINGLE_LOW_SOURCE', claimId: 'claim_c', npcId: 'npc_low' },
    ]);
  });

  it('lists every warning on the draft, in front-page order', () => {
    const round = asked(['npc_med', 1], ['npc_anon', 0], ['npc_low', 0]);
    const codes = ethicsWarnings(scenario, round, page(['claim_c', 'claim_a'])).map((w) => [
      w.claimId,
      w.code,
    ]);
    expect(codes).toEqual([
      ['claim_c', 'SINGLE_LOW_SOURCE'],
      ['claim_a', 'RISKY_DIALOGUE'],
    ]);
  });
});
