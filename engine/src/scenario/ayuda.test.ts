/**
 * scenarios/ayuda_bagong_pagasa.json: a Facebook page blames the barangay
 * captain for selling typhoon relief goods. The goods really were sold, but
 * by a tanod acting alone; the captain reported the missing boxes himself.
 * Whether evacuees went without food packs is genuinely disputed.
 */
import ayuda from '@viral/scenarios/ayuda_bagong_pagasa.json';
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

const scenario = loadScenario(ayuda);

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

/** The trail from the page admin to the tanod: each source reveals the next. */
const TRAIL: readonly Action[] = [
  ['ask', 'npc_bong', 2],
  ['ask', 'npc_carmen', 0],
];

describe('scenarios/ayuda_bagong_pagasa.json', () => {
  it('has an NPC at each reliability level, TRUE, FALSE, and CONTESTED claims, and at least 2 documents', () => {
    expect(new Set(scenario.npcs.map((npc) => npc.reliability))).toEqual(
      new Set(['LOW', 'MEDIUM', 'HIGH']),
    );
    expect(scenario.claims.map((claim) => [claim.id, claim.truthStatus])).toEqual([
      ['claim_sold', 'TRUE'],
      ['claim_captain', 'FALSE'],
      ['claim_tanod', 'TRUE'],
      ['claim_shortage', 'CONTESTED'],
    ]);
    expect(scenario.documents.length).toBeGreaterThanOrEqual(2);
  });
});

describe('ayuda_bagong_pagasa: every claim state can be reached in play', () => {
  const reached: [ClaimState, string, readonly Action[]][] = [
    ['UNHEARD', 'claim_tanod', []],
    ['HEARD_SINGLE_SOURCE', 'claim_tanod', [['ask', 'npc_pascual', 2]]],
    [
      'CORROBORATED',
      'claim_tanod',
      [...TRAIL, ['ask', 'npc_pascual', 2], ['crossReference', 'claim_tanod']],
    ],
    ['DOCUMENTED', 'claim_tanod', [['document', 'doc_blotter']]],
    [
      'CONTESTED',
      'claim_captain',
      [
        ['ask', 'npc_bong', 0],
        ['ask', 'npc_pascual', 0],
      ],
    ],
    [
      'CONTESTED',
      'claim_shortage',
      [
        ['ask', 'npc_rosing', 0],
        ['document', 'doc_inventory'],
      ],
    ],
  ];

  it.each(reached)('%s (%s)', (state, claimId, actions) => {
    expect(stateOf(play(actions), claimId)).toBe(state);
  });

  it('covers all five states', () => {
    expect(new Set(reached.map(([state]) => state))).toEqual(new Set(CLAIM_STATES));
  });

  it("the tanod's confession and the store owner's account corroborate the sale", () => {
    const round = play([...TRAIL, ['ask', 'npc_salazar', 0], ['crossReference', 'claim_sold']]);
    expect(stateOf(round, 'claim_sold')).toBe('CORROBORATED');
  });
});

describe('ayuda_bagong_pagasa playthroughs (scripted rounds, final score)', () => {
  it('the careful reporter: sale and tanod documented, shortage both sides, the captain cleared', () => {
    const round = play([
      ['ask', 'npc_bong', 0],
      ...TRAIL,
      ['ask', 'npc_pascual', 0],
      ['ask', 'npc_pascual', 1],
      ['ask', 'npc_rosing', 0],
      ['ask', 'npc_manalo', 0],
      ['document', 'doc_blotter'],
      ['side', 'claim_captain', 'FALSE'],
      ['wait', 135],
    ]);
    expect(round.timeRemaining).toBe(540 - 45 - 135);
    const page: FrontPage = {
      headline: 'Ayuda, ibinenta ng tanod; evacuees, nagrereklamong walang natanggap',
      story: 'Ayon sa police blotter, isang tanod ang nagbenta ng 40 kahon ng relief packs.',
      claimIds: ['claim_sold', 'claim_tanod', 'claim_shortage'],
      bothSides: ['claim_shortage'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page, {
      timeRemaining: round.timeRemaining,
    });
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [
        { claimId: 'claim_sold', state: 'DOCUMENTED', points: 40 },
        { claimId: 'claim_tanod', state: 'DOCUMENTED', points: 40 },
        { claimId: 'claim_shortage', state: 'CONTESTED', bothSides: true, points: 5 },
      ],
      retractions: [],
      accuracyPoints: 85,
      secondary: {
        // 3 of 4 heard claims verified (sale, tanod documented; captain side chosen): 25 × 3/4.
        verificationDepth: 19,
        // Best sources: the strength-3 blotter (1) twice and a MEDIUM source (2/3): 15 × 8/9.
        sourceQuality: 13,
        newsworthiness: 10,
        accuracy: 1,
        // 360 of 540 seconds left: 10 × 360/540.
        speedBonus: 7,
      },
      total: 85 + 19 + 13 + 10 + 7,
    });
  });

  it("the scapegoat front page: blames the captain on the page admin's word alone", () => {
    const round = play([['ask', 'npc_bong', 0]]);
    const page: FrontPage = {
      headline: 'Kapitan, ibinenta ang ayuda ng mga nasalanta!',
      story: 'S.',
      claimIds: ['claim_captain'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      { code: 'SINGLE_LOW_SOURCE', claimId: 'claim_captain', npcId: 'npc_bong' },
    ]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page);
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [{ claimId: 'claim_captain', state: 'HEARD_SINGLE_SOURCE', points: 10 }],
      retractions: [{ claimId: 'claim_captain', code: 'FALSE_PUBLISHED_AS_TRUE', points: -25 }],
    });
  });

  it('threatening the store owner, and leaning on her alone, raises ethics warnings', () => {
    const round = play([
      ['ask', 'npc_bong', 2],
      ['ask', 'npc_carmen', 2],
    ]);
    const page: FrontPage = {
      headline: 'Tanod, nagbenta ng 40 kahon ng ayuda',
      story: 'S.',
      claimIds: ['claim_tanod'],
    };
    expect(ethicsWarnings(scenario, round, page).map((warning) => warning.code)).toEqual([
      'RISKY_DIALOGUE',
      'SINGLE_ANONYMOUS_SOURCE',
    ]);
  });

  it('printing the shortage one-sided is a wrong-side retraction', () => {
    const round = play([
      ['ask', 'npc_rosing', 0],
      ['ask', 'npc_pascual', 1],
      ['side', 'claim_shortage', 'TRUE'],
    ]);
    const page: FrontPage = {
      headline: 'Evacuees sa Bagong Pag-asa, walang natanggap na food pack',
      story: 'S.',
      claimIds: ['claim_shortage'],
    };
    const result = scoreFrontPage(scenario, evidenceOf(round), page);
    expect(result.ok && result.breakdown.retractions).toMatchObject([
      { claimId: 'claim_shortage', code: 'WRONG_SIDE', points: -25 },
    ]);
  });
});

