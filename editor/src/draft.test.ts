import { loadScenario, parseScenario } from '@viral/engine';
import mvp from '@viral/scenarios/mvp.json';
import { describe, expect, it } from 'vitest';
import {
  draftFromScenario,
  draftIssues,
  draftToJson,
  emptyDraft,
  exportScenario,
  importScenario,
  newChoice,
  newClaim,
  newDocument,
  newEvidence,
  newNpc,
  newOption,
  removeClaim,
  removeSource,
  toggleKey,
  type ScenarioDraft,
} from './draft';

/** A small valid draft built the way the form builds one. */
function authoredDraft(): ScenarioDraft {
  const draft = emptyDraft();
  Object.assign(draft, { id: 'demo', title: 'Demo', brief: 'Brief.', tip: 'Tip.' });
  const claim = newClaim(draft);
  claim.text = 'Something happened.';
  draft.claims.push(claim);
  const npc = newNpc(draft);
  npc.name = 'Ana';
  const choice = newChoice();
  Object.assign(choice, { angle: 'Ask', reply: 'It happened.', unlocks: [claim.key] });
  npc.dialogue.push(choice);
  draft.npcs.push(npc);
  const doc = newDocument(draft);
  Object.assign(doc, { title: 'Log', text: 'Log text.', strength: '3' });
  doc.stances[claim.key] = 'support';
  draft.documents.push(doc);
  const evidence = newEvidence();
  evidence.sourceKey = npc.key;
  claim.evidence.push(evidence);
  const option = newOption();
  Object.assign(option, { headline: 'It happened', claimKeys: [claim.key] });
  draft.publishOptions.push(option);
  return draft;
}

describe('Editor round trip on scenarios/mvp.json', () => {
  it('import → export → ScenarioLoader gives an equal Scenario', () => {
    const imported = importScenario(JSON.stringify(mvp));
    if (!imported.ok) throw new Error(JSON.stringify(imported.issues));
    const exported = exportScenario(imported.draft);
    if (!exported.ok) throw new Error(JSON.stringify(exported.issues));
    expect(parseScenario(exported.text)).toEqual(loadScenario(mvp));
  });

  it('exports the same JSON as the file, field for field', () => {
    const draft = draftFromScenario(loadScenario(mvp));
    expect(draftToJson(draft)).toEqual(mvp);
  });

  it('names the download after the scenario id, as pretty-printed JSON', () => {
    const exported = exportScenario(draftFromScenario(loadScenario(mvp)));
    expect(exported.ok && exported.filename).toBe(`${mvp.id}.json`);
    expect(exported.ok && exported.text).toMatch(/^\{\n {2}"id": /);
  });
});

describe('Editor import', () => {
  it('rejects text that is not JSON', () => {
    const result = importScenario('{ nope');
    expect(result.ok).toBe(false);
    expect(!result.ok && result.issues[0]?.path).toBe('(root)');
  });

  it('rejects a scenario the loader rejects, with the loader issues', () => {
    const broken = { ...mvp, npcs: [{ ...mvp.npcs[0], reliability: 'SOMETIMES' }] };
    const result = importScenario(JSON.stringify(broken));
    expect(!result.ok && result.issues).toContainEqual(
      expect.objectContaining({ path: 'npcs[0].reliability' }),
    );
  });
});

describe('Editor validation and export', () => {
  it('a new, empty draft lists the missing fields and cannot be exported', () => {
    const paths = draftIssues(emptyDraft()).map((issue) => issue.path);
    expect(paths).toEqual(expect.arrayContaining(['id', 'title', 'brief', 'tip']));
    expect(exportScenario(emptyDraft()).ok).toBe(false);
  });

  it('a draft authored in the form exports and loads', () => {
    const draft = authoredDraft();
    expect(draftIssues(draft)).toEqual([]);
    const exported = exportScenario(draft);
    expect(exported.ok && parseScenario(exported.text).claims[0]?.evidence[0]?.sourceId).toBe(
      'npc_1',
    );
  });

  it('reports a number field typed as text at its path', () => {
    const draft = authoredDraft();
    draft.npcs[0]!.interviewSlots = 'two';
    expect(draftIssues(draft)).toContainEqual({
      path: 'npcs[0].interviewSlots',
      message: 'must be an integer',
    });
  });

  it('reports an emptied required number as required, and omits an emptied optional one', () => {
    const draft = authoredDraft();
    draft.deadlineSeconds = ' ';
    draft.documentRequestSeconds = '';
    expect(draftIssues(draft)).toEqual([{ path: 'deadlineSeconds', message: 'is required' }]);
    expect(draftToJson(draft)).not.toHaveProperty('documentRequestSeconds');
  });

  it('reports evidence with no source chosen', () => {
    const draft = authoredDraft();
    draft.claims[0]!.evidence.push(newEvidence());
    expect(draftIssues(draft)).toContainEqual({
      path: 'claims[0].evidence[1].sourceId',
      message: 'must not be empty',
    });
  });

  it('reports a duplicate id', () => {
    const draft = authoredDraft();
    draft.documents[0]!.id = draft.npcs[0]!.id;
    expect(draftIssues(draft).map((issue) => issue.path)).toContain('documents[0].id');
  });

  it('keeps an optional flag unset, true, or false as authored', () => {
    const draft = authoredDraft();
    expect(draftToJson(draft)['npcs']).toEqual([expect.not.objectContaining({ exclusive: false })]);
    draft.npcs[0]!.exclusive = false;
    draft.npcs[0]!.anonymous = true;
    expect(draftToJson(draft)['npcs']).toEqual([
      expect.objectContaining({ exclusive: false, anonymous: true }),
    ]);
  });
});

describe('Editor references', () => {
  it('follow a renamed id', () => {
    const draft = authoredDraft();
    draft.claims[0]!.id = 'claim_renamed';
    draft.npcs[0]!.id = 'npc_renamed';
    const json = JSON.stringify(draftToJson(draft));
    expect(json).not.toContain('claim_1');
    expect(json).not.toContain('npc_1');
    expect(draftIssues(draft)).toEqual([]);
  });

  it('removing a claim removes every reference to it', () => {
    const draft = authoredDraft();
    removeClaim(draft, draft.claims[0]!.key);
    expect(draftIssues(draft)).toEqual([]);
    const json = draftToJson(draft);
    expect(json['publishOptions']).toEqual([{ headline: 'It happened', claimIds: [] }]);
    expect(json['documents']).toEqual([expect.objectContaining({ stanceMap: {} })]);
  });

  it('removing a source leaves its evidence row with no source, for the author to fix', () => {
    const draft = authoredDraft();
    removeSource(draft, draft.npcs[0]!.key);
    expect(draft.claims[0]!.evidence[0]!.sourceKey).toBe('');
    expect(draftIssues(draft).map((issue) => issue.path)).toContain(
      'claims[0].evidence[0].sourceId',
    );
  });

  it('new items get the first free id', () => {
    const draft = authoredDraft();
    expect([newNpc(draft).id, newDocument(draft).id, newClaim(draft).id]).toEqual([
      'npc_2',
      'doc_2',
      'claim_2',
    ]);
  });

  it('toggleKey adds once and removes', () => {
    expect(toggleKey(['a'], 'b', true)).toEqual(['a', 'b']);
    expect(toggleKey(['a', 'b'], 'a', true)).toEqual(['a', 'b']);
    expect(toggleKey(['a', 'b'], 'a', false)).toEqual(['b']);
  });
});
