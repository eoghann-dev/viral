/**
 * A player's view of a scenario (T-018): everything that player has unlocked,
 * and nothing else, so a 1v1 client can run the verification and round rules
 * on it without seeing the answer key. The match server builds it after each
 * action from the full scenario and that player's round state.
 *
 * Left out: ground truth (`truthStatus`, `verificationRequired`), unheard
 * claims, sources, documents, and questions not yet revealed, the replies and
 * effects of questions not yet asked, the text and stances of documents not
 * yet requested, and the evidence of sources the player has not heard. The
 * rules give the same answers on the view as on the full scenario (tested).
 */
import {
  isChoiceAvailable,
  isDocumentAvailable,
  isNpcAvailable,
  wasAsked,
} from '../interview/system';
import type {
  ClaimView,
  DialogueChoice,
  Document,
  NPC,
  Scenario,
  ScenarioView,
} from '../scenario/types';
import { claimStateOf } from '../verification/claimState';
import { evidenceOf, type RoundState } from './controller';

export interface PlayerView {
  readonly scenario: ScenarioView;
  /** The round state with nothing about sources the player cannot see. */
  readonly round: RoundState;
}

/** Stands in for a question that is not offered yet; keeps the other questions' indexes. */
const NOT_OFFERED: DialogueChoice = {
  angle: '',
  reply: '',
  trustDelta: 0,
  unlocks: [],
  risk: '',
  hidden: true,
};

export function playerView(scenario: Scenario, round: RoundState): PlayerView {
  const { interview } = round;
  const evidence = evidenceOf(round);
  const heard = new Set(
    scenario.claims
      .filter((c) => claimStateOf(scenario, evidence, c.id) !== 'UNHEARD')
      .map((c) => c.id),
  );

  const npcs = scenario.npcs
    .filter((npc) => isNpcAvailable(scenario, interview, npc.id))
    .map((npc): NPC => ({
      id: npc.id,
      name: npc.name,
      reliability: npc.reliability,
      interviewSlots: npc.interviewSlots,
      ...(npc.exclusive ? { exclusive: true } : {}),
      ...(npc.anonymous ? { anonymous: true } : {}),
      ...(npc.hidden ? { hidden: true } : {}),
      ...(npc.backdrop ? { backdrop: npc.backdrop } : {}),
      dialogue: npc.dialogue.map((choice, index): DialogueChoice => {
        if (!isChoiceAvailable(scenario, interview, npc.id, index)) return NOT_OFFERED;
        const hidden = choice.hidden ? { hidden: true } : {};
        if (!wasAsked(interview, npc.id, index)) {
          return {
            angle: choice.angle,
            reply: '',
            trustDelta: 0,
            unlocks: [],
            risk: '',
            ...hidden,
          };
        }
        // Asked: what the player heard, limited to claims (now heard) and its reveals.
        return {
          angle: choice.angle,
          reply: choice.reply,
          trustDelta: choice.trustDelta,
          unlocks: choice.unlocks.filter((id) => heard.has(id)),
          risk: choice.risk,
          ...hidden,
          ...(choice.reveals ? { reveals: choice.reveals } : {}),
          ...(choice.expression ? { expression: choice.expression } : {}),
        };
      }),
    }));
  const visibleNpcs = new Set(npcs.map((npc) => npc.id));

  const documents = scenario.documents
    .filter((doc) => isDocumentAvailable(scenario, interview, doc.id))
    .map((doc): Document => {
      const hidden = doc.hidden ? { hidden: true } : {};
      if (!round.documents.includes(doc.id)) {
        return { id: doc.id, title: doc.title, text: '', strength: 0, stanceMap: {}, ...hidden };
      }
      return {
        id: doc.id,
        title: doc.title,
        text: doc.text,
        strength: doc.strength,
        stanceMap: Object.fromEntries(
          Object.entries(doc.stanceMap).filter(([claimId]) => heard.has(claimId)),
        ),
        ...hidden,
      };
    });

  const claims = scenario.claims
    .filter((claim) => heard.has(claim.id))
    .map((claim): ClaimView => {
      const fromNpcs = new Set(round.interview.heardFrom[claim.id] ?? []);
      return {
        id: claim.id,
        text: claim.text,
        evidence: claim.evidence.filter(
          (e) => fromNpcs.has(e.sourceId) || round.documents.includes(e.sourceId),
        ),
      };
    });

  return {
    scenario: {
      id: scenario.id,
      title: scenario.title,
      brief: scenario.brief,
      tip: scenario.tip,
      deadlineSeconds: scenario.deadlineSeconds,
      interviewBudget: scenario.interviewBudget,
      ...(scenario.documentRequestSeconds !== undefined
        ? { documentRequestSeconds: scenario.documentRequestSeconds }
        : {}),
      ...(scenario.rumours ? { rumours: scenario.rumours } : {}),
      npcs,
      documents,
      claims,
      // Every headline, as in single-player, with only the claims heard (T-020);
      // the front page is scored on the server against the full scenario.
      publishOptions: scenario.publishOptions.map((option) => ({
        headline: option.headline,
        claimIds: option.claimIds.filter((id) => heard.has(id)),
      })),
    },
    round: {
      ...round,
      interview: {
        ...interview,
        trust: Object.fromEntries(
          Object.entries(interview.trust).filter(([id]) => visibleNpcs.has(id)),
        ),
      },
    },
  };
}
