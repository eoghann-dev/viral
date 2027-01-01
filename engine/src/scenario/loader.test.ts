import { describe, expect, it } from 'vitest';
import {
  loadScenario,
  parseScenario,
  ScenarioValidationError,
  validateScenario,
  type ScenarioIssue,
} from './loader';

/** A small valid scenario; each test gets a fresh copy to break. */
function validInput() {
  return {
    id: 'fixture',
    title: 'Fixture',
    brief: 'A test scenario.',
    tip: 'Something happened.',
    deadlineSeconds: 300,
    interviewBudget: 6,
    npcs: [
      {
        id: 'npc_a',
        name: 'A',
        reliability: 'MEDIUM',
        interviewSlots: 2,
        dialogue: [
          { angle: 'Ask', reply: 'Yes.', trustDelta: 1, unlocks: ['claim_a'], risk: 'low' },
        ],
      },
    ],
    documents: [
      {
        id: 'doc_a',
        title: 'Record A',
        text: 'Record.',
        strength: 3,
        stanceMap: { claim_a: 'support' },
      },
    ],
    claims: [
      {
        id: 'claim_a',
        text: 'A is true.',
        truthStatus: 'TRUE',
        evidence: [
          { sourceId: 'npc_a', stance: 'support', strength: 1 },
          { sourceId: 'doc_a', stance: 'support', strength: 3 },
        ],
        verificationRequired: true,
      },
    ],
    publishOptions: [{ headline: 'A happened', claimIds: ['claim_a'] }],
  };
}

/** Loads `input`, expecting failure, and returns the reported issues. */
function issuesOf(input: unknown): readonly ScenarioIssue[] {
  const result = validateScenario(input);
  if (result.ok) throw new Error('expected the scenario to be invalid');
  return result.issues;
}

describe('ScenarioLoader: valid input', () => {
  it('returns a typed Scenario with every object', () => {
    const scenario = loadScenario(validInput());
    expect(scenario.id).toBe('fixture');
    expect(scenario.npcs[0]?.reliability).toBe('MEDIUM');
    expect(scenario.npcs[0]?.dialogue[0]?.unlocks).toEqual(['claim_a']);
    expect(scenario.documents[0]?.stanceMap).toEqual({ claim_a: 'support' });
    expect(scenario.claims[0]?.evidence).toHaveLength(2);
    expect(scenario.publishOptions[0]?.claimIds).toEqual(['claim_a']);
  });

  it('leaves absent optional fields out and keeps present ones', () => {
    expect(loadScenario(validInput())).not.toHaveProperty('documentRequestSeconds');
    expect(loadScenario(validInput()).npcs[0]).not.toHaveProperty('exclusive');
    expect(loadScenario(validInput()).npcs[0]).not.toHaveProperty('anonymous');

    const input = { ...validInput(), documentRequestSeconds: 45, accuracyThreshold: 0.8 };
    input.npcs[0] = {
      ...input.npcs[0]!,
      exclusive: true,
      anonymous: true,
    } as (typeof input.npcs)[0];
    const scenario = loadScenario(input);
    expect(scenario.documentRequestSeconds).toBe(45);
    expect(scenario.accuracyThreshold).toBe(0.8);
    expect(scenario.npcs[0]?.exclusive).toBe(true);
    expect(scenario.npcs[0]?.anonymous).toBe(true);
  });

  it('does not keep fields outside the schema', () => {
    const scenario = loadScenario({ ...validInput(), extra: 'ignored' });
    expect(scenario).not.toHaveProperty('extra');
  });

  it('parses JSON text', () => {
    expect(parseScenario(JSON.stringify(validInput())).title).toBe('Fixture');
  });
});

