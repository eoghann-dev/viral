import { describe, expect, it } from 'vitest';
import { loadScenario } from '../scenario/loader';
import type { Reliability, TruthStatus } from '../scenario/types';
import type { PlayerEvidence, Side } from '../verification/claimState';
import { RETRACTION_PENALTY, retractionCodes, retractionFor } from './retractions';
import { scoreFrontPage, type FrontPage } from './scorer';

const truths: Record<string, TruthStatus> = {
  claim_true: 'TRUE',
  claim_false: 'FALSE',
  claim_unsure: 'CONTESTED',
};
const claimIds = Object.keys(truths);
const npcs: Record<string, Reliability> = {
  npc_low: 'LOW',
  npc_low2: 'LOW',
  npc_med: 'MEDIUM',
  npc_con: 'HIGH',
};

/** npc_con contradicts every claim; every other NPC supports it. */
const scenario = loadScenario({
  id: 'retractions',
  title: 'Retraction fixture',
  brief: 'A test scenario.',
  tip: 'Something happened.',
  deadlineSeconds: 300,
  interviewBudget: 6,
  npcs: Object.entries(npcs).map(([id, reliability]) => ({
    id,
    name: id,
    reliability,
    interviewSlots: 1,
    dialogue: [{ angle: 'Ask', reply: '…', trustDelta: 0, unlocks: claimIds, risk: 'low' }],
  })),
  documents: [
    {
      id: 'doc_weak',
      title: 'Weak',
      text: 'W.',
      strength: 1,
      stanceMap: { claim_true: 'support' },
    },
  ],
  claims: claimIds.map((id) => ({
    id,
    text: `${id}.`,
    truthStatus: truths[id],
    evidence: [{ sourceId: 'npc_con', stance: 'contradict', strength: 1 }],
    verificationRequired: true,
  })),
  publishOptions: [{ headline: 'It happened', claimIds }],
});

/** Every claim heard from `sources`, plus any documents and chosen sides. */
function heard(
  sources: string[],
  extra: { documents?: string[]; chosenSides?: Record<string, Side> } = {},
): PlayerEvidence {
  return {
    heardFrom: Object.fromEntries(claimIds.map((id) => [id, sources])),
    documents: extra.documents ?? [],
    crossReferenced: {},
    chosenSides: extra.chosenSides ?? {},
  };
}

function breakdownOf(evidence: PlayerEvidence, claims: string[], bothSides: string[] = []) {
  const page: FrontPage = { headline: 'It happened', story: 'S.', claimIds: claims, bothSides };
  const result = scoreFrontPage(scenario, evidence, page);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.breakdown;
}

describe('Retraction: FALSE claim published as true', () => {
  it('charges -25 when a FALSE claim is published as true', () => {
    const breakdown = breakdownOf(heard(['npc_med']), ['claim_false']);
    expect(breakdown.retractions).toEqual([
      {
        claimId: 'claim_false',
        code: 'FALSE_PUBLISHED_AS_TRUE',
        points: -25,
        presented: 'TRUE',
        truthStatus: 'FALSE',
      },
    ]);
    expect(breakdown.accuracyPoints).toBe(10 - 25);
  });

  it('charges nothing for a TRUE claim from one MEDIUM source', () => {
    expect(breakdownOf(heard(['npc_med']), ['claim_true']).retractions).toEqual([]);
  });

  it('charges -25 when a contested FALSE claim is published one-sided as true', () => {
    const evidence = heard(['npc_med', 'npc_con'], { chosenSides: { claim_false: 'TRUE' } });
    expect(retractionFor(scenario, evidence, 'claim_false', false)?.code).toBe(
      'FALSE_PUBLISHED_AS_TRUE',
    );
  });
});

