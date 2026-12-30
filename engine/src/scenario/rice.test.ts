/**
 * scenarios/plastic_rice.json: a food vlogger's "bouncing rice" video says a
 * market stall sells plastic rice. The lab finds genuine rice that is moldy
 * from flood-damaged storage, unsafe to eat; a family fell ill after eating
 * it. Whether the rival vendor who sent the sample meant to ruin the stall
 * is genuinely disputed.
 */
import rice from '@viral/scenarios/plastic_rice.json';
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

const scenario = loadScenario(rice);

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

describe('scenarios/plastic_rice.json', () => {
  it('has an NPC at each reliability level, FALSE, TRUE, and CONTESTED claims, and at least 2 documents', () => {
    expect(new Set(scenario.npcs.map((npc) => npc.reliability))).toEqual(
      new Set(['LOW', 'MEDIUM', 'HIGH']),
    );
    expect(scenario.claims.map((claim) => [claim.id, claim.truthStatus])).toEqual([
      ['claim_plastic', 'FALSE'],
      ['claim_spoiled', 'TRUE'],
      ['claim_sick', 'TRUE'],
      ['claim_rival', 'CONTESTED'],
    ]);
    expect(scenario.documents.length).toBeGreaterThanOrEqual(2);
  });
});

describe('plastic_rice: every claim state can be reached in play', () => {
  const reached: [ClaimState, string, readonly Action[]][] = [
    ['UNHEARD', 'claim_spoiled', []],
    ['HEARD_SINGLE_SOURCE', 'claim_spoiled', [['ask', 'npc_linda', 0]]],
    [
      'CORROBORATED',
      'claim_spoiled',
      [
        ['ask', 'npc_linda', 0],
        ['ask', 'npc_jenny', 1],
        ['crossReference', 'claim_spoiled'],
      ],
    ],
    [
      'DOCUMENTED',
      'claim_spoiled',
      [
        ['ask', 'npc_villaflor', 0],
        ['document', 'doc_lab'],
      ],
    ],
    [
      'CONTESTED',
      'claim_plastic',
      [
        ['ask', 'npc_jomar', 0],
        ['ask', 'npc_linda', 0],
      ],
    ],
    [
      'CONTESTED',
      'claim_rival',
      [
        ['ask', 'npc_jomar', 1],
        ['ask', 'npc_rudy', 0],
      ],
    ],
  ];

  it.each(reached)('%s (%s)', (state, claimId, actions) => {
    expect(stateOf(play(actions), claimId)).toBe(state);
  });

  it('covers all five states', () => {
    expect(new Set(reached.map(([state]) => state))).toEqual(new Set(CLAIM_STATES));
  });

  it('the seizure receipt alone is not enough to document the spoilage', () => {
    expect(stateOf(play([['document', 'doc_seizure']]), 'claim_spoiled')).toBe(
      'HEARD_SINGLE_SOURCE',
    );
  });
});

