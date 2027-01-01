import { describe, expect, it } from 'vitest';
import type { ScenarioView } from '../scenario/types';
import { elapsedSeconds, postsBy, shareCount, SHARES } from './feed';

const scenario = {
  deadlineSeconds: 300,
  rumours: [
    { at: 120, text: 'Third' },
    { at: 0, text: 'First', author: '@page' },
    { at: 60, text: 'Second' },
    { at: 60, text: 'Second, same time' },
  ],
} as unknown as ScenarioView;

describe('Rumour feed (T-035)', () => {
  it('counts seconds into the round from the time remaining', () => {
    expect(elapsedSeconds(scenario, 300)).toBe(0);
    expect(elapsedSeconds(scenario, 180)).toBe(120);
    expect(elapsedSeconds(scenario, -5)).toBe(305);
  });

  it('shows the posts up by now, oldest first, keeping the order of posts at the same time', () => {
    expect(postsBy(scenario, 0).map((p) => p.text)).toEqual(['First']);
    expect(postsBy(scenario, 59).map((p) => p.text)).toEqual(['First']);
    expect(postsBy(scenario, 60).map((p) => p.text)).toEqual([
      'First',
      'Second',
      'Second, same time',
    ]);
    expect(postsBy(scenario, 999)).toHaveLength(4);
  });

  it('has no posts for a scenario without rumours', () => {
    expect(postsBy({ deadlineSeconds: 300 } as ScenarioView, 200)).toEqual([]);
  });

  it('grows the share count with the clock, from 40 to 20,000 at the deadline', () => {
    expect(shareCount(scenario, 0)).toBe(SHARES.start);
    expect(shareCount(scenario, 300)).toBe(20000);
    expect(shareCount(scenario, 900)).toBe(20000);
    let last = 0;
    for (let s = 0; s <= 300; s += 1) {
      const shares = shareCount(scenario, s);
      expect(Number.isInteger(shares)).toBe(true);
      expect(shares).toBeGreaterThanOrEqual(last);
      last = shares;
    }
  });

  it('is the same for the same scenario and time, so duel players see one feed', () => {
    expect(postsBy(scenario, 100)).toEqual(postsBy(scenario, 100));
    expect(shareCount(scenario, 150)).toBe(shareCount(scenario, 150));
  });
});
