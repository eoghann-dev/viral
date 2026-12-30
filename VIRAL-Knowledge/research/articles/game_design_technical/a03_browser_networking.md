# a03 — WebSocket and WebRTC Networking for Browser-Based Host–Client Games

**Cluster:** game_design_technical
**Working citation:** `[CITATION NEEDED: WebSocket and WebRTC technical documentation for browser-based real-time multiplayer — official documentation or standards specification — 2011–2024]`
**Status:** Placeholder — source not yet retrieved or verified

## Summary (150–250 words)

This note reserves a slot for official documentation, a standards specification, or a technical report describing how browser-based games exchange real-time messages. The needed sources should explain the WebSocket protocol (a persistent, two-way connection between a browser and a server) and WebRTC data channels (peer-to-peer connections that still need a signaling service), and why a browser tab cannot accept incoming connections and therefore cannot act as a network host on its own. They should cover practical considerations for a small student project: setup effort for a Node.js WebSocket server, either with a plain library such as `ws` or a room-based framework such as Colyseus; free hosting options and their limits, such as idle sleeping and quotas; running a server on a local network when internet access is unavailable; reconnection handling; and server authority for resolving simultaneous requests. For VIRAL, the note should help the team implement a 1v1 mode in which players join a room by code, the server relays only interviewed NPCs, unlocked claims, requested documents, and the published front page, decides which player claimed an exclusive source first, and computes scores from ground truth that is not sent to the browser. Until the sources are retrieved, this summary describes the information needed and makes no recommendation.

## Relevance to VIRAL

The project moved from a Unity desktop client to a browser client (see `docs/specs/decisions.md`, 2026-12-30). The decision to use a WebSocket relay server is recorded; the server library and hosting provider remain open (OQ-14). This note supports that time-bounded technical choice and informs the tests for exclusive-source claiming, disconnection, and match completion.

## Chapter / Section Supported

Chapter 4, "Technical Stack and Architecture" and "1v1 Front Page Duel"; `docs/specs/decisions.md` (project decision log).

## Retrieval and Verification Notes

- [ ] WebSocket and WebRTC documentation or specifications retrieved and version-checked
- [ ] Server library documentation (`ws` and/or Colyseus) retrieved; licensing verified
- [ ] Free hosting limits checked against the zero-cost constraint
- [ ] Summary rewritten from the actual sources
- [ ] Library and hosting decision recorded in `docs/specs/decisions.md` and reflected in Chapter 4
