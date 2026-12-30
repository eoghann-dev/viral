# VIRAL Research Workspace

**Research title:** *VIRAL: Development of a Newsroom Simulation 3D Game for AB Comm Students in Cavite*

This folder is the single source of truth for the manuscript, literature notes, instruments, tables, figures, and research coordination materials of the VIRAL undergraduate research project. It is maintained alongside `PROJECT.md` and the technical specifications in `docs/specs/`; those documents remain the reference for the game's approved scope, while this workspace holds the research-facing artifacts that feed the thesis and the defense.

## 1. Folder Purpose

| Folder | Purpose |
|---|---|
| `chapters/` | Draft thesis chapters (Chapters 1–6) written in formal academic English and aligned with the approved title, scope, and conceptual framework. |
| `articles/` | Literature cluster indexes and article notes. Each note records a source to be retrieved and verified, its summary, its relevance to VIRAL, and the chapter or section it supports. |
| `figures/` | Mermaid diagrams for the conceptual framework, development model, gameplay loop, state machine, 1v1 flow, scoring, team roles, and screen flow, each with caption and placement. |
| `tables/` | Structured reference tables for competencies, scenario schema, claim vocabulary, scoring, RQ mapping, instruments, and validation criteria. |
| `instruments/` | Draft data-collection and validation instruments ready for expert review and pilot testing. |
| `references/` | APA 7th edition reference list (verified entries only) and a citation tracker for every `[CITATION NEEDED: ...]` placeholder. |
| `notes/` | Working research log, open questions, and panel feedback tracker. |

## 2. File Naming Convention

- **Chapters:** `NN_chapterN_short_title.md` (e.g., `03_chapter3_methodology.md`).
- **Article notes:** `aNN_short_topic.md` inside the relevant cluster folder (e.g., `a01_newsroom_simulation.md`). Numbers are unique within a cluster, not across clusters.
- **Figures:** `figNN_short_title.md` (e.g., `fig04_claim_verification_state_machine.md`).
- **Tables:** `tblNN_short_title.md` (e.g., `tbl04_scoring_rubric.md`).
- **Instruments:** descriptive lowercase snake_case with `_draft` where the instrument is not yet validated (e.g., `pretest_posttest_draft.md`).
- **Notes:** descriptive lowercase snake_case (e.g., `open_questions.md`).
- **Cluster indexes:** `index.md` inside each article cluster folder.
- **Placeholders:** Unverified citations or claims use exactly `[CITATION NEEDED: topic — source type — year range]`. Uncollected data or unfinished manuscript text use `[TO BE COMPLETED: ...]` so that they are never mistaken for findings.

## 3. Definition of Done per Artifact

An artifact is complete only when all conditions in its row are satisfied.

| Artifact | Definition of Done |
|---|---|
| **Chapter draft** | Contains chapter title, one-paragraph overview, all required section headings, and substantive prose under each heading; claims requiring sources carry `[CITATION NEEDED: ...]`; statistics and findings are either real data with analysis output or marked `[TO BE COMPLETED: ...]`; RQ and objective numbering match `tbl05_research_questions_objectives_map.md`. |
| **Article note** | Has a working citation or `[CITATION NEEDED: ...]`; 150–250 word summary; explicit relevance to VIRAL; target chapter/section; retrieval status recorded; once retrieved, the citation is checked against the actual document and moved to `reference_list.md` only after verification. |
| **Scenario (game content)** | JSON validates against the scenario schema; every claim has a truth status, evidence list, and verification requirement; every evidence reference points to an existing NPC or document id; the scoring answer key is filled for every publish option; a reliability and ethics rationale exists explaining why the source structure is defensible; expert review is logged in `notes/panel_feedback_tracker.md` or the validation form. |
| **Figure** | Title, figure type, Mermaid code block that renders without error, plain-text description, thesis caption, and the chapter/section where it is cited are all present. |
| **Table** | Markdown table has the required columns; every entry is traceable to `PROJECT.md` / `docs/specs/` or marked `[CITATION NEEDED: ...]` / `[TO BE COMPLETED: ...]`; numbering matches the filename. |
| **Instrument** | Purpose, instructions, items, response scale, scoring or coding guide, and validation note are present; expert-review slots and consent language are ready for the ethics committee; if adapted from a published instrument, permission and source verification are recorded in `citation_tracker.md`. |
| **Reference entry** | Full APA 7th edition details confirmed against the retrieved source (authors, year, title, venue, DOI/URL if available); every in-text placeholder has a corresponding tracker row; unverified entries stay in the "To verify" section and never in the verified list. |
| **Research log entry** | Dated; records decision or feedback; names the owner; lists next action with a due date. |

## 4. Weekly 30-Minute Sync Workflow

**Participants:** Leader/Programmer, Designer, Researcher 1, Researcher 2.

**Cadence:** One 30-minute meeting per week, same day and time, with a shared agenda kept in `notes/research_log.md`. Timebox strictly.

| Time | Agenda item | Output |
|---|---|---|
| 0–3 min | **Status round:** each member states one done item, one blocker, one next action. | Updated log entry and owners. |
| 3–10 min | **Research review:** researchers report new sources found, placeholders resolved, and instruments edited. | `citation_tracker.md`, `reference_list.md`, and instrument files updated. |
| 10–18 min | **Design–development sync:** designer presents scenario, art, or UI changes; leader/programmer reports rule-engine, unit-test, and build status. Agree on the single scenario or feature for the week. | Confirmed scenario/feature and acceptance criterion (Definition of Done). |
| 18–24 min | **Evidence and risk check:** review `open_questions.md`, panel items, ethics deadlines, and data-collection readiness. | Items closed, reassigned, or escalated in `panel_feedback_tracker.md`. |
| 24–28 min | **Documentation update:** assign who updates which chapter, table, figure, or note before the next sync. | Named owners and due dates in the log. |
| 28–30 min | **Confirm next week's agenda and one decision to be made.** | Adjourn. |

**Between syncs:** each owner updates only the files assigned to them; changes that alter scope, scoring, or research design are recorded in `research_log.md` before implementation. The leader/programmer owns technical consistency with `PROJECT.md`; the designer owns scenario and UI/art coherence; the two researchers own literature verification, instrument upkeep, and data-collection logistics.

## 5. Source-of-Truth Hierarchy

1. `PROJECT.md` — project overview, features, constraints, MVP, and out-of-scope items.
2. `docs/specs/requirements.md`, `architecture.md`, and `decisions.md` — detailed functional requirements, architecture, and locked decisions.
3. This workspace — thesis prose, instruments, figures, tables, and research notes derived from the above.
4. Any external literature is treated as unverified until checked against the retrieved source and recorded in `references/reference_list.md`.
