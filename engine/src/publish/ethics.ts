/**
 * Ethics warnings before publishing (requirements F11; tbl04). The engine
 * decides every warning; the Publish Screen only shows them in a confirm step.
 * Warnings never change the score. Rules are recorded in docs/specs/decisions.md.
 */
import type { RoundState } from '../round/controller';
import { evidenceOf } from '../round/controller';
import type { ScenarioView } from '../scenario/types';
import { claimEvidence } from '../verification/claimState';
import {
  backingSources,
  mentionOnlySources,
  presentedSide,
  restsOnSingleLowSource,
} from './retractions';
import type { FrontPage } from './scorer';

/** Dialogue-choice risk values that raise no warning. Any other value does. */
export const SAFE_RISKS: readonly string[] = ['low'];

export type EthicsWarning =
  | {
      /** A selected claim was heard through a dialogue choice whose risk is not low. */
      readonly code: 'RISKY_DIALOGUE';
      readonly claimId: string;
      readonly npcId: string;
      readonly angle: string;
      readonly risk: string;
    }
  | {
      /** A selected claim's only backing is one anonymous source. */
      readonly code: 'SINGLE_ANONYMOUS_SOURCE';
      readonly claimId: string;
      readonly npcId: string;
      /** NPCs who mentioned the claim without confirming it (T-022), if any. */
      readonly mentionedBy?: readonly string[];
    }
  | {
      /** A selected claim, published as fact, rests on one LOW-reliability source (tbl04). */
      readonly code: 'SINGLE_LOW_SOURCE';
      readonly claimId: string;
      readonly npcId: string;
      /** NPCs who mentioned the claim without confirming it (T-022), if any. */
      readonly mentionedBy?: readonly string[];
    };

/** Warnings for a draft front page, in front-page order; empty for a clean draft. */
export function ethicsWarnings(
  scenario: ScenarioView,
  round: RoundState,
  page: FrontPage,
): EthicsWarning[] {
  const evidence = evidenceOf(round);
  const warnings: EthicsWarning[] = [];
  for (const claimId of new Set(page.claimIds)) {
    // Risky angles the player actually used to hear this claim.
    for (const question of round.interview.asked) {
      const npc = scenario.npcs.find((n) => n.id === question.npcId);
      const choice = npc?.dialogue[question.choiceIndex];
      if (!npc || !choice || !choice.unlocks.includes(claimId)) continue;
      if (!SAFE_RISKS.includes(choice.risk.toLowerCase())) {
        warnings.push({
          code: 'RISKY_DIALOGUE',
          claimId,
          npcId: npc.id,
          angle: choice.angle,
          risk: choice.risk,
        });
      }
    }

    const gathered = claimEvidence(scenario, evidence, claimId);
    const documents = gathered.documents.filter((doc) => doc.stance !== 'neutral');
    // Neutral sources mention the claim but do not back it (T-022).
    const [only, ...others] = backingSources(scenario, evidence, claimId);
    const mentioned = mentionOnlySources(scenario, evidence, claimId);
    const mentionedBy = mentioned.length > 0 ? { mentionedBy: mentioned } : {};
    if (only && others.length === 0 && documents.length === 0) {
      if (scenario.npcs.find((n) => n.id === only.sourceId)?.anonymous) {
        warnings.push({
          code: 'SINGLE_ANONYMOUS_SOURCE',
          claimId,
          npcId: only.sourceId,
          ...mentionedBy,
        });
      }
      const bothSides = page.bothSides?.includes(claimId) ?? false;
      if (
        presentedSide(evidence, claimId, bothSides) !== undefined &&
        restsOnSingleLowSource(scenario, evidence, claimId)
      ) {
        warnings.push({ code: 'SINGLE_LOW_SOURCE', claimId, npcId: only.sourceId, ...mentionedBy });
      }
    }
  }
  return warnings;
}
