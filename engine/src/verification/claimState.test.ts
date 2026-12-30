import { describe, expect, it } from 'vitest';
import { loadScenario } from '../scenario/loader';
import type { Reliability, Stance } from '../scenario/types';
import {
  claimEvidence,
  claimStateOf,
  computeClaimState,
  hasHeardAnyClaim,
  type PlayerEvidence,
  type SourceEvidence,
} from './claimState';

/** A cross-referenced source supporting the claim, unless overridden. */
function source(
  sourceId: string,
  reliability: Reliability,
  overrides: { stance?: Stance; crossReferenced?: boolean } = {},
): SourceEvidence {
  return { sourceId, reliability, stance: 'support', crossReferenced: true, ...overrides };
}

const strongDoc = { strength: 3, stance: 'support' } as const;

describe('VerificationEngine: UNHEARD and HEARD_SINGLE_SOURCE', () => {
  it('is UNHEARD with no evidence', () => {
    expect(computeClaimState({ sources: [], documents: [] })).toBe('UNHEARD');
  });

  it('is HEARD_SINGLE_SOURCE with one source', () => {
    expect(computeClaimState({ sources: [source('npc_a', 'HIGH')], documents: [] })).toBe(
      'HEARD_SINGLE_SOURCE',
    );
  });
});

describe('VerificationEngine: DOCUMENTED', () => {
  it('is DOCUMENTED with a supporting document of strength 3', () => {
    expect(computeClaimState({ sources: [], documents: [strongDoc] })).toBe('DOCUMENTED');
  });

  it('is not DOCUMENTED with a supporting document of strength 2 on its own', () => {
    expect(
      computeClaimState({ sources: [], documents: [{ strength: 2, stance: 'support' }] }),
    ).toBe('HEARD_SINGLE_SOURCE');
  });

  it('is not DOCUMENTED with two weak supporting documents', () => {
    const weak = { strength: 2, stance: 'support' } as const;
    expect(computeClaimState({ sources: [source('npc_a', 'LOW')], documents: [weak, weak] })).toBe(
      'HEARD_SINGLE_SOURCE',
    );
  });

  it('is not DOCUMENTED by a strength-3 document that contradicts the claim', () => {
    expect(
      computeClaimState({ sources: [], documents: [{ strength: 3, stance: 'contradict' }] }),
    ).not.toBe('DOCUMENTED');
  });

  it('treats a neutral document as no evidence', () => {
    expect(
      computeClaimState({ sources: [], documents: [{ strength: 3, stance: 'neutral' }] }),
    ).toBe('UNHEARD');
  });
});

describe('VerificationEngine: CORROBORATED', () => {
  it('two independent agreeing cross-referenced sources (MEDIUM + HIGH) corroborate', () => {
    const sources = [source('npc_a', 'MEDIUM'), source('npc_b', 'HIGH')];
    expect(computeClaimState({ sources, documents: [] })).toBe('CORROBORATED');
  });

  it('LOW + MEDIUM corroborates: at least one of the two sources must be MEDIUM or HIGH', () => {
    const sources = [source('npc_a', 'LOW'), source('npc_b', 'MEDIUM')];
    expect(computeClaimState({ sources, documents: [] })).toBe('CORROBORATED');
  });

  it('LOW + LOW does not corroborate: a LOW source needs a MEDIUM or HIGH partner', () => {
    const sources = [source('npc_a', 'LOW'), source('npc_b', 'LOW')];
    expect(computeClaimState({ sources, documents: [] })).toBe('HEARD_SINGLE_SOURCE');
  });

  it('a single LOW source does not corroborate', () => {
    expect(computeClaimState({ sources: [source('npc_a', 'LOW')], documents: [] })).toBe(
      'HEARD_SINGLE_SOURCE',
    );
  });

  it('the same source counted twice stays HEARD_SINGLE_SOURCE', () => {
    const sources = [source('npc_a', 'HIGH'), source('npc_a', 'HIGH')];
    expect(computeClaimState({ sources, documents: [] })).toBe('HEARD_SINGLE_SOURCE');
  });

  it('two sources that have not been cross-referenced stay HEARD_SINGLE_SOURCE', () => {
    const sources = [
      source('npc_a', 'MEDIUM', { crossReferenced: false }),
      source('npc_b', 'HIGH', { crossReferenced: false }),
    ];
    expect(computeClaimState({ sources, documents: [] })).toBe('HEARD_SINGLE_SOURCE');
  });

  it('a source that does not support the claim does not count toward corroboration', () => {
    const sources = [source('npc_a', 'HIGH'), source('npc_b', 'HIGH', { stance: 'neutral' })];
    expect(computeClaimState({ sources, documents: [] })).toBe('HEARD_SINGLE_SOURCE');
  });

  it('DOCUMENTED takes precedence over CORROBORATED when both apply', () => {
    const sources = [source('npc_a', 'MEDIUM'), source('npc_b', 'HIGH')];
    expect(computeClaimState({ sources, documents: [strongDoc] })).toBe('DOCUMENTED');
  });

  it('a weak document does not override corroboration', () => {
    const sources = [source('npc_a', 'MEDIUM'), source('npc_b', 'HIGH')];
    expect(computeClaimState({ sources, documents: [{ strength: 2, stance: 'support' }] })).toBe(
      'CORROBORATED',
    );
  });
});

