import { describe, expect, it } from 'vitest';
import { computeClaimState, hasHeardAnyClaim } from './claimState';

describe('VerificationEngine: computeClaimState', () => {
  it('is UNHEARD when no source has told the player the claim', () => {
    expect(computeClaimState([])).toBe('UNHEARD');
  });

  it('is HEARD_SINGLE_SOURCE with one source', () => {
    expect(computeClaimState(['npc_a'])).toBe('HEARD_SINGLE_SOURCE');
  });
});

describe('VerificationEngine: hasHeardAnyClaim', () => {
  it('is false before any claim is heard and true after', () => {
    expect(hasHeardAnyClaim({ heardFrom: {} })).toBe(false);
    expect(hasHeardAnyClaim({ heardFrom: { claim_a: ['npc_a'] } })).toBe(true);
  });
});
