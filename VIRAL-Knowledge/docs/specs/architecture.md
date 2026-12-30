# Architecture

## Components

- **ScenarioLoader:** Parses JSON into `Scenario`, `NPC`, `Claim`, `Document`, and `PublishOption` objects.
- **InterviewSystem:** Enforces question/interview budgets, updates trust, and unlocks claims from dialogue choices.
- **VerificationEngine:** Pure TypeScript function of a claim and gathered evidence returning the computed verification state.
- **PublishScorer:** Pure TypeScript function of a submitted front page and scenario returning a score breakdown, including penalties and secondary categories.
- **RoundController:** Owns round timer and local game state; later coordinates host-client state synchronization.
- **Scenario editor:** Web form that exports JSON for the loader and imports the rules engine to preview claim states while authoring.
- **Browser client:** Three.js (WebGL) renders the top-down low-poly newsroom from glTF models made in Blender; HTML/CSS presents interviews, evidence, documents, publishing, results, and settings. Placeholder newsroom art is acceptable while the rules engine is being validated. Packaged as a PWA so single-player works offline after the first load.
- **Match server (1v1 only):** Small Node.js WebSocket server. The host creates a room and receives a room code; the client joins with it. The server relays investigation events, arbitrates exclusive-source claims, holds scenario ground truth, and runs the PublishScorer.

## Code Layout

The git repository root is the parent folder of this vault: the code lives in `VIRAL/`, and this vault is `VIRAL/VIRAL-Knowledge/`, tracked in the same repository. Prettier and ESLint ignore the vault.

npm workspaces, declared in the root `package.json`:

- `engine/` (`@viral/engine`): rules engine package (ScenarioLoader, InterviewSystem, VerificationEngine, PublishScorer). Entry `engine/src/index.ts`, consumed as TypeScript source (no build step). Tests sit next to the code as `engine/src/**/*.test.ts` and run with Vitest.
  - NFR 1 is enforced two ways: `engine/tsconfig.json` uses `lib: ["ES2022"]` and `types: []` (no DOM, `fetch`, `WebSocket`, or Node types), and an ESLint `no-restricted-imports` rule rejects `three`, `node:*`, `ws`, `http`, `https`, and `net` in `engine/src`. Test files are type-checked separately (`engine/tsconfig.test.json`), because Vitest's types bring in Node types.
- `client/` (`@viral/client`): browser game (Vite, Three.js from T-015, HTML/CSS UI). Dev server on port 5173.
- `editor/` (`@viral/editor`): scenario editor web form (Vite). Dev server on port 5174. `editor/src/draft.ts` holds the DOM-free draft model (`importScenario`, `draftToJson`, `draftIssues`, `exportScenario`, and add/remove helpers that keep references in step); `editor/src/form.ts` renders the form, each input tagged with the loader path it edits (`data-path`); `editor/src/editor.ts` runs New / Import JSON / Export JSON, lists the ScenarioLoader's issues beside the form and under each field, and disables export while any exist. `editor/src/preview.ts` (claim-state preview, T-012) replays the author's ticks (questions asked, documents requested, cross-references, sides chosen) through the RoundController and shows each claim's `claimStateOf` in the F13 colours (`editor/src/previewPanel.ts`), with any action the engine refuses; the editor has no verification logic of its own. Tests: `editor/src/draft.test.ts`, `editor/src/preview.test.ts` (Vitest).
- `scenarios/` (`@viral/scenarios`): scenario JSON files, imported as `@viral/scenarios/<name>.json` (the package exports `./*.json`). The client depends on it; the engine uses it only in tests (dev dependency).

