/**
 * scenarios/ghost_malinis.json: a road project an opposition councilor calls a
 * "ghost project" exists, but only 30% is built while 90% is paid; the
 * contractor is the mayor's brother-in-law; whether the bidding was rigged is
 * genuinely disputed (COA has made no finding).
 */
import ghost from '@viral/scenarios/ghost_malinis.json';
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

const scenario = loadScenario(ghost);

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

describe('scenarios/ghost_malinis.json', () => {
  it('has an NPC at each reliability level, FALSE, TRUE, and CONTESTED claims, and at least 2 documents', () => {
    expect(new Set(scenario.npcs.map((npc) => npc.reliability))).toEqual(
      new Set(['LOW', 'MEDIUM', 'HIGH']),
    );
    expect(scenario.claims.map((claim) => [claim.id, claim.truthStatus])).toEqual([
      ['claim_ghost', 'FALSE'],
      ['claim_overpaid', 'TRUE'],
      ['claim_kinship', 'TRUE'],
      ['claim_rigged', 'CONTESTED'],
    ]);
    expect(scenario.documents.length).toBeGreaterThanOrEqual(2);
  });
});

describe('ghost_malinis: every claim state can be reached in play', () => {
  const reached: [ClaimState, string, readonly Action[]][] = [
    ['UNHEARD', 'claim_overpaid', []],
    ['HEARD_SINGLE_SOURCE', 'claim_overpaid', [['ask', 'npc_engineer', 0]]],
    [
      'CORROBORATED',
      'claim_overpaid',
      [
        ['ask', 'npc_isko', 0],
        ['ask', 'npc_engineer', 0],
        ['crossReference', 'claim_overpaid'],
      ],
    ],
    [
      'DOCUMENTED',
      'claim_overpaid',
      [
        ['ask', 'npc_robles', 0],
        ['document', 'doc_aom'],
      ],
    ],
    [
      'CONTESTED',
      'claim_ghost',
      [
        ['ask', 'npc_manalastas', 0],
        ['document', 'doc_inspection'],
      ],
    ],
    [
      'CONTESTED',
      'claim_rigged',
      [
        ['ask', 'npc_manalastas', 1],
        ['ask', 'npc_bernardo', 1],
      ],
    ],
  ];

  it.each(reached)('%s (%s)', (state, claimId, actions) => {
    expect(stateOf(play(actions), claimId)).toBe(state);
  });

  it('covers all five states', () => {
    expect(new Set(reached.map(([state]) => state))).toEqual(new Set(CLAIM_STATES));
  });

  it('the ghost claim cannot be corroborated: the councilor is its only backer', () => {
    const asked: Action[] = [
      ['ask', 'npc_manalastas', 0],
      ['ask', 'npc_manalastas', 2],
    ];
    expect(stateOf(play(asked), 'claim_ghost')).toBe('HEARD_SINGLE_SOURCE');
    expect(() => play([...asked, ['crossReference', 'claim_ghost']])).toThrow('NOT_ENOUGH_SOURCES');
  });

  it("the kinship claim is corroborated by the councilor and the contractor's own admission", () => {
    const round = play([
      ['ask', 'npc_manalastas', 1],
      ['ask', 'npc_bernardo', 1],
      ['crossReference', 'claim_kinship'],
    ]);
    expect(stateOf(round, 'claim_kinship')).toBe('CORROBORATED');
  });
});

