# Chapter 4: Game Design and Development

## Chapter Overview

This chapter documents the design and development of VIRAL, from its instructional goals and visual direction to its technical architecture, data model, rule engine, verification mechanics, scoring system, multiplayer flow, and user interface. It explains how the approved scope—a choice-based print-newsroom simulation with singleplayer practice and a 1v1 competitive Front Page Duel—was translated into concrete design decisions. The chapter also describes the iterative build order, beginning with a rendering-independent, unit-tested TypeScript rules engine and a JSON scenario editor before any 3D scenes were produced.

## Design Goals and Scope

VIRAL was designed to address a specific instructional gap: AB Communication students often learn the stages of print news production as declarative knowledge without experiencing the interdependence, pressure, and ethical weight of newsroom decisions. The game therefore pursues four design goals. First, the core loop must mirror the print production process: receive a topic or tip, investigate, gather information from sources, fact-check, and publish. Second, the rule engine must make verification a consequence of evidence gathered rather than a player declaration. Third, the scoring system must embody the lesson that accuracy precedes speed—"the journalist who verifies wins, not the one who publishes first." Fourth, the experience must be feasible on low-end PC hardware and reproducible with low- or zero-cost tooling.

The scope is limited to print and newspaper workflow. Broadcast reporting, multimedia production, social distribution, and public relations are not modeled. Singleplayer is the primary practice mode; the 1v1 Front Page Duel extends the same loop into a comparative, event-synchronized competitive mode without adding accounts, ranks, or frame-synchronized movement.

## Art Direction and Visual Style

The visual design uses a top-down, low-poly, flat-shaded 3D presentation with a palette of five to eight colors, a single accent color reserved for interactive elements, and strong silhouettes. Photorealistic textures are excluded. The newsroom is read as a spatial environment that situates the player in the role of a reporter, while the interface, dialogue, evidence board, and text carry the instructional content. In the early development stages, the 3D newsroom remains a placeholder until the rule engine and core loop are validated. [CITATION NEEDED: low-poly and minimalist visual design in educational games — peer-reviewed journal article or conference paper — 2015–2024]

This direction supports the low-end hardware requirement and reduces visual noise that could compete with text-heavy verification tasks. The claim-state vocabulary uses redundant coding—color, label, and position—so that evidence status remains legible even for color-vision-deficient players. [CITATION NEEDED: accessibility and redundant coding in game interfaces — peer-reviewed journal article or guidelines — 2015–2024]

## Technical Stack and Architecture

VIRAL is a browser-based game written in TypeScript and built with the Vite toolchain. The 3D newsroom is rendered with WebGL through the Three.js library, using low-poly glTF models authored in Blender, while all interface screens are built with HTML and CSS. Scenario content is stored as JSON, and gameplay logic is implemented as deterministic TypeScript functions. The architecture separates a pure rules layer from the presentation layer (see `docs/specs/architecture.md`). [CITATION NEEDED: Three.js and WebGL documentation for browser-based 3D rendering — official documentation or standards specification — 2011–2024]

The project initially planned a Unity desktop client; the browser platform was adopted before implementation began (see `docs/specs/decisions.md`). Four characteristics of the design motivated the change. First, VIRAL is choice-based, physics-free, and text-heavy: most of the instructional content lives in dialogue, evidence boards, documents, and front-page layouts, which HTML and CSS handle more directly than a game-engine UI system. Second, a single language now serves the rules engine, the scenario editor, the game client, and the match server, so the editor can run the same VerificationEngine that the game uses. Third, students play from a link, which avoids installing software on school laboratory computers where installation rights are often restricted, and the download is small enough for slow connections. Fourth, the low-poly, flat-shaded art direction places a light load on WebGL, so the "3D Game" scope of the approved title is preserved on low-end hardware. The trade-offs are that the browser lacks a visual scene editor, that scenario files delivered to the browser can be inspected, and that browsers cannot host network sessions directly; the sections below describe how each is handled.

The principal components are:

- **ScenarioLoader**, which parses JSON into `Scenario`, `NPC`, `Claim`, `Document`, and `PublishOption` objects and validates references among them.
- **InterviewSystem**, which enforces interview budgets, applies dialogue choices, updates source trust, and unlocks claims.
- **VerificationEngine**, a pure function that takes a claim and the player's gathered evidence and returns the computed verification state.
- **PublishScorer**, a pure function that takes a submitted front page and the scenario and returns a detailed score breakdown including penalties and secondary categories.
- **RoundController**, which owns the round timer and local game state and, in the 1v1 mode, exchanges match events with the match server.
- **Scenario editor**, a web form that authors scenarios, exports JSON in the schema consumed by the ScenarioLoader, and previews claim states using the shared rules engine.
- **Browser client**, which renders the 3D newsroom with Three.js, presents the user interface screens in HTML and CSS, and is packaged as a progressive web app so that singleplayer remains playable offline after the first load.
- **Match server**, a small Node.js WebSocket server used only in the 1v1 mode, which relays match events, arbitrates exclusive sources, and computes scores.