Engine modules: `engine/src/scenario/types.ts` (the Data Model as read-only TypeScript types) and `engine/src/scenario/loader.ts` (ScenarioLoader: `loadScenario(json value)` and `parseScenario(text)` throw a `ScenarioValidationError`; `validateScenario` returns `{ ok, scenario | issues }`). Each issue has the path of the field at fault, e.g. `npcs[0].reliability`, and every issue is reported at once. The loader checks types, the reliability, truth-status, and stance enums, document strength 1–3, unique ids (NPCs and documents share one id namespace, since evidence names either as `sourceId`), and that every referenced claim and evidence source is defined. Fields outside the schema are dropped.
  `engine/src/interview/system.ts` (InterviewSystem): `startInterviews(scenario)` gives the start-of-round `InterviewState` (remaining budget, trust per NPC starting at 0, questions asked, and claim id → source ids heard from, each source once; no score field, F3). `askQuestion(scenario, state, npcId, choiceIndex)` returns `{ ok: true, state, reply, newlyHeard }` or `{ ok: false, state, reason }` with the input state unchanged; it rejects `UNKNOWN_NPC`, `UNKNOWN_CHOICE`, `BUDGET_EXHAUSTED`, `NPC_SLOTS_EXHAUSTED` (the NPC's `interviewSlots` used up), and `ALREADY_ASKED`. `engine/src/verification/claimState.ts` (VerificationEngine, so far): `CLAIM_STATES` and `computeClaimState(claimEvidence)` takes one claim's NPC sources (reliability, stance, and whether cross-referenced) and requested documents (strength and stance), in precedence order: supporting and contradicting evidence together give `CONTESTED`; else a supporting document of strength >= 3 (`DOCUMENTED_MIN_STRENGTH`) gives `DOCUMENTED`; else at least two different cross-referenced supporting sources (`CORROBORATION_MIN_SOURCES`), at least one `MEDIUM` or `HIGH`, give `CORROBORATED`; else any source, or a document that supports or contradicts the claim, gives `HEARD_SINGLE_SOURCE`; else `UNHEARD` (a neutral document is not evidence). An NPC's stance comes from the claim's evidence entry for it (`sourceStance`, default support). The document's own `strength` and `stanceMap` are read, not the claim's `evidence` entry. `PlayerEvidence` is `{ heardFrom, documents, crossReferenced, chosenSides }`; `claimStateOf(scenario, evidence, claimId)` and `hasHeardAnyClaim(scenario, evidence)` (F8) read it. `engine/src/round/controller.ts` (RoundController): `RoundState` holds `timeRemaining`, the `InterviewState`, requested document ids, `crossReferenced` (claim id → linked NPC ids), and `chosenSides` (claim id → `TRUE`/`FALSE`). `startRound`, `tick(state, seconds)` (the engine has no timers; the client calls it once a second and it stops at 0), `ask` (InterviewSystem; costs no time), `requestDocument` (deducts `documentRequestCost(scenario)`: `documentRequestSeconds`, else `ROUND_CONFIG.documentRequestSeconds` = 45; rejects `UNKNOWN_DOCUMENT`, `ALREADY_REQUESTED`, `NOT_ENOUGH_TIME` with the state unchanged), `crossReference` (free; links every NPC heard on the claim; rejects `UNKNOWN_CLAIM`, `NOT_ENOUGH_SOURCES` (fewer than two different NPCs), and `NOTHING_NEW`), `resolveContradiction` (free; records a side for a `CONTESTED` claim, replacing an earlier choice; the state stays `CONTESTED`; rejects `UNKNOWN_CLAIM` and `NOT_CONTESTED`), and `evidenceOf(state)`. `engine/src/round/hud.ts`: `hudSummary(scenario, round)` gives the HUD's values (time left, budget, each NPC's reliability, questions asked and available, and progress `NOT_INTERVIEWED`/`INTERVIEWED`/`DONE`, heard claims with their states, and `canPublish` per F8). `engine/src/publish/scorer.ts` (PublishScorer): `FrontPage` (headline, story, claim ids, optional `bothSides` claim ids); `scoreFrontPage(scenario, evidence, page)` returns `{ ok: true, breakdown }` (headline, points per claim with its state, total) or `{ ok: false, issues }`; `frontPageIssues` rejects `UNKNOWN_HEADLINE` (not a publish option), `NO_CLAIMS`, `UNKNOWN_CLAIM`, `UNHEARD_CLAIM`, `DUPLICATE_CLAIM`, `BOTH_SIDES_NOT_PUBLISHED`, and `BOTH_SIDES_NOT_CONTESTED`. Each breakdown entry has `bothSides` and, when the player chose a side, `sideCheck` (`chosen`, `truthStatus`, `correct`; see `checkSide`). The breakdown also has `claimPoints` (sum of claim points), `retractions` (at most one per claim), `accuracyPoints` (the two together), `secondary`, and `total` (all of them). `scoreFrontPage` takes an optional fourth argument `{ timeRemaining }` for the speed bonus. `engine/src/publish/secondary.ts`: `secondaryScores` computes verification depth (0–25), source quality (0–15), newsworthiness (0–10), accuracy, and the accuracy-gated speed bonus (0–10), with every constant in `SECONDARY_SCORING` (formulas in decisions.md). `engine/src/publish/ethics.ts`: `ethicsWarnings(scenario, round, draft)` gives `RISKY_DIALOGUE`, `SINGLE_ANONYMOUS_SOURCE`, and `SINGLE_LOW_SOURCE` warnings for a draft (F11); the Publish Screen shows them in a confirm step (go back and edit, or publish anyway). `engine/src/publish/retractions.ts`: `retractionCodes` lists every rule a published claim triggers (`FALSE_PUBLISHED_AS_TRUE`, `WRONG_SIDE`, `SINGLE_LOW_SOURCE`, in priority order), `retractionFor` charges the first one (`RETRACTION_PENALTY` −25; no stacking), and `presentedSide` gives the side a one-sided page presents (the chosen side, else `TRUE`). Points per state live in `CLAIM_POINTS` (so far `UNHEARD` 0, `HEARD_SINGLE_SOURCE` 10, `CORROBORATED` 30, `DOCUMENTED` 40 × `DOCUMENTED_CONFIDENCE` 1.0) and `CONTESTED_POINTS` (both sides 5, one-sided 0). The 3D newsroom (T-015): `client/src/scene/newsroomScene.ts` (Three.js, only in `client/`) draws the room with one figure per NPC and a records desk, each ringed in the accent colour; clicking a figure or its HTML label opens the interview, the desk opens the records desk. It is loaded as a separate chunk on the first newsroom visit, renders on demand, and falls back to the list of sources without WebGL. Pause/Settings holds the graphics setting (`client/src/ui/graphics.ts`: Standard or Low). Client screen flow (fig08): the Main Menu offers every scenario listed in `client/src/scenarios.ts` (`mvp.json`, `fire_talahiban.json`); `client/src/game.ts` holds the chosen scenario and the round state and renders Main Menu → Scenario Brief → Newsroom hub ⇄ Interview / Records desk / Fact-Check Board ⇄ Document Viewer → Publish → Results → Main Menu or replay (`client/src/screens/`). Every round screen sits inside the HUD (`client/src/ui/hud.ts`: top bar with clock, budget, and Newsroom / Records desk / Fact-check board / Publish / Pause buttons; side panel with each NPC's status and each heard claim's badge). The client runs the one-second clock; Esc opens Pause/Settings (`client/src/ui/pause.ts`, a modal `<dialog>`), which stops the clock until it closes.
