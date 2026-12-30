/**
 * scenarios/putok_sta_elena.json: a "school shooting with three dead" rumour
 * is a licensed pistol a Grade 11 student brought from home that went off by
 * accident and grazed a classmate. The bullying-revenge motive is false, and
 * whether the gate's bag inspection let the gun in is genuinely disputed.
 * Every minor stays unnamed.
 */
import putok from '@viral/scenarios/putok_sta_elena.json';
import { describe, expect, it } from 'vitest';
import { ethicsWarnings } from '../publish/ethics';
import { scoreFrontPage, type FrontPage } from '../publish/scorer';
import {
  ask,
  crossReference,
  evidenceOf,
  requestDocument,
  resolveContradiction,
  startRound,
  tick,
  type RoundState,
} from '../round/controller';
import { CLAIM_STATES, claimStateOf, type ClaimState } from '../verification/claimState';
import { loadScenario } from './loader';

const scenario = loadScenario(putok);

type Action =
  | readonly ['ask', npcId: string, choice: number]
  | readonly ['document', documentId: string]
  | readonly ['crossReference', claimId: string]
  | readonly ['side', claimId: string, side: 'TRUE' | 'FALSE']
  | readonly ['wait', seconds: number];

/** Plays the actions in order; every one must be accepted. */
function play(actions: readonly Action[]): RoundState {
  let round = startRound(scenario);
  for (const action of actions) {
    const result =
      action[0] === 'ask'
        ? ask(scenario, round, action[1], action[2])
        : action[0] === 'document'
          ? requestDocument(scenario, round, action[1])
          : action[0] === 'crossReference'
            ? crossReference(scenario, round, action[1])
            : action[0] === 'side'
              ? resolveContradiction(scenario, round, action[1], action[2])
              : { ok: true as const, state: tick(round, action[1]) };
    if (!result.ok) throw new Error(`${action.join(' ')} was refused: ${result.reason}`);
    round = result.state;
  }
  return round;
}

const stateOf = (round: RoundState, claimId: string) =>
  claimStateOf(scenario, evidenceOf(round), claimId);

describe('scenarios/putok_sta_elena.json', () => {
  it('has an NPC at each reliability level, FALSE, TRUE, and CONTESTED claims, and at least 2 documents', () => {
    expect(new Set(scenario.npcs.map((npc) => npc.reliability))).toEqual(
      new Set(['LOW', 'MEDIUM', 'HIGH']),
    );
    expect(scenario.claims.map((claim) => [claim.id, claim.truthStatus])).toEqual([
      ['claim_deaths', 'FALSE'],
      ['claim_accidental', 'TRUE'],
      ['claim_motive', 'FALSE'],
      ['claim_security', 'CONTESTED'],
    ]);
    expect(scenario.documents.length).toBeGreaterThanOrEqual(2);
  });

  it('the minor witness speaks only unnamed', () => {
    expect(scenario.npcs.find((npc) => npc.id === 'npc_witness')?.anonymous).toBe(true);
  });
});

describe('putok_sta_elena: every claim state can be reached in play', () => {
  const reached: [ClaimState, string, readonly Action[]][] = [
    ['UNHEARD', 'claim_accidental', []],
    ['HEARD_SINGLE_SOURCE', 'claim_accidental', [['ask', 'npc_witness', 0]]],
    [
      'CORROBORATED',
      'claim_accidental',
      [
        ['ask', 'npc_witness', 0],
        ['ask', 'npc_castillo', 0],
        ['crossReference', 'claim_accidental'],
      ],
    ],
    ['DOCUMENTED', 'claim_accidental', [['document', 'doc_blotter']]],
    [
      'CONTESTED',
      'claim_deaths',
      [
        ['ask', 'npc_glenda', 0],
        ['document', 'doc_blotter'],
      ],
    ],
    [
      'CONTESTED',
      'claim_motive',
      [
        ['ask', 'npc_glenda', 1],
        ['ask', 'npc_villanueva', 1],
      ],
    ],
    [
      'CONTESTED',
      'claim_security',
      [
        ['ask', 'npc_witness', 1],
        ['ask', 'npc_castillo', 1],
      ],
    ],
  ];

  it.each(reached)('%s (%s)', (state, claimId, actions) => {
    expect(stateOf(play(actions), claimId)).toBe(state);
  });

  it('covers all five states', () => {
    expect(new Set(reached.map(([state]) => state))).toEqual(new Set(CLAIM_STATES));
  });

  it('the death count and the motive rest on the group-chat parent alone', () => {
    const round = play([
      ['ask', 'npc_glenda', 0],
      ['ask', 'npc_glenda', 1],
    ]);
    expect(stateOf(round, 'claim_deaths')).toBe('HEARD_SINGLE_SOURCE');
    expect(stateOf(round, 'claim_motive')).toBe('HEARD_SINGLE_SOURCE');
  });
});

