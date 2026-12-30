# Literature Articles

This folder holds the literature notes for the VIRAL study. It is organized into six thematic clusters. Each cluster contains an `index.md` that defines the cluster's scope, key questions, and gap statement, plus at least five article note files named `a01_<short_topic>.md`, `a02_<short_topic>.md`, and so on.

## Literature Clusters

| Cluster folder | Scope | Primary chapters supported |
|---|---|---|
| `journalism_education/` | Simulation-based and experiential journalism education, teaching verification and ethics, newsroom preparation, and the theory–practice gap. | Chapter 2 (Simulation-Based Journalism Education; Philippine AB Comm Context), Chapter 4, Chapter 5 |
| `simulation_game_based_learning/` | Learning theories and instructional-design evidence for simulations and games: situated learning, authentic assessment, game-based learning, gamification, cognitive load, feedback, debriefing, and branching scenarios. | Chapter 2 (Constructivism; Situated Learning and Authentic Assessment; Game-Based Learning and Gamification), Chapter 3, Chapter 5 |
| `fact_checking_misinformation/` | Verification practice, corroboration norms and their limits, contested claims and balance, misinformation in the Philippines, and fact-checking or media-literacy interventions. | Chapter 2, Chapter 4 (verification rules), Chapter 5 |
| `philippine_ab_comm_context/` | AB Communication curriculum policy, Cavite higher education institutions, lecture-based instruction and skills gaps, campus journalism and newsroom practice opportunities, and Philippine journalism ethics and standards. | Chapter 1, Chapter 2 (Philippine AB Comm Context), Chapter 3, Chapter 6 |
| `multiplayer_educational_games/` | Competition and collaboration in educational games, peer comparison and debriefing, exclusive or scarce resources, and lightweight or event-driven multiplayer design. | Chapter 2 (Singleplayer and Multiplayer Educational Simulations), Chapter 4 (1v1 Front Page Duel), Chapter 5 |
| `game_design_technical/` | Deterministic rule engines and testing, data-driven scenario authoring, low-poly and accessible visual design, browser-based 3D rendering and networking (WebGL/Three.js, WebSocket relay), and debrief/after-action review design. | Chapter 4, Chapter 3, Chapter 5 |

## Article Note Template

Every article note uses this structure:

```markdown
# aNN — Short descriptive title

**Cluster:** [cluster folder name]
**Working citation:** `[CITATION NEEDED: topic — source type — year range]` or a verified APA 7th edition citation once the source has been retrieved and checked.
**Status:** Placeholder / Retrieved — reading / Verified / Rejected

## Summary (150–250 words)
A 150–250 word summary. Until the source is retrieved, the summary states the scope of the source needed and the themes it must address. It must not attribute findings, authors, or claims to a source that has not been read.

## Relevance to VIRAL
Two to four sentences explaining how the source informs VIRAL's design, methodology, or interpretation.

## Chapter / Section Supported
The specific chapter and section where the source is expected to be cited.

## Retrieval and Verification Notes
- [ ] Full text retrieved
- [ ] Authors, year, title, venue, and DOI/URL checked against the source
- [ ] Summary rewritten from the actual source
- [ ] Entry moved to `references/reference_list.md` and status updated in `references/citation_tracker.md`
```

## Rules for Literature Notes

1. **No fabrication.** Do not invent authors, journals, DOIs, study designs, samples, or findings. If a source has not been read, its citation remains a `[CITATION NEEDED: ...]` placeholder in the exact format `[CITATION NEEDED: topic — source type — year range]`.
2. **Placeholder summaries are scoping notes.** A 150–250 word summary on an unretrieved note describes the kind of source required and the content it should cover. Once the source is retrieved, replace the scoping summary with an accurate summary of what the source actually says, and mark the note `Retrieved — reading` or `Verified`.
3. **One source per note.** Each note records one source. If a source covers two clusters, place it in the primary cluster and cross-reference it from the other cluster's `index.md`.
4. **Traceability.** Every note names the chapter and section it supports. Every verified source must appear in both `references/reference_list.md` (verified section) and `references/citation_tracker.md`.
5. **Word count.** Keep the summary between 150 and 250 words. The count refers to the "Summary" section only.

## How to Verify a Source

1. Find a candidate source through the library database, Google Scholar, official government repository, or the publisher's site.
2. Confirm it exists and retrieve the full text (PDF or HTML) from a legitimate source.
3. Check the bibliographic details against the document itself: authors, year, title, journal or publisher, volume/issue/pages, and DOI.
4. Read the relevant sections and write the summary in your own words.
5. Move the entry to the Verified References section of `references/reference_list.md`, update the tracker status, and mark the checklist in the note.
6. At the weekly sync, report which placeholders were resolved and which sources were rejected and why.
