# TICKETS

Ledger for VIRAL. The user writes all code; tickets are checked against their acceptance criteria before being marked Done.

Statuses: `Todo` · `In Progress` · `Done` · `Blocked`

Slice rule: every ticket from T-001 on adds one thin behavior a player or author can see, end to end through every layer it needs: engine code with Vitest tests, then a plain HTML/CSS screen. Three.js is not used before T-015 (NFR 2: the engine is tested before the 3D client is built).

## Status

| ID    | Title                                              | Status      | Blocked by   | Done       |
| ----- | -------------------------------------------------- | ----------- | ------------ | ---------- |
| T-000 | Scaffolding: monorepo, tooling, test runner        | Done        | —            | 2026-12-30 |
| T-001 | Load the MVP scenario and show the Scenario Brief  | Done        | T-000        | 2026-12-30 |
| T-002 | Interview one NPC and hear a claim                 | Done        | T-001        | 2026-12-30 |
| T-003 | Publish a front page and see a basic score         | Done        | T-002        | 2026-12-30 |
| T-004 | Request a document and reach DOCUMENTED            | Done        | T-003        | 2026-12-30 |
| T-005 | Corroborate a claim with two independent sources   | Done        | T-003        | 2026-12-30 |
| T-006 | Conflicting evidence becomes CONTESTED; resolve it | Done        | T-004, T-005 | 2026-12-30 |
| T-007 | Retraction penalties                               | Done        | T-006        | 2026-12-30 |
| T-008 | Ethics warning before publishing                   | Done        | T-007        | 2026-12-30 |
| T-009 | Newsroom HUD, Main Menu, and Pause/Settings        | Done        | T-004, T-005 | 2026-12-30 |
| T-010 | Secondary scores and per-claim debrief             | Done        | T-007        | 2026-12-30 |
| T-011 | Editor: author a scenario and export JSON          | Done        | T-006        | 2026-12-30 |
| T-012 | Editor: live claim-state preview                   | Done        | T-011        | 2026-12-30 |
| T-013 | Second scenario built in the editor and playable   | Done        | T-010, T-012 | 2026-12-30 |
| T-014 | Deploy the client to free static hosting           | Done        | T-009        | 2026-12-30 |
| T-015 | Top-down placeholder newsroom in Three.js          | Done        | T-009        | 2026-12-30 |
| T-016 | Offline single-player (PWA)                        | Done        | T-014        | 2026-12-30 |
| T-017 | 1v1: host and join a room by code                  | Done        | T-013        | 2026-12-30 |
| T-018 | 1v1: shared tip and opponent status                | Done        | T-017        | 2026-12-30 |
| T-019 | 1v1: exclusive sources, first claim wins           | Done        | T-018        | 2026-12-30 |
| T-020 | 1v1: server scoring and head-to-head reveal        | Done        | T-019        | 2026-12-30 |
| T-021 | Choices that unlock dialogue, NPCs, and documents  | Done        | T-013        | 2026-12-30 |
| T-022 | Neutral sources: heard, but not backing            | Done        | T-008        | 2026-12-30 |
| T-023 | Newspaper UI: front-page Publish and Results       | Done        | T-015        | 2026-12-30 |
| T-024 | Newspaper look for the other screens               | Done        | T-023        | 2026-12-30 |
| T-025 | Main menu, Singleplayer, tutorial, sepia palette   | Done        | T-024        | 2026-12-30 |

---

## T-000 · Scaffolding: monorepo, tooling, test runner

**Blocked by:** —
**Read first:** PROJECT.md (Tech Stack, Constraints); docs/specs/architecture.md (Code Layout); docs/specs/decisions.md
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30.