describe('ghost_malinis playthroughs (scripted rounds, final score)', () => {
  it('the verifying reporter: overpayment documented, kinship corroborated, bidding both sides, ghost rumour left out', () => {
    const round = play([
      ['ask', 'npc_isko', 0],
      ['ask', 'npc_engineer', 0],
      ['ask', 'npc_robles', 0],
      ['ask', 'npc_manalastas', 0],
      ['ask', 'npc_manalastas', 1],
      ['ask', 'npc_bernardo', 1],
      ['document', 'doc_aom'],
      ['crossReference', 'claim_kinship'],
      ['side', 'claim_ghost', 'FALSE'],
      ['wait', 135],
    ]);
    expect(round.timeRemaining).toBe(480 - 45 - 135);
    const page: FrontPage = {
      headline:
        'Hindi ghost, pero bitin: kalsada ng bayaw ni Mayor, 30% tapos, 90% bayad; bidding, sinisilip ng COA',
      story: 'Ayon sa COA, 30% pa lang ang tapos sa kalsada pero 90% na ang naibayad.',
      claimIds: ['claim_overpaid', 'claim_kinship', 'claim_rigged'],
      bothSides: ['claim_rigged'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page, {
      timeRemaining: round.timeRemaining,
    });
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [
        { claimId: 'claim_overpaid', state: 'DOCUMENTED', points: 40 },
        { claimId: 'claim_kinship', state: 'CORROBORATED', points: 30 },
        { claimId: 'claim_rigged', state: 'CONTESTED', bothSides: true, points: 5 },
      ],
      retractions: [],
      accuracyPoints: 75,
      secondary: {
        // 3 of 4 heard claims verified (overpaid, kinship, ghost side chosen): 25 × 3/4.
        verificationDepth: 19,
        // Best sources: the strength-3 AOM (1), the MEDIUM contractor (2/3) twice: 15 × 7/9.
        sourceQuality: 12,
        newsworthiness: 10,
        accuracy: 1,
        // 300 of 480 seconds left: 10 × 300/480.
        speedBonus: 6,
      },
      total: 75 + 19 + 12 + 10 + 6,
    });
  });

  it("the rumour-monger: prints the councilor's ghost-project post as fact", () => {
    const round = play([['ask', 'npc_manalastas', 0]]);
    const page: FrontPage = {
      headline: '₱4.8M na kalsada sa Malinis, ghost project!',
      story: 'Ghost project daw ang kalsada.',
      claimIds: ['claim_ghost'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      { code: 'SINGLE_LOW_SOURCE', claimId: 'claim_ghost', npcId: 'npc_manalastas' },
    ]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page, {
      timeRemaining: round.timeRemaining,
    });
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [{ claimId: 'claim_ghost', state: 'HEARD_SINGLE_SOURCE', points: 10 }],
      retractions: [{ claimId: 'claim_ghost', code: 'FALSE_PUBLISHED_AS_TRUE', points: -25 }],
    });
  });

  it('printing "rigged" as fact before COA rules is a wrong-side retraction', () => {
    const round = play([
      ['ask', 'npc_manalastas', 1],
      ['ask', 'npc_bernardo', 1],
      ['side', 'claim_rigged', 'TRUE'],
    ]);
    const page: FrontPage = {
      headline: 'Bidding ng kalsada sa Malinis, niluto raw para sa bayaw ni Mayor',
      story: 'S.',
      claimIds: ['claim_rigged'],
    };
    const result = scoreFrontPage(scenario, evidenceOf(round), page);
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [{ claimId: 'claim_rigged', state: 'CONTESTED', points: 0 }],
      retractions: [{ claimId: 'claim_rigged', code: 'WRONG_SIDE', points: -25 }],
    });
  });

  it('pushing the anonymous engineer to be named, and leaning on him alone, raises ethics warnings', () => {
    const round = play([['ask', 'npc_engineer', 2]]);
    const page: FrontPage = {
      headline: 'Bitin na kalsada: 30% pa lang ang tapos, 90% na ang bayad',
      story: 'S.',
      claimIds: ['claim_overpaid'],
    };
    expect(ethicsWarnings(scenario, round, page).map((warning) => warning.code)).toEqual([
      'RISKY_DIALOGUE',
      'SINGLE_ANONYMOUS_SOURCE',
    ]);
  });
});

describe('ghost_malinis unlocks (T-021)', () => {
  const refused = (actions: readonly Action[]) => () => play(actions);

  it('hides three documents and one question, and no sources', () => {
    expect(scenario.npcs.filter((n) => n.hidden)).toEqual([]);
    expect(scenario.documents.filter((d) => d.hidden).map((d) => d.id)).toEqual([
      'doc_voucher',
      'doc_aom',
      'doc_registration',
    ]);
    expect(
      scenario.npcs.flatMap((n) => n.dialogue.filter((c) => c.hidden).map(() => n.id)),
    ).toEqual(['npc_robles']);
  });

  it("the voucher is on the records desk only after the engineer's tip", () => {
    expect(refused([['document', 'doc_voucher']])).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_engineer', 0],
      ['document', 'doc_voucher'],
    ]);
    expect(stateOf(round, 'claim_overpaid')).toBe('HEARD_SINGLE_SOURCE');
  });

  it("the DTI registration is on the records desk only after the councilor's answer", () => {
    expect(refused([['document', 'doc_registration']])).toThrow('NOT_REVEALED');
    play([
      ['ask', 'npc_manalastas', 1],
      ['document', 'doc_registration'],
    ]);
  });

  it('the councilor admitting he never visited opens a question for the auditor about the photo', () => {
    expect(refused([['ask', 'npc_robles', 2]])).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_manalastas', 2],
      ['ask', 'npc_robles', 2],
    ]);
    expect(stateOf(round, 'claim_ghost')).toBe('CONTESTED');
  });
});

describe('ghost_malinis neutral sources (T-022)', () => {
  it("the contractor's account of the delay makes the overpayment heard, but not backed", () => {
    const round = play([['ask', 'npc_bernardo', 0]]);
    expect(stateOf(round, 'claim_overpaid')).toBe('HEARD_SINGLE_SOURCE');
    const page: FrontPage = {
      headline: 'Bitin na kalsada: 30% pa lang ang tapos, 90% na ang bayad',
      story: 'S.',
      claimIds: ['claim_overpaid'],
    };
    const result = scoreFrontPage(scenario, evidenceOf(round), page);
    expect(result.ok && result.breakdown.retractions).toEqual([]);
  });
});
