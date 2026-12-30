# Panel Feedback Tracker

This tracker records recommendations and feedback from the research panel, along with how each item is being addressed. Add a row for every new panel comment, attach the verbatim wording from the minutes or notes where available, and update the status after each weekly sync.

**Status values:** `Received` → `Under review` → `In progress` → `Addressed` → `Verified in document/build`; or `Declined` with a recorded reason.

| ID | Date received | Panel recommendation / feedback | Source (panel member / minutes) | Implication or required action | Affected artifact(s) | Owner | Status | Target / completion date | Evidence or notes |
|---|---|---|---|---|---|---|---|---|---|
| PF-01 | `[TO BE COMPLETED: date]` | Include both singleplayer and multiplayer modes in the game. | Panel defense minutes / project brief | Design and develop singleplayer practice plus a multiplayer mode; document both in Chapter 4 and evaluate accordingly. | `chapters/04_chapter4_game_design_development.md`, `figures/fig05_1v1_front_page_duel_flow.md`, `chapters/03_chapter3_methodology.md` | Leader/Programmer + Designer | Addressed in scaffold draft; verify in build | `[TO BE COMPLETED]` | Both modes are specified in `PROJECT.md` and in the research plan. |
| PF-02 | `[TO BE COMPLETED: date]` | Refine the multiplayer component into a competitive 1v1 format (Front Page Duel). | Panel defense minutes / project brief | Specify 1v1 host–client matches, same tip for both players, parallel independent workspaces, exclusive sources, head-to-head reveal, and debrief. | `chapters/04_chapter4_game_design_development.md`, `figures/fig05_1v1_front_page_duel_flow.md`, `tables/tbl04_scoring_rubric.md`, `instruments/fgd_interview_guide.md` | Leader/Programmer + Designer | Addressed in scaffold draft; pending implementation and playtest | `[TO BE COMPLETED]` | Networking changed to a WebSocket match server with room codes after the move to a browser client (2026-12-30); library and hosting pending (see OQ-14). |
| PF-03 | `[TO BE COMPLETED: date]` | Make the gameplay choice-based and centered on the news production process. | Panel defense minutes / project brief | Build the core loop as choice-based branching over receive topic → investigate → gather information → fact-check → publish; dialogue yields claims and trust, never direct points. | `chapters/04_chapter4_game_design_development.md`, `figures/fig03_core_gameplay_loop.md`, `tables/tbl02_scenario_schema_fields.md` | Designer + Leader/Programmer | Addressed in scaffold draft; verify in build | `[TO BE COMPLETED]` | Rule engine and verification state machine described in Chapter 4. |
| PF-04 | `[TO BE COMPLETED: date]` | `[Paste verbatim panel comment 1]` | `[Panel member / minutes page]` | `[What the comment requires]` | `[Files]` | `[Owner]` | Received | `[TO BE COMPLETED]` | `[Notes]` |
| PF-05 | `[TO BE COMPLETED: date]` | `[Paste verbatim panel comment 2]` | `[Panel member / minutes page]` | `[What the comment requires]` | `[Files]` | `[Owner]` | Received | `[TO BE COMPLETED]` | `[Notes]` |
| PF-06 | `[TO BE COMPLETED: date]` | `[Paste verbatim panel comment 3]` | `[Panel member / minutes page]` | `[What the comment requires]` | `[Files]` | `[Owner]` | Received | `[TO BE COMPLETED]` | `[Notes]` |

## Pre-Defense Checks Arising from Panel Feedback

| Check | Status | Notes |
|---|---|---|
| Title and scope align with the approved singleplayer + 1v1 competitive, choice-based print news-production focus. | Pending | Confirm final approved title wording with the adviser. |
| Adviser/panel informed of the platform change from Unity desktop to a browser-based 3D game. | Pending | See OQ-23 and the 2026-12-30 entry in `research_log.md`. |
| Chapter 3 design label matches the actual design (comparison group present or not). | Pending | See OQ-01 in `open_questions.md`. |
| Both singleplayer and 1v1 appear in Objectives, RQs, Chapter 4, and instruments. | Pending | Cross-check with `tables/tbl05_research_questions_objectives_map.md`. |
| Panel's verbatim comments are attached to the tracker and reflected in the research log. | Pending | Add minutes or notes as an appendix. |
