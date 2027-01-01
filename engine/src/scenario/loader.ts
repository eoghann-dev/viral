/**
 * ScenarioLoader: turns scenario JSON into typed, validated `Scenario` objects.
 *
 * Every problem found is collected with the path of the offending field
 * (e.g. `npcs[0].reliability`), so an author (or the editor, T-011) sees all of
 * them at once. If there is any problem, nothing is returned: the loader throws
 * a `ScenarioValidationError`, or `validateScenario` returns the issues.
 */
import {
  BACKDROPS,
  REACTION_OUTCOMES,
  RUMOUR_AUTHOR_MAX_LENGTH,
  RUMOUR_MAX_LENGTH,
  EXPRESSIONS,
  RELIABILITIES,
  STANCES,
  TRUTH_STATUSES,
  type ChoiceRef,
  type Claim,
  type DialogueChoice,
  type Document,
  type Evidence,
  type NPC,
  type PublishOption,
  type ReactionLine,
  type Reveals,
  type Rumour,
  type TruthStatus,
  type Scenario,
  type Stance,
} from './types';

export interface ScenarioIssue {
  /** Path of the field at fault, e.g. `claims[0].evidence[1].sourceId`. */
  readonly path: string;
  readonly message: string;
}

export class ScenarioValidationError extends Error {
  readonly issues: readonly ScenarioIssue[];

  constructor(issues: readonly ScenarioIssue[]) {
    super(
      `Invalid scenario (${issues.length} issue${issues.length === 1 ? '' : 's'}):\n` +
        issues.map((issue) => `  ${issue.path}: ${issue.message}`).join('\n'),
    );
    this.name = 'ScenarioValidationError';
    this.issues = issues;
  }
}

export type ScenarioResult =
  | { readonly ok: true; readonly scenario: Scenario }
  | { readonly ok: false; readonly issues: readonly ScenarioIssue[] };

/** Parses already-decoded JSON (e.g. a JSON import) into a `Scenario`, or throws. */
export function loadScenario(input: unknown): Scenario {
  const result = validateScenario(input);
  if (!result.ok) throw new ScenarioValidationError(result.issues);
  return result.scenario;
}

/** Parses JSON text into a `Scenario`, or throws (including for malformed JSON). */
export function parseScenario(json: string): Scenario {
  let input: unknown;
  try {
    input = JSON.parse(json);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new ScenarioValidationError([
      { path: '(root)', message: `is not valid JSON: ${reason}` },
    ]);
  }
  return loadScenario(input);
}

/** Like `loadScenario`, but returns the issues instead of throwing. */
export function validateScenario(input: unknown): ScenarioResult {
  if (!isObject(input)) {
    return { ok: false, issues: [{ path: '(root)', message: 'must be an object' }] };
  }
  const reader = new Reader();
  const scenario = readScenario(reader, input);
  if (reader.issues.length === 0) checkReferences(reader, scenario);
  return reader.issues.length === 0 ? { ok: true, scenario } : { ok: false, issues: reader.issues };
}

// ---------------------------------------------------------------------------
// Structure

type Obj = Record<string, unknown>;

function isObject(value: unknown): value is Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fieldPath(path: string, key: string): string {
  return path === '' ? key : `${path}.${key}`;
}

/**
 * Field readers. Each records an issue when the value is missing or wrong and
 * returns a placeholder, so reading can continue and report every issue; the
 * placeholder never escapes because any issue makes the whole load fail.
 */
class Reader {
  readonly issues: ScenarioIssue[] = [];

  fail(path: string, message: string): void {
    this.issues.push({ path, message });
  }

  object(value: unknown, path: string): Obj {
    if (isObject(value)) return value;
    this.fail(path || '(root)', value === undefined ? 'is required' : 'must be an object');
    return {};
  }

  /** Reads a required field, reporting it if absent. */
  private required(obj: Obj, key: string, path: string): unknown {
    const value = obj[key];
    if (value === undefined) this.fail(fieldPath(path, key), 'is required');
    return value;
  }

  string(obj: Obj, key: string, path: string): string {
    const value = this.required(obj, key, path);
    if (value === undefined) return '';
    if (typeof value !== 'string') {
      this.fail(fieldPath(path, key), 'must be a string');
      return '';
    }
    if (value.trim() === '') this.fail(fieldPath(path, key), 'must not be empty');
    return value;
  }

