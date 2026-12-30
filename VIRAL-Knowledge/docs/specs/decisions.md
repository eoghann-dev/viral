# Decisions

- MVP multiplayer scope | Deliver single-player first, then 1v1 | Validate the investigation and publishing loop before adding networking complexity.
- Documented claim confidence multiplier | Fixed at 1.0 for a verified primary document | Keeps MVP scoring predictable.
- Contradiction resolution | Keep evidence state `CONTESTED`; score the player's chosen side against scenario ground truth | Separates gathered evidence from the player's decision.
- Project constraints | Small student academic project; low- or zero-cost tooling; host-client matches without accounts; target low-end PCs | Fits the academic scope and hardware target.
- Platform (2026-12-30) | Browser game in TypeScript (Vite), Three.js for the 3D newsroom, HTML/CSS for UI, PWA for offline single-player; replaces the Unity URP desktop plan | The game is text- and UI-heavy, turn-based, and physics-free; one language serves the rules engine, scenario editor, client, and server; students play from a link without installing anything in restricted school labs; the download is far smaller than a Unity build; the title's "3D Game" is preserved through WebGL.
- Rules engine testing | Pure TypeScript package tested with Vitest replaces the C# console application | Keeps the engine deterministic and independent of rendering, and lets the scenario editor reuse it.
- 1v1 networking | Small Node.js WebSocket relay server with room codes; server holds scenario ground truth and runs the PublishScorer; replaces Mirror/FishNet | Browser tabs cannot listen for connections; event-only sync is simple to relay; server-side scoring prevents reading the answer key in the browser. Library (plain `ws` or Colyseus) and free hosting provider remain open (OQ-14).