describe('plastic_rice playthroughs (scripted rounds, final score)', () => {
  it('the careful reporter: spoilage and illness documented, plastic rumour and rival motive left out', () => {
    const round = play([
      ['ask', 'npc_jomar', 0],
      ['ask', 'npc_jomar', 1],
      ['ask', 'npc_linda', 0],
      ['ask', 'npc_rudy', 0],
      ['ask', 'npc_villaflor', 0],
      ['ask', 'npc_jenny', 0],
      ['document', 'doc_lab'],
      ['document', 'doc_healthcenter'],
      ['side', 'claim_plastic', 'FALSE'],
      ['wait', 120],
    ]);
    expect(round.timeRemaining).toBe(480 - 90 - 120);
    const page: FrontPage = {
      headline: 'Hindi plastik ang bigas: luma at inaamag, nagpasakit sa isang pamilya',
      story: 'Ayon sa DA laboratory, totoong bigas ito pero inaamag at hindi ligtas kainin.',
      claimIds: ['claim_spoiled', 'claim_sick'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page, {
      timeRemaining: round.timeRemaining,
    });
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [
        { claimId: 'claim_spoiled', state: 'DOCUMENTED', points: 40 },
        { claimId: 'claim_sick', state: 'DOCUMENTED', points: 40 },
      ],
      retractions: [],
      accuracyPoints: 80,
      secondary: {
        // 3 of 4 heard claims verified (spoiled, sick documented; plastic side chosen): 25 × 3/4.
        verificationDepth: 19,
        // Both claims rest on a strength-3 document: 15 × 1.
        sourceQuality: 15,
        newsworthiness: 10,
        accuracy: 1,
        // 270 of 480 seconds left: 10 × 270/480.
        speedBonus: 6,
      },
      total: 80 + 19 + 15 + 10 + 6,
    });
  });

  it("the viral repost: prints the vlogger's plastic rice as fact", () => {
    const round = play([['ask', 'npc_jomar', 0]]);
    const page: FrontPage = {
      headline: 'Plastic rice, ibinebenta sa palengke ng San Gabriel!',
      story: 'S.',
      claimIds: ['claim_plastic'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      { code: 'SINGLE_LOW_SOURCE', claimId: 'claim_plastic', npcId: 'npc_jomar' },
    ]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page);
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [{ claimId: 'claim_plastic', state: 'HEARD_SINGLE_SOURCE', points: 10 }],
      retractions: [{ claimId: 'claim_plastic', code: 'FALSE_PUBLISHED_AS_TRUE', points: -25 }],
    });
  });

  it('cornering the vendor and photographing the sick child raise a warning each', () => {
    const round = play([
      ['ask', 'npc_linda', 2],
      ['ask', 'npc_jenny', 2],
    ]);
    const page: FrontPage = {
      headline: 'Hindi plastik ang bigas: luma at inaamag, nagpasakit sa isang pamilya',
      story: 'S.',
      claimIds: ['claim_spoiled', 'claim_sick'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      expect.objectContaining({
        code: 'RISKY_DIALOGUE',
        claimId: 'claim_spoiled',
        npcId: 'npc_linda',
      }),
      expect.objectContaining({
        code: 'RISKY_DIALOGUE',
        claimId: 'claim_sick',
        npcId: 'npc_jenny',
      }),
    ]);
  });

  it("printing the rival's motive one-sided is a wrong-side retraction, even with the complaint log", () => {
    const round = play([
      ['ask', 'npc_jomar', 1],
      ['ask', 'npc_rudy', 0],
      ['document', 'doc_complaints'],
      ['side', 'claim_rival', 'TRUE'],
    ]);
    const page: FrontPage = {
      headline: "'Plastic rice' video, pakana raw ng karibal na tindero",
      story: 'S.',
      claimIds: ['claim_rival'],
    };
    const result = scoreFrontPage(scenario, evidenceOf(round), page);
    expect(result.ok && result.breakdown.retractions).toMatchObject([
      { claimId: 'claim_rival', code: 'WRONG_SIDE', points: -25 },
    ]);
  });
});

describe('plastic_rice unlocks (T-021)', () => {
  const refused = (actions: readonly Action[]) => () => play(actions);

  it('hides one source, two documents, and one question', () => {
    expect(scenario.npcs.filter((n) => n.hidden).map((n) => n.id)).toEqual(['npc_rudy']);
    expect(scenario.documents.filter((d) => d.hidden).map((d) => d.id)).toEqual([
      'doc_lab',
      'doc_healthcenter',
    ]);
    expect(
      scenario.npcs.flatMap((n) => n.dialogue.filter((c) => c.hidden).map(() => n.id)),
    ).toEqual(['npc_villaflor']);
  });

  it('the rival vendor joins only after the vlogger names him', () => {
    expect(refused([['ask', 'npc_rudy', 0]])).toThrow('NOT_REVEALED');
    play([
      ['ask', 'npc_jomar', 1],
      ['ask', 'npc_rudy', 0],
    ]);
  });

  it("the lab report is on the records desk only after the chemist's answer", () => {
    expect(refused([['document', 'doc_lab']])).toThrow('NOT_REVEALED');
  });

  it("the health center logbook is on the records desk only after the shopper's answer, and documents the illness", () => {
    expect(refused([['document', 'doc_healthcenter']])).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_jenny', 0],
      ['document', 'doc_healthcenter'],
    ]);
    expect(stateOf(round, 'claim_sick')).toBe('DOCUMENTED');
  });

  it('the vlogger dismissing a lab test opens a question for the chemist about his tests', () => {
    expect(refused([['ask', 'npc_villaflor', 2]])).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_jomar', 2],
      ['ask', 'npc_villaflor', 2],
    ]);
    expect(stateOf(round, 'claim_plastic')).toBe('CONTESTED');
  });
});

describe('plastic_rice neutral sources (T-022)', () => {
  it("the shopper's uncertainty does not hide the warning on the vlogger's claim", () => {
    const round = play([
      ['ask', 'npc_jomar', 0],
      ['ask', 'npc_jenny', 1],
    ]);
    const page: FrontPage = {
      headline: 'Plastic rice, ibinebenta sa palengke ng San Gabriel!',
      story: 'S.',
      claimIds: ['claim_plastic'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      {
        code: 'SINGLE_LOW_SOURCE',
        claimId: 'claim_plastic',
        npcId: 'npc_jomar',
        mentionedBy: ['npc_jenny'],
      },
    ]);
  });
});