- `server/`: 1v1 match server, not created yet (added in phase 4, T-017).

Shared config at the root: `tsconfig.base.json` (`strict`, extended by every workspace), `eslint.config.js`, `.prettierrc.json`, `.env.example`. Both Vite apps read `.env` from the root (`envDir: '..'`); only `VITE_`-prefixed variables reach browser code, and every variable has a default.

Root scripts: `dev` / `dev:client`, `dev:editor`, `build` (client and editor), `test` (every workspace with tests: engine and editor) / `test:watch` (engine), `typecheck` (all workspaces), `lint`, `format`, `format:check`.

## Data Model

- **Scenario:** NPCs, documents, claims, and publish options.
- **NPC:** id, name, reliability (`LOW`/`MEDIUM`/`HIGH`), interview slots, optional `exclusive` (1v1) and `anonymous` (speaks only on condition of anonymity; relying on them alone raises an ethics warning) flags, and dialogue choices with angle, reply, trust delta, unlocked claims, and risk (any value other than `low` raises an ethics warning when the choice was asked).
- **Document:** id, title, text, strength (1-3), and stance map.
- **Claim:** id, text, ground-truth status (`TRUE`/`FALSE`/`CONTESTED`), evidence references (source id, stance, strength), and verification-required flag.
- **PublishOption:** headline and claim ids.
- **Player evidence state:** gathered evidence, verification state, and any chosen side for a contested claim. The chosen side does not change the evidence state.
- **Front page:** headline, story, selected claims, and which contested claims are published with both sides.

