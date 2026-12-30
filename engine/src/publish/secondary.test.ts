import { describe, expect, it } from 'vitest';
import { loadScenario } from '../scenario/loader';
import type { Reliability, Scenario } from '../scenario/types';
import type { PlayerEvidence } from '../verification/claimState';
import { scoreFrontPage, type FrontPage } from './scorer';
import { clampScore, SECONDARY_SCORING } from './secondary';

const ids = ['c1', 'c2', 'c3', 'c4', 'c5'];

/** Five claims (c5 FALSE), each told by every NPC; one strength-3 document supports c1–c4. */
function fixture(accuracyThreshold?: number): Scenario {
  const npcs: Record<string, Reliability> = { npc_low: 'LOW', npc_med: 'MEDIUM', npc_high: 'HIGH' };
  return loadScenario({
    id: 'secondary',
    title: 'Secondary fixture',
    brief: 'B.',
    tip: 'T.',
    deadlineSeconds: 200,
    interviewBudget: 6,
    ...(accuracyThreshold === undefined ? {} : { accuracyThreshold }),
    npcs: Object.entries(npcs).map(([id, reliability]) => ({
      id,
      name: id,
      reliability,
      interviewSlots: 1,
      dialogue: [{ angle: 'Ask', reply: '…', trustDelta: 0, unlocks: ids, risk: 'low' }],
    })),
    documents: [
      {
        id: 'doc_all',
        title: 'All',
        text: 'A.',
        strength: 3,
        stanceMap: { c1: 'support', c2: 'support', c3: 'support', c4: 'support' },
      },
    ],
    claims: ids.map((id) => ({
      id,
      text: `${id}.`,
      truthStatus: id === 'c5' ? 'FALSE' : 'TRUE',
      evidence: [],
      verificationRequired: true,
    })),
    publishOptions: [
      { headline: 'Two things', claimIds: ['c1', 'c2'] },
      { headline: 'Nothing listed', claimIds: [] },
    ],
  });
}

function heardFrom(sources: string[], claims = ids): PlayerEvidence['heardFrom'] {
  return Object.fromEntries(claims.map((id) => [id, sources]));
}

function evidence(overrides: Partial<PlayerEvidence>): PlayerEvidence {
  return { heardFrom: {}, documents: [], crossReferenced: {}, chosenSides: {}, ...overrides };
}