Because the rules layer has no rendering, interface, or network dependencies, it can be executed and unit-tested on its own with an automated test runner (Vitest). This decision reduces debugging complexity and ensures that scoring and verification behavior can be tested exhaustively before being connected to the 3D client.

## Core Gameplay Loop

The core loop follows the print news-production process (see `figures/fig03_core_gameplay_loop.md`). In the **receive** stage, the player is presented with a scenario brief containing a tip and the round's constraints, including the deadline and interview budget. In the **investigate** stage, the player navigates the newsroom and selects NPCs to interview. Dialogue choices yield claims and alter source trust; they never award direct points. In the **gather information from sources** stage, the player requests documents, cross-references the evidence, and manages the interview budget. In the **fact-check** stage, the VerificationEngine derives each claim's state from the gathered evidence and the player may take verification actions. In the **publish** stage, the player selects a headline, story framing, and claims to submit as a front page after at least one claim has been heard. The **consequences** stage presents the score breakdown, retraction penalties if applicable, and the decisive decision, and in the 1v1 mode reveals the opponent's front page for comparison.

## Scenario Data Model

Scenarios are authored as JSON and loaded by the ScenarioLoader. The schema is summarized in `tables/tbl02_scenario_schema_fields.md`.

A **Scenario** contains four collections. **NPC** objects represent sources and carry `id`, `name`, `reliability` (`LOW`, `MEDIUM`, or `HIGH`), `interviewSlots`, and a list of `dialogue` entries. Each dialogue entry has an `angle`, a `trustDelta`, a list of `unlocks` (claim ids), and a `risk` marker. **Document** objects represent primary or secondary documents and carry `id`, `text`, `strength` (1–3), and a `stanceMap` describing which claims the document supports, contradicts, or leaves neutral. **Claim** objects carry `id`, `text`, `truthStatus` (`TRUE`, `FALSE`, or `CONTESTED`), an `evidence` list whose entries reference a `sourceId`, a `stance`, and a `strength`, and a `verificationRequired` flag. **PublishOption** objects define selectable headline frames and the `claimIds` each option includes.

The design keeps a deliberate distinction between scenario ground truth and player evidence state. `truthStatus` belongs to the scenario and is used by the scorer; the player's evidence state is computed by the VerificationEngine from what the player has actually gathered. Resolving a contested claim records the player's chosen side without altering the evidence state itself, allowing the scorer to evaluate that choice against ground truth as specified in `docs/specs/decisions.md`.

## Claim Verification State Machine

Each claim is tracked by a per-claim state machine computed from gathered evidence (see `figures/fig04_claim_verification_state_machine.md` and `tables/tbl03_claim_state_vocabulary.md`). The five states are:

1. **UNHEARD** — the claim has not been encountered. In the interface it is hidden or greyed out.
2. **HEARD_SINGLE_SOURCE** — the player has heard the claim from one source only. It is displayed in yellow as "Unverified."
3. **CORROBORATED** — the claim is supported by at least two independent sources, one of which meets the reliability gate. It is displayed in green as "Corroborated."
4. **DOCUMENTED** — a primary document of strength 3 or higher establishes the claim. It is displayed in blue as "Documented."
5. **CONTESTED** — gathered evidence conflicts on the claim. It is displayed in orange as "Contested."

The transitions are rule-governed. **Independence** means that multiple statements from the same NPC count only once toward corroboration. **Reliability gating** means that a LOW-reliability source cannot satisfy corroboration on its own; a second independent and sufficiently reliable source is required. **Documentary precedence** means that a primary document with strength 3 establishes DOCUMENTED. **Contradiction** means that when gathered evidence supports opposing stances, the claim becomes CONTESTED; the player may then resolve the contradiction by choosing a side or by publishing a both-sides account for reduced points. The state is derived, never declared by the player, and the engine's deterministic transitions are covered by unit tests.

## Verification Actions

Three verification actions are available to the player. **Cross-reference** is free and compares evidence across gathered sources and documents, updating the claim state when independence, reliability, or contradiction conditions are met. **Request document** carries a time cost—initially set at 45 seconds as a tunable value—and, when the document is obtained, contributes its strength and stance to the evidence set. **Resolve contradiction** is available for CONTESTED claims; the player chooses which side to accept or elects to publish both sides. A wrong resolution can result in a retraction when the front page is scored. These actions require the player to weigh the value of evidence against the deadline, making verification a resource-allocation problem rather than a checklist.

## Scoring Rubric and Retraction Penalty

Scoring is computed by the PublishScorer as a pure function (see `figures/fig06_scoring_breakdown.md` and `tables/tbl04_scoring_rubric.md`). Per-claim accuracy points are awarded as follows: DOCUMENTED earns 40 points multiplied by a confidence factor, fixed at 1.0 for a verified primary document in the current specification; CORROBORATED earns 30; HEARD_SINGLE_SOURCE earns 10, with a LOW-reliability single source carrying retraction risk; CONTESTED earns 5 when published as a balanced both-sides account and 0 when published one-sidedly; UNHEARD or otherwise unsubstantiated claims earn 0. A retraction penalty of −25 points applies when a FALSE claim is published as true or when a single LOW-reliability source is published as fact.

