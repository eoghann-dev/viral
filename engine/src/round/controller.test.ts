import { describe, expect, it } from 'vitest';
import mvp from '@viral/scenarios/mvp.json';
import { loadScenario } from '../scenario/loader';
import type { Scenario } from '../scenario/types';
import { claimStateOf } from '../verification/claimState';
import {
  ask,
  canCrossReference,
  canRequestDocument,
  crossReference,
  documentRequestCost,
  evidenceOf,
  isPastDeadline,
  requestDocument,
  ROUND_CONFIG,
  startRound,
  tick,
  type DocumentResult,
  type RoundState,
} from './controller';

function fixture(documentRequestSeconds?: number): Scenario {
  return loadScenario({
    id: 'fixture',
    title: 'Fixture',
    brief: 'A test scenario.',
    tip: 'Something happened.',
    deadlineSeconds: 100,
    interviewBudget: 6,
    ...(documentRequestSeconds === undefined ? {} : { documentRequestSeconds }),
    npcs: [
      {
        id: 'npc_a',
        name: 'A',
        reliability: 'LOW',
        interviewSlots: 1,
        dialogue: [
          { angle: 'Ask', reply: 'Yes.', trustDelta: 1, unlocks: ['claim_a'], risk: 'low' },
        ],
      },
      {
        id: 'npc_b',
        name: 'B',
        reliability: 'MEDIUM',
        interviewSlots: 2,
        dialogue: [
          { angle: 'Ask', reply: 'Also yes.', trustDelta: 0, unlocks: ['claim_b'], risk: 'low' },
          {
            angle: 'Ask more',
            reply: 'Still yes.',
            trustDelta: 0,
            unlocks: ['claim_b'],
            risk: 'low',
          },
        ],
      },
      {
        id: 'npc_c',
        name: 'C',
        reliability: 'LOW',
        interviewSlots: 1,
        dialogue: [
          { angle: 'Ask', reply: 'Mm.', trustDelta: 0, unlocks: ['claim_b'], risk: 'low' },
        ],
      },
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
    claims: ['claim_a', 'claim_b'].map((id) => ({
      id,
      text: `${id} is true.`,
      truthStatus: 'TRUE',
      evidence: [],
      verificationRequired: true,
    })),
    publishOptions: [],
  });
}

const scenario = fixture(40);

function accepted(result: DocumentResult): RoundState {
  if (!result.ok) throw new Error(`expected the request to be accepted, got ${result.reason}`);
  return result.state;
}

describe('RoundController: deadline', () => {
  it("starts with the scenario's full deadline and nothing gathered", () => {
    expect(startRound(scenario)).toMatchObject({ timeRemaining: 100, documents: [] });
    expect(startRound(scenario).interview.budget).toBe(6);
  });

  it('counts down with tick and stops at 0', () => {
    let state = tick(startRound(scenario), 30);
    expect(state.timeRemaining).toBe(70);
    state = tick(state, 500);
    expect(state.timeRemaining).toBe(0);
    expect(isPastDeadline(state)).toBe(true);
  });

  it('ignores a zero or negative tick', () => {
    const state = startRound(scenario);
    expect(tick(state, 0)).toBe(state);
    expect(tick(state, -5)).toBe(state);
  });
});

describe('RoundController: requestDocument', () => {
  it('deducts the time cost and adds the document to gathered evidence', () => {
    const before = startRound(scenario);
    const result = requestDocument(scenario, before, 'doc_strong');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.id).toBe('doc_strong');
    expect(result.state.timeRemaining).toBe(60);
    expect(result.state.documents).toEqual(['doc_strong']);
    expect(before).toEqual(startRound(scenario)); // input not mutated
  });

  it('makes the supported claim DOCUMENTED and reports it as newly heard', () => {
    const result = requestDocument(scenario, startRound(scenario), 'doc_strong');
    expect(result.ok && result.newlyHeard).toEqual(['claim_a']);
    expect(claimStateOf(scenario, evidenceOf(result.state), 'claim_a')).toBe('DOCUMENTED');
  });

  it('does not report a claim already heard from an NPC as newly heard', () => {
    const round = ask(scenario, startRound(scenario), 'npc_a', 0).state;
    const result = requestDocument(scenario, round, 'doc_strong');
    expect(result.ok && result.newlyHeard).toEqual([]);
  });

  it('reads the cost from the scenario, or the config default when it sets none', () => {
    expect(documentRequestCost(fixture(40))).toBe(40);
    expect(documentRequestCost(fixture())).toBe(ROUND_CONFIG.documentRequestSeconds);
    expect(ROUND_CONFIG.documentRequestSeconds).toBe(45);
  });

  it('accepts a request that uses exactly the time left', () => {
    const state = tick(startRound(scenario), 60); // 40 left, cost 40
    expect(accepted(requestDocument(scenario, state, 'doc_strong')).timeRemaining).toBe(0);
  });

  it('rejects a request with too little time left, leaving the state unchanged', () => {
    const state = tick(startRound(scenario), 61); // 39 left, cost 40
    expect(requestDocument(scenario, state, 'doc_strong')).toEqual({
      ok: false,
      state,
      reason: 'NOT_ENOUGH_TIME',
    });
    expect(canRequestDocument(scenario, state, 'doc_strong')).toBe(false);
  });

  it('rejects requesting the same document twice', () => {
    const state = accepted(requestDocument(scenario, startRound(scenario), 'doc_strong'));
    expect(requestDocument(scenario, state, 'doc_strong')).toEqual({
      ok: false,
      state,
      reason: 'ALREADY_REQUESTED',
    });
  });

  it('rejects an unknown document', () => {
    const state = startRound(scenario);
    expect(requestDocument(scenario, state, 'doc_x')).toEqual({
      ok: false,
      state,
      reason: 'UNKNOWN_DOCUMENT',
    });
  });
});

