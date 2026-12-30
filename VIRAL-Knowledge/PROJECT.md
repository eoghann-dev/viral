# VIRAL

## Overview

VIRAL is a choice-based newsroom simulation for AB Communication students in Cavite. Players produce a print news story by receiving a tip, investigating it, interviewing sources, fact-checking claims, and publishing a front page.

## Problem and Users

- **Users:** AB Communication students in Cavite.
- **Problem:** Provide an interactive way to practice the decisions and verification work involved in print news production.

## Features

- Deterministic, JSON-driven scenarios and a pure TypeScript rules engine independent of rendering and UI code.
- Interview choices that unlock claims and affect source trust; a limited question budget creates strategic choices.
- Evidence-based claim states, cross-referencing, document requests, contradiction resolution, and publication scoring.
- A single-player investigation and debrief loop first; competitive 1v1 Front Page Duel follows.
- Scenario authoring through a web form that exports JSON.

## Tech Stack

- Browser-based game: TypeScript throughout, built with Vite; JSON for scenario data.
- Rules engine as a standalone TypeScript package, unit-tested with Vitest before the game client is built; shared by the game client, the scenario editor, and the 1v1 server.
- Three.js (WebGL) for the low-poly 3D newsroom; HTML/CSS for all UI screens (interviews, fact-check board, documents, front page, debrief).
- A web-based scenario editor that outputs JSON and previews claim states with the shared rules engine.
- Installable progressive web app (PWA) with offline single-player play for labs with unreliable internet.
- Static hosting on a free tier for the client; for the later 1v1 mode, a small Node.js WebSocket server with room codes that relays events and holds ground truth and scoring.

## Constraints

- Small student academic project with low- or zero-cost tooling.
- Target low-end PCs running a current desktop web browser (Chrome, Edge, or Firefox); no installation required.
- Top-down low-poly, flat-shaded art; limited palette (5-8 colors), one interaction accent, strong silhouettes, and no photorealistic textures. UI and text carry the visual focus; the 3D newsroom can remain placeholder art until the rules work.
- Multiplayer uses host-client sessions without accounts (the host creates a room code and the client joins it) and avoids frame-synced movement. Browsers cannot host sessions directly, so matches run through the relay server.
- Scenario JSON shipped to the browser is inspectable; in 1v1, ground truth and scoring stay on the server.

## MVP

One scenario with one NPC, one claim, and one document; implement and test the state machine in the TypeScript rules engine with Vitest, then expand scenario authoring and build the single-player browser experience. Add 1v1 after the single-player loop is validated.

## Out of Scope

1v1 networking in the initial MVP; polished 3D newsroom art before the rule engine works; physics-driven gameplay.