describe('VerificationEngine: CONTESTED', () => {
  it('a supporting and a contradicting source make the claim CONTESTED', () => {
    const sources = [source('npc_a', 'LOW'), source('npc_b', 'HIGH', { stance: 'contradict' })];
    expect(computeClaimState({ sources, documents: [] })).toBe('CONTESTED');
  });

  it('is CONTESTED even when the claim is also corroborated', () => {
    const sources = [
      source('npc_a', 'MEDIUM'),
      source('npc_b', 'HIGH'),
      source('npc_c', 'LOW', { stance: 'contradict' }),
    ];
    expect(computeClaimState({ sources, documents: [] })).toBe('CONTESTED');
  });

  it('CONTESTED takes precedence over DOCUMENTED: a contradicting source beats a strength-3 supporting document', () => {
    const sources = [source('npc_a', 'LOW', { stance: 'contradict', crossReferenced: false })];
    expect(computeClaimState({ sources, documents: [strongDoc] })).toBe('CONTESTED');
  });

  it('a strength-3 contradicting document against a supporting source makes the claim CONTESTED', () => {
    expect(
      computeClaimState({
        sources: [source('npc_a', 'HIGH', { crossReferenced: false })],
        documents: [{ strength: 3, stance: 'contradict' }],
      }),
    ).toBe('CONTESTED');
  });

  it('two documents with opposing stances make the claim CONTESTED', () => {
    expect(
      computeClaimState({
        sources: [],
        documents: [strongDoc, { strength: 1, stance: 'contradict' }],
      }),
    ).toBe('CONTESTED');
  });

  it('only contradicting evidence is not a conflict: HEARD_SINGLE_SOURCE', () => {
    const sources = [source('npc_a', 'HIGH', { stance: 'contradict' })];
    expect(computeClaimState({ sources, documents: [{ strength: 3, stance: 'contradict' }] })).toBe(
      'HEARD_SINGLE_SOURCE',
    );
  });

  it('a neutral piece of evidence does not create a conflict', () => {
    const sources = [source('npc_a', 'HIGH', { stance: 'neutral' })];
    expect(computeClaimState({ sources, documents: [strongDoc] })).toBe('DOCUMENTED');
  });
});

const scenario = loadScenario({
  id: 'fixture',
  title: 'Fixture',
  brief: 'A test scenario.',
  tip: 'Something happened.',
  deadlineSeconds: 300,
  interviewBudget: 6,
  npcs: [
    { id: 'npc_low', name: 'L', reliability: 'LOW', interviewSlots: 1, dialogue: [] },
    { id: 'npc_med', name: 'M', reliability: 'MEDIUM', interviewSlots: 1, dialogue: [] },
  ],
  documents: [
    {
      id: 'doc_strong',
      title: 'Strong',
      text: 'S.',
      strength: 3,
      stanceMap: { claim_a: 'support' },
    },
    { id: 'doc_weak', title: 'Weak', text: 'W.', strength: 2, stanceMap: { claim_b: 'support' } },
  ],
  claims: [
    {
      id: 'claim_a',
      text: 'A is true.',
      truthStatus: 'TRUE',
      evidence: [{ sourceId: 'npc_med', stance: 'neutral', strength: 1 }],
      verificationRequired: true,
    },
    {
      id: 'claim_b',
      text: 'B is true.',
      truthStatus: 'TRUE',
      evidence: [],
      verificationRequired: true,
    },
  ],
  publishOptions: [],
});

function gathered(overrides: Partial<PlayerEvidence>): PlayerEvidence {
  return { heardFrom: {}, documents: [], crossReferenced: {}, chosenSides: {}, ...overrides };
}

describe('VerificationEngine: claimEvidence and claimStateOf', () => {
  it("reads each requested document's strength and stance on the claim", () => {
    const evidence = gathered({ documents: ['doc_strong', 'doc_weak'] });
    expect(claimStateOf(scenario, evidence, 'claim_a')).toBe('DOCUMENTED');
    expect(claimStateOf(scenario, evidence, 'claim_b')).toBe('HEARD_SINGLE_SOURCE');
  });

  it('ignores documents not yet requested', () => {
    expect(claimStateOf(scenario, gathered({}), 'claim_a')).toBe('UNHEARD');
  });

  it("reads each source's reliability, its stance from the claim's evidence (default support), and whether it is linked", () => {
    const evidence = gathered({
      heardFrom: { claim_a: ['npc_low', 'npc_med'] },
      crossReferenced: { claim_a: ['npc_low'] },
    });
    expect(claimEvidence(scenario, evidence, 'claim_a').sources).toEqual([
      { sourceId: 'npc_low', reliability: 'LOW', stance: 'support', crossReferenced: true },
      { sourceId: 'npc_med', reliability: 'MEDIUM', stance: 'neutral', crossReferenced: false },
    ]);
  });

  it('corroborates once LOW and MEDIUM sources are both heard and cross-referenced', () => {
    const heard = gathered({ heardFrom: { claim_b: ['npc_low', 'npc_med'] } });
    expect(claimStateOf(scenario, heard, 'claim_b')).toBe('HEARD_SINGLE_SOURCE');
    const linked = { ...heard, crossReferenced: { claim_b: ['npc_low', 'npc_med'] } };
    expect(claimStateOf(scenario, linked, 'claim_b')).toBe('CORROBORATED');
  });
});

describe('VerificationEngine: hasHeardAnyClaim', () => {
  it('is false before any evidence and true after a source or a document', () => {
    expect(hasHeardAnyClaim(scenario, gathered({}))).toBe(false);
    expect(hasHeardAnyClaim(scenario, gathered({ heardFrom: { claim_a: ['npc_low'] } }))).toBe(
      true,
    );
    expect(hasHeardAnyClaim(scenario, gathered({ documents: ['doc_weak'] }))).toBe(true);
  });
});
