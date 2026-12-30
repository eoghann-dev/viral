import { describe, expect, it } from 'vitest';
import mvp from '@viral/scenarios/mvp.json';
import { loadScenario } from '../scenario/loader';
import type { Scenario } from '../scenario/types';
import { claimStateOf as stateWithEvidence } from '../verification/claimState';
import {
  askQuestion,
  canAsk,
  remainingSlots,
  startInterviews,
  type InterviewResult,
  type InterviewState,
} from './system';

/** Two NPCs, three claims; budget 2 so it runs out before the NPCs' slots do. */
const scenario: Scenario = loadScenario({
  id: 'fixture',
  title: 'Fixture',
  brief: 'A test scenario.',
  tip: 'Something happened.',
  deadlineSeconds: 300,
  interviewBudget: 2,
  npcs: [
    {
      id: 'npc_a',
      name: 'A',
      reliability: 'LOW',
      interviewSlots: 3,
      dialogue: [
        {
          angle: 'Ask nicely',
          reply: 'It was lifted.',
          trustDelta: 1,
          unlocks: ['claim_a'],
          risk: 'low',
        },
        {
          angle: 'Press hard',
          reply: 'Fine, both.',
          trustDelta: -2,
          unlocks: ['claim_a', 'claim_b'],
          risk: 'high',
        },
        { angle: 'Small talk', reply: 'Nice weather.', trustDelta: 0, unlocks: [], risk: 'low' },
      ],
    },
    {
      id: 'npc_b',
      name: 'B',
      reliability: 'HIGH',
      interviewSlots: 1,
      dialogue: [
        { angle: 'Ask', reply: 'No comment.', trustDelta: 0, unlocks: ['claim_c'], risk: 'low' },
        { angle: 'Ask again', reply: 'Still no.', trustDelta: 0, unlocks: [], risk: 'low' },
      ],
    },
  ],
  documents: [],
  claims: ['claim_a', 'claim_b', 'claim_c'].map((id) => ({
    id,
    text: `${id} is true.`,
    truthStatus: 'TRUE',
    evidence: [],
    verificationRequired: false,
  })),
  publishOptions: [],
});

/** A claim's state from interviews alone (no documents requested). */
function claimStateOf(state: InterviewState, claimId: string) {
  return stateWithEvidence(
    scenario,
    { heardFrom: state.heardFrom, documents: [], crossReferenced: {}, chosenSides: {} },
    claimId,
  );
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

function accepted(result: InterviewResult): InterviewState {
  if (!result.ok) throw new Error(`expected the question to be accepted, got ${result.reason}`);
  return result.state;
}

describe('InterviewSystem: startInterviews', () => {
  it('starts with the full budget, zero trust, and nothing heard', () => {
    const state = startInterviews(scenario);
    expect(state.budget).toBe(2);
    expect(state.trust).toEqual({ npc_a: 0, npc_b: 0 });
    expect(state.asked).toEqual([]);
    expect(claimStateOf(state, 'claim_a')).toBe('UNHEARD');
  });
});

describe('InterviewSystem: askQuestion', () => {
  it('spends one budget, applies the trust delta, unlocks claims, and returns the reply', () => {
    const result = askQuestion(scenario, startInterviews(scenario), 'npc_a', 0);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.reply).toBe('It was lifted.');
    expect(result.newlyHeard).toEqual(['claim_a']);
    expect(result.state.budget).toBe(1);
    expect(result.state.trust).toEqual({ npc_a: 1, npc_b: 0 });
    expect(result.state.heardFrom).toEqual({ claim_a: ['npc_a'] });
  });

  it('applies a negative trust delta', () => {
    const state = accepted(askQuestion(scenario, startInterviews(scenario), 'npc_a', 1));
    expect(state.trust['npc_a']).toBe(-2);
  });

  it('does not mutate the scenario or the input state', () => {
    const before = deepFreeze(startInterviews(scenario));
    const snapshot = JSON.parse(JSON.stringify(before)) as InterviewState;
    deepFreeze(scenario);
    const after = accepted(askQuestion(scenario, before, 'npc_a', 0));
    expect(before).toEqual(snapshot);
    expect(after).not.toBe(before);
  });

  it('records a claim heard from the same NPC twice under one source', () => {
    let state = accepted(askQuestion(scenario, startInterviews(scenario), 'npc_a', 0));
    const result = askQuestion(scenario, state, 'npc_a', 1);
    state = accepted(result);
    expect(state.heardFrom).toEqual({ claim_a: ['npc_a'], claim_b: ['npc_a'] });
    expect(result.ok && result.newlyHeard).toEqual(['claim_b']);
  });

  it('awards no points: the state has no score field (F3)', () => {
    const state = accepted(askQuestion(scenario, startInterviews(scenario), 'npc_a', 0));
    expect(Object.keys(state).sort()).toEqual([
      'asked',
      'budget',
      'heardFrom',
      'revealed',
      'trust',
    ]);
  });
});

