/**
 * The editor's working copy of a scenario (T-011). Pure data and functions, no
 * DOM, so import → export round trips can be unit-tested.
 *
 * - Form fields hold what the author typed: numbers stay strings until export,
 *   so a half-typed value is reported by the ScenarioLoader, not lost.
 * - Items carry a stable `key`. References (dialogue unlocks and reveals,
 *   evidence sources, document stances, publish-option claims) point at keys, not ids, so renaming
 *   an id never breaks a reference; export writes the current ids.
 * - Optional booleans keep "not set" apart from `false`, so a round trip gives
 *   back an equal `Scenario`.
 */
import {
  validateScenario,
  type Scenario,
  type ScenarioIssue,
  type ScenarioResult,
  type Stance,
} from '@viral/engine';

export interface DraftChoice {
  readonly key: string;
  angle: string;
  reply: string;
  trustDelta: string;
  /** Claim keys. */
  unlocks: string[];
  risk: string;
  hidden: boolean | undefined;
  /** Keys of the NPCs, documents, and dialogue choices this choice reveals (T-021). */
  reveals: string[];
  /** The source's expression for the reply (T-031); '' means not set. */
  expression: string;
}

export interface DraftNpc {
  readonly key: string;
  id: string;
  name: string;
  reliability: string;
  interviewSlots: string;
  exclusive: boolean | undefined;
  anonymous: boolean | undefined;
  hidden: boolean | undefined;
  /** Where the interview takes place (T-032); '' means not set (the newsroom). */
  backdrop: string;
  dialogue: DraftChoice[];
}

export interface DraftDocument {
  readonly key: string;
  id: string;
  title: string;
  text: string;
  strength: string;
  /** Claim key → stance; a claim without an entry is not in the stance map. */
  stances: Record<string, Stance>;
  hidden: boolean | undefined;
}

export interface DraftEvidence {
  readonly key: string;
  /** Key of an NPC or document; '' while none is chosen. */
  sourceKey: string;
  stance: string;
  strength: string;
}

export interface DraftClaim {
  readonly key: string;
  id: string;
  text: string;
  truthStatus: string;
  evidence: DraftEvidence[];
  verificationRequired: boolean;
  /** Reader reactions written for this claim (T-036); none means generic lines. */
  reactions: DraftReaction[];
}

/** A reaction line (T-036): an outcome, an optional author, the text. */
export interface DraftReaction {
  readonly key: string;
  outcome: string;
  /** '' means a generic reader. */
  author: string;
  text: string;
}

export interface DraftOption {
  readonly key: string;
  headline: string;
  /** Claim keys. */
  claimKeys: string[];
}

/** A rumour post (T-035): seconds into the round, an optional author, the text. */
export interface DraftRumour {
  readonly key: string;
  at: string;
  /** '' means none. */
  author: string;
  text: string;
}

export interface ScenarioDraft {
  id: string;
  title: string;
  brief: string;
  tip: string;
  deadlineSeconds: string;
  interviewBudget: string;
  /** '' means not set (the engine default applies). */
  documentRequestSeconds: string;
  /** '' means not set (the engine default applies). */
  accuracyThreshold: string;
  npcs: DraftNpc[];
  documents: DraftDocument[];
  claims: DraftClaim[];
  publishOptions: DraftOption[];
  /** The rumour feed (T-035); none means the feed shows only the share count. */
  rumours: DraftRumour[];
}

let nextKey = 0;
function newKey(prefix: string): string {
  nextKey += 1;
  return `${prefix}${nextKey}`;
}

// ---------------------------------------------------------------------------
// New items

export function emptyDraft(): ScenarioDraft {
  return {
    id: '',
    title: '',
    brief: '',
    tip: '',
    deadlineSeconds: '300',
    interviewBudget: '6',
    documentRequestSeconds: '',
    accuracyThreshold: '',
    npcs: [],
    documents: [],
    claims: [],
    publishOptions: [],
    rumours: [],
  };
}

/** The first `<prefix><n>` (n = 1, 2, …) that no NPC, document, or claim uses yet. */
function freeId(draft: ScenarioDraft, prefix: string): string {
  const used = new Set([...draft.npcs, ...draft.documents, ...draft.claims].map((item) => item.id));
  let n = 1;
  while (used.has(`${prefix}${n}`)) n += 1;
  return `${prefix}${n}`;
}

export function newNpc(draft: ScenarioDraft): DraftNpc {
  return {
    key: newKey('npc'),
    id: freeId(draft, 'npc_'),
    name: '',
    reliability: 'MEDIUM',
    interviewSlots: '2',
    exclusive: undefined,
    anonymous: undefined,
    hidden: undefined,
    backdrop: '',
    dialogue: [],
  };
}

