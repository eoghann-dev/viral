/**
 * scenarios/missing_dorm.json: a Confessions page says a white van kidnapped
 * a college student. She took the night bus home to her hospitalized
 * grandfather in Samar and her phone died; the van photo is a recycled 2019
 * hoax. Whether the police made her mother wait 24 hours is disputed.
 */
import missing from '@viral/scenarios/missing_dorm.json';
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

const scenario = loadScenario(missing);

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

describe('scenarios/missing_dorm.json', () => {
  it('has an NPC at each reliability level, FALSE, TRUE, and CONTESTED claims, and at least 2 documents', () => {
    expect(new Set(scenario.npcs.map((npc) => npc.reliability))).toEqual(
      new Set(['LOW', 'MEDIUM', 'HIGH']),
    );
    expect(scenario.claims.map((claim) => [claim.id, claim.truthStatus])).toEqual([
      ['claim_kidnap', 'FALSE'],
      ['claim_home', 'TRUE'],
      ['claim_hoax', 'TRUE'],
      ['claim_police_wait', 'CONTESTED'],
    ]);
    expect(scenario.documents.length).toBeGreaterThanOrEqual(2);
  });
});

describe('missing_dorm: every claim state can be reached in play', () => {
  const reached: [ClaimState, string, readonly Action[]][] = [
    ['UNHEARD', 'claim_home', []],
    ['HEARD_SINGLE_SOURCE', 'claim_home', [['ask', 'npc_bea', 0]]],
    [
      'CORROBORATED',
      'claim_home',
      [
        ['ask', 'npc_bea', 0],
        ['ask', 'npc_marissa', 1],
        ['crossReference', 'claim_home'],
      ],
    ],
    [
      'DOCUMENTED',
      'claim_home',
      [
        ['ask', 'npc_cruz', 0],
        ['document', 'doc_manifest'],
      ],
    ],
    [
      'CONTESTED',
      'claim_kidnap',
      [
        ['ask', 'npc_dex', 0],
        ['ask', 'npc_bea', 0],
      ],
    ],
    [
      'CONTESTED',
      'claim_police_wait',
      [
        ['ask', 'npc_marissa', 0],
        ['document', 'doc_blotter'],
      ],
    ],
  ];

  it.each(reached)('%s (%s)', (state, claimId, actions) => {
    expect(stateOf(play(actions), claimId)).toBe(state);
  });

  it('covers all five states', () => {
    expect(new Set(reached.map(([state]) => state))).toEqual(new Set(CLAIM_STATES));
  });

  it('the hoax is documented by the reverse image search the page admin points to', () => {
    const round = play([
      ['ask', 'npc_dex', 1],
      ['document', 'doc_factcheck'],
    ]);
    expect(stateOf(round, 'claim_hoax')).toBe('DOCUMENTED');
  });
});