describe('ScenarioLoader: missing required fields', () => {
  it('names a missing top-level field', () => {
    const input: Record<string, unknown> = validInput();
    delete input['tip'];
    expect(issuesOf(input)).toEqual([{ path: 'tip', message: 'is required' }]);
  });

  it('names a missing nested field with its full path', () => {
    const input = validInput();
    delete (input.claims[0] as Partial<(typeof input.claims)[0]>).truthStatus;
    expect(issuesOf(input)).toEqual([{ path: 'claims[0].truthStatus', message: 'is required' }]);
  });

  it('names a missing dialogue field', () => {
    const input = validInput();
    const choice = input.npcs[0]!.dialogue[0]!;
    delete (choice as Partial<typeof choice>).trustDelta;
    expect(issuesOf(input)).toEqual([
      { path: 'npcs[0].dialogue[0].trustDelta', message: 'is required' },
    ]);
  });

  it('rejects input that is not an object', () => {
    expect(issuesOf(null)).toEqual([{ path: '(root)', message: 'must be an object' }]);
  });
});

describe('ScenarioLoader: invalid values', () => {
  it('rejects an anonymous flag that is not a boolean', () => {
    const input = validInput();
    input.npcs[0] = { ...input.npcs[0]!, anonymous: 'yes' } as unknown as (typeof input.npcs)[0];
    expect(issuesOf(input)).toEqual([
      { path: 'npcs[0].anonymous', message: 'must be true or false' },
    ]);
  });

  it('rejects an unknown reliability value, naming the field and the allowed values', () => {
    const input = validInput();
    input.npcs[0]!.reliability = 'VERY_HIGH';
    expect(issuesOf(input)).toEqual([
      {
        path: 'npcs[0].reliability',
        message: 'must be one of LOW, MEDIUM, HIGH (got "VERY_HIGH")',
      },
    ]);
  });

  it('rejects an unknown truth status and stance', () => {
    const input = validInput();
    input.claims[0]!.truthStatus = 'MAYBE';
    input.claims[0]!.evidence[0]!.stance = 'agree';
    expect(issuesOf(input).map((issue) => issue.path)).toEqual([
      'claims[0].truthStatus',
      'claims[0].evidence[0].stance',
    ]);
  });

  it('rejects a document strength outside 1–3', () => {
    const input = validInput();
    input.documents[0]!.strength = 4;
    expect(issuesOf(input)).toEqual([
      { path: 'documents[0].strength', message: 'must be 1–3 (got 4)' },
    ]);
  });

  it('rejects wrong types', () => {
    const input = { ...validInput(), deadlineSeconds: '300', npcs: {} };
    expect(issuesOf(input)).toEqual([
      { path: 'deadlineSeconds', message: 'must be an integer' },
      { path: 'npcs', message: 'must be an array' },
    ]);
  });

  it('reports every issue at once', () => {
    const input = { ...validInput(), title: '', interviewBudget: 0 };
    input.npcs[0]!.reliability = 'NONE';
    expect(issuesOf(input).map((issue) => issue.path)).toEqual([
      'title',
      'interviewBudget',
      'npcs[0].reliability',
    ]);
  });
});

describe('ScenarioLoader: expressions (T-031)', () => {
  it('keeps each of the four expressions on a dialogue choice', () => {
    for (const expression of ['neutral', 'happy', 'nervous', 'defensive'] as const) {
      const input = validInput();
      Object.assign(input.npcs[0]!.dialogue[0]!, { expression });
      expect(loadScenario(input).npcs[0]!.dialogue[0]!.expression).toBe(expression);
    }
  });

  it('leaves the expression out when a choice has none, so old scenarios load unchanged', () => {
    const choice = loadScenario(validInput()).npcs[0]!.dialogue[0]!;
    expect(choice).not.toHaveProperty('expression');
  });

  it('rejects an unknown expression, naming the field and the allowed values', () => {
    const input = validInput();
    Object.assign(input.npcs[0]!.dialogue[0]!, { expression: 'angry' });
    expect(issuesOf(input)).toEqual([
      {
        path: 'npcs[0].dialogue[0].expression',
        message: 'must be one of neutral, happy, nervous, defensive (got "angry")',
      },
    ]);
  });

  it('rejects an expression that is not a string', () => {
    const input = validInput();
    Object.assign(input.npcs[0]!.dialogue[0]!, { expression: 2 });
    expect(issuesOf(input).map((issue) => issue.path)).toEqual(['npcs[0].dialogue[0].expression']);
  });
});

