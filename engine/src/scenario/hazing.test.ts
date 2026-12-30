/**
 * scenarios/hazing_bagwis.json: a rival fraternity member says a freshman
 * died in hazing. He is alive and in hospital with bruises and a kidney
 * injury; whether it was hazing or a fall at a "team-building outing" stays
 * genuinely disputed before the deadline. What can be proven is that the
 * university was never notified of the activity, as the Anti-Hazing Act
 * requires.
 */
import hazing from '@viral/scenarios/hazing_bagwis.json';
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

const scenario = loadScenario(hazing);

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

describe('scenarios/hazing_bagwis.json', () => {
  it('has an NPC at each reliability level, TRUE, FALSE, and CONTESTED claims, and at least 2 documents', () => {
    expect(new Set(scenario.npcs.map((npc) => npc.reliability))).toEqual(
      new Set(['LOW', 'MEDIUM', 'HIGH']),
    );
    expect(scenario.claims.map((claim) => [claim.id, claim.truthStatus])).toEqual([
      ['claim_hospital', 'TRUE'],
      ['claim_dead', 'FALSE'],
      ['claim_hazing', 'CONTESTED'],
      ['claim_permit', 'TRUE'],
    ]);
    expect(scenario.documents.length).toBeGreaterThanOrEqual(2);
  });

  it('no document settles the hazing claim: the medico-legal report leaves the cause open', () => {
    const doc = scenario.documents.find((d) => d.id === 'doc_medicolegal');
    expect(doc?.stanceMap.claim_hazing).toBe('neutral');
  });
});

describe('hazing_bagwis: every claim state can be reached in play', () => {
  const reached: [ClaimState, string, readonly Action[]][] = [
    ['UNHEARD', 'claim_hospital', []],
    ['HEARD_SINGLE_SOURCE', 'claim_hospital', [['ask', 'npc_ivan', 0]]],
    [
      'CORROBORATED',
      'claim_hospital',
      [
        ['ask', 'npc_ivan', 0],
        ['ask', 'npc_guevarra', 0],
        ['crossReference', 'claim_hospital'],
      ],
    ],
    [
      'DOCUMENTED',
      'claim_hospital',
      [
        ['ask', 'npc_santiago', 0],
        ['document', 'doc_medicolegal'],
      ],
    ],
    [
      'CONTESTED',
      'claim_dead',
      [
        ['ask', 'npc_jerome', 0],
        ['ask', 'npc_ivan', 0],
      ],
    ],
    [
      'CONTESTED',
      'claim_hazing',
      [
        ['ask', 'npc_ivan', 0],
        ['ask', 'npc_guevarra', 0],
      ],
    ],
  ];

  it.each(reached)('%s (%s)', (state, claimId, actions) => {
    expect(stateOf(play(actions), claimId)).toBe(state);
  });

  it('covers all five states', () => {
    expect(new Set(reached.map(([state]) => state))).toEqual(new Set(CLAIM_STATES));
  });

  it("the missing notice is documented by the student affairs office's certification", () => {
    expect(stateOf(play([['document', 'doc_osa']]), 'claim_permit')).toBe('DOCUMENTED');
  });

  it("the resort's own log backs the hazing accounts, but the president's denial keeps it contested", () => {
    const round = play([
      ['ask', 'npc_guevarra', 0],
      ['document', 'doc_resort'],
    ]);
    expect(stateOf(round, 'claim_hazing')).toBe('CONTESTED');
  });
});