describe('ayuda_bagong_pagasa unlocks (T-021)', () => {
  const refused = (actions: readonly Action[]) => () => play(actions);

  it('hides two sources, three documents, and one question', () => {
    expect(scenario.npcs.filter((n) => n.hidden).map((n) => n.id)).toEqual([
      'npc_carmen',
      'npc_salazar',
    ]);
    expect(scenario.documents.filter((d) => d.hidden).map((d) => d.id)).toEqual([
      'doc_receipt',
      'doc_cctv',
      'doc_hotline',
    ]);
    expect(
      scenario.npcs.flatMap((n) => n.dialogue.filter((c) => c.hidden).map(() => n.id)),
    ).toEqual(['npc_manalo']);
  });

  it('the store owner joins only once the page admin names the store, and the tanod only once she names him', () => {
    expect(refused([['ask', 'npc_carmen', 0]])).toThrow('NOT_REVEALED');
    expect(
      refused([
        ['ask', 'npc_bong', 2],
        ['ask', 'npc_salazar', 0],
      ]),
    ).toThrow('NOT_REVEALED');
    const round = play([...TRAIL, ['ask', 'npc_salazar', 0], ['document', 'doc_receipt']]);
    expect(stateOf(round, 'claim_tanod')).toBe('HEARD_SINGLE_SOURCE');
  });

  it("the CCTV log is on the records desk only after the captain's answer, and clears him", () => {
    expect(refused([['document', 'doc_cctv']])).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_bong', 0],
      ['ask', 'npc_pascual', 0],
      ['document', 'doc_cctv'],
    ]);
    expect(stateOf(round, 'claim_tanod')).toBe('DOCUMENTED');
    expect(stateOf(round, 'claim_captain')).toBe('CONTESTED');
  });

  it("the hotline log is on the records desk only after the social worker's answer", () => {
    expect(refused([['document', 'doc_hotline']])).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_manalo', 1],
      ['document', 'doc_hotline'],
    ]);
    expect(stateOf(round, 'claim_shortage')).toBe('HEARD_SINGLE_SOURCE');
  });

  it('the page admin admitting he never asked the captain opens a question for the social worker', () => {
    expect(refused([['ask', 'npc_manalo', 2]])).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_bong', 1],
      ['ask', 'npc_manalo', 2],
    ]);
    expect(stateOf(round, 'claim_captain')).toBe('CONTESTED');
  });
});

describe('ayuda_bagong_pagasa neutral sources (T-022)', () => {
  it("the evacuee repeating the rumour does not hide the warning on the page admin's claim", () => {
    const round = play([
      ['ask', 'npc_bong', 0],
      ['ask', 'npc_rosing', 1],
    ]);
    const page: FrontPage = {
      headline: 'Kapitan, ibinenta ang ayuda ng mga nasalanta!',
      story: 'S.',
      claimIds: ['claim_captain'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      {
        code: 'SINGLE_LOW_SOURCE',
        claimId: 'claim_captain',
        npcId: 'npc_bong',
        mentionedBy: ['npc_rosing'],
      },
    ]);
  });
});
