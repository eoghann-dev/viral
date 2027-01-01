# VIRAL

A choice-based newsroom simulation in the browser: receive a tip, interview sources, fact-check claims, and publish a front page.

> Status: from the Main Menu the client loads `scenarios/mvp.json` through the engine's ScenarioLoader and shows the Scenario Brief (T-001); a Newsroom HUD shows the deadline, budget, sources, and claim states throughout the round, and Esc pauses it (T-009); from there the player interviews an NPC and hears a claim, shown as Unverified (T-002), then publishes a front page and sees its score (T-003). Requesting a document costs time against the deadline and can make a claim Documented (T-004); cross-referencing two sources on the Fact-Check Board can make it Corroborated (T-005); conflicting evidence makes a claim Contested, and the player can pick a side or publish both sides (T-006). Publishing a false claim as true, the wrong side of a contested claim, or a claim resting on one low-reliability source costs a −25 retraction (T-007). Before publishing, the engine warns about risky interview choices and claims resting on one anonymous or low-reliability source (T-008). The debrief adds verification depth, source quality, newsworthiness, and an accuracy-gated speed bonus, and shows each claim's ground truth (T-010). The scenario editor authors a scenario in a form, imports and exports its JSON, and shows the ScenarioLoader's errors beside the form, blocking export until they are fixed (T-011). Beside the form, a live preview shows each claim's state for the player actions the author ticks, computed by the rules engine (T-012). A second scenario, _Dwende sa Talahiban?_ (Taglish), was built in the editor, and the Main Menu lets the player choose between scenarios (T-013). The newsroom is a top-down 3D room in Three.js: click a source or the records desk, with a Low graphics setting for slower PCs (T-015; a steady 60 fps on the lab PC with both graphics settings). Sources, documents, and follow-up questions can start hidden and be revealed by a dialogue choice, with a "New lead" notice in the interview; the editor sets what each choice reveals (T-021). A source that stays neutral on a claim makes it heard but does not count as backing for the one-source warnings and retraction (T-022). Publishing happens on a newspaper front page, the debrief shows the printed page beside the score, and characters are drawn as newspaper ink caricatures (T-023). The other screens follow: a newsstand main menu, an assignment memo with a telegram tip, manila folders at the records desk, and a corkboard Fact-Check Board (T-024). The Main Menu is the game's classified ad circled in red pen (Singleplayer, Multiplayer coming soon, Settings, Exit); Singleplayer starts a random assignment by default or a chosen one, a guided tutorial teaches the five steps, and the UI uses a sepia and ink palette (T-025). The game is deployed to GitHub Pages on every push to `main` (T-014) and is an installable app that plays offline after one online visit (T-016). Multiplayer has a lobby: enter a reporter name, then create a room and share its four-letter code, or join one by code (T-017). In the room the host picks the story and starts the duel: both reporters get the same tip and deadline, the server runs each round and sends a player only what they have unlocked, and each sees the opponent's progress as counts (T-018). A source marked exclusive goes to the first reporter to ask it a question; the other is told it is taken and spends nothing (T-019). Each reporter files a front page; the server scores both with the same scorer and, once both have filed or run out of time, reveals both pages and scores side by side with the decision that made the biggest difference (T-020). From the reveal both reporters can press Rematch to play again straight away on a different story. The game has sound: key clacks, a typewriter for replies, stamp thuds, paper, pins, and a printing press, over a newsroom murmur during the round, all synthesized in the browser with no sound files; Settings has Mute and Master, Effects, and Ambience volume (T-026). When a claim's state changes, a big stamp slams onto it and shrinks into the sidebar, and every lead a reply reveals arrives as a New lead card, one moment at a time (T-027). Replies type out letter by letter (Text speed: Slow, Normal, or Instant in Settings) and each screen arrives like its paper: the memo slides up, folders open, the corkboard swings in, and the front page drops onto the desk (T-028). In the last two minutes the deadline turns red and pulses, a wall clock ticks faster, the newsroom's light warms, and the editor shouts at one minute and at thirty seconds (T-029). The paper the player holds stays sepia, set against a navy newsroom wall, with every text at WCAG AA contrast (T-030). Each reply sets the source's face, happy, nervous, defensive, or neutral, drawn from the same caricature and picked per choice in the editor (T-031). The interview is a scene: the source stands in front of where they are interviewed (a classroom, an office, a covered court), the reply in a speech bubble, the questions on a notepad that marks a risky one only once asked (T-032). The Fact-Check Board is a corkboard of polaroids: tie a red string between two people who told you the same claim, by dragging or by selecting one and then the other (T-033). Filing runs the presses: the front page spins in, the editor stamps a grade (A to D, or Retracted) and the score counts up (T-034). A phone beside the room shows the rumour spreading: posts at their times and a share count that climbs with the clock (T-035). After the grade, readers react to each claim on the printed page (or left off it), and a retraction always prints a correction (T-036). The HUD is on the desk: a clock face counts down the deadline, a notepad loses a page for each question, and sources show their reliability as one to three stars (T-037). The places are objects on the desk (a room key, a manila folder, a corkboard, keys 1 to 3), and Publish is a spike on the desk (T-038). A press pass on the Main Menu shows the reporter's name, rank, stories filed, and badges, saved on the device; Results announces a new badge or promotion, and Settings can reset the career (T-039). See `VIRAL-Knowledge/TICKETS.md` for the plan.

