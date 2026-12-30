# Figure 3. Core Gameplay Loop of VIRAL

**Figure type:** Flowchart (gameplay loop)

## Mermaid Diagram

```mermaid
flowchart LR
    R["1. RECEIVE TOPIC<br/>Scenario brief and tip<br/>Deadline and interview budget"]
    I["2. INVESTIGATE<br/>Select NPCs, use interview slots<br/>Dialogue choices unlock claims and alter trust"]
    S["3. GATHER INFORMATION<br/>Cross-reference evidence<br/>Request documents at time cost"]
    V["4. FACT-CHECK<br/>VerificationEngine computes claim state<br/>Resolve contradictions"]
    P["5. PUBLISH<br/>Choose headline, story, and claims<br/>Front page submitted after 1+ claim heard"]
    C["6. CONSEQUENCES<br/>Score breakdown, retraction penalty<br/>Decisive decision and debrief"]

    R --> I --> S --> V --> P --> C
    C -->|"Next round or next scenario"| R
    I -.->|"claims and trust, never direct points"| S
    S -.->|"evidence updates claim states"| V
    V -.->|"verified claims eligible for higher points"| P
```

## Plain-Text Description

Six rounded process boxes run from left to right: Receive Topic, Investigate, Gather Information, Fact-Check, Publish, and Consequences. Solid arrows connect each stage to the next in sequence. A return arrow runs from Consequences back to Receive Topic, indicating replay with another scenario or round. Three dotted arrows annotate key dependencies: interview choices yield claims and trust but never direct points; gathered evidence updates the computed claim states on the fact-check board; and verified claim states determine the points available at publication. The loop mirrors the print news-production process from tip to front page.

## Thesis Caption

*Figure 3.* Core gameplay loop of VIRAL showing the print news-production stages from receiving a topic to the consequences shown in the debrief.

## Chapter and Section

Chapter 4, "Core Gameplay Loop"; also referenced in Chapter 2 under "Situated Learning and Authentic Assessment."