  integer(obj: Obj, key: string, path: string, min?: number, max?: number): number {
    const value = this.required(obj, key, path);
    return value === undefined ? 0 : this.checkInteger(value, fieldPath(path, key), min, max);
  }

  optionalInteger(obj: Obj, key: string, path: string, min?: number): number | undefined {
    const value = obj[key];
    return value === undefined ? undefined : this.checkInteger(value, fieldPath(path, key), min);
  }

  private checkInteger(value: unknown, path: string, min?: number, max?: number): number {
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      this.fail(path, 'must be an integer');
      return 0;
    }
    if ((min !== undefined && value < min) || (max !== undefined && value > max)) {
      const range =
        max === undefined
          ? `at least ${min}`
          : min === undefined
            ? `at most ${max}`
            : `${min}–${max}`;
      this.fail(path, `must be ${range} (got ${value})`);
    }
    return value;
  }

  optionalNumber(obj: Obj, key: string, path: string): number | undefined {
    const value = obj[key];
    if (value === undefined) return undefined;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      this.fail(fieldPath(path, key), 'must be a non-negative number');
      return undefined;
    }
    return value;
  }

  boolean(obj: Obj, key: string, path: string): boolean {
    const value = this.required(obj, key, path);
    return value === undefined ? false : this.checkBoolean(value, fieldPath(path, key));
  }

  optionalBoolean(obj: Obj, key: string, path: string): boolean | undefined {
    const value = obj[key];
    return value === undefined ? undefined : this.checkBoolean(value, fieldPath(path, key));
  }

  private checkBoolean(value: unknown, path: string): boolean {
    if (typeof value === 'boolean') return value;
    this.fail(path, 'must be true or false');
    return false;
  }

  oneOf<T extends string>(obj: Obj, key: string, path: string, allowed: readonly T[]): T {
    const value = this.required(obj, key, path);
    return value === undefined
      ? allowed[0]!
      : this.checkOneOf(value, fieldPath(path, key), allowed);
  }

  checkOneOf<T extends string>(value: unknown, path: string, allowed: readonly T[]): T {
    if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
      return value as T;
    }
    this.fail(path, `must be one of ${allowed.join(', ')} (got ${JSON.stringify(value)})`);
    return allowed[0]!;
  }

  array<T>(obj: Obj, key: string, path: string, readItem: (item: unknown, path: string) => T): T[] {
    const value = this.required(obj, key, path);
    if (value === undefined) return [];
    const arrayPath = fieldPath(path, key);
    if (!Array.isArray(value)) {
      this.fail(arrayPath, 'must be an array');
      return [];
    }
    return value.map((item, index) => readItem(item, `${arrayPath}[${index}]`));
  }

  stringArray(obj: Obj, key: string, path: string): string[] {
    return this.array(obj, key, path, (item, itemPath) => {
      if (typeof item === 'string' && item.trim() !== '') return item;
      this.fail(itemPath, 'must be a non-empty string');
      return '';
    });
  }
}

/** Copies `value` into `target[key]` only when defined (exactOptionalPropertyTypes). */
function withOptional<T extends object, K extends string, V>(
  target: T,
  key: K,
  value: V | undefined,
): T & { [P in K]?: V } {
  return value === undefined ? target : { ...target, [key]: value };
}

function readScenario(r: Reader, input: unknown): Scenario {
  const obj = r.object(input, '');
  const deadlineSeconds = r.integer(obj, 'deadlineSeconds', '', 1);
  const scenario = {
    id: r.string(obj, 'id', ''),
    title: r.string(obj, 'title', ''),
    brief: r.string(obj, 'brief', ''),
    tip: r.string(obj, 'tip', ''),
    deadlineSeconds,
    interviewBudget: r.integer(obj, 'interviewBudget', '', 1),
    npcs: r.array(obj, 'npcs', '', (item, path) => readNpc(r, item, path)),
    documents: r.array(obj, 'documents', '', (item, path) => readDocument(r, item, path)),
    claims: r.array(obj, 'claims', '', (item, path) => readClaim(r, item, path)),
    publishOptions: r.array(obj, 'publishOptions', '', (item, path) =>
      readPublishOption(r, item, path),
    ),
  };
  return withOptional(
    withOptional(
      withOptional(
        scenario,
        'documentRequestSeconds',
        r.optionalInteger(obj, 'documentRequestSeconds', '', 0),
      ),
      'accuracyThreshold',
      r.optionalNumber(obj, 'accuracyThreshold', ''),
    ),
    'rumours',
    obj['rumours'] === undefined
      ? undefined
      : r.array(obj, 'rumours', '', (item, path) => readRumour(r, item, path, deadlineSeconds)),
  );
}