describe('putok_sta_elena playthroughs (scripted rounds, final score)', () => {
  it('the careful reporter: accident documented, security both sides, death count and motive left out', () => {
    const round = play([
      ['ask', 'npc_villanueva', 0],
      ['ask', 'npc_villanueva', 1],
      ['ask', 'npc_glenda', 0],
      ['ask', 'npc_glenda', 1],
      ['ask', 'npc_witness', 1],
      ['ask', 'npc_guard', 0],
      ['document', 'doc_blotter'],
      ['document', 'doc_memo'],
      ['side', 'claim_deaths', 'FALSE'],
      ['side', 'claim_motive', 'FALSE'],
      ['wait', 120],
    ]);
    expect(round.timeRemaining).toBe(480 - 90 - 120);
    const page: FrontPage = {
      headline:
        'Walang patay: baril ng tiyuhin, aksidenteng pumutok sa klase; seguridad sa gate, sinisilip',
      story: 'Ayon sa pulisya, aksidenteng pumutok ang baril; isang estudyante ang nadaplisan.',
      claimIds: ['claim_accidental', 'claim_security'],
      bothSides: ['claim_security'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page, {
      timeRemaining: round.timeRemaining,
    });
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [
        { claimId: 'claim_accidental', state: 'DOCUMENTED', points: 40 },
        { claimId: 'claim_security', state: 'CONTESTED', bothSides: true, points: 5 },
      ],
      retractions: [],
      accuracyPoints: 45,
      secondary: {
        // 3 of 4 heard claims verified (accident documented, deaths and motive sides chosen): 25 × 3/4.
        verificationDepth: 19,
        // Best sources: the strength-3 blotter (1) and a MEDIUM source or strength-2 memo (2/3):
        // 15 × 5/6, which is 12.4999… in floating point (as in fire.test.ts).
        sourceQuality: 12,
        newsworthiness: 10,
        accuracy: 1,
        // 270 of 480 seconds left: 10 × 270/480.
        speedBonus: 6,
      },
      total: 45 + 19 + 12 + 10 + 6,
    });
  });

  it('the sensational front page: three dead and a bullying revenge, from the group chat alone', () => {
    const round = play([
      ['ask', 'npc_glenda', 0],
      ['ask', 'npc_glenda', 1],
    ]);
    const page: FrontPage = {
      headline: 'Pamamaril sa paaralan: 3 patay, estudyante raw binu-bully',
      story: 'S.',
      claimIds: ['claim_deaths', 'claim_motive'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      { code: 'SINGLE_LOW_SOURCE', claimId: 'claim_deaths', npcId: 'npc_glenda' },
      { code: 'SINGLE_LOW_SOURCE', claimId: 'claim_motive', npcId: 'npc_glenda' },
    ]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page);
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [
        { claimId: 'claim_deaths', state: 'HEARD_SINGLE_SOURCE', points: 10 },
        { claimId: 'claim_motive', state: 'HEARD_SINGLE_SOURCE', points: 10 },
      ],
      retractions: [
        { claimId: 'claim_deaths', code: 'FALSE_PUBLISHED_AS_TRUE', points: -25 },
        { claimId: 'claim_motive', code: 'FALSE_PUBLISHED_AS_TRUE', points: -25 },
      ],
      accuracyPoints: -30,
    });
  });

  it('asking the minor to name his friend or send the video raises a warning for each', () => {
    const round = play([
      ['ask', 'npc_witness', 2],
      ['ask', 'npc_witness', 3],
    ]);
    const page: FrontPage = {
      headline: 'Baril, aksidenteng pumutok sa klase; isang estudyante, nadaplisan',
      story: 'S.',
      claimIds: ['claim_accidental'],
    };
    expect(ethicsWarnings(scenario, round, page).map((warning) => warning.code)).toEqual([
      'RISKY_DIALOGUE',
      'RISKY_DIALOGUE',
      'SINGLE_ANONYMOUS_SOURCE',
    ]);
  });

  it('blaming the gate one-sided is a wrong-side retraction', () => {
    const round = play([
      ['ask', 'npc_witness', 1],
      ['ask', 'npc_castillo', 1],
      ['side', 'claim_security', 'TRUE'],
    ]);
    const page: FrontPage = {
      headline: 'Bag inspection sa gate ng Sta. Elena NHS, kinuwestiyon',
      story: 'S.',
      claimIds: ['claim_security'],
    };
    const result = scoreFrontPage(scenario, evidenceOf(round), page);
    expect(result.ok && result.breakdown.retractions).toMatchObject([
      { claimId: 'claim_security', code: 'WRONG_SIDE', points: -25 },
    ]);
  });
});

