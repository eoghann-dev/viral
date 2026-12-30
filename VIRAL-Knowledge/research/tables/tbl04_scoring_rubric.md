# Table 4. Scoring Rubric

Scores are computed by the `PublishScorer` as a pure function of the submitted front page and the scenario. The rubric has three parts: per-claim accuracy points, a retraction penalty, and secondary dimensions. Accuracy dominates the score; the speed bonus is available only when accuracy exceeds the threshold. Values marked "tunable" are starting points to be confirmed during prototyping and expert review.

| Category | Dimension | Point range | Trigger / condition | Notes |
|---|---|---|---|---|
| Per-claim accuracy | `DOCUMENTED` | 40 points × confidence factor | Claim is in state `DOCUMENTED` (primary document strength ≥ 3 established the claim) and is selected on the front page. | Confidence factor is fixed at 1.0 for a verified primary document in the current specification. |
| Per-claim accuracy | `CORROBORATED` | 30 points | Claim is in state `CORROBORATED` (two or more independent sources, at least one non-LOW) and is selected. | Same NPC counts once toward independence. |
| Per-claim accuracy | `HEARD_SINGLE_SOURCE` | 10 points | Claim is in state `HEARD_SINGLE_SOURCE` and is selected. | A single LOW-reliability source carries retraction risk; if published as fact, the retraction penalty applies. |
| Per-claim accuracy | `CONTESTED` — both sides | 5 points | Claim is in state `CONTESTED` and the front page presents both sides (or the player elects the both-sides option). | Reduced points reflect unresolved conflict handled transparently. |
| Per-claim accuracy | `CONTESTED` — one-sided | 0 points | Claim is in state `CONTESTED` and the front page presents only one side. | No accuracy points; retraction may apply if the chosen side is false and presented as fact. |
| Per-claim accuracy | `UNHEARD` / no substantiation | 0 points | Claim is unheard or lacks the evidence required for any heard state. | Normally not selectable on the Publish Screen; earns no points if included. |
| Retraction penalty | FALSE published as TRUE | −25 points | A claim whose scenario `truthStatus` is `FALSE` is published as true (including as a resolved one-sided claim). | Applied per offending claim or per front page as specified in the finalized scorer; confirm unit-test behavior. |
| Retraction penalty | Single LOW-reliability source published as fact | −25 points | A claim is published as fact on the strength of a single `LOW`-reliability source without corroboration or documentation. | An ethics warning is shown on the Publish Screen before submission. |
| Secondary | Verification depth | 0–25 points | Awarded for the depth of verification work performed (e.g., evidence gathered and verification actions completed across claims). | Exact formula is tunable; confirm through expert review and playtesting. |
| Secondary | Source quality | 0–15 points | Awarded for the quality of sources relied upon (e.g., reliability mix and use of primary documents). | Exact formula is tunable. |
| Secondary | Newsworthiness | 0–10 points | Awarded for the newsworthiness and framing quality of the submitted front page. | Must be operationalized in the scorer and explained in the debrief. |
| Secondary | Speed bonus | 0–10 points | Awarded only if accuracy exceeds the defined threshold at publication. | If accuracy is at or below the threshold, the speed bonus is 0. The threshold is tunable. |
| Total | Front-page score | Sum of claim points − penalties + secondary points | Computed for each submitted front page; in 1v1 the two scores are compared. | Full breakdown is displayed on the Results/Debrief Screen. |

## Worked Example (Illustrative Only — Not Study Data)

A player publishes one `DOCUMENTED` claim (40 points), one `CORROBORATED` claim (30 points), and no false claims. Verification depth earns 18 of 25, source quality 11 of 15, newsworthiness 7 of 10, and the accuracy threshold is met so the speed bonus is 6 of 10. The total is 40 + 30 + 18 + 11 + 7 + 6 = 112 points. This arithmetic example illustrates how the dimensions combine; it is not a result from the study.

## Scoring Principles

1. **Publish verified, publish accurate.** Verified states carry the largest point values, and retraction penalties can erase the gains of unverified publication.
2. **Speed only matters after the work is done.** The speed bonus is capped at 10 points and gated by accuracy, so a fast but inaccurate front page cannot outscore a careful one on accuracy points alone.
3. **Consequences are explained.** Every score component is shown in the debrief, including the decisive decision, so the score functions as instructional feedback rather than a black box.
4. **Contested is not the same as false.** Publishing both sides of a contested claim earns a small, transparent score; taking one side is scored against scenario ground truth.
