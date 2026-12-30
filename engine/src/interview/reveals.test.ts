import { describe, expect, it } from 'vitest';
import { requestDocument, startRound, type RoundState } from '../round/controller';
import { hudSummary } from '../round/hud';
import { loadScenario, validateScenario } from '../scenario/loader';
import {
  askQuestion,
  canAsk,
  isChoiceAvailable,
  isDocumentAvailable,
  isNpcAvailable,
  startInterviews,
  type InterviewResult,
  type InterviewState,
} from './system';

/**
 * T-021 fixture. npc_a's choice 0 reveals npc_b, doc_b, and npc_a's hidden
 * choice 2; npc_a's choice 1 reveals npc_c's hidden choice 1 (another NPC).
 */
function input() {
  const choice = (angle: string, extra: object = {}) => ({
    angle,
    reply: `${angle}: reply.`,
    trustDelta: 0,
    unlocks: ['claim_a'],
    risk: 'low',
    ...extra,
  });
  return {
    id: 'reveals',
    title: 'Reveals',
    brief: 'A test scenario.',
    tip: 'Something happened.',
    deadlineSeconds: 300,
    interviewBudget: 10,
    npcs: [
      {
        id: 'npc_a',
        name: 'A',
        reliability: 'MEDIUM',
        interviewSlots: 3,
        dialogue: [
          choice('Lead', {
            reveals: {
              npcs: ['npc_b'],
              documents: ['doc_b'],
              choices: [{ npcId: 'npc_a', choiceIndex: 2 }],
            },
          }),
          choice('Other lead', { reveals: { choices: [{ npcId: 'npc_c', choiceIndex: 1 }] } }),
          choice('Follow-up', { hidden: true }),
        ],
      },
      {
        id: 'npc_b',
        name: 'B',
        reliability: 'HIGH',
        interviewSlots: 1,
        hidden: true,
        dialogue: [choice('Ask B')],
      },
      {
        id: 'npc_c',
        name: 'C',
        reliability: 'LOW',
        interviewSlots: 2,
        dialogue: [choice('Ask C'), choice('Ask C about the lead', { hidden: true })],
      },
    ],
    documents: [
      { id: 'doc_a', title: 'A', text: 'A.', strength: 3, stanceMap: { claim_a: 'support' } },
      {
        id: 'doc_b',
        title: 'B',
        text: 'B.',
        strength: 3,
        stanceMap: { claim_a: 'support' },
        hidden: true,
      },
    ],
    claims: [
      {
        id: 'claim_a',
        text: 'A is true.',
        truthStatus: 'TRUE',
        evidence: [{ sourceId: 'doc_a', stance: 'support', strength: 3 }],
        verificationRequired: true,
      },
    ],
    publishOptions: [{ headline: 'A happened', claimIds: ['claim_a'] }],
  };
}

const scenario = loadScenario(input());

function accepted(result: InterviewResult): InterviewState {
  if (!result.ok) throw new Error(`expected the question to be accepted, got ${result.reason}`);
  return result.state;
}

describe('T-021 reveals: at the start', () => {
  const state = startInterviews(scenario);

  it('hidden NPCs, documents, and choices are not available', () => {
    expect(isNpcAvailable(scenario, state, 'npc_a')).toBe(true);
    expect(isNpcAvailable(scenario, state, 'npc_b')).toBe(false);
    expect(isDocumentAvailable(scenario, state, 'doc_a')).toBe(true);
    expect(isDocumentAvailable(scenario, state, 'doc_b')).toBe(false);
    expect(isChoiceAvailable(scenario, state, 'npc_a', 0)).toBe(true);
    expect(isChoiceAvailable(scenario, state, 'npc_a', 2)).toBe(false);
  });

  it('refuses to interview a hidden NPC', () => {
    const result = askQuestion(scenario, state, 'npc_b', 0);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('NOT_REVEALED');
      expect(result.state).toBe(state);
    }
  });

  it('refuses to ask a hidden choice', () => {
    const result = askQuestion(scenario, state, 'npc_a', 2);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('NOT_REVEALED');
    expect(canAsk(scenario, state, 'npc_c', 1)).toBe(false);
  });

  it('refuses to request a hidden document', () => {
    const round = startRound(scenario);
    const result = requestDocument(scenario, round, 'doc_b');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('NOT_REVEALED');
      expect(result.state).toBe(round);
    }
  });

  it('the HUD lists only NPCs in the newsroom', () => {
    expect(hudSummary(scenario, startRound(scenario)).npcs.map((n) => n.npcId)).toEqual([
      'npc_a',
      'npc_c',
    ]);
  });
});

