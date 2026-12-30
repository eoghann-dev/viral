/**
 * The head-to-head rule (T-020): the decision with the biggest point
 * difference, ties to the earlier decision, nothing when the pages score alike.
 */
import fire from '@viral/scenarios/fire_talahiban.json';
import { describe, expect, it } from 'vitest';
import { loadScenario } from '../scenario/loader';
import type { PlayerEvidence } from '../verification/claimState';
import { claimDecisionPoints, decisions, decisiveDecision } from './compare';
import { RETRACTION_PENALTY } from './retractions';
import { scoreFrontPage, type ScoreBreakdown } from './scorer';

const scenario = loadScenario(fire);
const [dwende, children, neglect] = scenario.claims.map((c) => c.id) as [string, string, string];

/** A breakdown with just the fields the rule reads. */
function page(input: {
  claims?: Record<string, number>;
  retractions?: Record<string, number>;
  secondary?: Partial<
    Record<'verificationDepth' | 'sourceQuality' | 'newsworthiness' | 'speedBonus', number>
  >;
}): ScoreBreakdown {
  return {
    claims: Object.entries(input.claims ?? {}).map(([claimId, points]) => ({ claimId, points })),
    retractions: Object.entries(input.retractions ?? {}).map(([claimId, points]) => ({
      claimId,
      points,
    })),
    secondary: {
      verificationDepth: 0,
      sourceQuality: 0,
      newsworthiness: 0,
      speedBonus: 0,
      ...input.secondary,
    },
  } as unknown as ScoreBreakdown;
}

describe('decisiveDecision', () => {
  it('picks the claim with the biggest gap, counting its retraction penalty', () => {
    const a = page({
      claims: { [children]: 10, [dwende]: 5 },
      retractions: { [dwende]: RETRACTION_PENALTY },
    });
    const b = page({ claims: { [children]: 15 } });
    // dwende: 5 - 25 = -20 vs 0 (gap 20); children: 10 vs 15 (gap 5).
    expect(claimDecisionPoints(a, dwende)).toBe(-20);
    expect(decisiveDecision(scenario, a, b)).toEqual({
      kind: 'claim',
      claimId: dwende,
      points: [-20, 0],
    });
  });

  it('can pick a secondary score when it differs most', () => {
    const a = page({ claims: { [children]: 10 }, secondary: { sourceQuality: 2 } });
    const b = page({ claims: { [children]: 10 }, secondary: { sourceQuality: 10 } });
    expect(decisiveDecision(scenario, a, b)).toEqual({
      kind: 'secondary',
      score: 'sourceQuality',
      points: [2, 10],
    });
  });

  it('breaks a tie in favour of the earlier decision (claims in scenario order, then secondary scores)', () => {
    const a = page({ claims: { [neglect]: 10 }, secondary: { verificationDepth: 10 } });
    const b = page({ claims: { [children]: 10 } });
    // children (gap 10) comes before neglect (gap 10) and verification depth (gap 10).
    expect(decisiveDecision(scenario, a, b)).toMatchObject({ kind: 'claim', claimId: children });
    const c = page({ secondary: { newsworthiness: 5, verificationDepth: 5 } });
    expect(decisiveDecision(scenario, c, page({}))).toMatchObject({ score: 'verificationDepth' });
  });

  it('counts a page that was not filed as 0 on every decision', () => {
    const a = page({ claims: { [children]: 15 }, secondary: { newsworthiness: 10 } });
    expect(decisiveDecision(scenario, a, undefined)).toEqual({
      kind: 'claim',
      claimId: children,
      points: [15, 0],
    });
    expect(decisiveDecision(scenario, undefined, a)).toEqual({
      kind: 'claim',
      claimId: children,
      points: [0, 15],
    });
  });

  it('gives no decision when the pages score the same on everything', () => {
    const a = page({ claims: { [children]: 10 }, secondary: { speedBonus: 3 } });
    expect(decisiveDecision(scenario, a, a)).toBeUndefined();
    expect(decisiveDecision(scenario, undefined, undefined)).toBeUndefined();
  });

  it('lists every claim, then the four secondary scores', () => {
    expect(
      decisions(scenario, undefined, undefined).map((d) =>
        d.kind === 'claim' ? d.claimId : d.score,
      ),
    ).toEqual([
      dwende,
      children,
      neglect,
      'verificationDepth',
      'sourceQuality',
      'newsworthiness',
      'speedBonus',
    ]);
  });

  it('works on real scores: the false dwende story decides it against the true one', () => {
    const evidence = (
      sources: Record<string, string[]>,
      documents: string[] = [],
    ): PlayerEvidence => ({
      heardFrom: sources,
      documents,
      crossReferenced: {},
      chosenSides: {},
    });
    const truth = scoreFrontPage(
      scenario,
      evidence({ [children]: ['npc_jasmine', 'npc_berto'] }, ['doc_spot_report']),
      { headline: scenario.publishOptions[1]?.headline ?? '', story: '', claimIds: [children] },
    );
    const rumour = scoreFrontPage(scenario, evidence({ [dwende]: ['npc_oscar'] }), {
      headline: scenario.publishOptions[0]?.headline ?? '',
      story: '',
      claimIds: [dwende],
    });
    expect(truth.ok && rumour.ok).toBe(true);
    if (!truth.ok || !rumour.ok) return;
    const decisive = decisiveDecision(scenario, truth.breakdown, rumour.breakdown);
    expect(decisive?.kind).toBe('claim');
    // Whichever claim it is, no other decision has a bigger gap.
    const gap = (d: { points: readonly [number, number] }) => Math.abs(d.points[0] - d.points[1]);
    for (const d of decisions(scenario, truth.breakdown, rumour.breakdown)) {
      expect(gap(d)).toBeLessThanOrEqual(gap(decisive ?? d));
    }
  });
});