**Acceptance criteria**
- [x] Git repository initialized with a `.gitignore` (node_modules, dist, .env, coverage). Its location relative to this knowledge vault is recorded in docs/specs/architecture.md.
- [x] npm (or pnpm) workspaces with `engine/`, `client/`, `editor/`, and `scenarios/`; `server/` is deliberately not created yet.
- [x] TypeScript `strict` everywhere. `engine/tsconfig.json` excludes the `DOM` lib, so a DOM, Three.js, or network import in `engine/` fails the type check (NFR 1).
- [x] ESLint and Prettier run from the root with one command each; both pass on the empty project.
- [x] Vitest runs in `engine/` from a root `test` script; one placeholder test passes.
- [x] `client/` and `editor/` are Vite apps that each import one exported value from `engine/` and render it; `dev` and `build` both work.
- [x] `.env.example` documents the variables the apps read (`VITE_` prefix for client variables); a missing `.env` does not break dev or build.
- [x] README skeleton: project one-liner, prerequisites, install, dev, test, lint, build commands.
- [x] docs/specs/architecture.md Code Layout updated to match what exists (workspace names, scripts, and where tests live).

---

## T-001 · Load the MVP scenario and show the Scenario Brief

**Blocked by:** T-000
**Read first:** docs/specs/architecture.md (ScenarioLoader, Data Model); docs/specs/requirements.md (F1, F2, NFR 4); research/tables/tbl02_scenario_schema_fields.md
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30.

**Acceptance criteria**
- [x] `scenarios/mvp.json` holds one tip, one NPC, one claim, one document, and one publish option, using the field names in the Data Model.
- [x] `ScenarioLoader` parses JSON into typed `Scenario`, `NPC`, `Claim`, `Document`, and `PublishOption` objects.
- [x] Invalid input (a missing required field, an unknown reliability value, a claim id referenced but not defined) returns or throws an error naming the field; each case has a Vitest test.
- [x] A test loads `scenarios/mvp.json` and asserts its counts and ids.
- [x] The client shows a Scenario Brief screen with the scenario title and tip, loaded through the engine (no data hard-coded in the UI).

---

## T-002 · Interview one NPC and hear a claim

**Blocked by:** T-001
**Read first:** docs/specs/architecture.md (InterviewSystem, Key Flow 2); docs/specs/requirements.md (F3, F6, F13); research/figures/fig04_claim_verification_state_machine.md; research/tables/tbl03_claim_state_vocabulary.md
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30. Added a required `reply` field to dialogue choices (the schema had no reply text). Beyond the budget, the engine also enforces each NPC's `interviewSlots` and rejects asking the same choice twice.

**Acceptance criteria**
- [x] `InterviewSystem` applies a dialogue choice and returns new state (no mutation of the input): the budget goes down by one, NPC trust changes by the choice's trust delta, and the choice's claims are unlocked.
- [x] An unlocked claim with one source has the evidence state `HEARD_SINGLE_SOURCE`; a claim not yet unlocked is `UNHEARD`. Vitest tests cover both.
- [x] When the budget is 0, a further choice is rejected and the state is unchanged (test).
- [x] Choices award no points (F3): the state has no score field changed by interviews.
- [x] Interview Screen: lists the NPC's choices and shows the remaining budget; choosing one shows the reply and disables choices when the budget runs out.
- [x] A claims list shows the heard claim in yellow ("Unverified") and hides unheard claims (F13).

---

## T-003 · Publish a front page and see a basic score

**Blocked by:** T-002
**Read first:** docs/specs/architecture.md (PublishScorer, Key Flow 5); docs/specs/requirements.md (F8, F9); research/tables/tbl04_scoring_rubric.md; research/figures/fig06_scoring_breakdown.md
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30. The engine also rejects a headline that is not a publish option, an empty claim selection, and an undefined or repeated claim. The story text is optional.

**Acceptance criteria**
- [x] `PublishScorer` is a pure function of (front page, scenario, player evidence state) that returns a breakdown with points per claim and a total.
- [x] Points so far: `HEARD_SINGLE_SOURCE` = 10, `UNHEARD` = 0 (tests for each).
- [x] An unheard claim cannot be selected on the front page (rejected in the engine, test).
- [x] Publish Screen: choose a headline from the publish options, type a story, tick heard claims. The publish button is disabled until at least one claim is heard (F8).
- [x] Results screen shows the per-claim points and the total from the scorer.
- [x] Playing `mvp.json` from Brief → Interview → Publish → Results works in the browser with no console errors.

