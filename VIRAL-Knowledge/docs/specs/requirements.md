# Requirements

## Functional

1. Load scenario JSON into NPC, document, claim, and publish-option data.
2. Represent each NPC with an id, name, LOW/MEDIUM/HIGH reliability, interview slots, and dialogue choices containing angle, trust delta, unlocked claims, and risk.
3. Enforce a per-player interview-question budget. Dialogue choices change trust and unlock claims; they do not award direct points.
4. In 1v1, let each player investigate independently from the same tip. Exclusive sources are first-claim-wins; players cannot sabotage one another.
5. Compute claim verification from gathered evidence, not player declarations. A source counts once for independence; corroboration requires two independent sources. A single LOW-reliability source cannot establish corroboration.
6. Support `UNHEARD`, `HEARD_SINGLE_SOURCE`, `CORROBORATED`, `DOCUMENTED`, and `CONTESTED` evidence states. Strong primary documents (strength >= 3) establish `DOCUMENTED`; conflicting evidence produces `CONTESTED`.
7. Provide cross-reference (free), request-document (time cost), and resolve-contradiction actions. Resolving records the player's chosen side while the evidence state remains `CONTESTED`; score that choice against scenario ground truth. A wrong choice risks retraction.
8. Allow publication of a headline, story, and selected claims. Enable publishing only after at least one claim is heard.
9. Score claims: `DOCUMENTED` = 40 points with a fixed 1.0 confidence multiplier; `CORROBORATED` = 30; `HEARD_SINGLE_SOURCE` = 10; `CONTESTED` = 5 for both-sides publication or 0 for one-sided publication; `UNHEARD` = 0. Apply a -25 retraction penalty if a FALSE claim is published as true or a single LOW-reliability source is published as fact.
10. Add secondary score categories: verification depth (0-25), source quality (0-15), newsworthiness (0-10), and speed bonus (0-10) only when accuracy exceeds its threshold.
11. Show ethics warnings before publishing when the chosen claims carry risks, including reliance on one anonymous source.
12. Provide Main Menu, Scenario Brief, Newsroom HUD, Interview Screen, Fact-Check Board, Document Viewer, Publish Screen, Results/Debrief, and Pause/Settings screens. The HUD includes deadline, interview budget, NPC and claim status, fact-check and publish controls; the publish control follows requirement 8.
13. Show claim states with the specified visual vocabulary: hidden/grey UNHEARD, yellow Unverified, green Corroborated, blue Documented, and orange Contested.
14. In the later 1v1 phase, provide a host/join lobby using room codes (each player first enters a reporter name), timer and opponent status, head-to-head front-page reveal, and a debrief showing both pages, score breakdowns, and the decision that made the difference.
15. In 1v1, synchronize investigation events/state rather than frame movement, including interviewed NPC ids, unlocked claim ids, requested document ids, and the published front page. Single-player runs locally without synchronization. In 1v1, the match server holds scenario ground truth and computes scores.

## Non-Functional

1. Keep the rules engine deterministic, unit-testable, and free of rendering, DOM, and network dependencies.
2. Build the initial rules engine as a TypeScript package and test it with Vitest before building the 3D client.
3. Target low-end PCs running a current desktop web browser, with no installation, and low- or zero-cost tooling.
4. Use readable, schema-consistent JSON scenarios and provide a web form that exports scenario JSON.
5. Use a top-down low-poly, flat-shaded 3D newsroom and 2D character portraits drawn as newspaper ink caricatures (interviews in visual-novel style; Publish and Results laid out as a newspaper front page; the Main Menu a circled classified ad; a sepia and ink UI palette for the paper the player holds, set against a newsroom world in the scene colours: a navy wall, T-030), sharing a 5-8 color palette for scenes and clothing (skin and hair tones aside), with one interaction accent, clear silhouettes, and no photorealistic textures.
6. Single-player must remain playable offline after the first load (PWA).