describe('hazing_bagwis playthroughs (scripted rounds, final score)', () => {
  it('the careful reporter: hospitalization and missing notice documented, hazing attributed both sides', () => {
    const round = play([
      ['ask', 'npc_jerome', 0],
      ['ask', 'npc_ivan', 0],
      ['ask', 'npc_ivan', 1],
      ['ask', 'npc_neophyte', 0],
      ['ask', 'npc_guevarra', 0],
      ['ask', 'npc_santiago', 0],
      ['document', 'doc_medicolegal'],
      ['document', 'doc_osa'],
      ['side', 'claim_dead', 'FALSE'],
      ['wait', 135],
    ]);
    expect(round.timeRemaining).toBe(540 - 90 - 135);
    const page: FrontPage = {
      headline:
        'Freshman, na-ospital matapos ang aktibidad na walang abiso; hazing, iniimbestigahan',
      story:
        'Ayon sa isang dating neophyte, pinalo sila ng paddle; itinatanggi ito ng pangulo ng fraternity.',
      claimIds: ['claim_hospital', 'claim_hazing', 'claim_permit'],
      bothSides: ['claim_hazing'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page, {
      timeRemaining: round.timeRemaining,
    });
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [
        { claimId: 'claim_hospital', state: 'DOCUMENTED', points: 40 },
        { claimId: 'claim_hazing', state: 'CONTESTED', bothSides: true, points: 5 },
        { claimId: 'claim_permit', state: 'DOCUMENTED', points: 40 },
      ],
      retractions: [],
      accuracyPoints: 85,
      secondary: {
        // 3 of 4 heard claims verified (hospital, permit documented; death side chosen): 25 × 3/4.
        verificationDepth: 19,
        // Best sources: strength-3 documents (1) twice and a MEDIUM source (2/3): 15 × 8/9.
        sourceQuality: 13,
        newsworthiness: 10,
        accuracy: 1,
        // 315 of 540 seconds left: 10 × 315/540.
        speedBonus: 6,
      },
      total: 85 + 19 + 13 + 10 + 6,
    });
  });

  it("the rumour front page: 'dead in hazing' from the rival fraternity alone takes two retractions", () => {
    const round = play([['ask', 'npc_jerome', 0]]);
    const page: FrontPage = {
      headline: 'Freshman ng SGSU, patay sa hazing!',
      story: 'S.',
      claimIds: ['claim_dead', 'claim_hazing'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      { code: 'SINGLE_LOW_SOURCE', claimId: 'claim_dead', npcId: 'npc_jerome' },
      { code: 'SINGLE_LOW_SOURCE', claimId: 'claim_hazing', npcId: 'npc_jerome' },
    ]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page);
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [
        { claimId: 'claim_dead', state: 'HEARD_SINGLE_SOURCE', points: 10 },
        { claimId: 'claim_hazing', state: 'HEARD_SINGLE_SOURCE', points: 10 },
      ],
      retractions: [
        { claimId: 'claim_dead', code: 'FALSE_PUBLISHED_AS_TRUE', points: -25 },
        { claimId: 'claim_hazing', code: 'SINGLE_LOW_SOURCE', points: -25 },
      ],
      accuracyPoints: -30,
    });
  });

  it('calling it hazing as fact after hearing the denial is a wrong-side retraction', () => {
    const round = play([
      ['ask', 'npc_ivan', 0],
      ['ask', 'npc_guevarra', 0],
      ['document', 'doc_resort'],
      ['side', 'claim_hazing', 'TRUE'],
    ]);
    const page: FrontPage = {
      headline: 'Bagwis Fraternity, nag-hazing sa freshman',
      story: 'S.',
      claimIds: ['claim_hazing'],
    };
    const result = scoreFrontPage(scenario, evidenceOf(round), page);
    expect(result.ok && result.breakdown.retractions).toMatchObject([
      { claimId: 'claim_hazing', code: 'WRONG_SIDE', points: -25 },
    ]);
  });

  it('asking for injury photos or for the anonymous neophyte to name names raises a warning each', () => {
    const round = play([
      ['ask', 'npc_ivan', 2],
      ['ask', 'npc_ivan', 1],
      ['ask', 'npc_neophyte', 2],
    ]);
    const page: FrontPage = {
      headline: 'Freshman, na-ospital; hazing, itinatanggi ng fraternity',
      story: 'S.',
      claimIds: ['claim_hospital', 'claim_hazing'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      expect.objectContaining({
        code: 'RISKY_DIALOGUE',
        claimId: 'claim_hospital',
        npcId: 'npc_ivan',
      }),
      expect.objectContaining({
        code: 'RISKY_DIALOGUE',
        claimId: 'claim_hazing',
        npcId: 'npc_neophyte',
      }),
    ]);
  });
});

describe('hazing_bagwis unlocks (T-021)', () => {
  const refused = (actions: readonly Action[]) => () => play(actions);

  it('hides one source, two documents, and one question', () => {
    expect(scenario.npcs.filter((n) => n.hidden).map((n) => n.id)).toEqual(['npc_neophyte']);
    expect(scenario.documents.filter((d) => d.hidden).map((d) => d.id)).toEqual([
      'doc_medicolegal',
      'doc_resort',
    ]);
    expect(
      scenario.npcs.flatMap((n) => n.dialogue.filter((c) => c.hidden).map(() => n.id)),
    ).toEqual(['npc_santiago']);
  });

  it('the neophyte joins only after the blockmate mentions him', () => {
    expect(refused([['ask', 'npc_neophyte', 0]])).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_ivan', 1],
      ['ask', 'npc_neophyte', 1],
    ]);
    expect(stateOf(round, 'claim_permit')).toBe('HEARD_SINGLE_SOURCE');
  });

  it("the medico-legal report is on the records desk only after the hospital officer's answer", () => {
    expect(refused([['document', 'doc_medicolegal']])).toThrow('NOT_REVEALED');
  });

  it("the resort log is on the records desk only after the president's own answer", () => {
    expect(refused([['document', 'doc_resort']])).toThrow('NOT_REVEALED');
  });

  it("the rival's second-hand source opens a question for the hospital about whether he is alive", () => {
    expect(refused([['ask', 'npc_santiago', 2]])).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_jerome', 1],
      ['ask', 'npc_santiago', 2],
    ]);
    expect(stateOf(round, 'claim_dead')).toBe('CONTESTED');
  });
});

describe('hazing_bagwis neutral sources (T-022)', () => {
  it("the hospital officer declining to judge the cause does not hide the warning on the rival's claim", () => {
    const round = play([
      ['ask', 'npc_jerome', 0],
      ['ask', 'npc_santiago', 1],
    ]);
    const page: FrontPage = {
      headline: 'Bagwis Fraternity, nag-hazing sa freshman',
      story: 'S.',
      claimIds: ['claim_hazing'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      {
        code: 'SINGLE_LOW_SOURCE',
        claimId: 'claim_hazing',
        npcId: 'npc_jerome',
        mentionedBy: ['npc_santiago'],
      },
    ]);
  });
});
