import mvp from '@viral/scenarios/mvp.json';
import { describe, expect, it } from 'vitest';
import { ask, crossReference, evidenceOf, startRound } from '../round/controller';
import { loadScenario } from '../scenario/loader';
import { bestTotal, GRADE_BANDS, gradeOf } from './grade';
import type { Retraction } from './retractions';
import { scoreFrontPage, type ClaimScore } from './scorer';

/** A page of `claims` published claims scoring `total`, with or without a retraction. */
function page(total: number, claims = 1, retracted = false) {
  const scored: ClaimScore[] = Array.from({ length: claims }, (_, i) => ({
    claimId: `c${i}`,
    state: 'CORROBORATED',
    bothSides: false,
    points: 30,
  }));
  const retractions: Retraction[] = retracted
    ? [
        {
          claimId: 'c0',
          code: 'FALSE_PUBLISHED_AS_TRUE',
          points: -25,
          presented: 'TRUE',
          truthStatus: 'FALSE',
        },
      ]
    : [];
  return { claims: scored, retractions, total };
}

describe('gradeOf (T-034)', () => {
  it('measures a page against its own best: 40 a claim plus 60 secondary points', () => {
    expect(bestTotal(1)).toBe(100);
    expect(bestTotal(3)).toBe(180);
  });

  it('gives A from 85% of the best, B from 70%, C from 50%, and D below', () => {
    expect(gradeOf(page(100)).grade).toBe('A');
    expect(gradeOf(page(85)).grade).toBe('A');
    expect(gradeOf(page(84)).grade).toBe('B');
    expect(gradeOf(page(70)).grade).toBe('B');
    expect(gradeOf(page(69)).grade).toBe('C');
    expect(gradeOf(page(50)).grade).toBe('C');
    expect(gradeOf(page(49)).grade).toBe('D');
    expect(gradeOf(page(0)).grade).toBe('D');
    expect(GRADE_BANDS).toEqual({ A: 0.85, B: 0.7, C: 0.5 });
  });

  it('scales the bands with the number of claims published', () => {
    // Best for two claims is 140: 119 is 85%, 118 is just under.
    expect(gradeOf(page(119, 2)).grade).toBe('A');
    expect(gradeOf(page(118, 2)).grade).toBe('B');
    expect(gradeOf(page(119, 2)).share).toBeCloseTo(0.85);
  });

  it('is Retracted when any retraction applies, however high the total', () => {
    expect(gradeOf(page(95, 1, true)).grade).toBe('RETRACTED');
    expect(gradeOf(page(-10, 1, true))).toEqual({ grade: 'RETRACTED', share: 0, best: 100 });
  });

  it('grades a real page from the scorer: one corroborated claim, nothing else checked', () => {
    const scenario = loadScenario(mvp);
    let round = startRound(scenario);
    round = ask(scenario, round, 'npc_ana', 0).state;
    round = ask(scenario, round, 'npc_ramon', 0).state;
    round = crossReference(scenario, round, 'claim_lifted_early').state;
    const option = scenario.publishOptions.find((o) => o.claimIds.includes('claim_lifted_early'))!;
    const result = scoreFrontPage(
      scenario,
      evidenceOf(round),
      { headline: option.headline, claimIds: ['claim_lifted_early'], story: '' },
      { timeRemaining: 100 },
    );
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    const { total, retractions } = result.breakdown;
    expect(retractions).toEqual([]);
    const graded = gradeOf(result.breakdown);
    expect(graded.best).toBe(100);
    expect(graded.share).toBeCloseTo(total / 100);
    // 30 claim points + 25 depth + 10 source quality + 10 newsworthiness + 3 speed = 78 of 100.
    expect(total).toBe(78);
    expect(graded.grade).toBe('B');
  });
});