---

## T-004 · Request a document and reach DOCUMENTED

**Blocked by:** T-003
**Read first:** docs/specs/requirements.md (F6, F7, F9); docs/specs/decisions.md (confidence multiplier); docs/specs/architecture.md (VerificationEngine, RoundController, Risks: time costs)
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30. Added a required document `title` (shown on the records desk before the text is read). The deadline ticks in real time (the client calls the engine's pure `tick` once a second); interviews cost no time. The request cost is the scenario's `documentRequestSeconds`, else `ROUND_CONFIG.documentRequestSeconds` (45). A requested document that supports or contradicts a claim also counts as hearing it. Reaching the deadline only blocks further requests: what else happens at 0 (forced publish, speed bonus) is left to later tickets.

**Acceptance criteria**
- [x] A round deadline exists in `RoundController` state, shown on screen as time remaining.
- [x] Request-document action: deducts the document's time cost from the deadline and adds the document to gathered evidence. The cost is read from scenario/config, not hard-coded in the UI.
- [x] `VerificationEngine`: a supporting document with strength >= 3 makes the claim `DOCUMENTED`; strength 1–2 does not on its own (tests at strength 2 and 3).
- [x] Scoring: `DOCUMENTED` = 40 × 1.0 (test).
- [x] Requesting with too little time left is rejected (test).
- [x] Document Viewer screen shows the document text; the claim turns blue ("Documented") on the claims list.

---

## T-005 · Corroborate a claim with two independent sources

**Blocked by:** T-003
**Read first:** docs/specs/requirements.md (F5, F6, F7, F13); docs/specs/architecture.md (Risks: precedence rules); research/figures/fig04_claim_verification_state_machine.md
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30. `mvp.json` gains Ramon (MEDIUM). Corroboration needs the player's cross-reference action: two sources heard but not linked stay `HEARD_SINGLE_SOURCE`. Rules and precedence are in decisions.md. The Interview Screen gains tabs to switch between NPCs.

**Acceptance criteria**
- [x] The MVP scenario (or a test fixture) gains a second NPC whose choices also unlock the claim.
- [x] Two independent agreeing sources → `CORROBORATED` (test).
- [x] The same source counted twice (two choices with one NPC) stays `HEARD_SINGLE_SOURCE` (test).
- [x] A single LOW-reliability source cannot establish corroboration; the exact rule (e.g. LOW + MEDIUM) is written as a test name and recorded in docs/specs/decisions.md.
- [x] Precedence between `DOCUMENTED` and `CORROBORATED` when both apply is recorded in decisions.md and tested.
- [x] Scoring: `CORROBORATED` = 30 (test).
- [x] Fact-Check Board screen lists heard claims with their sources; the free cross-reference action links them, and the claim turns green.

---

## T-006 · Conflicting evidence becomes CONTESTED; resolve it

**Blocked by:** T-004, T-005
**Read first:** docs/specs/decisions.md (contradiction resolution); docs/specs/requirements.md (F6, F7, F9); docs/specs/architecture.md (Player evidence state, Key Flow 4)
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30. `mvp.json` gains a contested claim (`claim_water_safe`, ground truth `CONTESTED`): Ramon's second answer contradicts it and a new strength-2 document (`doc_lift_notice`) supports it, plus a second publish option. Conflicts win over documents, which departs from fig04's resolve-by-new-evidence transitions (recorded in decisions.md). The front page gains optional `bothSides` (claim ids); the score breakdown gains `bothSides` and `sideCheck` per claim.

**Acceptance criteria**
- [x] Evidence with opposing stances on one claim → `CONTESTED`, including when one side is a strong document; the precedence is tested and recorded in decisions.md.
- [x] Resolve-contradiction records the player's chosen side; the evidence state stays `CONTESTED` (test).
- [x] Scoring: `CONTESTED` published with both sides = 5; one-sided = 0 (tests).
- [x] The chosen side is compared with the scenario's ground truth in the score breakdown (test for right and wrong choice).
- [x] Fact-Check Board shows the claim in orange ("Contested") with a resolve control and a "publish both sides" option on the Publish Screen.

---

## T-007 · Retraction penalties

**Blocked by:** T-006
**Read first:** docs/specs/requirements.md (F7, F9); research/tables/tbl04_scoring_rubric.md
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30. A wrong contradiction choice is the `WRONG_SIDE` retraction: a contested claim published one-sided on a side that is not the ground truth. Penalties do not stack on one claim. Rules in decisions.md. In `mvp.json`, publishing Ana's claim alone now totals −15 (10 − 25).

**Acceptance criteria**
- [x] -25 when a claim whose ground truth is `FALSE` is published as true (test).
- [x] -25 when a claim backed only by a single LOW-reliability source is published as fact (test).
- [x] A wrong contradiction choice triggers the retraction rule as specified; the case is tested.
- [x] Whether penalties stack on one claim is decided, recorded in decisions.md, and tested.
- [x] Results screen shows each penalty as its own line with the reason.

---

## T-008 · Ethics warning before publishing

**Blocked by:** T-007
**Read first:** docs/specs/requirements.md (F11); docs/specs/architecture.md (Data Model: dialogue-choice risk, Key Flow 5)
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30. Adds an optional NPC `anonymous` flag. Besides the two required warnings, a third (`SINGLE_LOW_SOURCE`) follows tbl04. `mvp.json` gains a high-risk choice for Ana ("Push her to name the official who ordered it") so the warning can be seen in play. Rules in decisions.md.

**Acceptance criteria**
- [x] An engine function returns the list of warnings for a draft front page; no UI logic decides them.
- [x] Warnings fire for selected claims that carry dialogue-choice risk and for reliance on a single anonymous source (tests). The anonymous-source field is added to the schema and documented in the Data Model.
- [x] A clean draft returns no warnings (test).
- [x] The Publish Screen shows warnings in a confirm step; the player can go back or publish anyway.

---

## T-009 · Newsroom HUD, Main Menu, and Pause/Settings

**Blocked by:** T-004, T-005
**Read first:** docs/specs/requirements.md (F12, F13); research/figures/fig08_screen_flow_diagram.md
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30. HUD values come from a new engine function, `hudSummary` (tested). A placeholder Newsroom hub (sources and records desk) stands in for the 3D room until T-015. Pause/Settings is a modal dialog: Esc opens it during the round and closes it; it is also reachable from the Main Menu. There are no settings yet (low-graphics arrives with T-015). The 1v1 Lobby in fig08 is out of scope until T-017.

**Acceptance criteria**
- [x] Main Menu starts the scenario and leads to the Scenario Brief.
- [x] HUD (HTML/CSS) shows deadline, interview budget, each NPC's status, each claim's colour state, and buttons for Fact-Check Board and Publish; Publish follows F8.
- [x] HUD values come from engine/RoundController state and update after every action without a reload.
- [x] Pause/Settings opens with Esc, stops the deadline clock while open, and resumes it.
- [x] Every screen in F12 except the 3D newsroom is reachable per the screen-flow figure.

---

## T-010 · Secondary scores and per-claim debrief

**Blocked by:** T-007
**Read first:** docs/specs/requirements.md (F10); docs/specs/architecture.md (Risks: tunable formulas); research/tables/tbl04_scoring_rubric.md; research/figures/fig06_scoring_breakdown.md
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30. The starting formulas (including how accuracy is measured) are proposals, recorded in decisions.md as tunable. `scoreFrontPage` takes an optional `{ timeRemaining }` for the speed bonus. The breakdown gains `accuracyPoints` (claim points + retractions), `secondary`, and a total that includes them.

**Acceptance criteria**
- [x] Scorer adds verification depth (0–25), source quality (0–15), newsworthiness (0–10), and speed bonus (0–10), each clamped to its range (tests at the bounds).
- [x] Speed bonus is 0 unless accuracy exceeds the threshold (tests just under and just over).
- [x] Formulas and starting constants live in one config object and are written down in decisions.md as tunable.
- [x] Results/Debrief lists each published claim: its evidence state, ground truth, points, and penalties, plus the secondary scores.

---

## T-011 · Editor: author a scenario and export JSON

**Blocked by:** T-006
**Read first:** docs/specs/architecture.md (Scenario editor); docs/specs/requirements.md (NFR 4); research/tables/tbl02_scenario_schema_fields.md
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30. The editor now has its own Vitest suite (`editor/src/draft.test.ts`), and the root `npm test` runs every workspace's tests. The round-trip test also checks that the exported JSON matches `mvp.json` field for field. An invalid file is not imported; its loader issues are listed instead. Draft model rules in decisions.md.

**Acceptance criteria**
- [x] The editor form adds and edits NPCs (with dialogue choices), claims (with evidence refs), documents, and publish options.
- [x] Export downloads a `.json` file; importing an existing scenario fills the form.
- [x] Round-trip test: `mvp.json` → import → export → `ScenarioLoader` gives an equal `Scenario`.
- [x] Validation errors from `ScenarioLoader` are shown next to the form, and export is blocked while they exist.

---

## T-012 · Editor: live claim-state preview

**Blocked by:** T-011
**Read first:** docs/specs/architecture.md (Scenario editor, VerificationEngine)
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30. The author ticks player actions (questions asked, documents requested, cross-references, sides chosen), which the preview replays through the engine's RoundController, so budget, slot, and deadline refusals show too. The preview needs a scenario the loader accepts. Rules in decisions.md.

**Acceptance criteria**
- [x] The author ticks which evidence a hypothetical player has gathered; each claim's computed state is shown with the F13 colours.
- [x] The preview calls the shared `VerificationEngine`; the editor has no verification logic of its own.
- [x] The preview updates when the scenario data changes, without reloading the page.

---

## T-013 · Second scenario built in the editor and playable

**Blocked by:** T-010, T-012
**Read first:** research/chapters/04_chapter4_game_design_development.md; research/tables/tbl01_competency_matrix.md
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30. The story (a grass fire blamed on a dwende, actually started by children; Taglish) is the user's. The paranormal expert is a fictional character (Mang Oscar Dimaano) rather than the real person the user named, because the character's claim is the false one. The scenario was entered through the editor's form and exported with its Export button to `scenarios/fire_talahiban.json`. Tests: `engine/src/scenario/fire.test.ts` (every claim state reached by real actions; two scripted playthroughs with exact final scores; ethics warnings).

**Acceptance criteria**
- [x] A scenario with at least 3 NPCs (one per reliability level), at least 3 claims (one `TRUE`, one `FALSE`, one `CONTESTED`), and at least 2 documents is made with the editor and saved in `scenarios/`.
- [x] The Main Menu lets the player choose between scenarios.
- [x] A Vitest "playthrough" test runs a scripted sequence of actions on it and asserts the final score.
- [x] Every claim state can be reached in play (checked by tests or the editor preview).

---

## T-014 · Deploy the client to free static hosting

**Blocked by:** T-009
**Read first:** PROJECT.md (Tech Stack, Constraints); docs/specs/architecture.md (Risks: hosting)

**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above). Before merging, the production build was served locally under `/viral/` (`npm run preview:site`) and the tutorial played through in Chrome and Firefox 161 with no console errors. After merging, GitHub Pages was set to deploy from GitHub Actions and the first deploy succeeded. On the live URL Claude played the tutorial through in Chrome and Firefox 161 (also offline after T-016), and the user confirmed the deployed game works; the user marked the ticket Done on 2026-12-30. Edge was not tested by Claude (not installed on the development machine).