export function newChoice(): DraftChoice {
  return {
    key: newKey('choice'),
    angle: '',
    reply: '',
    trustDelta: '0',
    unlocks: [],
    risk: 'low',
    hidden: undefined,
    reveals: [],
    expression: '',
  };
}

export function newDocument(draft: ScenarioDraft): DraftDocument {
  return {
    key: newKey('doc'),
    id: freeId(draft, 'doc_'),
    title: '',
    text: '',
    strength: '1',
    stances: {},
    hidden: undefined,
  };
}

export function newClaim(draft: ScenarioDraft): DraftClaim {
  return {
    key: newKey('claim'),
    id: freeId(draft, 'claim_'),
    text: '',
    truthStatus: 'TRUE',
    evidence: [],
    verificationRequired: true,
    reactions: [],
  };
}

export function newReaction(): DraftReaction {
  return { key: newKey('reaction'), outcome: 'PUBLISHED_TRUE', author: '', text: '' };
}

export function newEvidence(): DraftEvidence {
  return { key: newKey('evidence'), sourceKey: '', stance: 'support', strength: '1' };
}

export function newOption(): DraftOption {
  return { key: newKey('option'), headline: '', claimKeys: [] };
}

/** A new post, a minute after the last one (or at the start), never after the deadline. */
export function newRumour(draft: ScenarioDraft): DraftRumour {
  const times = draft.rumours.map((r) => Number(r.at)).filter(Number.isFinite);
  const next = times.length === 0 ? 0 : Math.max(...times) + 60;
  const deadline = Number(draft.deadlineSeconds);
  const at = Number.isInteger(deadline) && deadline > 0 ? Math.min(next, deadline) : next;
  return { key: newKey('rumour'), at: String(at), author: '', text: '' };
}

// ---------------------------------------------------------------------------
// Removing items also removes the references to them

export function removeClaim(draft: ScenarioDraft, claimKey: string): void {
  draft.claims = draft.claims.filter((claim) => claim.key !== claimKey);
  for (const npc of draft.npcs) {
    for (const choice of npc.dialogue)
      choice.unlocks = choice.unlocks.filter((k) => k !== claimKey);
  }
  for (const doc of draft.documents) delete doc.stances[claimKey];
  for (const option of draft.publishOptions) {
    option.claimKeys = option.claimKeys.filter((k) => k !== claimKey);
  }
}

/**
 * Removes an NPC or document. Evidence that named it keeps its row with no
 * source chosen, so the loader flags it and the author decides what to do.
 */
export function removeSource(draft: ScenarioDraft, sourceKey: string): void {
  const removed = draft.npcs.find((npc) => npc.key === sourceKey);
  draft.npcs = draft.npcs.filter((npc) => npc.key !== sourceKey);
  draft.documents = draft.documents.filter((doc) => doc.key !== sourceKey);
  forgetReveals(draft, [sourceKey, ...(removed?.dialogue.map((c) => c.key) ?? [])]);
  for (const claim of draft.claims) {
    for (const evidence of claim.evidence) {
      if (evidence.sourceKey === sourceKey) evidence.sourceKey = '';
    }
  }
}

/** Removes a dialogue choice and every reveal that pointed at it. */
export function removeChoice(draft: ScenarioDraft, npcKey: string, choiceKey: string): void {
  const npc = draft.npcs.find((n) => n.key === npcKey);
  if (npc) npc.dialogue = npc.dialogue.filter((c) => c.key !== choiceKey);
  forgetReveals(draft, [choiceKey]);
}

function forgetReveals(draft: ScenarioDraft, keys: readonly string[]): void {
  for (const npc of draft.npcs) {
    for (const choice of npc.dialogue)
      choice.reveals = choice.reveals.filter((k) => !keys.includes(k));
  }
}

/** Adds or removes `key` from a reference list, keeping the order it was added in. */
export function toggleKey(keys: string[], key: string, on: boolean): string[] {
  if (on) return keys.includes(key) ? keys : [...keys, key];
  return keys.filter((k) => k !== key);
}

// ---------------------------------------------------------------------------
// Import

