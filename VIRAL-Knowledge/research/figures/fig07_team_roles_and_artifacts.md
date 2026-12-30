# Figure 7. Team Roles and Artifact Handoffs

**Figure type:** Diagram (roles and workflow)

## Mermaid Diagram

```mermaid
flowchart LR
    subgraph ROLES["Project roles"]
        LP["Leader / Programmer"]
        DS["Designer"]
        R1["Researcher 1<br/>Literature and content validation"]
        R2["Researcher 2<br/>Instruments, data, and analysis"]
    end
    subgraph ARTIFACTS["Artifacts and handoffs"]
        A1["Rules engine and unit tests<br/>ScenarioLoader, InterviewSystem,<br/>VerificationEngine, PublishScorer"]
        A2["Scenario JSON and answer key<br/>Authored via web scenario editor"]
        A3["3D art direction, UI wireframes,<br/>claim badges, screen flows"]
        A4["Literature notes, citation tracker,<br/>reference list"]
        A5["Instruments, consent forms,<br/>expert validation forms"]
        A6["Playtest build, analytics export,<br/>FGD and interview data"]
        A7["Chapters 1-6, tables, figures,<br/>manuscript"]
    end
    DS -->|"scenario JSON, mechanics spec,<br/>UI and art specifications"| LP
    LP -->|"rules engine and playable build"| DS
    LP -->|"testable build and analytics export"| R2
    R1 -->|"competency evidence and validated sources"| DS
    R1 -->|"verified citations and content notes"| A4
    R2 -->|"instrument feedback and validation data"| DS
    DS -->|"scenario review and design rationale"| A7
    LP -->|"technical documentation"| A7
    R1 -->|"literature and framework sections"| A7
    R2 -->|"methods, results, and analysis"| A7
    A2 --> A1
    A3 --> A7
    A5 --> A6
    A6 --> R2
    A1 --> A6
    A4 --> A7
```

## Plain-Text Description

The diagram shows four role boxes on the left—Leader/Programmer, Designer, Researcher 1 (literature and content validation), and Researcher 2 (instruments, data, and analysis)—and seven artifact boxes on the right. Labeled arrows show the main handoffs: the Designer provides scenario JSON, mechanics specifications, and UI and art specifications to the Leader/Programmer, who returns the rules engine and playable build. The Leader/Programmer provides the testable build and analytics export to Researcher 2, while Researcher 1 provides competency evidence and validated sources to the Designer and verified citations to the literature artifacts. Researcher 2 provides instrument feedback and validation data to the Designer. All four roles feed Chapter 4 or the manuscript artifacts: design rationale, technical documentation, literature sections, and methods and results. Supporting arrows link scenario JSON to the rules engine, instruments to playtest data, the build and analytics export to collected data, and collected data back to Researcher 2 for analysis.

## Thesis Caption

*Figure 7.* Team roles and artifact handoffs in the development and evaluation of VIRAL.

## Chapter and Section

Chapter 3, "ADDIE and Iterative Development Model"; operationalized in `research/README.md` under the weekly sync workflow.
