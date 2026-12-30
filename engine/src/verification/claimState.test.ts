import { describe, expect, it } from 'vitest';
import { computeClaimState } from './claimState';

describe('VerificationEngine: computeClaimState', () => {
  it('is UNHEARD when no source has told the player the claim', () => {
    expect(computeClaimState([])).toBe('UNHEARD');
  });

  it('is HEARD_SINGLE_SOURCE with one source', () => {
    expect(computeClaimState(['npc_a'])).toBe('HEARD_SINGLE_SOURCE');
  });
});
