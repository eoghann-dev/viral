# Figure 5. 1v1 Front Page Duel Flow

**Figure type:** Flowchart (multiplayer game flow and synchronization)

## Mermaid Diagram

```mermaid
flowchart TD
    L["1v1 Lobby/Match Screen<br/>Host creates room code; client joins with code"] --> B["Scenario Brief<br/>Both players receive the same tip"]
    B --> T["RoundController starts shared timer<br/>Independent workspaces"]
    T --> H["Host player<br/>investigate, interview, request documents"]
    T --> C["Client player<br/>investigate, interview, request documents"]
    S["Match server (WebSocket)<br/>relays events, holds ground truth, scores"]
    H <-->|"events"| S
    S <-->|"events"| C
    H --> X["Exclusive source race<br/>first to claim wins the source; no sabotage"]
    C --> X
    X --> Y["Synchronized state<br/>interviewedNpcIds, unlockedClaimIds,<br/>requestedDocIds, publishedFrontPage"]
    Y --> P["Both players publish front pages"]
    H --> P
    C --> P
    P --> R["Head-to-head front-page reveal"]
    R --> D["Debrief: both front pages, both score breakdowns, decisive decision"]
```

## Plain-Text Description

The diagram begins with the 1v1 Lobby/Match Screen, where the host creates a room and receives a room code, and the client joins by entering the code. Both players proceed to the Scenario Brief, where they receive the same tip. The RoundController starts a shared timer, and play splits into two parallel branches: the host player and the client player each work in an independent workspace, investigating, interviewing NPCs, and requesting documents. Both player branches exchange events in both directions with a match server connected over WebSockets, which relays events, holds the scenario ground truth, and computes scores; a browser cannot host a session directly, so the server sits between the two players. Both branches converge on the exclusive-source race, in which the first player to claim an exclusive source wins it, and on the synchronized state list: interviewedNpcIds, unlockedClaimIds, requestedDocIds, and publishedFrontPage. Both players then publish their front pages. Publication leads to the head-to-head front-page reveal and then to the debrief, which shows both front pages, both score breakdowns, and the decisive decision. No frame-synchronized character movement is transmitted.

## Thesis Caption

*Figure 5.* Flow of the 1v1 Front Page Duel showing room-code host–client setup through a match server, parallel independent play, exclusive-source claiming, event-driven state synchronization, head-to-head reveal, and debrief.

## Chapter and Section

Chapter 4, "1v1 Front Page Duel"; also referenced in Chapter 2 under "Singleplayer and Multiplayer Educational Simulations."
