# Research Log

This log is the dated record of decisions, panel feedback, and next actions for the VIRAL research project. Add a new entry after every weekly sync, panel defense, playtest, expert review, or significant design change. Keep entries factual and brief; link to the affected files so that decisions remain traceable.

## Entry Format

```
### YYYY-MM-DD — [Type: Decision / Panel feedback / Playtest / Expert validation / Sync / Admin]

- **Present / source:** [names or roles, or document/meeting reference]
- **Decision or feedback:** [what was decided or received, with enough detail to act on]
- **Rationale / evidence:** [why, or what data/feedback supports it]
- **Affected artifacts:** [file paths or build version]
- **Next action(s):** [action — owner — due date]
```

## Log Entries

### 2026-12-16 — Scaffold / Project Setup

- **Present / source:** Research workspace initialization based on `PROJECT.md`, `docs/specs/requirements.md`, `docs/specs/architecture.md`, and `docs/specs/decisions.md`.
- **Decision or feedback:** Created the `/research` workspace containing thesis chapter drafts (Chapters 1–6), six literature cluster indexes with article-note slots, eight Mermaid figure sources, seven reference tables, six draft instruments, the reference list and citation tracker, and research coordination notes.
- **Rationale / evidence:** The approved scope—singleplayer plus 1v1 competitive Front Page Duel, choice-based print news-production simulation for AB Communication students in Cavite—needed a single, consistent workspace for the manuscript and supporting evidence before data collection. All unverified citations are marked `[CITATION NEEDED: ...]`; no references have been verified yet.
- **Affected artifacts:** All files under `/research`.
- **Next action(s):** Research team to assign citation-tracker rows — researchers — before next sync. Leader/programmer and designer to confirm scenario schema field names and tunable values against the actual build — before drafting Chapter 4 final — due at next weekly sync. `[TO BE COMPLETED: due dates]`

### 2026-12-16 — Recorded Scope and Technical Decisions (from Project Documents)

- **Present / source:** `PROJECT.md` and `docs/specs/decisions.md`.
- **Decision or feedback:** (1) Deliver the singleplayer investigation and publishing loop first; add 1v1 after the singleplayer loop is validated. (2) Fix the `DOCUMENTED` confidence multiplier at 1.0 for a verified primary document. (3) Keep the evidence state `CONTESTED` while scoring the player's chosen side against scenario ground truth. (4) Maintain the project constraints: small student academic project, low- or zero-cost tooling, host–client matches without accounts, low-end PCs, top-down low-poly flat-shaded art, and placeholder newsroom art until the rules work.
- **Rationale / evidence:** These decisions are locked in the project specifications and must be reflected consistently in Chapters 3 and 4.
- **Affected artifacts:** `chapters/03_chapter3_methodology.md`, `chapters/04_chapter4_game_design_development.md`, `tables/tbl02_scenario_schema_fields.md`, `tables/tbl03_claim_state_vocabulary.md`, `tables/tbl04_scoring_rubric.md`.
- **Next action(s):** Confirm whether the methodology label "quasi-experimental" will be supported by a comparison group or reclassified as a one-group pretest-posttest design — Leader/Programmer with adviser — `[TO BE COMPLETED: due date]`.

### 2026-12-16 — Panel Feedback Recorded (Initial)

- **Present / source:** Panel recommendations as summarized in the project brief.
- **Decision or feedback:** The panel recommended including singleplayer and multiplayer; the multiplayer component was refined to a competitive 1v1 format (Front Page Duel); the game should be choice-based and centered on the news production process.
- **Rationale / evidence:** Recorded in `notes/panel_feedback_tracker.md` with status columns for follow-up.
- **Affected artifacts:** `notes/panel_feedback_tracker.md`, `chapters/01_chapter1_introduction.md`, `chapters/04_chapter4_game_design_development.md`.
- **Next action(s):** Attach verbatim panel minutes or notes and confirm each recommendation's status — `[TO BE COMPLETED: owner]` — next sync.

### 2026-12-30 — Decision: Browser Platform Replaces Unity

