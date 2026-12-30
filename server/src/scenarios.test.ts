/**
 * The scenario lists stay in step: every scenario file in scenarios/ (except
 * the single-player tutorial) is offered both in the game's Singleplayer menu
 * (client/src/scenarios.ts) and in duels (./scenarios.ts), so a new scenario
 * cannot be added to one list and forgotten in the other.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { loadScenario } from '@viral/engine';
import { describe, expect, it } from 'vitest';
import { SCENARIO_FILES, TUTORIAL_FILE } from '../../client/src/scenarios';
import { DUEL_SCENARIOS } from './scenarios';

const SCENARIOS_DIR = new URL('../../scenarios/', import.meta.url);

/** Ids of the scenario JSON files on disk (package.json is not a scenario). */
function idsOnDisk(): string[] {
  return readdirSync(SCENARIOS_DIR)
    .filter((name) => name.endsWith('.json') && name !== 'package.json')
    .map((name) => {
      const file: unknown = JSON.parse(readFileSync(new URL(name, SCENARIOS_DIR), 'utf8'));
      return loadScenario(file).id;
    });
}

const tutorialId = loadScenario(TUTORIAL_FILE).id;
const singleplayerIds = SCENARIO_FILES.map((file) => loadScenario(file).id);
const duelIds = DUEL_SCENARIOS.map((scenario) => scenario.id);

describe('scenario lists', () => {
  it('the duel list and the Singleplayer list hold the same scenarios, in the same order', () => {
    expect(duelIds).toEqual(singleplayerIds);
  });

  it('every scenario file except the tutorial is in both lists', () => {
    const expected = idsOnDisk().filter((id) => id !== tutorialId);
    expect([...singleplayerIds].sort()).toEqual([...expected].sort());
  });

  it('the tutorial is in neither list', () => {
    expect(singleplayerIds).not.toContain(tutorialId);
    expect(duelIds).not.toContain(tutorialId);
  });

  it('no scenario is listed twice', () => {
    expect(new Set(singleplayerIds).size).toBe(singleplayerIds.length);
  });
});