/** A rumour post (T-035): a time within the round and a short text. */
function readRumour(r: Reader, input: unknown, path: string, deadline: number): Rumour {
  const obj = r.object(input, path);
  const at = r.integer(obj, 'at', path, 0, Math.max(0, deadline));
  return { at, ...readPost(r, obj, path) };
}

/** A post's short text and optional author: rumours (T-035) and reactions (T-036). */
function readPost(r: Reader, obj: Obj, path: string): { text: string; author?: string } {
  const text = r.string(obj, 'text', path);
  if (text.length > RUMOUR_MAX_LENGTH) {
    r.fail(
      fieldPath(path, 'text'),
      `must be at most ${RUMOUR_MAX_LENGTH} characters (got ${text.length})`,
    );
  }
  const author = obj['author'];
  if (author === undefined) return { text };
  if (typeof author !== 'string' || author.trim() === '') {
    r.fail(fieldPath(path, 'author'), 'must be a non-empty string');
    return { text };
  }
  if (author.length > RUMOUR_AUTHOR_MAX_LENGTH) {
    r.fail(
      fieldPath(path, 'author'),
      `must be at most ${RUMOUR_AUTHOR_MAX_LENGTH} characters (got ${author.length})`,
    );
  }
  return { text, author };
}

/**
 * A reader reaction written for a claim (T-036). An outcome the claim's
 * ground truth can never reach is rejected, so no line is written in vain:
 * a claim that is really still contested can never be PUBLISHED_TRUE, and
 * only such a claim can be PUBLISHED_FALSE.
 */
function readReaction(r: Reader, input: unknown, path: string, truth: TruthStatus): ReactionLine {
  const obj = r.object(input, path);
  const outcome = r.oneOf(obj, 'outcome', path, REACTION_OUTCOMES);
  if (outcome === 'PUBLISHED_TRUE' && truth === 'CONTESTED') {
    r.fail(
      fieldPath(path, 'outcome'),
      'cannot be PUBLISHED_TRUE: the claim is really still contested, so one side printed alone is never the whole truth',
    );
  }
  if (outcome === 'PUBLISHED_FALSE' && truth !== 'CONTESTED') {
    r.fail(
      fieldPath(path, 'outcome'),
      `cannot be PUBLISHED_FALSE for a ${truth} claim: printing it wrongly is always retracted (use RETRACTED)`,
    );
  }
  return { outcome, ...readPost(r, obj, path) };
}

function readNpc(r: Reader, input: unknown, path: string): NPC {
  const obj = r.object(input, path);
  const npc = {
    id: r.string(obj, 'id', path),
    name: r.string(obj, 'name', path),
    reliability: r.oneOf(obj, 'reliability', path, RELIABILITIES),
    interviewSlots: r.integer(obj, 'interviewSlots', path, 1),
    dialogue: r.array(obj, 'dialogue', path, (item, itemPath) => readDialogue(r, item, itemPath)),
  };
  return withOptional(
    withOptional(
      withOptional(
        withOptional(npc, 'exclusive', r.optionalBoolean(obj, 'exclusive', path)),
        'anonymous',
        r.optionalBoolean(obj, 'anonymous', path),
      ),
      'hidden',
      r.optionalBoolean(obj, 'hidden', path),
    ),
    'backdrop',
    obj['backdrop'] === undefined
      ? undefined
      : r.checkOneOf(obj['backdrop'], fieldPath(path, 'backdrop'), BACKDROPS),
  );
}

function readDialogue(r: Reader, input: unknown, path: string): DialogueChoice {
  const obj = r.object(input, path);
  const choice = {
    angle: r.string(obj, 'angle', path),
    reply: r.string(obj, 'reply', path),
    trustDelta: r.integer(obj, 'trustDelta', path),
    unlocks: r.stringArray(obj, 'unlocks', path),
    risk: r.string(obj, 'risk', path),
  };
  return withOptional(
    withOptional(
      withOptional(choice, 'hidden', r.optionalBoolean(obj, 'hidden', path)),
      'reveals',
      obj['reveals'] === undefined
        ? undefined
        : readReveals(r, obj['reveals'], fieldPath(path, 'reveals')),
    ),
    'expression',
    obj['expression'] === undefined
      ? undefined
      : r.checkOneOf(obj['expression'], fieldPath(path, 'expression'), EXPRESSIONS),
  );
}