- **Present / source:** Leader/Programmer; platform analysis comparing Unity desktop, Unity WebGL, and native web options.
- **Decision or feedback:** Build VIRAL as a browser game: TypeScript (Vite), a rules engine package tested with Vitest, Three.js (WebGL) for the 3D newsroom, HTML/CSS for all screens, and a PWA for offline singleplayer. For 1v1, use a small Node.js WebSocket match server with room codes that holds ground truth and computes scores. Mirror/FishNet and the C# console application are dropped.
- **Rationale / evidence:** The game is text- and UI-heavy, turn-based, and physics-free; one language serves the engine, editor, client, and server; students play from a link with no installation on restricted lab PCs; the download is small; the "3D Game" title is preserved through WebGL. No game code existed yet, so the switch cost no rework.
- **Affected artifacts:** `PROJECT.md`, `docs/specs/requirements.md`, `docs/specs/architecture.md`, `docs/specs/decisions.md`, Chapters 1, 3, 4, and 6, `figures/fig01_ipo_conceptual_framework.md`, `figures/fig02_addie_development_model.md`, `figures/fig05_1v1_front_page_duel_flow.md`, `tables/tbl07_validation_criteria.md`, `instruments/expert_validation_form_gamedev.md`, `instruments/consent_form_draft.md`, `articles/game_design_technical/` (a03 renamed to `a03_browser_networking.md`; a06 added), `references/reference_list.md`, `references/citation_tracker.md`, `notes/open_questions.md` (OQ-14 reframed; OQ-23, OQ-24 added), `notes/panel_feedback_tracker.md`.
- **Next action(s):** One-week technical spike (engine with 1 NPC, 1 claim, 1 document plus tests; one HTML interview screen; one glTF newsroom in Three.js; run on the weakest lab PC) — Leader/Programmer — `[TO BE COMPLETED: due date]`. Brief the adviser on the platform change (OQ-23) — Leader/Programmer — before the next consultation.

### 2026-12-30 — Decision: 1v1 Match Server Library and Host (OQ-14)

- **Present / source:** Leader/Programmer; comparison of free options prepared with Claude (Colyseus and Render documentation, Cloudflare Durable Objects pricing, third-party reviews of free tiers in 2026).
- **Decision or feedback:** Use plain `ws` (Node.js) for the match server and host it on Render's free web service; keep a lab-PC fallback (`npm run lab`) that serves the game and the rooms on the school network. The multiplayer flow is reporter name → lobby (create or join) → room code.
- **Rationale / evidence:** Only free options were considered. `ws` fits event-only sync and server-held ground truth and is simple to test; Render runs the Node server unchanged. Render's free tier sleeps after 15 minutes idle and takes up to about a minute to wake, so the game wakes it when Multiplayer opens. Colyseus Cloud has no free tier; Cloudflare Durable Objects is free but uses a different runtime; Koyeb and Fly.io have no reliable free tier for new accounts.
- **Affected artifacts:** `docs/specs/decisions.md`, `docs/specs/architecture.md`, `TICKETS.md` (T-017), `notes/open_questions.md` (OQ-14).
- **Next action(s):** Done 2026-12-30: the Render service runs at https://viral-match.onrender.com and the deployed game uses it (`MATCH_SERVER_URL`). Next: T-018, the shared tip and opponent status — Leader/Programmer.

### YYYY-MM-DD — Weekly Sync

- **Present / source:** `[Leader/Programmer, Designer, Researcher 1, Researcher 2]`
- **Decision or feedback:** `[Three status items, key decision, blocker]`
- **Rationale / evidence:** `[Data, playtest observation, expert comment, or source]`
- **Affected artifacts:** `[Files updated]`
- **Next action(s):** `[Action — owner — due date]`

### YYYY-MM-DD — Playtest / Expert Validation / Data Collection

- **Present / source:** `[Participants or validators, site, build version]`
- **Decision or feedback:** `[Key observations, issues, ratings]`
- **Rationale / evidence:** `[Notes, analytics export, completed forms]`
- **Affected artifacts:** `[Issue log, instruments, build notes]`
- **Next action(s):** `[Revision or follow-up — owner — due date]`
