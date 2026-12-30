/**
 * Live claim-state preview (T-012). The author ticks what a hypothetical player
 * did: questions asked, documents requested, claims cross-referenced, and sides
 * chosen. The preview replays those actions through the engine's
 * RoundController and asks the VerificationEngine for each claim's state. The
 * editor has no verification logic of its own: every rule, and every
 * rejection (budget, interview slots, time, sources), comes from the engine.
 */
import {
  ask,
  claimStateOf,
  crossReference,
  evidenceOf,
  requestDocument,
  resolveContradiction,
  startRound,
  type ClaimState,
  type RoundState,
  type Scenario,
  type Side,
} from '@viral/engine';
import type { ScenarioDraft } from './draft';

/** What the hypothetical player did, by draft key, so it survives id renames. */
export interface PreviewSelection {
  /** Dialogue-choice keys. */
  readonly asked: Set<string>;
  /** Document keys. */
  readonly documents: Set<string>;
  /** Claim keys. */
  readonly crossReferenced: Set<string>;
  /** Claim key → chosen side. */
  readonly sides: Map<string, Side>;
}

export function emptySelection(): PreviewSelection {
  return { asked: new Set(), documents: new Set(), crossReferenced: new Set(), sides: new Map() };
}

export interface PreviewClaim {
  readonly key: string;
  readonly id: string;
  readonly text: string;
  readonly state: ClaimState;
}

export interface PreviewResult {
  readonly claims: readonly PreviewClaim[];
  /** The engine's rejection code for each ticked action it refused, by the tick's preview id. */
  readonly rejections: ReadonlyMap<string, string>;
  readonly round: RoundState;
}

/** Preview ids, one namespace per kind of action. */
export const previewId = {
  ask: (choiceKey: string) => `ask:${choiceKey}`,
  document: (docKey: string) => `doc:${docKey}`,
  crossReference: (claimKey: string) => `xref:${claimKey}`,
  side: (claimKey: string) => `side:${claimKey}`,
};

/**
 * Replays the selection in the order a player could do it (questions, then
 * documents, then cross-references, then sides). Questions are tried in form
 * order, then again while any refused one has since been revealed (T-021), so
 * a question unlocked by a later NPC still counts. `scenario` must be the loaded
 * form of `draft`: the loader keeps array order, so draft items and scenario
 * items line up by index.
 */
export function runPreview(
  draft: ScenarioDraft,
  scenario: Scenario,
  selection: PreviewSelection,
): PreviewResult {
  let round = startRound(scenario);
  const rejections = new Map<string, string>();
  const apply = (id: string, result: { ok: boolean; state: RoundState; reason?: string }) => {
    round = result.state;
    if (!result.ok && result.reason !== undefined) rejections.set(id, result.reason);
  };

  let pending = draft.npcs.flatMap((npc, i) =>
    npc.dialogue.flatMap((choice, j) => {
      const target = scenario.npcs[i];
      return selection.asked.has(choice.key) && target
        ? [{ id: previewId.ask(choice.key), npcId: target.id, choiceIndex: j }]
        : [];
    }),
  );
  for (let progress = true; progress && pending.length > 0;) {
    progress = false;
    const refused: typeof pending = [];
    for (const question of pending) {
      const result = ask(scenario, round, question.npcId, question.choiceIndex);
      round = result.state;
      if (result.ok) {
        rejections.delete(question.id);
        progress = true;
      } else {
        rejections.set(question.id, result.reason);
        if (result.reason === 'NOT_REVEALED') refused.push(question);
      }
    }
    pending = refused;
  }
  draft.documents.forEach((doc, i) => {
    const target = scenario.documents[i];
    if (selection.documents.has(doc.key) && target) {
      apply(previewId.document(doc.key), requestDocument(scenario, round, target.id));
    }
  });
  draft.claims.forEach((claim, i) => {
    const target = scenario.claims[i];
    if (selection.crossReferenced.has(claim.key) && target) {
      apply(previewId.crossReference(claim.key), crossReference(scenario, round, target.id));
    }
  });
  draft.claims.forEach((claim, i) => {
    const target = scenario.claims[i];
    const side = selection.sides.get(claim.key);
    if (side !== undefined && target) {
      apply(previewId.side(claim.key), resolveContradiction(scenario, round, target.id, side));
    }
  });

  const evidence = evidenceOf(round);
  return {
    claims: scenario.claims.map((claim, i) => ({
      key: draft.claims[i]?.key ?? claim.id,
      id: claim.id,
      text: claim.text,
      state: claimStateOf(scenario, evidence, claim.id),
    })),
    rejections,
    round,
  };
}
