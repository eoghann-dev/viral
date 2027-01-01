import mvp from '@viral/scenarios/mvp.json';
import tutorial from '@viral/scenarios/tutorial.json';
import { describe, expect, it } from 'vitest';
import { scoreFrontPage, type ScoreBreakdown } from '../publish/scorer';
import {
  ask,
  crossReference,
  evidenceOf,
  requestDocument,
  startRound,
  type RoundState,
} from '../round/controller';
import { loadScenario } from '../scenario/loader';
import type { Scenario } from '../scenario/types';
import {
  BADGE_IDS,
  BADGES,
  badgesFor,
  careerFrom,
  fileStory,
  NEW_CAREER,
  nextRank,
  RANK_THRESHOLDS,
  rankOf,
  type Career,
} from './career';

const water = loadScenario(mvp);
const funRun = loadScenario(tutorial);

/** Files `claimIds` under the first headline that carries them, and returns the badges. */
function file(scenario: Scenario, round: RoundState, claimIds: string[]) {
  const option = scenario.publishOptions.find((o) =>
    claimIds.every((id) => o.claimIds.includes(id)),
  )!;
  const page = { headline: option.headline, claimIds, story: '' };
  const result = scoreFrontPage(scenario, evidenceOf(round), page, {
    timeRemaining: round.timeRemaining,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return {
    breakdown: result.breakdown,
    badges: badgesFor(scenario, evidenceOf(round), result.breakdown, round.timeRemaining),
  };
}

/** The water advisory, checked the long way: two people and the lab log, filed early. */
function thorough(): RoundState {
  let round = startRound(water);
  round = ask(water, round, 'npc_ana', 0).state;
  round = ask(water, round, 'npc_ramon', 0).state;
  round = crossReference(water, round, 'claim_lifted_early').state;
  return requestDocument(water, round, 'doc_lab_log').state;
}

describe('Career badges (T-039)', () => {
  it('names every badge and its rule', () => {
    for (const id of BADGE_IDS) {
      expect(BADGES[id].title.length).toBeGreaterThan(0);
      expect(BADGES[id].rule.length).toBeGreaterThan(0);
    }
  });

  it('gives a thorough, early page No retractions, Three-source story, Filed early, On the record, and Front-page material', () => {
    const round = thorough();
    expect(round.timeRemaining).toBeGreaterThanOrEqual(water.deadlineSeconds / 2);
    const { breakdown, badges } = file(water, round, ['claim_lifted_early']);
    expect(breakdown.claims[0]!.state).toBe('DOCUMENTED');
    expect(badges).toEqual([
      'NO_RETRACTIONS',
      'THREE_SOURCES',
      'FILED_EARLY',
      'ON_THE_RECORD',
      'FRONT_PAGE',
    ]);
  });

  it('No retractions: not when a retraction applies; and no Filed early without half the deadline', () => {
    let round = ask(water, startRound(water), 'npc_ana', 0).state;
    round = { ...round, timeRemaining: 40 };
    const { breakdown, badges } = file(water, round, ['claim_lifted_early']);
    expect(breakdown.retractions).toHaveLength(1);
    expect(badges).toEqual([]);
  });

  it('Filed early needs the speed bonus too: early but retracted earns nothing for speed', () => {
    const round = ask(water, startRound(water), 'npc_ana', 0).state;
    expect(round.timeRemaining).toBeGreaterThanOrEqual(water.deadlineSeconds / 2);
    const { breakdown, badges } = file(water, round, ['claim_lifted_early']);
    expect(breakdown.secondary.speedBonus).toBe(0);
    expect(badges).not.toContain('FILED_EARLY');
  });

  it('Three-source story counts supporting people and records: two people alone are not enough', () => {
    let round = ask(water, startRound(water), 'npc_ana', 0).state;
    round = ask(water, round, 'npc_ramon', 0).state;
    round = crossReference(water, round, 'claim_lifted_early').state;
    const { badges } = file(water, round, ['claim_lifted_early']);
    expect(badges).not.toContain('THREE_SOURCES');
    expect(badges).not.toContain('ON_THE_RECORD');
  });

  it("Didn't take the bait: the fun-run rumour left off, or printed and retracted", () => {
    let round = startRound(funRun);
    round = ask(funRun, round, 'npc_mika', 0).state;
    round = ask(funRun, round, 'npc_mika', 1).state;
    round = ask(funRun, round, 'npc_dante', 0).state;
    round = crossReference(funRun, round, 'claim_moved').state;
    expect(file(funRun, round, ['claim_moved']).badges).toContain('NO_BAIT');
    expect(file(funRun, round, ['claim_cancelled']).badges).not.toContain('NO_BAIT');
    // A story with no false claim has no rumour to resist.
    expect(file(water, thorough(), ['claim_lifted_early']).badges).not.toContain('NO_BAIT');
  });

  it('Both sides: a contested claim published with both sides', () => {
    const { breakdown } = file(water, thorough(), ['claim_lifted_early']);
    const both = {
      ...breakdown,
      claims: breakdown.claims.map((c) => ({ ...c, state: 'CONTESTED' as const, bothSides: true })),
    } as ScoreBreakdown;
    expect(badgesFor(water, evidenceOf(thorough()), both, 0)).toContain('BOTH_SIDES');
    expect(file(water, thorough(), ['claim_lifted_early']).badges).not.toContain('BOTH_SIDES');
  });
});

describe('Career rank and filing (T-039)', () => {
  const career = (stories: number, good: number, top: number): Career => ({
    ...NEW_CAREER,
    stories,
    good,
    top,
  });

  it('rises at each threshold, needing every part of it', () => {
    expect(rankOf(NEW_CAREER)).toBe('INTERN');
    const { STAFF, SENIOR, EDITOR } = RANK_THRESHOLDS;
    expect(rankOf(career(STAFF.stories, STAFF.good, 0))).toBe('STAFF');
    expect(rankOf(career(STAFF.stories, STAFF.good - 1, 0))).toBe('INTERN');
    expect(rankOf(career(STAFF.stories - 1, STAFF.good, 0))).toBe('INTERN');
    expect(rankOf(career(SENIOR.stories, SENIOR.good, SENIOR.top))).toBe('SENIOR');
    expect(rankOf(career(SENIOR.stories, SENIOR.good, SENIOR.top - 1))).toBe('STAFF');
    expect(rankOf(career(EDITOR.stories, EDITOR.good, EDITOR.top))).toBe('EDITOR');
    expect(rankOf(career(99, 99, EDITOR.top - 1))).toBe('SENIOR');
    expect(nextRank(career(1, 1, 0))).toEqual({ rank: 'STAFF', stories: 2, good: 1, top: 0 });
    expect(nextRank(career(EDITOR.stories, EDITOR.good, EDITOR.top))).toBeUndefined();
  });

  it('counts stories and grades, and reports new badges and a rank change', () => {
    let state = NEW_CAREER;
    const grades = ['A', 'RETRACTED', 'B'] as const;
    const updates = grades.map((grade, i) => {
      const update = fileStory(state, {
        grade,
        badges: i === 0 ? ['NO_RETRACTIONS', 'FRONT_PAGE'] : ['NO_RETRACTIONS'],
        tutorial: false,
      });
      state = update.career;
      return update;
    });
    expect(state).toEqual({
      stories: 3,
      good: 2,
      top: 1,
      badges: ['NO_RETRACTIONS', 'FRONT_PAGE'],
      tutorialFiled: false,
    });
    expect(updates.map((u) => u.newBadges)).toEqual([['NO_RETRACTIONS', 'FRONT_PAGE'], [], []]);
    expect(updates.map((u) => [u.rankBefore, u.rankAfter])).toEqual([
      ['INTERN', 'INTERN'],
      ['INTERN', 'INTERN'],
      ['INTERN', 'STAFF'],
    ]);
  });

  it('counts the tutorial once', () => {
    const first = fileStory(NEW_CAREER, { grade: 'A', badges: ['NO_BAIT'], tutorial: true });
    expect(first.counted).toBe(true);
    expect(first.career).toMatchObject({ stories: 1, tutorialFiled: true, badges: ['NO_BAIT'] });
    const again = fileStory(first.career, { grade: 'A', badges: ['FRONT_PAGE'], tutorial: true });
    expect(again.counted).toBe(false);
    expect(again.career).toBe(first.career);
    expect(again.newBadges).toEqual([]);
    expect(
      fileStory(first.career, { grade: 'C', badges: [], tutorial: false }).career.stories,
    ).toBe(2);
  });

  it('reads a damaged save back as a safe career', () => {
    expect(careerFrom(undefined)).toEqual(NEW_CAREER);
    expect(careerFrom('x')).toEqual(NEW_CAREER);
    expect(careerFrom([1])).toEqual(NEW_CAREER);
    expect(
      careerFrom({
        stories: 4,
        good: 9,
        top: 7,
        badges: ['FRONT_PAGE', 'NOPE', 'FRONT_PAGE', 3],
        tutorialFiled: 'yes',
      }),
    ).toEqual({ stories: 4, good: 4, top: 4, badges: ['FRONT_PAGE'], tutorialFiled: false });
    expect(careerFrom({ stories: -2, good: 1.5, top: null })).toEqual(NEW_CAREER);
    const saved: Career = { stories: 5, good: 3, top: 1, badges: ['NO_BAIT'], tutorialFiled: true };
    expect(careerFrom(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });
});
