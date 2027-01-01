import mvp from '@viral/scenarios/mvp.json';
import { describe, expect, it } from 'vitest';
import { ask, evidenceOf, startRound } from '../round/controller';
import { loadScenario } from '../scenario/loader';
import type { Claim, Scenario } from '../scenario/types';
import {
  CORRECTION_AUTHOR,
  CORRECTION_TEXT,
  GENERIC_AUTHORS,
  GENERIC_REACTIONS,
  outcomeOf,
  REACTION_LIMIT,
  readerReactions,
} from './reactions';
import type { Retraction, RetractionCode } from './retractions';
import { scoreFrontPage, type ClaimScore, type FrontPage, type ScoreBreakdown } from './scorer';

const claim = (
  id: string,
  truthStatus: Claim['truthStatus'],
  extra: Partial<Claim> = {},
): Claim => ({
  id,
  text: `${id} text`,
  truthStatus,
  evidence: [],
  verificationRequired: true,
  ...extra,
});

const scenario = {
  id: 'reactions_test',
  claims: [
    claim('c_true', 'TRUE'),
    claim('c_false', 'FALSE'),
    claim('c_contested', 'CONTESTED'),
    claim('c_written', 'TRUE', {
      reactions: [
        { outcome: 'PUBLISHED_TRUE', text: 'Written line one.', author: '@writer' },
        { outcome: 'PUBLISHED_TRUE', text: 'Written line two.' },
      ],
    }),
  ],
} as unknown as Scenario;

function scored(
  published: { id: string; bothSides?: boolean; chosen?: 'TRUE' | 'FALSE' }[],
  retracted: [string, RetractionCode][] = [],
): { page: FrontPage; breakdown: ScoreBreakdown } {
  const claims: ClaimScore[] = published.map((p) => ({
    claimId: p.id,
    state: 'CORROBORATED',
    bothSides: p.bothSides ?? false,
    points: 30,
    ...(p.chosen ? { sideCheck: { chosen: p.chosen, truthStatus: 'TRUE', correct: true } } : {}),
  }));
  const retractions = retracted.map(
    ([claimId, code]) =>
      ({ claimId, code, points: -25, presented: 'TRUE', truthStatus: 'FALSE' }) as Retraction,
  );
  return {
    page: {
      headline: 'Headline',
      story: '',
      claimIds: published.map((p) => p.id),
      bothSides: published.filter((p) => p.bothSides).map((p) => p.id),
    },
    breakdown: { headline: 'Headline', claims, retractions } as unknown as ScoreBreakdown,
  };
}

const byId = (id: string) => scenario.claims.find((c) => c.id === id)!;

describe('Reader reactions: outcomes (T-036)', () => {
  it('names what became of each claim', () => {
    const { breakdown } = scored(
      [
        { id: 'c_true' },
        { id: 'c_false', chosen: 'FALSE' },
        { id: 'c_contested', bothSides: true },
      ],
      [],
    );
    expect(outcomeOf(byId('c_true'), breakdown)).toBe('PUBLISHED_TRUE');
    // A false claim printed as false: what the page said is the truth.
    expect(outcomeOf(byId('c_false'), breakdown)).toBe('PUBLISHED_TRUE');
    expect(outcomeOf(byId('c_contested'), breakdown)).toBe('BOTH_SIDES');
    expect(outcomeOf(byId('c_written'), breakdown)).toBe('LEFT_OUT');
  });

  it('gives RETRACTED before anything else, and PUBLISHED_FALSE for a contested claim printed one-sided', () => {
    const { breakdown } = scored(
      [{ id: 'c_false' }, { id: 'c_contested' }],
      [['c_false', 'FALSE_PUBLISHED_AS_TRUE']],
    );
    expect(outcomeOf(byId('c_false'), breakdown)).toBe('RETRACTED');
    expect(outcomeOf(byId('c_contested'), breakdown)).toBe('PUBLISHED_FALSE');
  });
});