describe('Retraction: single LOW-reliability source published as fact', () => {
  it('charges -25 for a claim backed only by a single LOW source', () => {
    const breakdown = breakdownOf(heard(['npc_low']), ['claim_true']);
    expect(breakdown.retractions).toMatchObject([
      { claimId: 'claim_true', code: 'SINGLE_LOW_SOURCE', points: RETRACTION_PENALTY },
    ]);
    expect(breakdown.accuracyPoints).toBe(10 - 25);
  });

  it('charges nothing when a document also backs the claim', () => {
    const evidence = heard(['npc_low'], { documents: ['doc_weak'] });
    expect(retractionCodes(scenario, evidence, 'claim_true', false)).toEqual([]);
  });

  it('charges nothing for two LOW sources (not a single source)', () => {
    expect(retractionCodes(scenario, heard(['npc_low', 'npc_low2']), 'claim_true', false)).toEqual(
      [],
    );
  });
});

describe('Retraction: wrong contradiction choice', () => {
  const contested = (side?: Side) =>
    heard(
      ['npc_med', 'npc_con'],
      side ? { chosenSides: { claim_true: side, claim_unsure: side } } : {},
    );

  it('charges -25 when a contested claim is published one-sided on the wrong side', () => {
    expect(breakdownOf(contested('FALSE'), ['claim_true']).retractions).toEqual([
      {
        claimId: 'claim_true',
        code: 'WRONG_SIDE',
        points: -25,
        presented: 'FALSE',
        truthStatus: 'TRUE',
      },
    ]);
  });

  it('charges nothing when the one-sided choice matches the ground truth', () => {
    expect(breakdownOf(contested('TRUE'), ['claim_true']).retractions).toEqual([]);
  });

  it('charges nothing when the wrong side was chosen but both sides are published', () => {
    const breakdown = breakdownOf(contested('FALSE'), ['claim_true'], ['claim_true']);
    expect(breakdown.retractions).toEqual([]);
    expect(breakdown.accuracyPoints).toBe(5);
  });

  it('charges -25 for either side of a claim whose ground truth is CONTESTED', () => {
    expect(retractionFor(scenario, contested('TRUE'), 'claim_unsure', false)?.code).toBe(
      'WRONG_SIDE',
    );
    expect(retractionFor(scenario, contested('FALSE'), 'claim_unsure', false)?.code).toBe(
      'WRONG_SIDE',
    );
  });

  it('treats a one-sided contested claim with no side chosen as presented true', () => {
    expect(retractionFor(scenario, contested(), 'claim_unsure', false)).toMatchObject({
      code: 'WRONG_SIDE',
      presented: 'TRUE',
    });
    expect(retractionFor(scenario, contested(), 'claim_true', false)).toBeUndefined();
  });
});

describe('Retraction: penalties do not stack on one claim', () => {
  it('a FALSE claim from a single LOW source triggers two rules but is charged -25 once', () => {
    const evidence = heard(['npc_low']);
    expect(retractionCodes(scenario, evidence, 'claim_false', false)).toEqual([
      'FALSE_PUBLISHED_AS_TRUE',
      'SINGLE_LOW_SOURCE',
    ]);
    const breakdown = breakdownOf(evidence, ['claim_false']);
    expect(breakdown.retractions).toHaveLength(1);
    expect(breakdown.retractions[0]?.code).toBe('FALSE_PUBLISHED_AS_TRUE');
    expect(breakdown.accuracyPoints).toBe(10 - 25);
  });

  it('a contested FALSE claim published as true on the wrong side is charged once, as FALSE_PUBLISHED_AS_TRUE', () => {
    const evidence = heard(['npc_med', 'npc_con'], { chosenSides: { claim_false: 'TRUE' } });
    expect(retractionCodes(scenario, evidence, 'claim_false', false)).toEqual([
      'FALSE_PUBLISHED_AS_TRUE',
      'WRONG_SIDE',
    ]);
    expect(breakdownOf(evidence, ['claim_false']).retractions).toHaveLength(1);
  });

  it('penalties on different claims add up', () => {
    const breakdown = breakdownOf(heard(['npc_low']), ['claim_true', 'claim_false']);
    expect(breakdown.retractions.map((r) => [r.claimId, r.code])).toEqual([
      ['claim_true', 'SINGLE_LOW_SOURCE'],
      ['claim_false', 'FALSE_PUBLISHED_AS_TRUE'],
    ]);
    expect(breakdown.claimPoints).toBe(20);
    expect(breakdown.accuracyPoints).toBe(20 - 50);
  });
});