describe('InterviewSystem: claim states', () => {
  it('an unlocked claim with one source is HEARD_SINGLE_SOURCE', () => {
    const state = accepted(askQuestion(scenario, startInterviews(scenario), 'npc_a', 0));
    expect(claimStateOf(state, 'claim_a')).toBe('HEARD_SINGLE_SOURCE');
  });

  it('a claim not yet unlocked is UNHEARD', () => {
    const state = accepted(askQuestion(scenario, startInterviews(scenario), 'npc_a', 0));
    expect(claimStateOf(state, 'claim_b')).toBe('UNHEARD');
    expect(claimStateOf(state, 'claim_c')).toBe('UNHEARD');
  });
});

describe('InterviewSystem: rejections leave the state unchanged', () => {
  it('rejects a further choice when the budget is 0', () => {
    let state = startInterviews(scenario);
    state = accepted(askQuestion(scenario, state, 'npc_a', 0));
    state = accepted(askQuestion(scenario, state, 'npc_a', 2));
    expect(state.budget).toBe(0);

    const result = askQuestion(scenario, state, 'npc_b', 0);
    expect(result).toEqual({ ok: false, state, reason: 'BUDGET_EXHAUSTED' });
    expect(result.state).toBe(state);
    expect(canAsk(scenario, state, 'npc_b', 0)).toBe(false);
  });

  it("rejects a question once the NPC's interview slots are used", () => {
    const state = accepted(askQuestion(scenario, startInterviews(scenario), 'npc_b', 0));
    expect(remainingSlots(scenario.npcs[1]!, state)).toBe(0);
    const result = askQuestion(scenario, state, 'npc_b', 1);
    expect(result).toEqual({ ok: false, state, reason: 'NPC_SLOTS_EXHAUSTED' });
  });

  it('rejects asking the same choice twice', () => {
    const state = accepted(askQuestion(scenario, startInterviews(scenario), 'npc_a', 0));
    expect(askQuestion(scenario, state, 'npc_a', 0)).toEqual({
      ok: false,
      state,
      reason: 'ALREADY_ASKED',
    });
  });

  it('rejects an unknown NPC or choice', () => {
    const state = startInterviews(scenario);
    expect(askQuestion(scenario, state, 'npc_x', 0)).toMatchObject({
      ok: false,
      reason: 'UNKNOWN_NPC',
    });
    expect(askQuestion(scenario, state, 'npc_a', 9)).toMatchObject({
      ok: false,
      reason: 'UNKNOWN_CHOICE',
    });
  });
});

describe('InterviewSystem on scenarios/mvp.json', () => {
  it('hears the claim from Ana', () => {
    const mvpScenario = loadScenario(mvp);
    const result = askQuestion(mvpScenario, startInterviews(mvpScenario), 'npc_ana', 0);
    expect(result.ok).toBe(true);
    expect(
      stateWithEvidence(
        mvpScenario,
        { heardFrom: result.state.heardFrom, documents: [], crossReferenced: {}, chosenSides: {} },
        'claim_lifted_early',
      ),
    ).toBe('HEARD_SINGLE_SOURCE');
    expect(result.state.budget).toBe(mvpScenario.interviewBudget - 1);
  });
});
