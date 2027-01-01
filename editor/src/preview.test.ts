import { loadScenario } from '@viral/engine';
import mvp from '@viral/scenarios/mvp.json';
import { describe, expect, it } from 'vitest';
import { draftFromScenario, draftToJson, type ScenarioDraft } from './draft';
import { emptySelection, previewId, runPreview, type PreviewSelection } from './preview';

function setup() {
  const draft = draftFromScenario(loadScenario(mvp));
  const [ana, ramon] = draft.npcs;
  const [labLog, liftNotice] = draft.documents;
  const [liftedEarly, waterSafe] = draft.claims;
  return {
    draft,
    keys: {
      anaSaw: ana!.dialogue[0]!.key,
      anaPush: ana!.dialogue[1]!.key,
      ramonTank: ramon!.dialogue[0]!.key,
      ramonTrust: ramon!.dialogue[1]!.key,
      labLog: labLog!.key,
      liftNotice: liftNotice!.key,
      liftedEarly: liftedEarly!.key,
      waterSafe: waterSafe!.key,
    },
  };
}

/** Loads the draft as the editor does, then previews. */
function preview(draft: ScenarioDraft, selection: PreviewSelection) {
  const result = runPreview(draft, loadScenario(draftToJson(draft)), selection);
  return {
    states: Object.fromEntries(result.claims.map((claim) => [claim.id, claim.state])),
    rejections: result.rejections,
    round: result.round,
  };
}

describe('Editor preview on scenarios/mvp.json', () => {
  it('shows every claim UNHEARD before the player does anything', () => {
    const { draft } = setup();
    expect(preview(draft, emptySelection()).states).toEqual({
      claim_lifted_early: 'UNHEARD',
      claim_water_safe: 'UNHEARD',
    });
  });

  it('one question to Ana gives HEARD_SINGLE_SOURCE', () => {
    const { draft, keys } = setup();
    const selection = emptySelection();
    selection.asked.add(keys.anaSaw);
    expect(preview(draft, selection).states['claim_lifted_early']).toBe('HEARD_SINGLE_SOURCE');
  });

  it('Ana and Ramon cross-referenced give CORROBORATED', () => {
    const { draft, keys } = setup();
    const selection = emptySelection();
    selection.asked.add(keys.anaSaw).add(keys.ramonTank);
    selection.crossReferenced.add(keys.liftedEarly);
    expect(preview(draft, selection).states['claim_lifted_early']).toBe('CORROBORATED');
  });

  it('the lab log gives DOCUMENTED and costs the request time', () => {
    const { draft, keys } = setup();
    const selection = emptySelection();
    selection.documents.add(keys.labLog);
    const result = preview(draft, selection);
    expect(result.states['claim_lifted_early']).toBe('DOCUMENTED');
    expect(result.round.timeRemaining).toBe(mvp.deadlineSeconds - mvp.documentRequestSeconds);
  });

  it('the lift notice against Ramon gives CONTESTED, and a side can be chosen', () => {
    const { draft, keys } = setup();
    const selection = emptySelection();
    selection.asked.add(keys.ramonTrust);
    selection.documents.add(keys.liftNotice);
    selection.sides.set(keys.waterSafe, 'FALSE');
    const result = preview(draft, selection);
    expect(result.states['claim_water_safe']).toBe('CONTESTED');
    expect(result.round.chosenSides).toEqual({ claim_water_safe: 'FALSE' });
    expect(result.rejections.size).toBe(0);
  });

  it('reports what the engine refuses', () => {
    const { draft, keys } = setup();
    const selection = emptySelection();
    selection.asked.add(keys.anaSaw);
    selection.crossReferenced.add(keys.liftedEarly); // only one source
    selection.sides.set(keys.liftedEarly, 'TRUE'); // not contested
    const { rejections } = preview(draft, selection);
    expect(rejections.get(previewId.crossReference(keys.liftedEarly))).toBe('NOT_ENOUGH_SOURCES');
    expect(rejections.get(previewId.side(keys.liftedEarly))).toBe('NOT_CONTESTED');
  });

  it('reports a document the deadline leaves no time for', () => {
    const { draft, keys } = setup();
    draft.deadlineSeconds = '60';
    // Posts after a 60-second deadline would be invalid (T-035); this test is about documents.
    draft.rumours = [];
    const selection = emptySelection();
    selection.documents.add(keys.labLog).add(keys.liftNotice);
    const { rejections, states } = preview(draft, selection);
    expect(rejections.get(previewId.document(keys.liftNotice))).toBe('NOT_ENOUGH_TIME');
    expect(states['claim_water_safe']).toBe('UNHEARD');
  });

  it('follows scenario edits: a weaker lab log no longer documents the claim', () => {
    const { draft, keys } = setup();
    const selection = emptySelection();
    selection.documents.add(keys.labLog);
    draft.documents[0]!.strength = '2';
    expect(preview(draft, selection).states['claim_lifted_early']).toBe('HEARD_SINGLE_SOURCE');
  });

  it('keeps the ticks when an id is renamed', () => {
    const { draft, keys } = setup();
    const selection = emptySelection();
    selection.asked.add(keys.anaSaw);
    draft.claims[0]!.id = 'claim_renamed';
    draft.npcs[0]!.id = 'npc_renamed';
    expect(preview(draft, selection).states['claim_renamed']).toBe('HEARD_SINGLE_SOURCE');
  });
});