function readReveals(r: Reader, input: unknown, path: string): Reveals {
  const obj = r.object(input, path);
  const optionalList = <T>(key: string, read: () => T[]): T[] | undefined =>
    obj[key] === undefined ? undefined : read();
  const reveals: Reveals = {};
  return withOptional(
    withOptional(
      withOptional(
        reveals,
        'npcs',
        optionalList('npcs', () => r.stringArray(obj, 'npcs', path)),
      ),
      'documents',
      optionalList('documents', () => r.stringArray(obj, 'documents', path)),
    ),
    'choices',
    optionalList('choices', () =>
      r.array(obj, 'choices', path, (item, itemPath): ChoiceRef => {
        const ref = r.object(item, itemPath);
        return {
          npcId: r.string(ref, 'npcId', itemPath),
          choiceIndex: r.integer(ref, 'choiceIndex', itemPath, 0),
        };
      }),
    ),
  );
}

function readDocument(r: Reader, input: unknown, path: string): Document {
  const obj = r.object(input, path);
  const id = r.string(obj, 'id', path);
  const title = r.string(obj, 'title', path);
  const text = r.string(obj, 'text', path);
  const strength = r.integer(obj, 'strength', path, 1, 3);

  const stanceMap: Record<string, Stance> = {};
  const mapPath = fieldPath(path, 'stanceMap');
  const rawMap = obj['stanceMap'];
  if (rawMap === undefined) {
    r.fail(mapPath, 'is required');
  } else if (!isObject(rawMap)) {
    r.fail(mapPath, 'must be an object mapping claim ids to stances');
  } else {
    for (const [claimId, stance] of Object.entries(rawMap)) {
      stanceMap[claimId] = r.checkOneOf(stance, fieldPath(mapPath, claimId), STANCES);
    }
  }
  return withOptional(
    { id, title, text, strength, stanceMap },
    'hidden',
    r.optionalBoolean(obj, 'hidden', path),
  );
}

function readClaim(r: Reader, input: unknown, path: string): Claim {
  const obj = r.object(input, path);
  const truthStatus = r.oneOf(obj, 'truthStatus', path, TRUTH_STATUSES);
  const claim = {
    id: r.string(obj, 'id', path),
    text: r.string(obj, 'text', path),
    truthStatus,
    evidence: r.array(obj, 'evidence', path, (item, itemPath) => readEvidence(r, item, itemPath)),
    verificationRequired: r.boolean(obj, 'verificationRequired', path),
  };
  return withOptional(
    claim,
    'reactions',
    obj['reactions'] === undefined
      ? undefined
      : r.array(obj, 'reactions', path, (item, itemPath) =>
          readReaction(r, item, itemPath, truthStatus),
        ),
  );
}

function readEvidence(r: Reader, input: unknown, path: string): Evidence {
  const obj = r.object(input, path);
  return {
    sourceId: r.string(obj, 'sourceId', path),
    stance: r.oneOf(obj, 'stance', path, STANCES),
    strength: r.integer(obj, 'strength', path, 1),
  };
}

function readPublishOption(r: Reader, input: unknown, path: string): PublishOption {
  const obj = r.object(input, path);
  return {
    headline: r.string(obj, 'headline', path),
    claimIds: r.stringArray(obj, 'claimIds', path),
  };
}

// ---------------------------------------------------------------------------
// References between objects (run only once the structure is valid)