**Acceptance criteria**
- [x] A production build is served from a free static host at a public URL; the host is recorded in decisions.md (GitHub Pages, https://eoghann-dev.github.io/viral/).
- [x] One documented command or a CI job deploys it (`.github/workflows/deploy.yml` on every push to `main`).
- [x] A full scenario plays in Chrome, Edge, and Firefox from that URL (Chrome and Firefox played by Claude; confirmed by the user).

---

## T-015 · Top-down placeholder newsroom in Three.js

**Blocked by:** T-009
**Read first:** PROJECT.md (Constraints: art style); docs/specs/requirements.md (NFR 3, NFR 5); docs/specs/architecture.md (Browser client, Assumption: WebGL performance)
**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above); verified 2026-12-30 except the last criterion. The frame rate must be measured by the user on the weakest lab PC (open the game with `?fps`, enter the newsroom, read the counter with each graphics setting) and recorded in architecture.md; until then the ticket stays In Progress. A development-machine baseline (software WebGL) is recorded there for comparison. Rules in decisions.md.
**Follow-up (2026-12-30):** at the user's request (moodboard in `assets/moodboard.png`), the figures became low-poly people and interviews got illustrated portraits in a visual-novel layout; see decisions.md (Character art). The frame rate must be re-measured on the lab PC with the new art.
**Measured (2026-12-30):** the user measured the weakest lab PC on the live site with the new art: a steady 60 fps with Standard and with Low graphics (specs not recorded). Recorded in architecture.md; the ticket is Done.