describe('missing_dorm playthroughs (scripted rounds, final score)', () => {
  it('the careful reporter: she is safe and the van is a hoax, both documented; kidnap and 24-hour claims left out', () => {
    const round = play([
      ['ask', 'npc_dex', 0],
      ['ask', 'npc_dex', 1],
      ['ask', 'npc_bea', 0],
      ['ask', 'npc_tony', 0],
      ['ask', 'npc_cruz', 0],
      ['ask', 'npc_marissa', 0],
      ['ask', 'npc_cruz', 1],
      ['document', 'doc_factcheck'],
      ['document', 'doc_manifest'],
      ['side', 'claim_kidnap', 'FALSE'],
      ['wait', 120],
    ]);
    expect(round.timeRemaining).toBe(480 - 90 - 120);
    const page: FrontPage = {
      headline: "Walang dukot: estudyante, ligtas sa Samar; 'puting van', recycled na hoax",
      story: 'Ayon sa pulisya at sa bus manifest, ligtas si Andrea sa Samar.',
      claimIds: ['claim_home', 'claim_hoax'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page, {
      timeRemaining: round.timeRemaining,
    });
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [
        { claimId: 'claim_home', state: 'DOCUMENTED', points: 40 },
        { claimId: 'claim_hoax', state: 'DOCUMENTED', points: 40 },
      ],
      retractions: [],
      accuracyPoints: 80,
      secondary: {
        // 3 of 4 heard claims verified (home, hoax documented; kidnap side chosen): 25 × 3/4.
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

  it("the fear-spreader: prints the Confessions page's kidnapping as fact", () => {
    const round = play([['ask', 'npc_dex', 0]]);
    const page: FrontPage = {
      headline: 'Estudyante ng SGSU, dinukot ng puting van!',
      story: 'S.',
      claimIds: ['claim_kidnap'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      { code: 'SINGLE_LOW_SOURCE', claimId: 'claim_kidnap', npcId: 'npc_dex' },
    ]);
    const result = scoreFrontPage(scenario, evidenceOf(round), page);
    expect(result.ok && result.breakdown).toMatchObject({
      claims: [{ claimId: 'claim_kidnap', state: 'HEARD_SINGLE_SOURCE', points: 10 }],
      retractions: [{ claimId: 'claim_kidnap', code: 'FALSE_PUBLISHED_AS_TRUE', points: -25 }],
    });
  });

  it("prying into her private messages or her family's problems raises a warning for each", () => {
    const round = play([
      ['ask', 'npc_bea', 2],
      ['ask', 'npc_marissa', 2],
    ]);
    const page: FrontPage = {
      headline: 'Nawawalang estudyante, ligtas; umuwi pala sa probinsya',
      story: 'S.',
      claimIds: ['claim_home'],
    };
    expect(ethicsWarnings(scenario, round, page).map((warning) => warning.code)).toEqual([
      'RISKY_DIALOGUE',
      'RISKY_DIALOGUE',
    ]);
  });

  it("printing the mother's 24-hour complaint one-sided is a wrong-side retraction", () => {
    const round = play([
      ['ask', 'npc_marissa', 0],
      ['ask', 'npc_cruz', 1],
      ['side', 'claim_police_wait', 'TRUE'],
    ]);
    const page: FrontPage = {
      headline: 'Pamilya ng nawawalang estudyante, pinaghintay raw ng pulis nang 24 oras',
      story: 'S.',
      claimIds: ['claim_police_wait'],
    };
    const result = scoreFrontPage(scenario, evidenceOf(round), page);
    expect(result.ok && result.breakdown.retractions).toMatchObject([
      { claimId: 'claim_police_wait', code: 'WRONG_SIDE', points: -25 },
    ]);
  });
});

describe('missing_dorm unlocks (T-021)', () => {
  const refused = (actions: readonly Action[]) => () => play(actions);

  it('hides one source, three documents, and one question', () => {
    expect(scenario.npcs.filter((n) => n.hidden).map((n) => n.id)).toEqual(['npc_tony']);
    expect(scenario.documents.filter((d) => d.hidden).map((d) => d.id)).toEqual([
      'doc_cctv',
      'doc_manifest',
      'doc_factcheck',
    ]);
    expect(
      scenario.npcs.flatMap((n) => n.dialogue.filter((c) => c.hidden).map(() => n.id)),
    ).toEqual(['npc_cruz']);
  });

  it('the caretaker joins only after the roommate mentions him, and his CCTV log only after he speaks', () => {
    expect(refused([['ask', 'npc_tony', 0]])).toThrow('NOT_REVEALED');
    expect(
      refused([
        ['ask', 'npc_bea', 0],
        ['document', 'doc_cctv'],
      ]),
    ).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_bea', 0],
      ['ask', 'npc_tony', 0],
      ['document', 'doc_cctv'],
    ]);
    expect(stateOf(round, 'claim_kidnap')).toBe('HEARD_SINGLE_SOURCE');
  });

  it("the bus manifest is on the records desk only after the police officer's answer", () => {
    expect(refused([['document', 'doc_manifest']])).toThrow('NOT_REVEALED');
  });

  it('the page admin admitting the tip came from a dummy account opens a question for the police about the van', () => {
    expect(refused([['ask', 'npc_cruz', 2]])).toThrow('NOT_REVEALED');
    const round = play([
      ['ask', 'npc_dex', 2],
      ['ask', 'npc_cruz', 2],
    ]);
    expect(stateOf(round, 'claim_kidnap')).toBe('CONTESTED');
    expect(stateOf(round, 'claim_hoax')).toBe('HEARD_SINGLE_SOURCE');
  });
});

describe('missing_dorm neutral sources (T-022)', () => {
  it("the mother repeating the van story does not hide the warning on the page admin's claim", () => {
    const round = play([
      ['ask', 'npc_dex', 0],
      ['ask', 'npc_marissa', 0],
    ]);
    const page: FrontPage = {
      headline: 'Estudyante ng SGSU, dinukot ng puting van!',
      story: 'S.',
      claimIds: ['claim_kidnap'],
    };
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      {
        code: 'SINGLE_LOW_SOURCE',
        claimId: 'claim_kidnap',
        npcId: 'npc_dex',
        mentionedBy: ['npc_marissa'],
      },
    ]);
  });
});