/** Fills a draft from a loaded scenario (use `validateScenario` or `loadScenario` first). */
export function draftFromScenario(scenario: Scenario): ScenarioDraft {
  const claimKeys = new Map(scenario.claims.map((claim) => [claim.id, newKey('claim')]));
  const sourceKeys = new Map<string, string>([
    ...scenario.npcs.map((npc): [string, string] => [npc.id, newKey('npc')]),
    ...scenario.documents.map((doc): [string, string] => [doc.id, newKey('doc')]),
  ]);
  const claimKey = (id: string) => claimKeys.get(id) ?? '';
  const choiceKeys = new Map(
    scenario.npcs.map((npc) => [npc.id, npc.dialogue.map(() => newKey('choice'))]),
  );
  const revealKeys = (choice: Scenario['npcs'][number]['dialogue'][number]): string[] => [
    ...(choice.reveals?.npcs ?? []).map((id) => sourceKeys.get(id) ?? ''),
    ...(choice.reveals?.documents ?? []).map((id) => sourceKeys.get(id) ?? ''),
    ...(choice.reveals?.choices ?? []).map(
      (ref) => choiceKeys.get(ref.npcId)?.[ref.choiceIndex] ?? '',
    ),
  ];

  return {
    id: scenario.id,
    title: scenario.title,
    brief: scenario.brief,
    tip: scenario.tip,
    deadlineSeconds: String(scenario.deadlineSeconds),
    interviewBudget: String(scenario.interviewBudget),
    documentRequestSeconds: optionalString(scenario.documentRequestSeconds),
    accuracyThreshold: optionalString(scenario.accuracyThreshold),
    npcs: scenario.npcs.map((npc) => ({
      key: sourceKeys.get(npc.id) ?? newKey('npc'),
      id: npc.id,
      name: npc.name,
      reliability: npc.reliability,
      interviewSlots: String(npc.interviewSlots),
      exclusive: npc.exclusive,
      anonymous: npc.anonymous,
      hidden: npc.hidden,
      backdrop: npc.backdrop ?? '',
      dialogue: npc.dialogue.map((choice, j) => ({
        key: choiceKeys.get(npc.id)?.[j] ?? newKey('choice'),
        angle: choice.angle,
        reply: choice.reply,
        trustDelta: String(choice.trustDelta),
        unlocks: choice.unlocks.map(claimKey),
        risk: choice.risk,
        hidden: choice.hidden,
        reveals: revealKeys(choice),
        expression: choice.expression ?? '',
      })),
    })),
    documents: scenario.documents.map((doc) => ({
      key: sourceKeys.get(doc.id) ?? newKey('doc'),
      id: doc.id,
      title: doc.title,
      text: doc.text,
      strength: String(doc.strength),
      stances: Object.fromEntries(
        Object.entries(doc.stanceMap).map(([id, stance]) => [claimKey(id), stance]),
      ),
      hidden: doc.hidden,
    })),
    claims: scenario.claims.map((claim) => ({
      key: claimKey(claim.id),
      id: claim.id,
      text: claim.text,
      truthStatus: claim.truthStatus,
      evidence: claim.evidence.map((evidence) => ({
        key: newKey('evidence'),
        sourceKey: sourceKeys.get(evidence.sourceId) ?? '',
        stance: evidence.stance,
        strength: String(evidence.strength),
      })),
      verificationRequired: claim.verificationRequired,
      reactions: (claim.reactions ?? []).map((line) => ({
        key: newKey('reaction'),
        outcome: line.outcome,
        author: line.author ?? '',
        text: line.text,
      })),
    })),
    publishOptions: scenario.publishOptions.map((option) => ({
      key: newKey('option'),
      headline: option.headline,
      claimKeys: option.claimIds.map(claimKey),
    })),
    rumours: (scenario.rumours ?? []).map((post) => ({
      key: newKey('rumour'),
      at: String(post.at),
      author: post.author ?? '',
      text: post.text,
    })),
  };
}

export type ImportResult =
  | { readonly ok: true; readonly draft: ScenarioDraft }
  | { readonly ok: false; readonly issues: readonly ScenarioIssue[] };

/** Reads scenario JSON text; only a scenario the loader accepts fills the form. */
export function importScenario(text: string): ImportResult {
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, issues: [{ path: '(root)', message: `is not valid JSON: ${reason}` }] };
  }
  const result = validateScenario(input);
  return result.ok ? { ok: true, draft: draftFromScenario(result.scenario) } : result;
}

// ---------------------------------------------------------------------------
// Export

/**
 * The scenario JSON for a draft, in schema field order. Optional fields left
 * empty are omitted; a value that is not a number is passed through as typed,
 * so the loader reports it at its path.
 */