describe('ScenarioLoader: backdrops (T-032)', () => {
  it('keeps a backdrop named on a source, and leaves a missing one out', () => {
    expect(loadScenario(validInput()).npcs[0]).not.toHaveProperty('backdrop');
    for (const backdrop of [
      'newsroom',
      'classroom',
      'office',
      'gym',
      'street',
      'store',
      'home',
      'clinic',
      'field',
    ] as const) {
      const input = validInput();
      Object.assign(input.npcs[0]!, { backdrop });
      expect(loadScenario(input).npcs[0]!.backdrop).toBe(backdrop);
    }
  });

  it('rejects an unknown backdrop, naming the field and the allowed values', () => {
    const input = validInput();
    Object.assign(input.npcs[0]!, { backdrop: 'moon' });
    expect(issuesOf(input)).toEqual([
      {
        path: 'npcs[0].backdrop',
        message:
          'must be one of newsroom, classroom, office, gym, street, store, home, clinic, field (got "moon")',
      },
    ]);
  });
});

describe('ScenarioLoader: rumour feed (T-035)', () => {
  it('keeps posts with their time, text, and author, and leaves the feed out when missing', () => {
    expect(loadScenario(validInput())).not.toHaveProperty('rumours');
    const input = {
      ...validInput(),
      rumours: [
        { at: 0, text: 'It is all over the group chat.', author: '@gc' },
        { at: 300, text: 'At the deadline.' },
      ],
    };
    expect(loadScenario(input).rumours).toEqual([
      { at: 0, text: 'It is all over the group chat.', author: '@gc' },
      { at: 300, text: 'At the deadline.' },
    ]);
  });

  it('rejects a post after the deadline, an empty or long text, and a bad author', () => {
    const input = {
      ...validInput(),
      rumours: [
        { at: 301, text: 'Too late.' },
        { at: -1, text: 'Too early.' },
        { at: 10, text: '' },
        { at: 10, text: 'x'.repeat(201) },
        { at: 10, text: 'Fine.', author: '' },
        { at: 1.5, text: 'Half a second.' },
      ],
    };
    expect(issuesOf(input)).toEqual([
      { path: 'rumours[0].at', message: 'must be 0–300 (got 301)' },
      { path: 'rumours[1].at', message: 'must be 0–300 (got -1)' },
      { path: 'rumours[2].text', message: 'must not be empty' },
      { path: 'rumours[3].text', message: 'must be at most 200 characters (got 201)' },
      { path: 'rumours[4].author', message: 'must be a non-empty string' },
      { path: 'rumours[5].at', message: 'must be an integer' },
    ]);
  });

  it('rejects a feed that is not a list', () => {
    expect(issuesOf({ ...validInput(), rumours: 'posts' }).map((i) => i.path)).toEqual(['rumours']);
  });
});