Secondary categories are verification depth (0–25 points), source quality (0–15 points), newsworthiness (0–10 points), and speed bonus (0–10 points). The speed bonus is awarded only when accuracy exceeds a defined threshold, so speed never compensates for unverified reporting. The scoring logic and threshold values are parameterized in scenario data to allow expert-guided tuning during prototyping. [TO BE COMPLETED: final accuracy threshold and secondary-score formulas after playtesting]

## 1v1 Front Page Duel

Front Page Duel is the competitive multiplayer mode (see `figures/fig05_1v1_front_page_duel_flow.md`). One player hosts a session by creating a room and receiving a short room code; the other joins as a client by entering that code. Because a browser cannot accept incoming network connections, both players connect through a small Node.js match server over WebSockets, which keeps the host–client roles without requiring accounts. The server relays match events, decides which player claimed an exclusive source first, and holds the scenario ground truth and the PublishScorer, so that neither player can read the answer key from the browser. The server library and free hosting provider are selected during development based on setup effort, reliability, and cost. Where laboratory internet access is unavailable, the server can run on one laboratory computer on the local network. [CITATION NEEDED: WebSocket and WebRTC technical documentation for browser-based real-time multiplayer — official documentation or standards specification — 2011–2024]

Matches are synchronous and event-driven. Both players receive the same tip and operate in independent workspaces. When a player interviews an NPC, unlocks a claim, requests a document, or publishes a front page, the corresponding event updates the synchronized state. Only the essential state is synchronized—`interviewedNpcIds`, `unlockedClaimIds`, `requestedDocIds`, and the published front page. No per-frame character movement or physics state is transmitted, keeping bandwidth and host processing needs low and consistent with the low-end hardware target.

Some NPCs are exclusive: the first player to claim an exclusive source secures it, creating strategic tension without allowing sabotage of the opponent's workspace. The round ends when both players publish or the deadline expires. The results screen reveals both front pages head-to-head, displays both score breakdowns, and identifies the decisive decision—such as a retraction penalty, a missing document, or a strong verification depth score—that shaped the outcome. The debrief is designed to convert competition into shared reflection by making visible why the winner won.

## User Interface Design

The interface comprises ten screens, mapped in `figures/fig08_screen_flow_diagram.md`:

1. **Main Menu** — mode selection (singleplayer or 1v1), scenario selection where applicable, and access to settings.
2. **Scenario Brief** — presents the tip, background, deadline, interview budget, and objectives before the round begins.
3. **Newsroom HUD** — persistent in-round display of the deadline countdown, interview budget, NPC list with interview status, claims list with state badges, controls to open the fact-check board and publish screen, and, in 1v1, an opponent status panel.
4. **Interview Screen** — NPC dialogue, question choices, and trust/claim feedback within the interview budget.
5. **Fact-Check Board** — claim states, evidence summaries, and verification actions including cross-reference, document requests, and contradiction resolution.
6. **Document Viewer** — displays obtained documents with text, strength, and stance information.
7. **Publish Screen** — headline and story selection, claim selection for the front page, ethics warnings for risky claims (including reliance on a single anonymous or low-reliability source), and submission; the publish control remains disabled until at least one claim has been heard.
8. **Results/Debrief Screen** — per-claim and secondary score breakdowns, retraction notices, the decisive decision, and, in 1v1, the head-to-head front-page reveal.
9. **1v1 Lobby/Match Screen** — host/join controls, connection status, match readiness, and in-match opponent status.
10. **Pause/Settings Screen** — pause menu, audio and display settings, and access to tutorial or control reminders.

The claim-state vocabulary is applied consistently across the HUD, fact-check board, and publish screen: grey or hidden for UNHEARD, yellow "Unverified" for HEARD_SINGLE_SOURCE, green "Corroborated" for CORROBORATED, blue "Documented" for DOCUMENTED, and orange "Contested" for CONTESTED.

## Development Process and Iteration

Development follows the build order specified in `docs/specs/architecture.md`. The team first implements the deterministic rules engine—ScenarioLoader, InterviewSystem, VerificationEngine, and PublishScorer—as a TypeScript package with unit tests, beginning with one scenario, one NPC, one claim, and one document. The tests cover state transitions, independence and reliability rules, documentary precedence, contradiction handling, and every scoring dimension including the retraction penalty. [CITATION NEEDED: unit testing and test-driven development in game rule engines — peer-reviewed journal article or technical report — 2010–2024]

Next, the team builds the web scenario editor that exports schema-valid JSON, allowing scenarios to be authored and reviewed before 3D scenes exist. Once the rule engine and authoring pipeline are stable, the team develops the browser singleplayer client with placeholder newsroom art and tests it on the lowest-specification laboratory computer available, then expands scenarios and UI polish, and finally adds the 1v1 Front Page Duel with the event-driven match server. Each cycle is documented in the research log with the problem identified, evidence gathered, design change made, and outcome observed. [TO BE COMPLETED: final list of scenarios, build version numbers, and iteration dates]
