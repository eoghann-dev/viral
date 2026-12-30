# Table 3. Claim State Vocabulary

The VerificationEngine computes one of five evidence states for every claim. The state is derived from the evidence the player has gathered and is never declared directly by the player. The interface uses the same color, label, and wording for each state across the Newsroom HUD, Fact-Check Board, Publish Screen, and Results/Debrief Screen.

| State | UI label | Visual treatment | Meaning | Entry / transition rules | Scoring implication |
|---|---|---|---|---|---|
| `UNHEARD` | Hidden or greyed | Hidden from the active claims list or shown greyed out with no badge | The player has not yet encountered or unlocked the claim. | Initial state of every claim. Moves out when a dialogue choice or document first provides evidence or unlocks the claim. | 0 points if selected for publication without supporting evidence; normally not selectable on the Publish Screen. |
| `HEARD_SINGLE_SOURCE` | "Unverified" | Yellow badge | The claim has been heard from only one source, or gathered evidence has not yet met the corroboration or documentation rules. | Entered from `UNHEARD` on first evidence heard from a source or document. Exits when corroboration, documentation, or conflict conditions are met. A single LOW-reliability source cannot satisfy corroboration. | 10 points; a single LOW-reliability source carries retraction risk. |
| `CORROBORATED` | "Corroborated" | Green badge | At least two independent sources support the claim, with at least one source that is not LOW reliability. | Entered from `HEARD_SINGLE_SOURCE` when two or more independent sources support the claim and the reliability gate is met. The same NPC counts only once toward independence. Exits to `DOCUMENTED` if a strength-3 primary document is obtained, or to `CONTESTED` if conflicting evidence is gathered. | 30 points. |
| `DOCUMENTED` | "Documented" | Blue badge | A primary document of strength 3 or higher establishes the claim; documentary evidence takes precedence over non-document evidence. | Entered from `HEARD_SINGLE_SOURCE` or `CORROBORATED` when a primary document with strength 3 is gathered. Remains unless a conflicting primary document of strength 3 is gathered, which moves the claim to `CONTESTED`. | 40 points × confidence factor, fixed at 1.0 for a verified primary document in the current specification. |
| `CONTESTED` | "Contested" | Orange badge | Gathered evidence conflicts on the claim; the conflict has not been resolved by new evidence. | Entered from `HEARD_SINGLE_SOURCE`, `CORROBORATED`, or `DOCUMENTED` when conflicting evidence is gathered (for `DOCUMENTED`, conflicting primary evidence of strength 3). Exits to `DOCUMENTED` or `CORROBORATED` only when new evidence resolves the conflict. Player resolution of a contradiction chooses a side while the evidence state remains `CONTESTED`; the chosen side is scored against scenario ground truth. | 5 points when published as a both-sides account; 0 points when published one-sidedly. A wrong resolution can result in a retraction when scored against ground truth. |

## Transition Rules in Brief

1. **Independence:** Multiple statements from the same NPC count once toward corroboration.
2. **Reliability gate:** A `LOW`-reliability source cannot satisfy corroboration alone; a second independent source of at least `MEDIUM` reliability is required.
3. **Documentary precedence:** A primary document with `strength` 3 or higher establishes `DOCUMENTED`.
4. **Contradiction:** Conflicting gathered evidence produces `CONTESTED`, requiring resolution or a both-sides story for reduced points.
5. **State remains computed:** The VerificationEngine calculates the state; player actions gather evidence or record a chosen side, but never directly set the state.

## Related Artifacts

- Diagram: `figures/fig04_claim_verification_state_machine.md`
- Schema: `tables/tbl02_scenario_schema_fields.md`
- Scoring: `tables/tbl04_scoring_rubric.md`
