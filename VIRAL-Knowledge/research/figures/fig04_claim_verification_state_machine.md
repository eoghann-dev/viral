# Figure 4. Claim Verification State Machine

**Figure type:** State machine

## Mermaid Diagram

```mermaid
stateDiagram-v2
    state "UNHEARD" as UNHEARD
    state "HEARD_SINGLE_SOURCE" as HEARD_SINGLE_SOURCE
    state "CORROBORATED" as CORROBORATED
    state "DOCUMENTED" as DOCUMENTED
    state "CONTESTED" as CONTESTED

    [*] --> UNHEARD
    UNHEARD --> HEARD_SINGLE_SOURCE: first evidence heard from a source or document
    HEARD_SINGLE_SOURCE --> CORROBORATED: two or more independent sources, at least one not LOW, same NPC counts once
    HEARD_SINGLE_SOURCE --> DOCUMENTED: primary document strength 3
    CORROBORATED --> DOCUMENTED: primary document strength 3, document trumps
    HEARD_SINGLE_SOURCE --> CONTESTED: conflicting evidence gathered
    CORROBORATED --> CONTESTED: conflicting evidence gathered
    DOCUMENTED --> CONTESTED: conflicting primary document of strength 3
    CONTESTED --> DOCUMENTED: conflict resolved by strength-3 primary document
    CONTESTED --> CORROBORATED: conflict resolved by independent reliable sources
    CONTESTED --> CONTESTED: player chooses a side, state unchanged, choice scored
```

## Plain-Text Description

The state machine has five states arranged around a central flow: UNHEARD, HEARD_SINGLE_SOURCE, CORROBORATED, DOCUMENTED, and CONTESTED. The initial state is UNHEARD. The first evidence moves the claim to HEARD_SINGLE_SOURCE. From there, two or more independent sources—with at least one non-LOW source and with repeat statements from the same NPC counted once—move the claim to CORROBORATED. A primary document of strength 3 or higher moves HEARD_SINGLE_SOURCE or CORROBORATED to DOCUMENTED, reflecting documentary precedence. Conflicting gathered evidence moves HEARD_SINGLE_SOURCE or CORROBORATED to CONTESTED; DOCUMENTED becomes CONTESTED only when a conflicting primary document of strength 3 or higher is gathered. CONTESTED can return to DOCUMENTED or CORROBORATED only when new evidence resolves the conflict. A self-loop on CONTESTED marks the player's choice of side: the choice is recorded and scored against ground truth, but the evidence state remains CONTESTED. All transitions are computed by the VerificationEngine from gathered evidence, not declared by the player.

## Thesis Caption

*Figure 4.* Per-claim verification state machine showing the five evidence states and the transition rules for independence, reliability, documentary precedence, and contradiction.

## Chapter and Section

Chapter 4, "Claim Verification State Machine"; also referenced in Chapter 2 and in `tables/tbl03_claim_state_vocabulary.md`.
