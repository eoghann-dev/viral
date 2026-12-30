import { describe, expect, it } from 'vitest';
import mvp from '@viral/scenarios/mvp.json';
import { loadScenario } from './loader';

describe('scenarios/mvp.json', () => {
  const scenario = loadScenario(mvp);

  it('loads without validation errors', () => {
    expect(scenario.id).toBe('mvp_water_advisory');
    expect(scenario.title).toBe('The Barangay Water Advisory');
  });

  it('has one tip, two NPCs (LOW and MEDIUM), two claims, two documents, and two publish options', () => {
    expect(scenario.tip).not.toBe('');
    expect(scenario.npcs.map((npc) => [npc.id, npc.reliability])).toEqual([
      ['npc_ana', 'LOW'],
      ['npc_ramon', 'MEDIUM'],
    ]);
    expect(scenario.claims.map((claim) => [claim.id, claim.truthStatus])).toEqual([
      ['claim_lifted_early', 'TRUE'],
      ['claim_water_safe', 'CONTESTED'],
    ]);
    expect(scenario.documents.map((doc) => doc.id)).toEqual(['doc_lab_log', 'doc_lift_notice']);
    expect(scenario.publishOptions.map((option) => option.claimIds)).toEqual([
      ['claim_lifted_early'],
      ['claim_water_safe'],
    ]);
  });
});
