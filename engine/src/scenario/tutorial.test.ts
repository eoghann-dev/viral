/**
 * scenarios/tutorial.json (T-025): the guided first assignment. Its steps
 * (interview, second source, cross-reference, document, publish) must each be
 * reachable, and the rumour must be a trap that costs a retraction.
 */
import tutorial from '@viral/scenarios/tutorial.json';
import { describe, expect, it } from 'vitest';
import { scoreFrontPage } from '../publish/scorer';
import {
  ask,
  crossReference,
  evidenceOf,
  requestDocument,
  startRound,
  type RoundState,
} from '../round/controller';
import { claimStateOf } from '../verification/claimState';
import { loadScenario } from './loader';

const scenario = loadScenario(tutorial);

function step(result: { ok: boolean; state: RoundState }): RoundState {
  expect(result.ok).toBe(true);
  return result.state;
}

describe('scenarios/tutorial.json', () => {
  it('walks through every tutorial step to a documented, well-scored story', () => {
    let round = startRound(scenario);
    round = step(ask(scenario, round, 'npc_mika', 0));
    expect(claimStateOf(scenario, evidenceOf(round), 'claim_cancelled')).toBe(
      'HEARD_SINGLE_SOURCE',
    );
    round = step(ask(scenario, round, 'npc_mika', 1));
    round = step(ask(scenario, round, 'npc_dante', 0));
    round = step(crossReference(scenario, round, 'claim_moved'));
    expect(claimStateOf(scenario, evidenceOf(round), 'claim_moved')).toBe('CORROBORATED');
    round = step(requestDocument(scenario, round, 'doc_school_memo'));
    expect(claimStateOf(scenario, evidenceOf(round), 'claim_moved')).toBe('DOCUMENTED');

    const result = scoreFrontPage(
      scenario,
      evidenceOf(round),
      { headline: 'Fun run moved to Saturday after rain', story: 'S.', claimIds: ['claim_moved'] },
      { timeRemaining: round.timeRemaining },
    );
    expect(result.ok && result.breakdown.retractions).toEqual([]);
    expect(result.ok && result.breakdown.total).toBeGreaterThan(80);
  });

  it('publishing the group-chat rumour costs a retraction', () => {
    const round = step(ask(scenario, startRound(scenario), 'npc_mika', 0));
    const result = scoreFrontPage(scenario, evidenceOf(round), {
      headline: 'School fun run cancelled',
      story: 'S.',
      claimIds: ['claim_cancelled'],
    });
    expect(result.ok && result.breakdown.retractions.map((r) => r.code)).toEqual([
      'FALSE_PUBLISHED_AS_TRUE',
    ]);
  });
});