describe('T-021 reveals: after asking', () => {
  it('a choice reveals an NPC, a document, and a follow-up choice, and reports them once', () => {
    const result = askQuestion(scenario, startInterviews(scenario), 'npc_a', 0);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.newlyRevealed).toEqual({
      npcs: ['npc_b'],
      documents: ['doc_b'],
      choices: [{ npcId: 'npc_a', choiceIndex: 2 }],
    });
    const state = result.state;
    expect(canAsk(scenario, state, 'npc_b', 0)).toBe(true);
    expect(canAsk(scenario, state, 'npc_a', 2)).toBe(true);
    expect(isDocumentAvailable(scenario, state, 'doc_b')).toBe(true);
  });

  it("a choice can reveal another NPC's question", () => {
    const state = accepted(askQuestion(scenario, startInterviews(scenario), 'npc_a', 1));
    expect(canAsk(scenario, state, 'npc_c', 1)).toBe(true);
    expect(canAsk(scenario, state, 'npc_a', 2)).toBe(false);
  });

  it('the revealed document can be requested, and the revealed NPC joins the HUD', () => {
    const start = startRound(scenario);
    const asked = askQuestion(scenario, start.interview, 'npc_a', 0);
    if (!asked.ok) throw new Error('expected the question to be accepted');
    const round: RoundState = { ...start, interview: asked.state };
    expect(requestDocument(scenario, round, 'doc_b').ok).toBe(true);
    expect(hudSummary(scenario, round).npcs.map((n) => n.npcId)).toEqual([
      'npc_a',
      'npc_b',
      'npc_c',
    ]);
  });

  it('a hidden choice of a hidden NPC needs both revealed', () => {
    const raw = input();
    const b = raw.npcs[1];
    if (!b) throw new Error('fixture');
    b.dialogue.push({
      angle: 'Secret',
      reply: 'Secret.',
      trustDelta: 0,
      unlocks: [],
      risk: 'low',
      hidden: true,
    } as (typeof b.dialogue)[number]);
    const c = raw.npcs[2];
    if (!c) throw new Error('fixture');
    (c.dialogue[0] as Record<string, unknown>)['reveals'] = {
      choices: [{ npcId: 'npc_b', choiceIndex: 1 }],
    };
    const both = loadScenario(raw);
    const choiceOnly = accepted(askQuestion(both, startInterviews(both), 'npc_c', 0));
    expect(canAsk(both, choiceOnly, 'npc_b', 1)).toBe(false);
    const npcToo = accepted(askQuestion(both, choiceOnly, 'npc_a', 0));
    expect(canAsk(both, npcToo, 'npc_b', 1)).toBe(true);
  });
});

describe('T-021 reveals: ScenarioLoader', () => {
  const issues = (raw: unknown) => {
    const result = validateScenario(raw);
    return result.ok ? [] : result.issues.map((i) => `${i.path}: ${i.message}`);
  };

  it('scenarios without the new fields still load', () => {
    const raw = input();
    expect(issues(raw)).toEqual([]);
  });

  it('rejects reveals of unknown or visible targets', () => {
    const raw = input();
    const lead = raw.npcs[0]?.dialogue[0] as Record<string, unknown>;
    lead['reveals'] = {
      npcs: ['npc_x', 'npc_c', 'npc_b'],
      documents: ['doc_x', 'doc_a', 'doc_b'],
      choices: [
        { npcId: 'npc_x', choiceIndex: 0 },
        { npcId: 'npc_a', choiceIndex: 9 },
        { npcId: 'npc_a', choiceIndex: 1 },
        { npcId: 'npc_a', choiceIndex: 2 },
      ],
    };
    expect(issues(raw)).toEqual([
      'npcs[0].dialogue[0].reveals.npcs[0]: references undefined NPC "npc_x"',
      'npcs[0].dialogue[0].reveals.npcs[1]: reveals NPC "npc_c", which is not hidden',
      'npcs[0].dialogue[0].reveals.documents[0]: references undefined document "doc_x"',
      'npcs[0].dialogue[0].reveals.documents[1]: reveals document "doc_a", which is not hidden',
      'npcs[0].dialogue[0].reveals.choices[0].npcId: references undefined NPC "npc_x"',
      'npcs[0].dialogue[0].reveals.choices[1].choiceIndex: "npc_a" has no dialogue choice 9',
      'npcs[0].dialogue[0].reveals.choices[2]: reveals a dialogue choice of "npc_a" that is not hidden',
    ]);
  });

  it('rejects hidden items that nothing reveals', () => {
    const raw = input();
    delete (raw.npcs[0]?.dialogue[0] as Record<string, unknown>)['reveals'];
    expect(issues(raw)).toEqual([
      'npcs[0].dialogue[2].hidden: is hidden, but no dialogue choice reveals it',
      'npcs[1].hidden: is hidden, but no dialogue choice reveals it',
      'documents[1].hidden: is hidden, but no dialogue choice reveals it',
    ]);
  });

  it('rejects a malformed reveals field', () => {
    const raw = input();
    (raw.npcs[0]?.dialogue[0] as Record<string, unknown>)['reveals'] = {
      npcs: 'npc_b',
      choices: [{ npcId: 'npc_a', choiceIndex: -1 }],
    };
    const found = issues(raw);
    expect(found.some((m) => m.startsWith('npcs[0].dialogue[0].reveals.npcs'))).toBe(true);
    expect(
      found.some((m) => m.startsWith('npcs[0].dialogue[0].reveals.choices[0].choiceIndex')),
    ).toBe(true);
  });
});
