import { loadScenario, parseScenario } from '@viral/engine';
import fire from '@viral/scenarios/fire_talahiban.json';
import { describe, expect, it } from 'vitest';
import { draftFromScenario, draftToJson, removeChoice, removeSource } from './draft';
import { emptySelection, previewId, runPreview } from './preview';

/** T-021 in the editor: hidden items and reveals survive a round trip, and the preview respects them. */
const fresh = () => draftFromScenario(loadScenario(fire));
const npc = (draft: ReturnType<typeof fresh>, id: string) => {
  const found = draft.npcs.find((n) => n.id === id);
  if (!found) throw new Error(`no ${id}`);
  return found;
};

describe('Editor reveals on scenarios/fire_talahiban.json', () => {
  it('import → export gives the same JSON as the file, reveals and hidden flags included', () => {
    expect(draftToJson(fresh())).toEqual(fire);
    expect(parseScenario(JSON.stringify(draftToJson(fresh())))).toEqual(loadScenario(fire));
  });

  it("a reveal follows its target's renamed id", () => {
    const draft = fresh();
    npc(draft, 'npc_nena').id = 'npc_aling_nena';
    const berto = (draftToJson(draft)['npcs'] as { id: string; dialogue: unknown[] }[]).find(
      (n) => n.id === 'npc_berto',
    );
    expect(berto?.dialogue[0]).toMatchObject({ reveals: { npcs: ['npc_aling_nena'] } });
  });

  it('removing a source or a question removes the reveals that pointed at it', () => {
    const draft = fresh();
    removeSource(draft, npc(draft, 'npc_nena').key);
    expect(npc(draft, 'npc_berto').dialogue[0]?.reveals).toEqual([]);
    const jasmine = npc(draft, 'npc_jasmine');
    removeChoice(draft, jasmine.key, jasmine.dialogue[2]!.key);
    expect(npc(draft, 'npc_oscar').dialogue[1]?.reveals).toEqual([]);
    expect(jasmine.dialogue).toHaveLength(2);
  });

  it('the preview refuses a hidden question on its own, and accepts it once its reveal is ticked', () => {
    const draft = fresh();
    const scenario = loadScenario(draftToJson(draft));
    const followUp = npc(draft, 'npc_jasmine').dialogue[2]!.key;
    const alone = emptySelection();
    alone.asked.add(followUp);
    expect(runPreview(draft, scenario, alone).rejections.get(previewId.ask(followUp))).toBe(
      'NOT_REVEALED',
    );

    const withLead = emptySelection();
    withLead.asked.add(followUp);
    withLead.asked.add(npc(draft, 'npc_oscar').dialogue[1]!.key);
    const result = runPreview(draft, scenario, withLead);
    expect(result.rejections.size).toBe(0);
    expect(result.claims.find((c) => c.id === 'claim_children')?.state).toBe('HEARD_SINGLE_SOURCE');
  });

  it('a question revealed by an NPC later in the form still replays', () => {
    const draft = fresh();
    // Move the fire investigator (with the hidden follow-up) ahead of the paranormal expert.
    const jasmine = npc(draft, 'npc_jasmine');
    draft.npcs = [jasmine, ...draft.npcs.filter((n) => n !== jasmine)];
    const scenario = loadScenario(draftToJson(draft));
    const selection = emptySelection();
    selection.asked.add(jasmine.dialogue[2]!.key);
    selection.asked.add(npc(draft, 'npc_oscar').dialogue[1]!.key);
    expect(runPreview(draft, scenario, selection).rejections.size).toBe(0);
  });
});
