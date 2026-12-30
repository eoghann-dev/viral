# Figure 2. ADDIE and Iterative Development Model of VIRAL

**Figure type:** Flowchart (iterative development cycle)

## Mermaid Diagram

```mermaid
flowchart TD
    A["ANALYSIS<br/>Competency mapping<br/>Scope, constraints, verification logic"]
    D["DESIGN<br/>Core loop, JSON schema<br/>State machine, scoring, 10 UI screens"]
    Dev["DEVELOPMENT<br/>TypeScript rules engine and unit tests<br/>Scenario editor, browser 3D client"]
    I["IMPLEMENTATION<br/>Expert validation<br/>Playtesting, 1v1 matches"]
    E["EVALUATION<br/>Pre-test/post-test<br/>Usability, FGDs, analytics"]
    R{"Revision needed?"}
    F["Finalize VIRAL build<br/>and design guidelines"]

    A --> D --> Dev --> I --> E --> R
    R -->|"Yes: log issue, revise design or build"| D
    R -->|"Minor fixes"| Dev
    R -->|"No: evidence sufficient"| F
```

## Plain-Text Description

The flowchart runs from top to bottom. Analysis leads to Design, Design to Development, Development to Implementation, and Implementation to Evaluation. Evaluation leads to a decision diamond labeled "Revision needed?" From the diamond, one arrow loops back to Design for substantive design revisions, a second loops back to Development for minor fixes, and a third leads to the terminal box "Finalize VIRAL build and design guidelines." The diagram shows that the five ADDIE stages are traversed iteratively, with each cycle documented in the research log.

## Thesis Caption

*Figure 2.* ADDIE-based iterative development model of VIRAL showing revision loops from evaluation back to design and development.

## Chapter and Section

Chapter 3, "ADDIE and Iterative Development Model"; also referenced in Chapter 4, "Development Process and Iteration."
