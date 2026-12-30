# Figure 1. IPO Conceptual Framework of the VIRAL Study

**Figure type:** Diagram (conceptual framework)

## Mermaid Diagram

```mermaid
flowchart LR
    subgraph INPUT["INPUT"]
        I1["Print news-production competencies of AB Comm students"]
        I2["Panel recommendations and approved scope<br/>Singleplayer and 1v1 Front Page Duel"]
        I3["Simulation and game-based learning literature"]
    end
    subgraph PROCESS["PROCESS"]
        P1["Analysis<br/>Competency mapping, constraints"]
        P2["Design<br/>Loop, schema, state machine, scoring"]
        P3["Development<br/>Rules engine, scenario editor, browser 3D client"]
        P4["Implementation<br/>Expert validation and playtesting"]
        P5["Evaluation<br/>Pre-test/post-test, usability, FGDs, analytics"]
        P1 --> P2 --> P3 --> P4 --> P5
        P5 -->|"revision feedback"| P2
    end
    subgraph OUTPUT["OUTPUT"]
        O1["Validated VIRAL game<br/>Singleplayer and 1v1 Front Page Duel"]
        O2["Effectiveness evidence<br/>Understanding, confidence, ethics engagement"]
        O3["Acceptability evidence<br/>Content accuracy, usability, pedagogical value"]
        O4["Design guidelines<br/>for newsroom simulations in AB Comm programs"]
    end
    INPUT --> PROCESS
    P5 --> OUTPUT
```

## Plain-Text Description

The diagram reads from left to right in three columns labeled INPUT, PROCESS, and OUTPUT. The input column contains three stacked boxes: print news-production competencies of AB Communication students, panel recommendations and approved scope (singleplayer and the 1v1 Front Page Duel), and simulation and game-based learning literature. Arrows from all three inputs converge on the process column, which contains five boxes arranged horizontally: Analysis, Design, Development, Implementation, and Evaluation. Each stage points to the next, and a feedback arrow returns from Evaluation to Design, showing the iterative ADDIE cycle. The Evaluation stage points to the output column, which contains four stacked boxes: the validated VIRAL game, effectiveness evidence, acceptability evidence, and design guidelines for future newsroom simulations in AB Communication programs.

## Thesis Caption

*Figure 1.* IPO conceptual framework of the VIRAL study showing inputs, the iterative ADDIE development and evaluation process, and expected outputs.

## Chapter and Section

Chapter 2, "The IPO Conceptual Framework"; referenced again in Chapter 3, "ADDIE and Iterative Development Model."