export function draftToJson(draft: ScenarioDraft): Record<string, unknown> {
  const claimId = (key: string) => draft.claims.find((claim) => claim.key === key)?.id ?? '';
  const sourceId = (key: string) =>
    [...draft.npcs, ...draft.documents].find((source) => source.key === key)?.id ?? '';
  const reveals = (choice: DraftChoice): Record<string, unknown> | undefined => {
    const npcs = draft.npcs.filter((npc) => choice.reveals.includes(npc.key)).map((n) => n.id);
    const documents = draft.documents
      .filter((doc) => choice.reveals.includes(doc.key))
      .map((d) => d.id);
    const choices = draft.npcs.flatMap((npc) =>
      npc.dialogue.flatMap((c, j) =>
        choice.reveals.includes(c.key) ? [{ npcId: npc.id, choiceIndex: j }] : [],
      ),
    );
    if (npcs.length + documents.length + choices.length === 0) return undefined;
    return compact({
      npcs: npcs.length > 0 ? npcs : undefined,
      documents: documents.length > 0 ? documents : undefined,
      choices: choices.length > 0 ? choices : undefined,
    });
  };

  return compact({
    id: draft.id,
    title: draft.title,
    brief: draft.brief,
    tip: draft.tip,
    deadlineSeconds: numberField(draft.deadlineSeconds),
    interviewBudget: numberField(draft.interviewBudget),
    documentRequestSeconds: numberField(draft.documentRequestSeconds),
    accuracyThreshold: numberField(draft.accuracyThreshold),
    npcs: draft.npcs.map((npc) =>
      compact({
        id: npc.id,
        name: npc.name,
        reliability: npc.reliability,
        interviewSlots: numberField(npc.interviewSlots),
        exclusive: npc.exclusive,
        anonymous: npc.anonymous,
        hidden: npc.hidden,
        backdrop: npc.backdrop === '' ? undefined : npc.backdrop,
        dialogue: npc.dialogue.map((choice) =>
          compact({
            angle: choice.angle,
            reply: choice.reply,
            trustDelta: numberField(choice.trustDelta),
            unlocks: choice.unlocks.map(claimId),
            risk: choice.risk,
            hidden: choice.hidden,
            reveals: reveals(choice),
            expression: choice.expression === '' ? undefined : choice.expression,
          }),
        ),
      }),
    ),
    documents: draft.documents.map((doc) =>
      compact({
        id: doc.id,
        title: doc.title,
        text: doc.text,
        strength: numberField(doc.strength),
        // In claim order, so the file reads like the form.
        stanceMap: Object.fromEntries(
          draft.claims
            .filter((claim) => doc.stances[claim.key] !== undefined)
            .map((claim) => [claim.id, doc.stances[claim.key]]),
        ),
        hidden: doc.hidden,
      }),
    ),
    claims: draft.claims.map((claim) =>
      compact({
        id: claim.id,
        text: claim.text,
        truthStatus: claim.truthStatus,
        evidence: claim.evidence.map((evidence) =>
          compact({
            sourceId: sourceId(evidence.sourceKey),
            stance: evidence.stance,
            strength: numberField(evidence.strength),
          }),
        ),
        verificationRequired: claim.verificationRequired,
        reactions:
          claim.reactions.length === 0
            ? undefined
            : claim.reactions.map((line) =>
                compact({
                  outcome: line.outcome,
                  author: line.author === '' ? undefined : line.author,
                  text: line.text,
                }),
              ),
      }),
    ),
    publishOptions: draft.publishOptions.map((option) => ({
      headline: option.headline,
      claimIds: option.claimKeys.map(claimId),
    })),
    rumours:
      draft.rumours.length === 0
        ? undefined
        : draft.rumours.map((post) =>
            compact({
              at: numberField(post.at) ?? '',
              author: post.author === '' ? undefined : post.author,
              text: post.text,
            }),
          ),
  });
}

/** The draft as the ScenarioLoader reads it: the loaded `Scenario`, or the issues. */
export function loadDraft(draft: ScenarioDraft): ScenarioResult {
  return validateScenario(draftToJson(draft));
}

/** The loader's issues for the draft as it would be exported (empty when it can be exported). */
export function draftIssues(draft: ScenarioDraft): readonly ScenarioIssue[] {
  const result = validateScenario(draftToJson(draft));
  return result.ok ? [] : result.issues;
}

export type ExportResult =
  | { readonly ok: true; readonly filename: string; readonly text: string }
  | { readonly ok: false; readonly issues: readonly ScenarioIssue[] };

/** The `.json` file to download; refused while the loader reports any issue. */
export function exportScenario(draft: ScenarioDraft): ExportResult {
  const json = draftToJson(draft);
  const result = validateScenario(json);
  if (!result.ok) return result;
  return {
    ok: true,
    filename: `${safeFilename(result.scenario.id)}.json`,
    text: `${JSON.stringify(json, null, 2)}\n`,
  };
}

function safeFilename(id: string): string {
  const cleaned = id.trim().replace(/[^A-Za-z0-9._-]+/g, '_');
  return cleaned === '' ? 'scenario' : cleaned;
}

/** '' → omitted; a number as typed → that number; anything else → the text, for the loader to reject. */
function numberField(value: string): number | string | undefined {
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  const number = Number(trimmed);
  return Number.isFinite(number) ? number : value;
}

function optionalString(value: number | undefined): string {
  return value === undefined ? '' : String(value);
}

/** Drops keys whose value is undefined. */
function compact(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined));
}