## Prerequisites

- Node.js 20 or newer (developed on Node 24)
- npm 10 or newer

## Install

```sh
npm install
```

Optional: `cp .env.example .env` to override defaults. Dev and build work without it.

## Commands

All commands run from the repository root.

| Task                     | Command                                                                                                   |
| ------------------------ | --------------------------------------------------------------------------------------------------------- |
| Game client (dev server) | `npm run dev` (http://localhost:5173)                                                                     |
| Scenario editor (dev)    | `npm run dev:editor` (http://localhost:5174)                                                              |
| Match server (dev)       | `npm run dev:server` (ws://localhost:8787/ws; the game's dev server connects to it)                       |
| Lab match server         | `npm run lab` (builds the game and serves it with the 1v1 rooms on port 8787 of this PC)                  |
| Tests (Vitest)           | `npm test` (engine and editor; watch the engine: `npm run test:watch`)                                    |
| Type check               | `npm run typecheck`                                                                                       |
| Lint                     | `npm run lint`                                                                                            |
| Format check / fix       | `npm run format:check` / `npm run format`                                                                 |
| Production build         | `npm run build` (output in `client/dist`, `editor/dist`)                                                  |
| Site build / preview     | `npm run build:site` (game and editor in `site/`) / `npm run preview:site` (http://localhost:4173/viral/) |

## Play online

The game is deployed to GitHub Pages at https://eoghann-dev.github.io/viral/, and the scenario editor at https://eoghann-dev.github.io/viral/editor/ (T-014). Every push to `main` runs the checks and redeploys (`.github/workflows/deploy.yml`); pull requests run the checks only. Add `?fps` to the game's URL to show the frame rate. After one online visit the game also plays offline, and Chrome and Edge can install it as an app (the install icon in the address bar); the editor needs a connection (T-016).

## Multiplayer (1v1)

Multiplayer opens with a reporter name, then a lobby to create a room (you get a four-letter code) or join one by code (T-017). The match server is `server/` (Node.js and `ws`).

- **Online:** hosted on Render's free tier. One-time setup: in Render, choose New → Blueprint and connect this repository (it reads `render.yaml`); then, in GitHub, set the Actions variable `MATCH_SERVER_URL` (Settings → Secrets and variables → Actions → Variables) to the service's address, such as `https://viral-match.onrender.com`, and rerun the deploy. The free service sleeps when idle, so the first player may wait up to a minute while the game wakes it.
- **In a lab without internet:** run `npm run lab` on one PC; players on the same network open the address it prints (for example `http://192.168.1.20:8787/`).

## Layout

- `engine/` – pure TypeScript rules engine, tested with Vitest
- `client/` – browser game (Vite)
- `editor/` – scenario editor (Vite)
- `scenarios/` – scenario JSON files
- `VIRAL-Knowledge/` – project knowledge vault (specs, decisions, research, tickets)
