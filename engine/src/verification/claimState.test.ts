import { describe, expect, it } from 'vitest';
import { loadScenario } from '../scenario/loader';
import { claimStateOf, computeClaimState, hasHeardAnyClaim } from './claimState';

describe('VerificationEngine: computeClaimState', () => {
  it('is UNHEARD with no evidence', () => {
    expect(computeClaimState({ sources: [], documents: [] })).toBe('UNHEARD');
  });

  it('is HEARD_SINGLE_SOURCE with one source', () => {
    expect(computeClaimState({ sources: ['npc_a'], documents: [] })).toBe('HEARD_SINGLE_SOURCE');
  });

  it('is DOCUMENTED with a supporting document of strength 3', () => {
    expect(
      computeClaimState({ sources: [], documents: [{ strength: 3, stance: 'support' }] }),
    ).toBe('DOCUMENTED');
  });

  it('is DOCUMENTED when a source and a strength-3 supporting document agree', () => {
    expect(
      computeClaimState({ sources: ['npc_a'], documents: [{ strength: 3, stance: 'support' }] }),
    ).toBe('DOCUMENTED');
  });

  it('is not DOCUMENTED with a supporting document of strength 2 on its own', () => {
    expect(
      computeClaimState({ sources: [], documents: [{ strength: 2, stance: 'support' }] }),
    ).toBe('HEARD_SINGLE_SOURCE');
  });

  it('is not DOCUMENTED with two weak supporting documents', () => {
    const weak = { strength: 2, stance: 'support' } as const;
    expect(computeClaimState({ sources: ['npc_a'], documents: [weak, weak] })).toBe(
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

const scenario = loadScenario({
  id: 'fixture',
  title: 'Fixture',
  brief: 'A test scenario.',
  tip: 'Something happened.',
  deadlineSeconds: 300,
  interviewBudget: 6,
  npcs: [],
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
  claims: ['claim_a', 'claim_b'].map((id) => ({
    id,
    text: `${id} is true.`,
    truthStatus: 'TRUE',
    evidence: [],
    verificationRequired: true,
  })),
  publishOptions: [],
});

describe('VerificationEngine: claimStateOf', () => {
  it("reads each requested document's strength and stance on the claim", () => {
    const evidence = { heardFrom: {}, documents: ['doc_strong', 'doc_weak'] };
    expect(claimStateOf(scenario, evidence, 'claim_a')).toBe('DOCUMENTED');
    expect(claimStateOf(scenario, evidence, 'claim_b')).toBe('HEARD_SINGLE_SOURCE');
  });

  it('ignores documents not yet requested', () => {
    expect(claimStateOf(scenario, { heardFrom: {}, documents: [] }, 'claim_a')).toBe('UNHEARD');
  });
});

describe('VerificationEngine: hasHeardAnyClaim', () => {
  it('is false before any evidence and true after a source or a document', () => {
    expect(hasHeardAnyClaim(scenario, { heardFrom: {}, documents: [] })).toBe(false);
    expect(hasHeardAnyClaim(scenario, { heardFrom: { claim_a: ['npc_a'] }, documents: [] })).toBe(
      true,
    );
    expect(hasHeardAnyClaim(scenario, { heardFrom: {}, documents: ['doc_weak'] })).toBe(true);
  });
});
