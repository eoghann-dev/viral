import { describe, expect, it } from 'vitest';
import { loadScenario } from '../scenario/loader';
import type { TruthStatus } from '../scenario/types';
import type { PlayerEvidence, Side } from '../verification/claimState';
import { checkSide, claimPoints, frontPageIssues, scoreFrontPage, type FrontPage } from './scorer';

/** Three claims, each told by npc_pro (support) and npc_con (contradict). */
const truths: Record<string, TruthStatus> = {
  claim_true: 'TRUE',
  claim_false: 'FALSE',
  claim_unsure: 'CONTESTED',
};
const claimIds = Object.keys(truths);

const scenario = loadScenario({
  id: 'contested',
  title: 'Contested fixture',
  brief: 'A test scenario.',
  tip: 'Something happened.',
  deadlineSeconds: 300,
  interviewBudget: 6,
  npcs: ['npc_pro', 'npc_con', 'npc_solo'].map((id) => ({
    id,
    name: id,
    reliability: 'MEDIUM',
    interviewSlots: 1,
    dialogue: [{ angle: 'Ask', reply: '…', trustDelta: 0, unlocks: claimIds, risk: 'low' }],
  })),
  documents: [],
  claims: claimIds.map((id) => ({
    id,
    text: `${id}.`,
    truthStatus: truths[id],
    evidence: [
      { sourceId: 'npc_pro', stance: 'support', strength: 1 },
      { sourceId: 'npc_con', stance: 'contradict', strength: 1 },
    ],
    verificationRequired: true,
  })),
  publishOptions: [{ headline: 'It happened', claimIds }],
});

function contested(chosenSides: Record<string, Side> = {}): PlayerEvidence {
  const both = ['npc_pro', 'npc_con'];
  return {
    heardFrom: Object.fromEntries(claimIds.map((id) => [id, both])),
    documents: [],
    crossReferenced: {},
    chosenSides,
  };
}

function page(claims: string[], bothSides?: string[]): FrontPage {
  return {
    headline: 'It happened',
    story: 'Story.',
    claimIds: claims,
    ...(bothSides ? { bothSides } : {}),
  };
}

function scoreOf(evidence: PlayerEvidence, frontPage: FrontPage) {
  const result = scoreFrontPage(scenario, evidence, frontPage);
  if (!result.ok) throw new Error(`expected a valid front page: ${JSON.stringify(result.issues)}`);
  return result.breakdown;
}

describe('PublishScorer: CONTESTED points', () => {
  it('scores CONTESTED published with both sides at 5', () => {
    expect(claimPoints('CONTESTED', true)).toBe(5);
    expect(scoreOf(contested(), page(['claim_true'], ['claim_true'])).claims).toEqual([
      { claimId: 'claim_true', state: 'CONTESTED', bothSides: true, points: 5 },
    ]);
  });

  it('scores CONTESTED published one-sided at 0', () => {
    expect(claimPoints('CONTESTED')).toBe(0);
    expect(scoreOf(contested(), page(['claim_true'])).claims).toEqual([
      { claimId: 'claim_true', state: 'CONTESTED', bothSides: false, points: 0 },
    ]);
  });

  it('scores a one-sided CONTESTED claim at 0 even when the chosen side is right', () => {
    const breakdown = scoreOf(contested({ claim_true: 'TRUE' }), page(['claim_true']));
    expect(breakdown.claims[0]?.points).toBe(0);
    expect(breakdown.claims[0]?.sideCheck?.correct).toBe(true);
  });
});

describe('PublishScorer: chosen side against ground truth', () => {
  it('a right choice is marked correct in the breakdown', () => {
    const evidence = contested({ claim_true: 'TRUE', claim_false: 'FALSE' });
    const breakdown = scoreOf(evidence, page(['claim_true', 'claim_false']));
    expect(breakdown.claims.map((claim) => claim.sideCheck)).toEqual([
      { chosen: 'TRUE', truthStatus: 'TRUE', correct: true },
      { chosen: 'FALSE', truthStatus: 'FALSE', correct: true },
    ]);
  });

  it('a wrong choice is marked incorrect in the breakdown', () => {
    const evidence = contested({ claim_true: 'FALSE', claim_false: 'TRUE' });
    const breakdown = scoreOf(evidence, page(['claim_true', 'claim_false']));
    expect(breakdown.claims.map((claim) => claim.sideCheck)).toEqual([
      { chosen: 'FALSE', truthStatus: 'TRUE', correct: false },
      { chosen: 'TRUE', truthStatus: 'FALSE', correct: false },
    ]);
  });

  it('when the ground truth is itself CONTESTED, neither side is correct', () => {
    expect(checkSide(scenario, contested({ claim_unsure: 'TRUE' }), 'claim_unsure')).toEqual({
      chosen: 'TRUE',
      truthStatus: 'CONTESTED',
      correct: false,
    });
    expect(checkSide(scenario, contested({ claim_unsure: 'FALSE' }), 'claim_unsure')?.correct).toBe(
      false,
    );
  });

  it('a published claim with no chosen side has no side check', () => {
    expect(scoreOf(contested(), page(['claim_true'])).claims[0]).not.toHaveProperty('sideCheck');
  });

  it('the side check is reported with both-sides publication too', () => {
    const breakdown = scoreOf(
      contested({ claim_true: 'TRUE' }),
      page(['claim_true'], ['claim_true']),
    );
    expect(breakdown.claims[0]).toMatchObject({ points: 5, sideCheck: { correct: true } });
  });
});

describe('PublishScorer: both-sides rules', () => {
  it('rejects both sides for a claim that is not published', () => {
    expect(frontPageIssues(scenario, contested(), page(['claim_true'], ['claim_false']))).toEqual([
      { code: 'BOTH_SIDES_NOT_PUBLISHED', claimId: 'claim_false' },
    ]);
  });

  it('rejects both sides for a claim that is not CONTESTED', () => {
    const evidence: PlayerEvidence = {
      heardFrom: { claim_true: ['npc_solo'] },
      documents: [],
      crossReferenced: {},
      chosenSides: {},
    };
    expect(frontPageIssues(scenario, evidence, page(['claim_true'], ['claim_true']))).toEqual([
      { code: 'BOTH_SIDES_NOT_CONTESTED', claimId: 'claim_true' },
    ]);
  });
});