**Acceptance criteria**
- [x] A top-down, flat-shaded room with one placeholder object per NPC and a documents desk, using a 5–8 colour palette and one accent colour for interactables.
- [x] Clicking an NPC opens their Interview Screen; clicking the desk opens documents. The HTML HUD is shown over the canvas.
- [x] The Three.js code is only in `client/`; `engine/` is unchanged.
- [x] A low-graphics setting (lower pixel ratio, no shadows/antialias) exists in Settings.
- [x] Frame rate on the weakest available lab PC is recorded in architecture.md, with low-graphics on and off.

---

## T-016 · Offline single-player (PWA)

**Blocked by:** T-014
**Read first:** docs/specs/requirements.md (NFR 6); docs/specs/architecture.md (Risks: lab internet)

**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above). The newsroom has no model files (the room is built from primitives in code) and the scenario JSON is bundled into the JavaScript, so "models and scenario JSON" are covered by precaching every built file. Verified on the production build served under `/viral/`: Chrome reports no installability errors, and the scenarios played with the network off.

**Acceptance criteria**
- [x] The app has a web manifest and a service worker and can be installed from Chrome/Edge.
- [x] After one online load, a full scenario plays with the network off (DevTools Offline), including models and scenario JSON.
- [x] A new deploy is picked up on the next online load (the update strategy is documented).