## Key Flows

1. Load a scenario; in 1v1, both players receive the same tip and work in independent workspaces.
2. Interview NPCs within the question budget. Choices adjust trust and unlock claims; in 1v1, an exclusive source is claimed by the first player to reach it.
3. Gather documents and cross-reference evidence. The verification engine derives claim states from independent sources, reliability, document strength, and conflicts.
4. Resolve contradictions by choosing a side or publish both sides. A chosen side is checked against scenario ground truth at scoring; incorrect choices can incur a retraction.
5. Submit the front page. The scorer calculates claim points, penalties, secondary scores, and any eligible speed bonus. Show an ethics warning before publication when appropriate.
6. Present a results/debrief. In 1v1, reveal both front pages and compare scores and decisive choices.

## Build Order

1. Implement the deterministic rules engine as a TypeScript package with Vitest unit tests, beginning with one scenario, one NPC, one claim, and one document.
2. Build the web scenario editor and JSON output before creating 3D scenes.
3. Expand scenarios and build the single-player browser client; test it on the lowest-spec lab PC available.
4. Add the 1v1 match server and lobby after validating the single-player loop. Synchronize only investigation and publishing events/state, not per-frame movement.

## Risks and Assumptions

- **Risk:** Conflicting evidence, source reliability, and primary-document precedence can interact. Keep precedence rules explicit and cover combinations with unit tests.
- **Risk:** Networking and exclusive-source races can expand scope; defer multiplayer until the single-player loop is stable.
- **Assumption:** The concrete time cost for document requests, round deadline, accuracy threshold, confidence handling beyond the fixed documented multiplier, and exact secondary-score formulas will be tuned during prototyping; the supplied example values are starting points.
- **Risk:** Scenario JSON delivered to the browser exposes ground truth to anyone using developer tools. Acceptable for single-player practice; in 1v1, send clients only unlocked content and score on the server.
- **Risk:** Lab internet may be unreliable. Single-player must work offline through the PWA cache; 1v1 needs a connection to the match server (or a server run on one lab PC).
- **Risk:** Free hosting tiers may sleep or impose quotas. Wake the server before sessions and keep a local fallback.
- **Assumption:** WebGL performance for a low-poly flat-shaded room is acceptable on integrated graphics; verify early on the weakest lab PC and provide a low-graphics setting.

### Newsroom frame rate (T-015)

Measured with `?fps` in the URL (the room then renders every frame; normally it renders only on change), in the newsroom of *Dwende sa Talahiban?*, 1280×900 window.

| Machine | Browser | Standard graphics | Low graphics |
|---|---|---|---|
| Development machine, software WebGL (SwiftShader in headless Chrome; no GPU), 2026-12-30 | Chrome 158 (headless) | 37–46 fps | 60 fps (display cap) |
| Weakest lab PC: `[TO BE MEASURED: model, CPU, GPU]` | `[TO BE MEASURED]` | `[TO BE MEASURED]` | `[TO BE MEASURED]` |
- **Assumption:** The scenario editor is a lightweight authoring tool built with the same Vite/TypeScript tooling; its hosting is not yet selected.
