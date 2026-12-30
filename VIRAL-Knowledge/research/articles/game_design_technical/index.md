# Cluster Index — Game Design and Technical

## Scope

This cluster supports the technical and interface decisions of VIRAL: deterministic rule engines and unit testing, data-driven scenario authoring and JSON schemas, low-poly and accessible visual design, browser-based 3D rendering and lightweight networking (WebGL/Three.js, WebSocket relay servers), and debrief or after-action-review design. It connects implementation choices to learning and usability considerations and provides the technical literature for Chapter 4.

## Key Questions

1. What are the benefits and practices of deterministic rule engines, unit testing, and data-driven design in educational games?
2. How should scenarios be authored and validated so that instructors and designers can create content reliably?
3. What visual design choices support clarity, legibility, and accessibility in low-poly 3D educational games?
4. How should a small browser-based 1v1 educational game relay events through a server (WebSocket versus WebRTC), keep the answer key on the server, and scope state synchronization?
5. How should a results screen and debrief be designed to make scoring and decisions understandable?

## Article Notes

| Note | Working topic | Source type needed | Status |
|---|---|---|---|
| `a01_rule_engine_testing.md` | Deterministic rule engines, unit testing, and test-driven development in games | Peer-reviewed journal article or technical report, 2010–2024 | Placeholder |
| `a02_visual_clarity_lowpoly.md` | Low-poly visual design, visual clarity, and accessibility in educational games | Peer-reviewed journal article or conference paper, 2015–2024 | Placeholder |
| `a03_browser_networking.md` | WebSocket and WebRTC networking for browser-based host–client games | Official documentation or standards specification, 2011–2024 | Placeholder |
| `a06_webgl_threejs.md` | Three.js and WebGL for browser-based 3D rendering on low-end hardware | Official documentation or standards specification, 2011–2024 | Placeholder |
| `a04_scenario_authoring_json.md` | Data-driven scenario authoring and JSON schemas for educational games | Peer-reviewed journal article or conference paper, 2010–2024 | Placeholder |
| `a05_debrief_design.md` | After-action review, debriefing, and score-transparency design | Peer-reviewed journal article, 2005–2024 | Placeholder |

## Synthesis Space (to complete after retrieval)

- **Points of agreement:** `[TO BE COMPLETED after notes are verified]`
- **Points of disagreement or tension:** `[TO BE COMPLETED]`
- **Gap addressed by VIRAL:** The cluster is expected to show that separating rules from presentation and validating content before building scenes are established good practices, while the choice of browser platform, rendering library, and networking approach for small educational projects is likely supported mainly by technical documentation and must be treated as a technical decision rather than an empirical finding. `[TO BE CONFIRMED against retrieved sources]`
- **Related clusters:** `simulation_game_based_learning`, `multiplayer_educational_games`.
