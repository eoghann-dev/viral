import { describe, expect, it } from 'vitest';
import mvp from '@viral/scenarios/mvp.json';
import { loadScenario } from './loader';

describe('scenarios/mvp.json', () => {
  const scenario = loadScenario(mvp);

  it('loads without validation errors', () => {
    expect(scenario.id).toBe('mvp_water_advisory');
    expect(scenario.title).toBe('The Barangay Water Advisory');
  });

  it('has one tip, NPC, claim, document, and publish option', () => {
    expect(scenario.tip).not.toBe('');
    expect(scenario.npcs.map((npc) => npc.id)).toEqual(['npc_ana']);
    expect(scenario.claims.map((claim) => claim.id)).toEqual(['claim_lifted_early']);
    expect(scenario.documents.map((doc) => doc.id)).toEqual(['doc_lab_log']);
    expect(scenario.publishOptions).toHaveLength(1);
    expect(scenario.publishOptions[0]?.claimIds).toEqual(['claim_lifted_early']);
  });
});
