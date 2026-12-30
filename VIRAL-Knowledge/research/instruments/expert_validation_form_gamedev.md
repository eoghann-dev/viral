# Expert Validation Form — Game-Development Validator

**Study:** VIRAL: Development of a Newsroom Simulation 3D Game for AB Comm Students in Cavite
**Validator group:** Game-development experts (game design, web or game development, UI/UX, or educational game development)
**Purpose:** To validate the design, rule-engine logic, usability, technical stability, scenario authoring workflow, multiplayer design, and debrief quality of VIRAL.
**Estimated time:** 45–60 minutes, including playing the build and reviewing the design documentation.

## Instructions for Validators

Thank you for reviewing VIRAL. Please play the build (singleplayer and, if available, a 1v1 Front Page Duel match), inspect the ten user interface screens, and review the scenario schema and rule-engine documentation. Rate each criterion using the scale below. For any rating of 1 or 2, or for any technical defect, provide a specific description that the team can reproduce. Your candid technical assessment is essential to reaching a stable evaluation build.

**Rating scale:** **1 = Needs Revision** (major flaw or missing requirement) · **2 = Developing** (functional but notable issues) · **3 = Acceptable** (meets requirement with minor issues) · **4 = Exemplary** (meets requirement robustly). **N/A = Not applicable / unable to judge.**

## Part 1. Validator Information

| Field | Response |
|---|---|
| Name (optional; kept confidential) | |
| Position / title | |
| Organization / institution | |
| Areas of expertise (e.g., web/TypeScript, 3D/WebGL, networking, game design, UX, educational games) | |
| Years of game-development experience | |
| Hardware tested (CPU, GPU, RAM, OS) | |
| Browser and version tested | |
| Date of review | |
| Build version reviewed | |

## Part 2. Criterion Ratings

| Code | Criterion | Rating (1–4 / N/A) | Comments / specific examples |
|---|---|---|---|
| G1 | **Core loop clarity.** The player understands the goal, loop, deadline, interview budget, and next action. | | |
| G2 | **Mechanics aligned to the learning objective.** The interview budget, evidence gathering, verification actions, and scoring reinforce verification over speed. | | |
| G3 | **Rule-engine and state-machine soundness.** Independence, reliability, documentary precedence, contradiction, and scoring rules are logically consistent and testable. | | |
| G4 | **Claim-state feedback and visual vocabulary.** The five claim states and their color/label treatments are clear, consistent across screens, and accessible. | | |
| G5 | **Usability and interface clarity.** The ten screens are navigable, the HUD communicates status, and publish controls and warnings are understandable. | | |
| G6 | **Technical performance and stability.** The build runs acceptably in a current desktop web browser on low-end PCs, loads scenarios reliably, works offline in singleplayer after the first load, and handles errors without breaking the round. | | |
| G7 | **Scenario schema and authoring workflow.** The JSON schema is complete and consistent, and the web scenario editor produces valid scenarios. | | |
| G8 | **Singleplayer and 1v1 mode design.** Singleplayer and Front Page Duel are coherent; event-driven synchronization is sufficient; exclusive sources work fairly. | | |
| G9 | **Debrief and score transparency.** The Results/Debrief Screen clearly explains score breakdowns, penalties, and the decisive decision. | | |
| G10 | **Overall design quality and readiness.** The build is ready for student playtesting and, with minor revisions, for the evaluation phase. | | |

## Part 3. Screen-by-Screen Usability Notes

Please record the screen name, the issue observed, its severity (Low = cosmetic or minor inconvenience; Medium = slows the player or causes confusion; High = blocks progress or causes data loss), and a suggested fix.

| Screen | Issue observed | Severity (Low / Medium / High) | Suggested fix |
|---|---|---|---|
| Main Menu | | | |
| Scenario Brief | | | |
| Newsroom HUD | | | |
| Interview Screen | | | |
| Fact-Check Board | | | |
| Document Viewer | | | |
| Publish Screen | | | |
| Results/Debrief Screen | | | |
| 1v1 Lobby/Match Screen | | | |
| Pause/Settings Screen | | | |

## Part 4. Technical and Rule-Engine Checks

| Check | Result (Pass / Fail / Not tested) | Notes / reproduction steps |
|---|---|---|
| Scenario JSON loads without errors and invalid references are reported clearly | | |
| Claim state is computed from evidence and never set directly by player actions | | |
| Same NPC counted once toward independence | | |
| LOW-reliability source cannot satisfy corroboration alone | | |
| Strength-3 primary document establishes `DOCUMENTED` | | |
| Conflicting evidence produces `CONTESTED` and resolution leaves evidence state `CONTESTED` | | |
| Retraction penalty applies to FALSE-as-TRUE and single-LOW-source-as-fact cases | | |
| Speed bonus is awarded only when accuracy exceeds the threshold | | |
| Publish control is disabled until at least one claim is heard | | |
| Ethics warnings appear when risky claims are selected | | |
| 1v1 synchronization covers interviewed NPCs, unlocked claims, requested documents, and published front page without frame-synced movement | | |
| Exclusive source is awarded to the first player to claim it and cannot be sabotaged | | |
| Match ends correctly when both players publish or the timer expires | | |
| Debrief displays both front pages, both score breakdowns, and the decisive decision | | |

## Part 5. Open Feedback

1. Which mechanics, screens, or rules are most likely to confuse student players, and how would you change them?
2. Did you encounter bugs, crashes, soft locks, or performance problems? Please describe the steps that triggered them.
3. How would you assess the adequacy of event-driven synchronization for the 1v1 mode, and what would you prioritize before scaling multiplayer?
4. What are the highest-priority fixes before the student evaluation build?
5. Additional comments or recommendations.

## Part 6. Overall Recommendation

- [ ] Ready for student playtesting and evaluation without further technical changes
- [ ] Ready with minor revisions (listed above)
- [ ] Requires major technical revision before student use

**Summary of priority fixes (ranked):**

`[Open response area]`

**Validator signature (optional):** ______________________  **Date:** ______________

## Research Team Use Only

| Field | Entry |
|---|---|
| Date received | |
| Mean rating across rated criteria | |
| Critical defects (High severity or Fail checks) | |
| Fixes scheduled for build version | |
| Re-validation required? | Yes / No |
| Logged in research log on | |