describe('ScenarioLoader: reader reactions (T-036)', () => {
  const withReactions = (index: number, reactions: unknown) => {
    const input = validInput() as { claims: Record<string, unknown>[] };
    input.claims[index] = { ...input.claims[index], reactions };
    return input;
  };

  it('keeps lines written for a claim, and leaves them out when missing', () => {
    expect(loadScenario(validInput()).claims[0]).not.toHaveProperty('reactions');
    const lines = [
      { outcome: 'PUBLISHED_TRUE', text: 'Good catch.', author: '@reader' },
      { outcome: 'LEFT_OUT', text: 'Nothing on this?' },
    ];
    expect(loadScenario(withReactions(0, lines)).claims[0]!.reactions).toEqual(lines);
  });

  it('rejects an unknown outcome, an empty or long text, and a bad author', () => {
    const issues = issuesOf(
      withReactions(0, [
        { outcome: 'VIRAL', text: 'Hm.' },
        { outcome: 'LEFT_OUT', text: '' },
        { outcome: 'LEFT_OUT', text: 'x'.repeat(201) },
        { outcome: 'LEFT_OUT', text: 'Fine.', author: 7 },
      ]),
    );
    expect(issues).toEqual([
      {
        path: 'claims[0].reactions[0].outcome',
        message:
          'must be one of PUBLISHED_TRUE, PUBLISHED_FALSE, RETRACTED, BOTH_SIDES, LEFT_OUT (got "VIRAL")',
      },
      { path: 'claims[0].reactions[1].text', message: 'must not be empty' },
      { path: 'claims[0].reactions[2].text', message: 'must be at most 200 characters (got 201)' },
      { path: 'claims[0].reactions[3].author', message: 'must be a non-empty string' },
    ]);
  });

  it('rejects an outcome the claim can never reach', () => {
    const truthOf = (index: number) =>
      (validInput() as { claims: { truthStatus: string }[] }).claims[index]!.truthStatus;
    expect(truthOf(0)).not.toBe('CONTESTED');
    expect(issuesOf(withReactions(0, [{ outcome: 'PUBLISHED_FALSE', text: 'Hm.' }]))).toEqual([
      {
        path: 'claims[0].reactions[0].outcome',
        message: `cannot be PUBLISHED_FALSE for a ${truthOf(0)} claim: printing it wrongly is always retracted (use RETRACTED)`,
      },
    ]);
    const contested = validInput() as { claims: Record<string, unknown>[] };
    contested.claims[0] = {
      ...contested.claims[0],
      truthStatus: 'CONTESTED',
      reactions: [{ outcome: 'PUBLISHED_TRUE', text: 'Hm.' }],
    };
    expect(issuesOf(contested).map((i) => i.path)).toEqual(['claims[0].reactions[0].outcome']);
  });
});

describe('ScenarioLoader: references', () => {
  it('rejects a claim id unlocked by dialogue but not defined', () => {
    const input = validInput();
    input.npcs[0]!.dialogue[0]!.unlocks = ['claim_a', 'claim_missing'];
    expect(issuesOf(input)).toEqual([
      {
        path: 'npcs[0].dialogue[0].unlocks[1]',
        message: 'references undefined claim "claim_missing"',
      },
    ]);
  });

  it('rejects undefined claim ids in publish options and stance maps', () => {
    const input = validInput();
    input.publishOptions[0]!.claimIds = ['claim_x'];
    input.documents[0]!.stanceMap = { claim_a: 'support', claim_y: 'neutral' } as {
      claim_a: string;
    };
    expect(issuesOf(input).map((issue) => issue.path)).toEqual([
      'documents[0].stanceMap.claim_y',
      'publishOptions[0].claimIds[0]',
    ]);
  });

  it('rejects evidence from an undefined source', () => {
    const input = validInput();
    input.claims[0]!.evidence[0]!.sourceId = 'npc_ghost';
    expect(issuesOf(input)).toEqual([
      {
        path: 'claims[0].evidence[0].sourceId',
        message: 'references undefined NPC or document "npc_ghost"',
      },
    ]);
  });

  it('rejects duplicate ids, including an NPC and a document sharing one', () => {
    const input = validInput();
    input.claims.push({ ...input.claims[0]! });
    input.documents[0]!.id = 'npc_a';
    input.claims[0]!.evidence[1]!.sourceId = 'npc_a';
    expect(issuesOf(input).map((issue) => issue.path)).toEqual(['claims[1].id', 'documents[0].id']);
  });
});

describe('ScenarioLoader: errors', () => {
  it('throws a ScenarioValidationError whose message names the field', () => {
    const input = validInput();
    input.npcs[0]!.reliability = 'VERY_HIGH';
    expect(() => loadScenario(input)).toThrow(ScenarioValidationError);
    expect(() => loadScenario(input)).toThrow(/npcs\[0\]\.reliability/);
  });

  it('reports malformed JSON text as a validation error', () => {
    expect(() => parseScenario('{ "id": ')).toThrow(ScenarioValidationError);
  });
});