function checkReferences(r: Reader, scenario: Scenario): void {
  const claimIds = uniqueIds(r, scenario.claims, 'claims');
  const npcIds = uniqueIds(r, scenario.npcs, 'npcs');
  const documentIds = uniqueIds(r, scenario.documents, 'documents');

  // NPC and document ids share one namespace: evidence names either by `sourceId`.
  scenario.documents.forEach((doc, i) => {
    if (npcIds.has(doc.id)) {
      r.fail(
        `documents[${i}].id`,
        `"${doc.id}" is already used by an NPC; source ids must be unique`,
      );
    }
  });

  const claimRef = (id: string, path: string) => {
    if (!claimIds.has(id)) r.fail(path, `references undefined claim "${id}"`);
  };

  scenario.npcs.forEach((npc, i) =>
    npc.dialogue.forEach((choice, j) =>
      choice.unlocks.forEach((id, k) => claimRef(id, `npcs[${i}].dialogue[${j}].unlocks[${k}]`)),
    ),
  );
  scenario.documents.forEach((doc, i) =>
    Object.keys(doc.stanceMap).forEach((id) => claimRef(id, `documents[${i}].stanceMap.${id}`)),
  );
  scenario.publishOptions.forEach((option, i) =>
    option.claimIds.forEach((id, j) => claimRef(id, `publishOptions[${i}].claimIds[${j}]`)),
  );
  checkReveals(r, scenario);
  scenario.claims.forEach((claim, i) =>
    claim.evidence.forEach((evidence, j) => {
      if (!npcIds.has(evidence.sourceId) && !documentIds.has(evidence.sourceId)) {
        r.fail(
          `claims[${i}].evidence[${j}].sourceId`,
          `references undefined NPC or document "${evidence.sourceId}"`,
        );
      }
    }),
  );
}

/**
 * T-021: every reveal names an existing, hidden NPC, document, or dialogue
 * choice, and every hidden one is revealed by at least one dialogue choice
 * (otherwise the player could never reach it).
 */
function checkReveals(r: Reader, scenario: Scenario): void {
  const revealedNpcs = new Set<string>();
  const revealedDocs = new Set<string>();
  const revealedChoices = new Set<string>();
  const choiceKey = (npcId: string, index: number) => `${npcId}#${index}`;

  scenario.npcs.forEach((npc, i) =>
    npc.dialogue.forEach((choice, j) => {
      const path = `npcs[${i}].dialogue[${j}].reveals`;
      choice.reveals?.npcs?.forEach((id, k) => {
        const target = scenario.npcs.find((n) => n.id === id);
        if (!target) r.fail(`${path}.npcs[${k}]`, `references undefined NPC "${id}"`);
        else if (!target.hidden)
          r.fail(`${path}.npcs[${k}]`, `reveals NPC "${id}", which is not hidden`);
        revealedNpcs.add(id);
      });
      choice.reveals?.documents?.forEach((id, k) => {
        const target = scenario.documents.find((d) => d.id === id);
        if (!target) r.fail(`${path}.documents[${k}]`, `references undefined document "${id}"`);
        else if (!target.hidden) {
          r.fail(`${path}.documents[${k}]`, `reveals document "${id}", which is not hidden`);
        }
        revealedDocs.add(id);
      });
      choice.reveals?.choices?.forEach((ref, k) => {
        const refPath = `${path}.choices[${k}]`;
        const owner = scenario.npcs.find((n) => n.id === ref.npcId);
        const target = owner?.dialogue[ref.choiceIndex];
        if (!owner) r.fail(`${refPath}.npcId`, `references undefined NPC "${ref.npcId}"`);
        else if (!target) {
          r.fail(
            `${refPath}.choiceIndex`,
            `"${ref.npcId}" has no dialogue choice ${ref.choiceIndex}`,
          );
        } else if (!target.hidden) {
          r.fail(refPath, `reveals a dialogue choice of "${ref.npcId}" that is not hidden`);
        }
        revealedChoices.add(choiceKey(ref.npcId, ref.choiceIndex));
      });
    }),
  );

  const unreachable = 'is hidden, but no dialogue choice reveals it';
  scenario.npcs.forEach((npc, i) => {
    if (npc.hidden && !revealedNpcs.has(npc.id)) r.fail(`npcs[${i}].hidden`, unreachable);
    npc.dialogue.forEach((choice, j) => {
      if (choice.hidden && !revealedChoices.has(choiceKey(npc.id, j))) {
        r.fail(`npcs[${i}].dialogue[${j}].hidden`, unreachable);
      }
    });
  });
  scenario.documents.forEach((doc, i) => {
    if (doc.hidden && !revealedDocs.has(doc.id)) r.fail(`documents[${i}].hidden`, unreachable);
  });
}

function uniqueIds(r: Reader, items: readonly { readonly id: string }[], key: string): Set<string> {
  const ids = new Set<string>();
  items.forEach((item, i) => {
    if (ids.has(item.id)) r.fail(`${key}[${i}].id`, `duplicate id "${item.id}"`);
    ids.add(item.id);
  });
  return ids;
}