function secondaryOf(
  scenario: Scenario,
  gathered: PlayerEvidence,
  claimIds: string[],
  options: { headline?: string; timeRemaining?: number } = {},
) {
  const page: FrontPage = { headline: options.headline ?? 'Two things', story: 'S.', claimIds };
  const result = scoreFrontPage(scenario, gathered, page, {
    timeRemaining: options.timeRemaining ?? 0,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.breakdown.secondary;
}

const scenario = fixture();

/** One TRUE claim c1 that npc_low contradicts and the other NPCs support. */
function contestedFixture(): Scenario {
  return loadScenario({
    ...JSON.parse(JSON.stringify(scenario)),
    claims: [
      {
        id: 'c1',
        text: 'c1.',
        truthStatus: 'TRUE',
        evidence: [{ sourceId: 'npc_low', stance: 'contradict', strength: 1 }],
        verificationRequired: true,
      },
    ],
    documents: [],
    publishOptions: [{ headline: 'One', claimIds: ['c1'] }],
    npcs: scenario.npcs.map((npc) => ({
      ...npc,
      dialogue: npc.dialogue.map((choice) => ({ ...choice, unlocks: ['c1'] })),
    })),
  });
}

describe('clampScore', () => {
  it('rounds and clamps to 0…max', () => {
    expect(clampScore(-3, 10)).toBe(0);
    expect(clampScore(12.4, 10)).toBe(10);
    expect(clampScore(6.5, 10)).toBe(7);
    expect(clampScore(Number.NaN, 10)).toBe(0);
  });
});

describe('Secondary: verification depth (0–25)', () => {
  it('is 25 when every heard claim is verified', () => {
    const gathered = evidence({
      heardFrom: heardFrom(['npc_med'], ['c1', 'c2']),
      documents: ['doc_all'],
    });
    expect(secondaryOf(scenario, gathered, ['c1', 'c2']).verificationDepth).toBe(25);
  });

  it('is 0 when no heard claim is verified', () => {
    const gathered = evidence({ heardFrom: heardFrom(['npc_med']) });
    expect(secondaryOf(scenario, gathered, ['c1']).verificationDepth).toBe(0);
  });

  it('counts heard claims that were not published', () => {
    // 4 of 5 heard claims documented (c5 is not): 25 × 4/5 = 20.
    const gathered = evidence({ heardFrom: heardFrom(['npc_med']), documents: ['doc_all'] });
    expect(secondaryOf(scenario, gathered, ['c1']).verificationDepth).toBe(20);
  });

  it('counts a contested claim once a side is chosen', () => {
    const conflict = contestedFixture();
    const heard = { c1: ['npc_low', 'npc_med'] };
    const page = { headline: 'One' };
    expect(
      secondaryOf(conflict, evidence({ heardFrom: heard }), ['c1'], page).verificationDepth,
    ).toBe(0);
    expect(
      secondaryOf(
        conflict,
        evidence({ heardFrom: heard, chosenSides: { c1: 'TRUE' } }),
        ['c1'],
        page,
      ).verificationDepth,
    ).toBe(25);
  });
});

describe('Secondary: source quality (0–15)', () => {
  it('is 15 when every published claim has a HIGH source or a strength-3 document', () => {
    expect(
      secondaryOf(scenario, evidence({ heardFrom: heardFrom(['npc_high']) }), ['c1', 'c5'])
        .sourceQuality,
    ).toBe(15);
    const documented = evidence({ heardFrom: heardFrom(['npc_low']), documents: ['doc_all'] });
    expect(secondaryOf(scenario, documented, ['c1', 'c2']).sourceQuality).toBe(15);
  });

  it('is 5 with only LOW sources (15 × 1/3) and 10 with only MEDIUM (15 × 2/3)', () => {
    expect(
      secondaryOf(scenario, evidence({ heardFrom: heardFrom(['npc_low']) }), ['c1']).sourceQuality,
    ).toBe(5);
    expect(
      secondaryOf(scenario, evidence({ heardFrom: heardFrom(['npc_med']) }), ['c1']).sourceQuality,
    ).toBe(10);
  });

  it('averages the best source of each published claim', () => {
    // c1 documented (1), c5 LOW only (1/3): 15 × (4/3) / 2 = 10.
    const gathered = evidence({ heardFrom: heardFrom(['npc_low']), documents: ['doc_all'] });
    expect(secondaryOf(scenario, gathered, ['c1', 'c5']).sourceQuality).toBe(10);
  });
});

describe('Secondary: newsworthiness (0–10)', () => {
  const gathered = evidence({ heardFrom: heardFrom(['npc_med']) });

  it('is 10 when the page publishes every claim its headline needs', () => {
    expect(secondaryOf(scenario, gathered, ['c1', 'c2']).newsworthiness).toBe(10);
  });

  it('is 5 when it publishes half of them', () => {
    expect(secondaryOf(scenario, gathered, ['c1', 'c3']).newsworthiness).toBe(5);
  });

  it('is 0 when it publishes none of them', () => {
    expect(secondaryOf(scenario, gathered, ['c3']).newsworthiness).toBe(0);
  });

  it('is 10 for a headline that lists no claims', () => {
    expect(
      secondaryOf(scenario, gathered, ['c3'], { headline: 'Nothing listed' }).newsworthiness,
    ).toBe(10);
  });
});

describe('Secondary: speed bonus (0–10) and the accuracy gate', () => {
  const accurate = evidence({ heardFrom: heardFrom(['npc_med']) });

  it('is 10 × the share of the deadline left when accuracy exceeds the threshold', () => {
    expect(secondaryOf(scenario, accurate, ['c1'], { timeRemaining: 200 }).speedBonus).toBe(10);
    expect(secondaryOf(scenario, accurate, ['c1'], { timeRemaining: 100 }).speedBonus).toBe(5);
    expect(secondaryOf(scenario, accurate, ['c1'], { timeRemaining: 0 }).speedBonus).toBe(0);
  });

  it('is clamped to 10 even if more time than the deadline is passed in', () => {
    expect(secondaryOf(scenario, accurate, ['c1'], { timeRemaining: 999 }).speedBonus).toBe(10);
  });

  // c1–c4 TRUE published as true, c5 FALSE published as true (retracted): accuracy 4/5 = 0.8.
  const page = ['c1', 'c2', 'c3', 'c4', 'c5'];

  it('accuracy just over the threshold earns the bonus (0.8 > 0.79)', () => {
    const secondary = secondaryOf(fixture(0.79), accurate, page, { timeRemaining: 200 });
    expect(secondary).toMatchObject({ accuracy: 0.8, speedBonusEligible: true, speedBonus: 10 });
  });

  it('accuracy equal to the threshold earns nothing (0.8 does not exceed 0.8)', () => {
    const secondary = secondaryOf(fixture(0.8), accurate, page, { timeRemaining: 200 });
    expect(secondary).toMatchObject({ accuracy: 0.8, speedBonusEligible: false, speedBonus: 0 });
  });

  it('accuracy just under the threshold earns nothing (0.8 < 0.81)', () => {
    const secondary = secondaryOf(fixture(0.81), accurate, page, { timeRemaining: 200 });
    expect(secondary).toMatchObject({ speedBonusEligible: false, speedBonus: 0 });
  });

  it(`uses the default threshold (${SECONDARY_SCORING.speedBonus.defaultAccuracyThreshold}) when the scenario sets none`, () => {
    expect(secondaryOf(scenario, accurate, page, { timeRemaining: 200 }).accuracyThreshold).toBe(
      0.8,
    );
  });

  it('counts both sides of a claim whose ground truth is TRUE as not accurate', () => {
    const conflict = contestedFixture();
    const result = scoreFrontPage(
      conflict,
      evidence({ heardFrom: { c1: ['npc_low', 'npc_med'] } }),
      { headline: 'One', story: 'S.', claimIds: ['c1'], bothSides: ['c1'] },
      { timeRemaining: 200 },
    );
    expect(result.ok && result.breakdown.secondary).toMatchObject({ accuracy: 0, speedBonus: 0 });
  });
});

describe('Secondary: total', () => {
  it('adds the four secondary scores to the accuracy points', () => {
    const gathered = evidence({
      heardFrom: heardFrom(['npc_med'], ['c1', 'c2']),
      documents: ['doc_all'],
    });
    const result = scoreFrontPage(
      scenario,
      gathered,
      { headline: 'Two things', story: 'S.', claimIds: ['c1', 'c2'] },
      { timeRemaining: 100 },
    );
    expect(result.ok && result.breakdown).toMatchObject({
      accuracyPoints: 80,
      secondary: { verificationDepth: 25, sourceQuality: 15, newsworthiness: 10, speedBonus: 5 },
      total: 80 + 25 + 15 + 10 + 5,
    });
  });
});