describe('Reader reactions: the pick (T-036)', () => {
  it('posts one reaction per published claim, then per claim left out, with generic lines and readers', () => {
    const { page, breakdown } = scored([{ id: 'c_true' }, { id: 'c_contested', bothSides: true }]);
    const reactions = readerReactions(scenario, page, breakdown);
    expect(reactions.map((r) => [r.claimId, r.outcome])).toEqual([
      ['c_true', 'PUBLISHED_TRUE'],
      ['c_contested', 'BOTH_SIDES'],
      ['c_false', 'LEFT_OUT'],
      ['c_written', 'LEFT_OUT'],
    ]);
    expect(GENERIC_REACTIONS['PUBLISHED_TRUE:TRUE']).toContain(reactions[0]!.text);
    expect(GENERIC_REACTIONS['BOTH_SIDES']).toContain(reactions[1]!.text);
    expect(GENERIC_REACTIONS['LEFT_OUT:FALSE']).toContain(reactions[2]!.text);
    expect(GENERIC_REACTIONS['LEFT_OUT:TRUE']).toContain(reactions[3]!.text);
    for (const r of reactions) {
      expect(r.kind).toBe('reader');
      expect(GENERIC_AUTHORS as readonly string[]).toContain(r.author);
    }
  });

  it("uses the scenario's own lines for a claim and outcome when it has them", () => {
    const { page, breakdown } = scored([{ id: 'c_written' }]);
    const written = readerReactions(scenario, page, breakdown)[0]!;
    expect(['Written line one.', 'Written line two.']).toContain(written.text);
    if (written.text === 'Written line one.') expect(written.author).toBe('@writer');
    else expect(GENERIC_AUTHORS as readonly string[]).toContain(written.author);
  });

  it('is the same for the same page, every time, and a different page can differ', () => {
    const a = scored([{ id: 'c_true' }, { id: 'c_false', chosen: 'FALSE' }]);
    const first = readerReactions(scenario, a.page, a.breakdown);
    const again = scored([{ id: 'c_true' }, { id: 'c_false', chosen: 'FALSE' }]);
    expect(readerReactions(scenario, again.page, again.breakdown)).toEqual(first);
    expect(
      readerReactions(JSON.parse(JSON.stringify(scenario)) as Scenario, a.page, a.breakdown),
    ).toEqual(first);
    // Across many headlines, the picks vary: the seed is the page.
    const texts = new Set(
      Array.from({ length: 20 }, (_, i) => {
        const page = { ...a.page, headline: `Headline ${i}` };
        return readerReactions(scenario, page, a.breakdown)[0]!.text;
      }),
    );
    expect(texts.size).toBeGreaterThan(1);
  });
});

describe('Reader reactions: corrections (T-036)', () => {
  it('always puts the paper correction for each retraction first, with the reason', () => {
    const { page, breakdown } = scored(
      [{ id: 'c_true' }, { id: 'c_false' }],
      [
        ['c_true', 'SINGLE_LOW_SOURCE'],
        ['c_false', 'FALSE_PUBLISHED_AS_TRUE'],
      ],
    );
    const reactions = readerReactions(scenario, page, breakdown);
    expect(reactions.slice(0, 2)).toEqual([
      {
        kind: 'correction',
        claimId: 'c_true',
        outcome: 'RETRACTED',
        author: CORRECTION_AUTHOR,
        text: CORRECTION_TEXT.SINGLE_LOW_SOURCE,
      },
      {
        kind: 'correction',
        claimId: 'c_false',
        outcome: 'RETRACTED',
        author: CORRECTION_AUTHOR,
        text: CORRECTION_TEXT.FALSE_PUBLISHED_AS_TRUE,
      },
    ]);
    for (const text of Object.values(CORRECTION_TEXT))
      expect(text.startsWith('Correction:')).toBe(true);
    // Readers react to the retracted claims too.
    expect(reactions.slice(2, 4).map((r) => [r.kind, r.outcome])).toEqual([
      ['reader', 'RETRACTED'],
      ['reader', 'RETRACTED'],
    ]);
  });

  it('keeps every correction past the limit, cutting readers first', () => {
    const many = {
      id: 'many',
      claims: Array.from({ length: 8 }, (_, i) => claim(`c${i}`, 'FALSE')),
    } as unknown as Scenario;
    const all = many.claims.map((c) => ({ id: c.id }));
    const { page, breakdown } = scored(
      all,
      all.map((c) => [c.id, 'FALSE_PUBLISHED_AS_TRUE'] as [string, RetractionCode]),
    );
    const reactions = readerReactions(many, page, breakdown);
    expect(reactions.filter((r) => r.kind === 'correction')).toHaveLength(8);
    expect(reactions).toHaveLength(8);
    const few = scored([{ id: 'c0' }], [['c0', 'FALSE_PUBLISHED_AS_TRUE']]);
    expect(readerReactions(many, few.page, few.breakdown)).toHaveLength(REACTION_LIMIT);
  });

  it('prints a correction for a real page retracted by the scorer', () => {
    const real = loadScenario(mvp);
    const round = ask(real, startRound(real), 'npc_ana', 0).state;
    const option = real.publishOptions.find((o) => o.claimIds.includes('claim_lifted_early'))!;
    const page = { headline: option.headline, claimIds: ['claim_lifted_early'], story: '' };
    const result = scoreFrontPage(real, evidenceOf(round), page);
    if (!result.ok) throw new Error(JSON.stringify(result.issues));
    expect(result.breakdown.retractions.map((r) => r.code)).toEqual(['SINGLE_LOW_SOURCE']);
    const reactions = readerReactions(real, page, result.breakdown);
    expect(reactions[0]).toMatchObject({ kind: 'correction', claimId: 'claim_lifted_early' });
  });
});
