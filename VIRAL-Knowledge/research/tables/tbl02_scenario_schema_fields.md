# Table 2. Scenario Schema Fields

This table specifies the JSON fields of a VIRAL scenario across the five objects in the data model: `Scenario`, `NPC`, `Document`, `Claim`, and `PublishOption`. Field names, types, and allowed values follow `PROJECT.md` and `docs/specs/architecture.md`; scenario-level configuration fields are marked as tunable parameters so they can be confirmed when the schema is finalized.

## 2.1 Scenario (root object)

| Field | Type | Required | Description | Example |
|---|---|---|---|---|
| `id` | string | Yes | Unique scenario identifier used in logs and analytics. | `"cavite_water_tip_01"` |
| `title` | string | Yes | Display title shown on the Scenario Brief screen. | `"The Barangay Water Advisory"` |
| `brief` | string | Yes | Player-facing instructions and background context. | `"A resident claims the local water advisory was lifted without testing. File your front page before the deadline."` |
| `tip` | string | Yes | The initial tip or topic that opens the round. | `"Tip: water advisory lifted early?"` |
| `deadlineSeconds` | integer | Yes | Round deadline in seconds (tunable). | `420` |
| `interviewBudget` | integer | Yes | Maximum interview questions per player (tunable). | `6` |
| `documentRequestSeconds` | integer | No | Time cost for the request-document action (tunable; starting value 45). | `45` |
| `accuracyThreshold` | number | No | Accuracy (0–1: share of published claims presented correctly with no retraction) that must be exceeded for the speed bonus (tunable; default 0.8, see decisions.md). | `0.8` |
| `npcs` | array of `NPC` | Yes | Non-player characters available in the scenario (4–6 per scenario in the design target). | `[ { "id": "npc_carla", "...": "..." } ]` |
| `documents` | array of `Document` | Yes | Documents that can be requested or discovered. | `[ { "id": "doc_advisor", "...": "..." } ]` |
| `claims` | array of `Claim` | Yes | Claims that can be unlocked, verified, and published. | `[ { "id": "claim_lifted", "...": "..." } ]` |
| `publishOptions` | array of `PublishOption` | Yes | Selectable front-page framings and their claim sets. | `[ { "headline": "Advisory lifted, says official", "claimIds": ["claim_lifted"] } ]` |
| `rumours` | array of posts | No | The rumour feed shown on a phone in the newsroom during the round (added in T-035). Each post has `at` (integer seconds into the round, 0 to `deadlineSeconds`), `text` (non-empty, at most 200 characters), and an optional `author` (non-empty, at most 40 characters). Missing means the feed shows only the share count. Flavour only: it never changes the score. | `[ { "at": 45, "author": "Barangay Watch", "text": "Has anyone seen the test results?" } ]` |

## 2.2 NPC

| Field | Type | Required | Description | Example |
|---|---|---|---|---|
| `id` | string | Yes | Unique NPC identifier; referenced as `sourceId` in claim evidence. | `"npc_carla"` |
| `name` | string | Yes | Display name of the source. | `"Carla, barrio health worker"` |
| `reliability` | enum string | Yes | Source reliability: `LOW`, `MEDIUM`, or `HIGH`. | `"MEDIUM"` |
| `interviewSlots` | integer | Yes | Number of questions the player may ask this NPC. | `2` |
| `exclusive` | boolean | No | In 1v1, whether the first player to claim this NPC secures the source exclusively. | `true` |
| `anonymous` | boolean | No | The source speaks only on condition of anonymity; relying on this source alone raises an ethics warning before publishing (added in T-008). | `true` |
| `hidden` | boolean | No | The source is not in the newsroom until a dialogue choice reveals it (`reveals.npcs`); the loader rejects a hidden NPC that nothing reveals (added in T-021). | `true` |
| `backdrop` | string | No | Where the source is interviewed, drawn behind them (added in T-032): `newsroom`, `classroom`, `office`, `gym`, `street`, `store`, `home`, `clinic`, or `field`. Missing means `newsroom`; any other value is rejected. Presentation only. | `"gym"` |
| `dialogue` | array of dialogue objects | Yes | Question/angle choices and their effects. | `[ { "angle": "Ask for the inspection record", "reply": "It is filed at the health office.", "trustDelta": 1, "unlocks": ["claim_lifted"], "risk": "low" } ]` |

### NPC.dialogue[] entry

| Field | Type | Required | Description | Example |
|---|---|---|---|---|
| `angle` | string | Yes | The interview angle or question choice presented to the player. | `"Ask who authorized the lifting"` |
| `reply` | string | Yes | What the NPC says when the player chooses this angle (added in T-002). | `"The captain signed it himself."` |
| `trustDelta` | integer | Yes | Change in source trust resulting from the choice (positive, zero, or negative). | `1` |
| `unlocks` | array of string | Yes | Claim ids made available by selecting this dialogue choice. | `["claim_lifted"]` |
| `risk` | string | Yes | Risk marker used for ethics warnings and scenario balancing (e.g., low, medium, high). | `"medium"` |
| `hidden` | boolean | No | The question is not offered until another dialogue choice reveals it (`reveals.choices`); the loader rejects a hidden choice that nothing reveals (added in T-021). | `true` |
| `reveals` | object | No | What asking this choice reveals (added in T-021): `npcs` (NPC ids), `documents` (document ids), and `choices` (`{ "npcId", "choiceIndex" }`, a question of this or another NPC), each optional. Every target must exist and be `hidden`. | `{ "npcs": ["npc_nena"], "choices": [{ "npcId": "npc_jasmine", "choiceIndex": 2 }] }` |
| `expression` | string | No | The source's face while giving this reply (added in T-031): `neutral`, `happy`, `nervous`, or `defensive`. Missing means `neutral`, so older scenarios load unchanged; any other value is rejected. Presentation only: it never changes trust, claims, or the score. | `"nervous"` |