---

## T-017 · 1v1: host and join a room by code

**Blocked by:** T-013 (OQ-14 resolved 2026-12-30: plain `ws` on Render's free tier)
**Read first:** docs/specs/decisions.md (1v1 networking; Match server); docs/specs/requirements.md (F14); docs/specs/architecture.md (Match server, Build Order 4)

Flow requested by the user (2026-12-30): enter a reporter name, then create or join a lobby, then share or type the room code.

**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above). Verified locally with a dev match server and with `npm run lab`. The user created the Render service from `render.yaml` (https://viral-match.onrender.com) and Claude set the `MATCH_SERVER_URL` Actions variable and redeployed (2026-12-30). On the live game, two players in separate browser sessions created and joined a room, saw "Opponent connected", got the full-room and host-left messages, and no console errors appeared.

**Acceptance criteria**
- [x] `server/` workspace: a Node.js WebSocket server that creates a room and returns a short room code.
- [x] Multiplayer starts with a reporter name (1–20 characters, remembered on the device); the lobby offers Create a room and Join a room.
- [x] Lobby screen: Host shows the code; Join takes a code; both see "opponent connected".
- [x] A wrong or full room code gives a clear error (server test).
- [x] The host leaving closes the room and tells the guest; an unreachable server gives a clear message and leaves single-player unaffected.
- [x] The server runs locally with one command (lab fallback: `npm run lab`) and on the chosen host (Render: https://viral-match.onrender.com).

---

## T-018 · 1v1: shared tip and opponent status

**Blocked by:** T-017
**Read first:** docs/specs/requirements.md (F4, F15); docs/specs/architecture.md (Key Flow 1, Risks: ground truth exposure)

Choices by the user (2026-12-30): the host picks the story (Random by default); opponent status is counts only; requesting a document costs time on the requester's clock only.

**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above). Publishing in a duel waits for T-020: until then Publish shows a notice, and the duel ends at the deadline or when a player leaves, showing both players' counts. Rules in decisions.md (Duels run on the server; players get a view).

**Acceptance criteria**
- [x] Both players get the same scenario tip and the same timer from the server.
- [x] Only events are sent (interviewed NPC id, unlocked claim id, requested document id), never per-frame data.
- [x] The client receives only content it has unlocked; ground-truth fields are never sent (server test inspects outgoing messages).
- [x] Each player sees opponent status (e.g. counts of NPCs interviewed and claims heard) but not their content.
- [x] Players cannot change each other's state (F4).

---

## T-019 · 1v1: exclusive sources, first claim wins

**Blocked by:** T-018
**Read first:** docs/specs/requirements.md (F4); docs/specs/architecture.md (Key Flow 2, Risks: exclusive-source races)

**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above). The first accepted question secures the source; the shipped duel scenarios mark Ramon (water) and SFO1 Jasmine Reyes (fire) exclusive. Rules in decisions.md (Exclusive sources: first accepted question wins).

