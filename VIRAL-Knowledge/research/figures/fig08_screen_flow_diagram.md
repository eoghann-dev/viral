# Figure 8. Screen Flow Across the Ten UI Screens

**Figure type:** Flowchart (user interface navigation)

## Mermaid Diagram

```mermaid
flowchart TD
    MAIN["Main Menu"]
    LOBBY["1v1 Lobby/Match Screen"]
    BRIEF["Scenario Brief"]
    HUD["Newsroom HUD<br/>deadline, interview budget, NPC list,<br/>claims and state badges, opponent status in 1v1"]
    INTERVIEW["Interview Screen"]
    FACT["Fact-Check Board"]
    DOC["Document Viewer"]
    PUBLISH["Publish Screen<br/>ethics warnings; publish disabled until 1+ claim heard"]
    RESULTS["Results/Debrief Screen<br/>score breakdown and head-to-head reveal in 1v1"]
    PAUSE["Pause/Settings Screen"]

    MAIN -->|"singleplayer"| BRIEF
    MAIN -->|"1v1"| LOBBY
    LOBBY -->|"host/join ready"| BRIEF
    BRIEF --> HUD
    HUD <-->|"interview NPC"| INTERVIEW
    HUD <-->|"open fact-check"| FACT
    FACT <-->|"open document"| DOC
    HUD -->|"publish"| PUBLISH
    PUBLISH -->|"submit front page"| RESULTS
    RESULTS -->|"main menu"| MAIN
    RESULTS -->|"replay or next scenario"| BRIEF
    HUD -.->|"pause"| PAUSE
    PAUSE -.->|"resume"| HUD
    MAIN -.->|"settings"| PAUSE
    INTERVIEW -.->|"pause"| PAUSE
    FACT -.->|"pause"| PAUSE
    PUBLISH -.->|"pause"| PAUSE
```

## Plain-Text Description

The screen flow begins at the Main Menu, which branches either to the Scenario Brief for singleplayer or to the 1v1 Lobby/Match Screen for multiplayer. When the host and client are ready, the lobby also leads to the Scenario Brief. The brief leads into the Newsroom HUD, the central hub of the round. From the HUD, the player can open the Interview Screen, the Fact-Check Board, or the Document Viewer, returning to the HUD after each interaction; the Fact-Check Board also links directly to the Document Viewer. The HUD leads to the Publish Screen, which submits the front page to the Results/Debrief Screen. From the results screen, the player can return to the Main Menu or replay and proceed to the Scenario Brief. Dotted lines show that the Pause/Settings Screen is reachable from the Main Menu and from the HUD, Interview Screen, Fact-Check Board, and Publish Screen, and that resuming returns to the HUD. All ten required screens are represented.

## Thesis Caption

*Figure 8.* Screen flow of VIRAL across the ten user interface screens for singleplayer and 1v1 modes.

## Chapter and Section

Chapter 4, "User Interface Design."
