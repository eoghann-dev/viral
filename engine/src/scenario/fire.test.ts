/**
 * scenarios/fire_talahiban.json (T-013): a second scenario, authored in the
 * scenario editor. A grass fire blamed on a dwende was started by children
 * playing with lighters; whether the barangay neglected the grassland is
 * genuinely disputed.
 */
import fire from '@viral/scenarios/fire_talahiban.json';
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

const scenario = loadScenario(fire);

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

describe('scenarios/fire_talahiban.json', () => {
  it('has an NPC at each reliability level, a TRUE, a FALSE, and a CONTESTED claim, and at least 2 documents', () => {
    expect(new Set(scenario.npcs.map((npc) => npc.reliability))).toEqual(
      new Set(['LOW', 'MEDIUM', 'HIGH']),
    );
    expect(scenario.claims.map((claim) => [claim.id, claim.truthStatus])).toEqual([
      ['claim_dwende', 'FALSE'],
      ['claim_children', 'TRUE'],
      ['claim_neglect', 'CONTESTED'],
    ]);
    expect(scenario.documents.length).toBeGreaterThanOrEqual(2);
  });
});

describe('fire_talahiban: every claim state can be reached in play', () => {
  const reached: [ClaimState, string, readonly Action[]][] = [
    ['UNHEARD', 'claim_children', []],
    ['HEARD_SINGLE_SOURCE', 'claim_children', [['ask', 'npc_berto', 0]]],
    [
      'CORROBORATED',
      'claim_children',
      [
        ['ask', 'npc_berto', 0],
        ['ask', 'npc_jasmine', 0],
        ['crossReference', 'claim_children'],
      ],
    ],
    ['DOCUMENTED', 'claim_children', [['document', 'doc_spot_report']]],
    [
      'CONTESTED',
      'claim_dwende',
      [
        ['ask', 'npc_oscar', 0],
        ['document', 'doc_spot_report'],
      ],
    ],
    [
      'CONTESTED',
      'claim_neglect',
      [
        ['ask', 'npc_berto', 2],
        ['ask', 'npc_kapitana', 0],
      ],
    ],
  ];

  it.each(reached)('%s (%s)', (state, claimId, actions) => {
    expect(stateOf(play(actions), claimId)).toBe(state);
  });

  it('covers all five states', () => {
    expect(new Set(reached.map(([state]) => state))).toEqual(new Set(CLAIM_STATES));
  });

  it('the dwende claim cannot be corroborated: the paranormal expert is LOW and the captain stays neutral', () => {
    const round = play([
      ['ask', 'npc_oscar', 0],
      ['ask', 'npc_kapitana', 2],
      ['crossReference', 'claim_dwende'],
    ]);
    expect(stateOf(round, 'claim_dwende')).toBe('HEARD_SINGLE_SOURCE');
  });
});

describe('fire_talahiban playthroughs (scripted rounds, final score)', () => {
  it('the verifying reporter: children documented, neglect both sides, the dwende rumour left out', () => {
    const round = play([
      ['ask', 'npc_berto', 0],
      ['ask', 'npc_jasmine', 0],
      ['ask', 'npc_berto', 2],
      ['ask', 'npc_kapitana', 0],
      ['ask', 'npc_oscar', 0],
      ['document', 'doc_spot_report'],
      ['crossReference', 'claim_children'],
      ['side', 'claim_dwende', 'FALSE'],
      ['wait', 135],
    ]);
    expect(round.timeRemaining).toBe(420 - 45 - 135);
    const page: FrontPage = {
      headline: 'Tuyong damo at lighter, hindi engkanto: ang totoo sa sunog sa Purok 4',
      story:
        'Ayon sa fire investigator, mga batang naglalaro ng lighter ang nakapagsimula ng sunog.',
      claimIds: ['claim_children', 'claim_neglect'],
      bothSides: ['claim_neglect'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page, {
      timeRemaining: round.timeRemaining,
    });
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [
        { claimId: 'claim_children', state: 'DOCUMENTED', points: 40 },
        { claimId: 'claim_neglect', state: 'CONTESTED', bothSides: true, points: 5 },
      ],
      retractions: [],
      accuracyPoints: 45,
      secondary: {
        // 2 of 3 heard claims verified (children documented, dwende side chosen): 25 × 2/3.
        verificationDepth: 17,
        // Best source: the strength-3 report (1) and a MEDIUM source (2/3): 15 × 5/6.
        sourceQuality: 12,
        newsworthiness: 10,
        accuracy: 1,
        // 240 of 420 seconds left: 10 × 240/420.
        speedBonus: 6,
      },
      total: 45 + 17 + 12 + 10 + 6,
    });
  });

  it('the rumour-monger: prints the dwende story from the paranormal expert alone', () => {
    const round = play([
      ['ask', 'npc_oscar', 0],
      ['ask', 'npc_oscar', 1],
    ]);
    const page: FrontPage = {
      headline: 'Dwende, itinuturong salarin sa sunog sa talahiban',
      story: 'Isang dwende raw ang nagsunog sa talahiban.',
      claimIds: ['claim_dwende'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      { code: 'SINGLE_LOW_SOURCE', claimId: 'claim_dwende', npcId: 'npc_oscar' },
    ]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page, {
      timeRemaining: round.timeRemaining,
    });
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [{ claimId: 'claim_dwende', state: 'HEARD_SINGLE_SOURCE', points: 10 }],
      retractions: [{ claimId: 'claim_dwende', code: 'FALSE_PUBLISHED_AS_TRUE', points: -25 }],
      secondary: { verificationDepth: 0, sourceQuality: 5, newsworthiness: 10, speedBonus: 0 },
      total: 10 - 25 + 0 + 5 + 10 + 0,
    });
  });

  it('pressing the store owner to name the children, and leaning on him alone, raises ethics warnings', () => {
    const round = play([['ask', 'npc_berto', 1]]);
    const page: FrontPage = {
      headline: 'Hindi dwende: mga batang naglalaro ng apoy, sanhi ng sunog sa Purok 4',
      story: 'S.',
      claimIds: ['claim_children'],
    };
    expect(ethicsWarnings(scenario, round, page).map((warning) => warning.code)).toEqual([
      'RISKY_DIALOGUE',
      'SINGLE_ANONYMOUS_SOURCE',
    ]);
  });
});
