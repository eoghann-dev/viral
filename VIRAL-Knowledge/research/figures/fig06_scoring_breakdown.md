# Figure 6. VIRAL Scoring Breakdown

**Figure type:** Diagram (scoring architecture)

## Mermaid Diagram

```mermaid
flowchart TD
    subgraph CLAIM["Per-claim accuracy points"]
        D["DOCUMENTED: 40 points x confidence<br/>confidence fixed at 1.0 for verified primary document"]
        CO["CORROBORATED: 30 points"]
        SS["HEARD_SINGLE_SOURCE: 10 points<br/>LOW-reliability source carries retraction risk"]
        CN["CONTESTED: 5 points both-sides<br/>0 points one-sided"]
        UH["HEARD or UNHEARD: 0 points"]
    end
    subgraph PENALTY["Retraction penalty"]
        RP["-25 points<br/>FALSE claim published as TRUE<br/>or single LOW-reliability source published as fact"]
    end
    subgraph SECONDARY["Secondary dimensions"]
        VD["Verification depth: 0-25 points"]
        SQ["Source quality: 0-15 points"]
        NW["Newsworthiness: 0-10 points"]
        GATE{"Accuracy above threshold?"}
        SB["Speed bonus: 0-10 points"]
        NS["Speed bonus withheld: 0 points"]
        GATE -->|"Yes"| SB
        GATE -->|"No"| NS
    end
    CLAIM --> TOTAL["Total front-page score"]
    PENALTY --> TOTAL
    VD --> TOTAL
    SQ --> TOTAL
    NW --> TOTAL
    SB --> TOTAL
    NS --> TOTAL
```

## Plain-Text Description

The diagram groups the scoring components into three panels feeding a central "Total front-page score" node. The first panel lists per-claim accuracy points: DOCUMENTED earns 40 points multiplied by a confidence factor fixed at 1.0 for a verified primary document; CORROBORATED earns 30; HEARD_SINGLE_SOURCE earns 10, with a LOW-reliability source carrying retraction risk; CONTESTED earns 5 when published as a balanced both-sides account and 0 when published one-sidedly; HEARD or UNHEARD claims earn 0. The second panel shows the retraction penalty of −25 points applied when a FALSE claim is published as TRUE or a single LOW-reliability source is published as fact. The third panel shows secondary dimensions: verification depth 0–25, source quality 0–15, newsworthiness 0–10, and a speed bonus decision diamond. If accuracy is above the threshold, the speed bonus of 0–10 points is awarded; otherwise it is withheld at 0 points. Every component points to the total score, illustrating that accuracy dominates and speed can supplement but never rescue an inaccurate front page.

## Thesis Caption

*Figure 6.* Accuracy-weighted scoring breakdown of VIRAL showing per-claim points, the retraction penalty, secondary dimensions, and the accuracy-gated speed bonus.

## Chapter and Section

Chapter 4, "Scoring Rubric and Retraction Penalty"; also referenced in Chapter 2 and in `tables/tbl04_scoring_rubric.md`.
