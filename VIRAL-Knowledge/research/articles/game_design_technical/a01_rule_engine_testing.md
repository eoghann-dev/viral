# a01 — Deterministic Rule Engines, Unit Testing, and Test-Driven Development in Games

**Cluster:** game_design_technical
**Working citation:** `[CITATION NEEDED: deterministic rule engines, unit testing, and test-driven development in games — peer-reviewed journal article or technical report — 2010–2024]`
**Status:** Placeholder — source not yet retrieved or verified

## Summary (150–250 words)

This note reserves a slot for a peer-reviewed article or technical report on deterministic rule engines and automated testing in game development. The needed source should explain what makes a rule engine deterministic—for example, pure functions with no hidden state or external dependencies—and why determinism is valuable for reproducibility, debugging, balancing, and verifying educational or assessment outcomes. It should describe testing practices such as unit tests for business rules, table-driven tests for state transitions, and test-driven development, ideally with evidence or a concrete case from game or simulation development. A useful source will also discuss architectural separation between rules logic and presentation so that rules can be tested in a lightweight environment (such as a console application) before integration with a game engine. It should acknowledge limitations, such as the effort required to write and maintain tests and the difficulty of testing player experience. For VIRAL, the note should support the decision to implement ScenarioLoader, InterviewSystem, VerificationEngine, PublishScorer, and RoundController logic as pure C# functions tested in a console application before building the Unity client.

## Relevance to VIRAL

VIRAL's credibility depends on claim states and scores being computed consistently and transparently. This source would justify the architecture, the test plan for the verification state machine and scoring rubric, and the build order documented in Chapter 4.

## Chapter / Section Supported

Chapter 4, "Technical Stack and Architecture" and "Development Process and Iteration"; Chapter 3, development strand.

## Retrieval and Verification Notes

- [ ] Full text retrieved
- [ ] Authors, year, title, venue, and DOI/URL checked against the source
- [ ] Summary rewritten from the actual source
- [ ] Entry moved to `references/reference_list.md` and status updated in `references/citation_tracker.md`
