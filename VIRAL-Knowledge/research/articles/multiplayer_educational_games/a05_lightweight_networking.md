# a05 — Event-Driven and Lightweight Networking in Educational Multiplayer Games

**Cluster:** multiplayer_educational_games
**Working citation:** `[CITATION NEEDED: event-driven and low-bandwidth networking in small-scale educational multiplayer games — peer-reviewed journal article or conference paper — 2010–2024]`
**Status:** Placeholder — source not yet retrieved or verified

## Summary (150–250 words)

This note reserves a slot for a peer-reviewed article or conference paper on lightweight networking architectures for small-scale educational multiplayer games. The needed source should describe an architecture that avoids frame-synchronized movement or physics and instead transmits discrete events or state updates—such as turn completion, resource claims, or final submissions—between a host and connected clients. It should explain the match model, the state synchronized, how conflicts or races are resolved, and how the approach performs under typical school or home network conditions. The source should report the context, number of players, evaluation method, and limitations. A useful source will also discuss practical trade-offs: simpler implementation and lower bandwidth versus potential latency in event ordering, fairness in first-claim contests, and handling disconnections. For VIRAL, the note should support the decision to synchronize only interviewed NPCs, unlocked claims, requested documents, and the published front page in the 1v1 Front Page Duel, and should inform the choice between Mirror and FishNet. Until the full text is retrieved, this summary describes the source needed and attributes no findings.

## Relevance to VIRAL

VIRAL's 1v1 mode is designed for low-end PCs and a small student team's capacity, which makes event-driven synchronization attractive. This source would provide technical justification and highlight edge cases to test, such as simultaneous attempts to claim an exclusive source.

## Chapter / Section Supported

Chapter 4, "1v1 Front Page Duel" and "Technical Stack and Architecture"; Chapter 5, playtest and analytics findings on 1v1; Chapter 6, "Future Directions".

## Retrieval and Verification Notes

- [ ] Full text retrieved
- [ ] Authors, year, title, venue, and DOI/URL checked against the source
- [ ] Summary rewritten from the actual source
- [ ] Entry moved to `references/reference_list.md` and status updated in `references/citation_tracker.md`
