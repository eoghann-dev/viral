# scenarios

Scenario JSON files, validated and typed by the engine's `ScenarioLoader` (`engine/src/scenario/`). Field names follow `VIRAL-Knowledge/research/tables/tbl02_scenario_schema_fields.md`.

| File       | Contents                                                                     |
| ---------- | ---------------------------------------------------------------------------- |
| `mvp.json` | One tip, two NPCs (LOW, MEDIUM), one claim, one document, one publish option |

Import a scenario as `@viral/scenarios/<name>.json` and pass it to `loadScenario` from `@viral/engine`.