**Acceptance criteria**
- [x] A source marked exclusive in the scenario is given to the first player whose interview request reaches the server; the other is told it is taken.
- [x] Two requests arriving together give exactly one winner (server test).
- [x] The losing player's budget is not spent.

---

## T-020 · 1v1: server scoring and head-to-head reveal

**Blocked by:** T-019
**Read first:** docs/specs/requirements.md (F14, F15); docs/specs/architecture.md (Key Flows 5–6)

**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above). A reporter who runs out of time without filing has no page and counts 0. Rules in decisions.md (Duel scoring and reveal).

**Acceptance criteria**
- [x] Each client submits its front page; the server scores it with the shared `PublishScorer`.
- [x] When both have published (or the timer ends), both front pages are revealed together.
- [x] The debrief shows both pages, both score breakdowns, and the decision that made the biggest point difference (the rule for choosing it is tested).
- [x] A disconnect before publishing ends the match cleanly for the other player.

---

## T-021 · Choices that unlock dialogue, NPCs, and documents

**Blocked by:** T-013
**Read first:** docs/specs/requirements.md (F2, F3); research/tables/tbl02_scenario_schema_fields.md; docs/specs/architecture.md (InterviewSystem, RoundController)

Requested by the user (2026-12-30): picking a dialogue choice can unlock new choices, a new source, or a new document, so an investigation opens up as the player follows leads.

**Acceptance criteria**
- [x] The scenario schema lets a dialogue choice reveal follow-up dialogue choices (of the same or another NPC), a hidden NPC, and a hidden document; the ScenarioLoader validates every reference, and scenarios without the new fields behave as before.
- [x] The engine refuses to ask a hidden choice, interview a hidden NPC, or request a hidden document until it is revealed (tests for each, and for revealing through another NPC).
- [x] The client shows what was just unlocked after a reply, and hidden NPCs and documents stay out of the newsroom, HUD, and records desk until revealed.
- [x] The editor can set what each choice reveals and what starts hidden; the claim-state preview respects it.
- [x] `fire_talahiban.json` uses all three kinds of unlock, and its tests still show every claim state can be reached.

**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above).

---

## T-022 · Neutral sources: heard, but not backing

**Blocked by:** T-008
**Read first:** docs/specs/requirements.md (F11); docs/specs/decisions.md (Neutral sources)

Chosen by the user (2026-12-30, option B of four): a source that stays neutral on a claim makes it heard but does not count as backing.

