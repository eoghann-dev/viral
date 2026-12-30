/**
 * T-022: a source that stays neutral on a claim makes it heard, but does not
 * count as backing in the one-source rules (ethics warnings and the
 * single-low-source retraction).
 */
import { describe, expect, it } from 'vitest';
import { ask, evidenceOf, startRound, type RoundState } from '../round/controller';
import { loadScenario } from '../scenario/loader';
import { claimStateOf } from '../verification/claimState';
import { ethicsWarnings } from './ethics';
import { backingSources, mentionOnlySources, retractionFor } from './retractions';
import type { FrontPage } from './scorer';

const npc = (id: string, reliability: string, extra: object = {}) => ({
  id,
  name: id,
  reliability,
  interviewSlots: 1,
  dialogue: [{ angle: 'Ask', reply: 'Hm.', trustDelta: 0, unlocks: ['claim_x'], risk: 'low' }],
  ...extra,
});

const scenario = loadScenario({
  id: 'neutral',
  title: 'Neutral',
  brief: 'B.',
  tip: 'T.',
  deadlineSeconds: 300,
  interviewBudget: 6,
  npcs: [
    npc('npc_low', 'LOW'),
    npc('npc_neutral', 'HIGH'),
    npc('npc_anon', 'MEDIUM', { anonymous: true }),
    npc('npc_other', 'MEDIUM'),
  ],
  documents: [],
  claims: [
    {
      id: 'claim_x',
      text: 'X happened.',
      truthStatus: 'TRUE',
      evidence: [
        { sourceId: 'npc_low', stance: 'support', strength: 1 },
        { sourceId: 'npc_neutral', stance: 'neutral', strength: 1 },
        { sourceId: 'npc_anon', stance: 'support', strength: 1 },
        { sourceId: 'npc_other', stance: 'support', strength: 1 },
      ],
      verificationRequired: true,
    },
  ],
  publishOptions: [{ headline: 'X happened', claimIds: ['claim_x'] }],
});

const page: FrontPage = { headline: 'X happened', story: 'X.', claimIds: ['claim_x'] };

function heardFrom(...npcIds: string[]): RoundState {
  let round = startRound(scenario);
  for (const id of npcIds) {
    const result = ask(scenario, round, id, 0);
    if (!result.ok) throw new Error(result.reason);
    round = result.state;
  }
  return round;
}

describe('T-022: neutral sources make a claim heard but do not back it', () => {
  it('a neutral source alone makes the claim heard', () => {
    const round = heardFrom('npc_neutral');
    expect(claimStateOf(scenario, evidenceOf(round), 'claim_x')).toBe('HEARD_SINGLE_SOURCE');
    expect(backingSources(scenario, evidenceOf(round), 'claim_x')).toEqual([]);
    expect(mentionOnlySources(scenario, evidenceOf(round), 'claim_x')).toEqual(['npc_neutral']);
  });

  it('one LOW source plus a neutral one still warns, naming who only mentioned it', () => {
    const round = heardFrom('npc_low', 'npc_neutral');
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      {
        code: 'SINGLE_LOW_SOURCE',
        claimId: 'claim_x',
        npcId: 'npc_low',
        mentionedBy: ['npc_neutral'],
      },
    ]);
  });

  it('one LOW source plus a neutral one still costs the single-low-source retraction', () => {
    const round = heardFrom('npc_low', 'npc_neutral');
    expect(retractionFor(scenario, evidenceOf(round), 'claim_x', false)).toMatchObject({
      code: 'SINGLE_LOW_SOURCE',
      mentionedBy: ['npc_neutral'],
    });
  });

  it('one anonymous source plus a neutral one still warns', () => {
    const round = heardFrom('npc_anon', 'npc_neutral');
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      {
        code: 'SINGLE_ANONYMOUS_SOURCE',
        claimId: 'claim_x',
        npcId: 'npc_anon',
        mentionedBy: ['npc_neutral'],
      },
    ]);
  });

  it('a second source that takes a side clears the one-source rules, as before', () => {
    const round = heardFrom('npc_low', 'npc_other');
    expect(ethicsWarnings(scenario, round, page)).toEqual([]);
    expect(retractionFor(scenario, evidenceOf(round), 'claim_x', false)).toBeUndefined();
  });

  it('without a neutral source, warnings and retractions have no mentionedBy field', () => {
    const round = heardFrom('npc_low');
    expect(ethicsWarnings(scenario, round, page)).toEqual([
      { code: 'SINGLE_LOW_SOURCE', claimId: 'claim_x', npcId: 'npc_low' },
    ]);
    expect(retractionFor(scenario, evidenceOf(round), 'claim_x', false)).not.toHaveProperty(
      'mentionedBy',
    );
  });
});