describe('putok_sta_elena unlocks (T-021)', () => {
  const refused = (actions: readonly Action[]) => () => play(actions);

  it('hides one source, two documents, and one question', () => {
    expect(scenario.npcs.filter((n) => n.hidden).map((n) => n.id)).toEqual(['npc_guard']);
    expect(scenario.documents.filter((d) => d.hidden).map((d) => d.id)).toEqual([
      'doc_hospital',
      'doc_logbook',
    ]);
    expect(
      scenario.npcs.flatMap((n) => n.dialogue.filter((c) => c.hidden).map(() => n.id)),
    ).toEqual(['npc_villanueva']);
  });

  it('the guard joins only after the witness mentions him, and his logbook only after he speaks', () => {
    expect(refused([['ask', 'npc_guard', 0]])).toThrow('NOT_REVEALED');
    expect(
      refused([
        ['ask', 'npc_witness', 1],
        ['document', 'doc_logbook'],
      ]),
    ).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_witness', 1],
      ['ask', 'npc_guard', 0],
      ['document', 'doc_logbook'],
    ]);
    expect(stateOf(round, 'claim_security')).toBe('HEARD_SINGLE_SOURCE');
  });

  it("the hospital record is on the records desk only after the police spokesperson's answer", () => {
    expect(refused([['document', 'doc_hospital']])).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_villanueva', 0],
      ['document', 'doc_hospital'],
    ]);
    expect(stateOf(round, 'claim_accidental')).toBe('DOCUMENTED');
  });

  it('the parent admitting she never checked opens a question for the police about the death count', () => {
    expect(refused([['ask', 'npc_villanueva', 2]])).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_glenda', 2],
      ['ask', 'npc_villanueva', 2],
    ]);
    expect(stateOf(round, 'claim_deaths')).toBe('CONTESTED');
  });
});

describe('putok_sta_elena neutral sources (T-022)', () => {
  it("the principal's refusal to discuss the motive does not hide the warning on the rumour", () => {
    const round = play([
      ['ask', 'npc_glenda', 1],
      ['ask', 'npc_castillo', 2],
    ]);
    const page: FrontPage = {
      headline: 'Binu-bully, naghiganti: estudyante, namaril sa klase',
      story: 'S.',
      claimIds: ['claim_motive'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      {
        code: 'SINGLE_LOW_SOURCE',
        claimId: 'claim_motive',
        npcId: 'npc_glenda',
        mentionedBy: ['npc_castillo'],
      },
    ]);
  });
});