describe('RoundController: ask', () => {
  it('applies the InterviewSystem and costs no time', () => {
    const result = ask(scenario, startRound(scenario), 'npc_a', 0);
    expect(result.ok).toBe(true);
    expect(result.state.timeRemaining).toBe(100);
    expect(result.state.interview.budget).toBe(5);
    expect(claimStateOf(scenario, evidenceOf(result.state), 'claim_a')).toBe('HEARD_SINGLE_SOURCE');
  });

  it('passes on an InterviewSystem rejection with the state unchanged', () => {
    const state = ask(scenario, startRound(scenario), 'npc_a', 0).state;
    expect(ask(scenario, state, 'npc_a', 0)).toEqual({
      ok: false,
      state,
      reason: 'NPC_SLOTS_EXHAUSTED',
    });
  });
});

/** Asks each (npcId, choiceIndex) in turn, failing the test on a rejection. */
function asked(state: RoundState, ...questions: [string, number][]): RoundState {
  return questions.reduce((round, [npcId, index]) => {
    const result = ask(scenario, round, npcId, index);
    if (!result.ok)
      throw new Error(`expected ${npcId}[${index}] to be accepted, got ${result.reason}`);
    return result.state;
  }, state);
}

describe('RoundController: crossReference', () => {
  it('links two independent sources (LOW + MEDIUM) and the claim becomes CORROBORATED', () => {
    const before = asked(startRound(scenario), ['npc_c', 0], ['npc_b', 0]);
    expect(claimStateOf(scenario, evidenceOf(before), 'claim_b')).toBe('HEARD_SINGLE_SOURCE');
    const result = crossReference(scenario, before, 'claim_b');
    expect(result.ok && result.claimState).toBe('CORROBORATED');
    expect(result.state.crossReferenced).toEqual({ claim_b: ['npc_c', 'npc_b'] });
    expect(claimStateOf(scenario, evidenceOf(result.state), 'claim_b')).toBe('CORROBORATED');
  });

  it('is free: it costs no time and no interview budget', () => {
    const before = asked(startRound(scenario), ['npc_c', 0], ['npc_b', 0]);
    const after = crossReference(scenario, before, 'claim_b').state;
    expect(after.timeRemaining).toBe(before.timeRemaining);
    expect(after.interview).toBe(before.interview);
  });

  it('rejects a claim heard twice from the same NPC: it stays HEARD_SINGLE_SOURCE', () => {
    const state = asked(startRound(scenario), ['npc_b', 0], ['npc_b', 1]);
    expect(state.interview.heardFrom['claim_b']).toEqual(['npc_b']);
    expect(crossReference(scenario, state, 'claim_b')).toEqual({
      ok: false,
      state,
      reason: 'NOT_ENOUGH_SOURCES',
    });
    expect(claimStateOf(scenario, evidenceOf(state), 'claim_b')).toBe('HEARD_SINGLE_SOURCE');
  });

  it('rejects cross-referencing again until a new source is heard', () => {
    const state = crossReference(
      scenario,
      asked(startRound(scenario), ['npc_c', 0], ['npc_b', 0]),
      'claim_b',
    ).state;
    expect(canCrossReference(scenario, state, 'claim_b')).toBe(false);
    expect(crossReference(scenario, state, 'claim_b')).toMatchObject({ reason: 'NOTHING_NEW' });
  });

  it('a source heard after cross-referencing is not linked until the claim is cross-referenced again', () => {
    let state = asked(startRound(scenario), ['npc_b', 0], ['npc_c', 0]);
    state = { ...state, crossReferenced: { claim_b: ['npc_b'] } };
    expect(canCrossReference(scenario, state, 'claim_b')).toBe(true);
    expect(claimStateOf(scenario, evidenceOf(state), 'claim_b')).toBe('HEARD_SINGLE_SOURCE');
  });

  it('rejects an unknown claim', () => {
    const state = startRound(scenario);
    expect(crossReference(scenario, state, 'claim_x')).toMatchObject({ reason: 'UNKNOWN_CLAIM' });
  });
});

describe('RoundController on scenarios/mvp.json', () => {
  it('Ana (LOW) and Ramon (MEDIUM), cross-referenced, corroborate the claim', () => {
    const mvpScenario = loadScenario(mvp);
    let state = ask(mvpScenario, startRound(mvpScenario), 'npc_ana', 0).state;
    state = ask(mvpScenario, state, 'npc_ramon', 0).state;
    const result = crossReference(mvpScenario, state, 'claim_lifted_early');
    expect(result.ok && result.claimState).toBe('CORROBORATED');
  });

  it('requesting the lab log costs 45 s and documents the claim', () => {
    const mvpScenario = loadScenario(mvp);
    const state = accepted(requestDocument(mvpScenario, startRound(mvpScenario), 'doc_lab_log'));
    expect(state.timeRemaining).toBe(mvpScenario.deadlineSeconds - 45);
    expect(claimStateOf(mvpScenario, evidenceOf(state), 'claim_lifted_early')).toBe('DOCUMENTED');
  });
});