## 2.3 Document

| Field | Type | Required | Description | Example |
|---|---|---|---|---|
| `id` | string | Yes | Unique document identifier; referenced in evidence and requested-document state. | `"doc_advisor"` |
| `title` | string | Yes | Short name shown on the records desk before the document is requested (added in T-004). | `"Barangay office order"` |
| `text` | string | Yes | Document body shown in the Document Viewer. | `"Office order dated 12 May: advisory remains in effect pending confirmatory test."` |
| `strength` | integer (1–3) | Yes | Documentary strength; strength 3 establishes DOCUMENTED. | `3` |
| `stanceMap` | object (claim id → stance) | Yes | Maps claim ids to the document's stance: support, contradict, or neutral. | `{ "claim_lifted": "contradict" }` |
| `hidden` | boolean | No | The document is not on the records desk until a dialogue choice reveals it (`reveals.documents`); the loader rejects a hidden document that nothing reveals (added in T-021). | `true` |

## 2.4 Claim

| Field | Type | Required | Description | Example |
|---|---|---|---|---|
| `id` | string | Yes | Unique claim identifier; referenced by dialogue `unlocks` and `PublishOption.claimIds`. | `"claim_lifted"` |
| `text` | string | Yes | Claim statement shown in the interface. | `"The water advisory was lifted on 12 May."` |
| `truthStatus` | enum string | Yes | Scenario ground truth: `TRUE`, `FALSE`, or `CONTESTED`. Used only by the scorer. | `"FALSE"` |
| `evidence` | array of evidence objects | Yes | Evidence links that the VerificationEngine uses. | `[ { "sourceId": "npc_carla", "stance": "support", "strength": 1 } ]` |
| `verificationRequired` | boolean | Yes | Whether the claim must enter verification before it can earn verification-dependent points. | `true` |
| `reactions` | array of reaction lines | No | Reader reactions the feed shows after publishing (added in T-036). Each line has `outcome` (`PUBLISHED_TRUE`, `PUBLISHED_FALSE`, `RETRACTED`, `BOTH_SIDES`, or `LEFT_OUT`), `text` (non-empty, at most 200 characters), and an optional `author` (non-empty, at most 40 characters). `PUBLISHED_TRUE` is rejected for a `CONTESTED` claim and `PUBLISHED_FALSE` for any other, since those outcomes can never happen. Outcomes without a line use generic ones. Presentation only. | `[ { "outcome": "LEFT_OUT", "text": "Nobody is asking about this?" } ]` |

### Claim.evidence[] entry

| Field | Type | Required | Description | Example |
|---|---|---|---|---|
| `sourceId` | string | Yes | Id of the NPC or Document that provides the evidence. | `"doc_advisor"` |
| `stance` | enum string | Yes | Whether the source supports, contradicts, or is neutral toward the claim. | `"contradict"` |
| `strength` | integer | Yes | Evidence strength contributed by the source (documents use 1–3; NPC evidence strength reflects the source's contribution and does not override the reliability gate). | `3` |

## 2.5 PublishOption

| Field | Type | Required | Description | Example |
|---|---|---|---|---|
| `headline` | string | Yes | Headline presented as a publication framing choice. | `"Water advisory still in effect, office says"` |
| `claimIds` | array of string | Yes | Claim ids included in that front-page option. | `["claim_lifted"]` |

## 2.6 Illustrative Minimal Scenario (One NPC, One Claim, One Document)

```json
{
  "id": "mvp_demo_01",
  "title": "MVP Demo",
  "brief": "One source, one claim, one document: verify before publishing.",
  "tip": "A resident says the advisory was lifted.",
  "deadlineSeconds": 300,
  "interviewBudget": 6,
  "documentRequestSeconds": 45,
  "npcs": [
    {
      "id": "npc_ana",
      "name": "Ana, resident",
      "reliability": "LOW",
      "interviewSlots": 2,
      "exclusive": false,
      "dialogue": [
        { "angle": "Ask what she saw", "reply": "They lifted it before the test.", "trustDelta": 0, "unlocks": ["claim_lifted"], "risk": "low" }
      ]
    }
  ],
  "documents": [
    {
      "id": "doc_order",
      "title": "Barangay office order",
      "text": "Office order: the advisory remains in effect until confirmatory testing.",
      "strength": 3,
      "stanceMap": { "claim_lifted": "contradict" }
    }
  ],
  "claims": [
    {
      "id": "claim_lifted",
      "text": "The water advisory was lifted.",
      "truthStatus": "FALSE",
      "evidence": [
        { "sourceId": "npc_ana", "stance": "support", "strength": 1 },
        { "sourceId": "doc_order", "stance": "contradict", "strength": 3 }
      ],
      "verificationRequired": true
    }
  ],
  "publishOptions": [
    { "headline": "Resident says water advisory lifted", "claimIds": ["claim_lifted"] },
    { "headline": "Advisory remains in effect, office says", "claimIds": [] }
  ]
}
```