**Acceptance criteria**
- [x] A neutral source alone still makes a claim heard (Unverified), and still cannot corroborate it.
- [x] The `SINGLE_ANONYMOUS_SOURCE` and `SINGLE_LOW_SOURCE` warnings and the `SINGLE_LOW_SOURCE` retraction ignore neutral sources, and name them in `mentionedBy` (tests for each, and for a second source that takes a side still clearing them).
- [x] In `fire_talahiban`, the paranormal expert plus the captain's neutral answer now raises the single-low-source warning on the dwende rumour.
- [x] The Fact-Check Board marks neutral sources "mentions, doesn't confirm", and the publish warning and debrief explain why they do not count.

**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above).

---

## T-023 · Newspaper UI: front-page Publish and Results

**Blocked by:** T-015
**Read first:** docs/specs/requirements.md (F8, F10, NFR 5); docs/specs/decisions.md (Newspaper UI and ink caricatures)

Requested by the user (2026-12-30, reference image `assets/reference.png`): a newspaper-like UI, with characters drawn like caricatures in a newspaper.

**Acceptance criteria**
- [x] Portraits are drawn as ink caricatures (interview, HUD avatars, front-page photo) from the same appearance as the 3D figures.
- [x] The Publish Screen shows the front page being written: masthead, the chosen headline as it will print, byline, the lead source's caricature, the story, and the claims to publish.
- [x] Results shows the printed front page on the left (with a stamp per claim) and the score details on the right, and stacks them on narrow screens.
- [x] Anonymous sources are never pictured; fonts are bundled so the page looks the same on every PC.

**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above).

---

## T-024 · Newspaper look for the other screens

**Blocked by:** T-023
**Read first:** docs/specs/decisions.md (Newspaper UI and ink caricatures; Newspaper look for every screen)

Requested by the user (2026-12-30): give the rest of the game the newspaper look of T-023.

**Acceptance criteria**
- [x] The Main Menu is a newsstand front page: masthead, today's date, and each scenario as an assignment with its tip and the faces of its sources on the record.
- [x] The Scenario Brief is an assignment memo (To, From, Date, Re) with the tip as a telegram; the newsroom shows the tip as a telegram too.
- [x] The records desk shows documents as manila folders with an "On file" stamp once requested; the Document Viewer shows a typed record.
- [x] The Fact-Check Board is a corkboard of pinned index cards (claims) and clippings (documents); the HUD side panel and Pause dialog use newsprint.
- [x] Labels, roles, and keyboard use are unchanged; both scenarios play through with no console errors.

**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above).

## T-025 · Main menu, Singleplayer, tutorial, sepia palette

**Blocked by:** T-024
**Read first:** docs/specs/decisions.md (Main menu, Singleplayer, tutorial, and sepia palette)

Requested by the user (2026-12-30): a main menu modelled on a circled newspaper ad, with Singleplayer (random scenario by default, or a chosen one), a tutorial, and a sepia ink palette.

**Acceptance criteria**
- [x] The Main Menu shows the title at the top, then Singleplayer, Multiplayer, Settings, and Exit, as a classified ad circled in red pen on a newspaper page; Multiplayer is disabled and marked "Coming soon" until T-017.
- [x] Singleplayer selects "Random assignment" by default, which picks one of the scenarios; the player can choose a scenario instead.
- [x] A tutorial scenario (`scenarios/tutorial.json`) is offered in Singleplayer and kept out of the random pool; the editor's note walks the player through interviewing, a second source, cross-referencing, a document, and publishing, following the round state.
- [x] Exit closes the tab when the browser allows it and otherwise shows a goodbye page with a way back.
- [x] The UI uses a sepia and ink palette; claim-state colours are unchanged; the pen circle respects reduced motion.
- [x] Engine tests play the tutorial to a documented story and show the rumour costs a retraction; all scenarios play through with no console errors.

**Note:** implemented by Claude at the user's explicit request (an exception to the ledger rule above).
