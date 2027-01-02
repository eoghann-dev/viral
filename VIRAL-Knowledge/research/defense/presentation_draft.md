# Defense Presentation: Draft Contents

Slide-by-slide contents for the final defense, planned for about **20 minutes plus a 3-minute live demo**. Each slide lists what goes on the slide, what to show, and speaker notes to say aloud. Keep the slide text short: the notes carry the detail.

Results slides (18 to 21) hold `[TO BE COMPLETED]` placeholders until Chapter 5 is written. Never fill them with expected numbers. For a progress or pre-data defense, replace slides 18 to 22 with a single "Evaluation plan and timeline" slide.

Sources for each slide are given in brackets, such as [Ch1] or [fig03], so the slides stay consistent with the manuscript. Likely panel questions are answered in `defense/thesis_defense_qa.md`.

**Suggested timing**

| Part | Slides | Minutes |
|---|---|---|
| Opening and problem | 1–4 | 3 |
| Objectives, questions, scope | 5–7 | 3 |
| Framework and method | 8–10 | 3 |
| The game | 11–16 | 5 |
| Live demo | 17 | 3 |
| Results and discussion | 18–21 | 4 |
| Conclusions and close | 22–25 | 2 |

---

## Slide 1. Title

**On the slide:**
- VIRAL: Development of a Newsroom Simulation 3D Game for AB Comm Students in Cavite
- [Researchers' names], [program], [institution]
- Research adviser: [name] · Technical adviser: [name]
- [Date of defense]

**Visual:** the Main Menu (the classified ad circled in red pen) as the background.

**Speaker notes:** Good [morning/afternoon]. We are [names], and we present VIRAL, a newsroom simulation game that lets AB Communication students practise producing a print news story, from the tip to the front page.

---

## Slide 2. The problem

**On the slide:**
- Students learn news production as concepts: the elements of news, the two-source rule, ethics.
- They rarely practise it as a sequence of decisions under deadline pressure.
- Misinformation spreads faster than verification. [Ch1, CITATION NEEDED]

**Visual:** a rumour post beside a newspaper correction notice.

**Speaker notes:** In lecture-based courses, students can define verification but seldom practise it. Each decision constrains the next: the question you ask decides what claim you hear, and the sources you reach decide whether you can corroborate it. That interdependence, and the pressure of a deadline, are hard to feel in a lecture. [Ch1, Introduction and Background]

---

## Slide 3. Why a simulation game

**On the slide:**
- Practise authentic decisions without a real newsroom.
- Make choices, see consequences, reflect.
- A supplement to instruction, not a replacement.

**Visual:** three icons: decide, consequence, debrief.

**Speaker notes:** A simulation lets students make consequential choices safely, see what those choices cause, and reflect on them in a debrief. We position VIRAL as a supplementary tool for instructors. [Ch1; Ch2, Situated Learning]

---

## Slide 4. What is VIRAL?

**On the slide:**
- You are a reporter with a tip and a deadline.
- Interview sources, request records, fact-check claims, publish a front page.
- The central lesson: **the journalist who verifies wins, not the one who publishes first.**

**Visual:** a collage of the newsroom, an interview, and a printed front page with the editor's grade.

**Speaker notes:** In one sentence: VIRAL puts the student in a newsroom with a tip, a budget of questions, and a deadline, and grades the front page they publish on the evidence behind it. [Ch4, Design Goals]

---

## Slide 5. General and specific objectives

**On the slide:**
- **General:** to design, develop, and evaluate VIRAL, with singleplayer and 1v1 modes, to teach the print news production process.
- **Specific:**
  1. Identify competencies addressable through simulation.
  2. Design a 3D newsroom with a choice-based core loop.
  3. Develop singleplayer and the 1v1 Front Page Duel.
  4. Evaluate effectiveness: understanding, confidence, ethics engagement.
  5. Determine acceptability: content accuracy, usability, pedagogical value.

**Speaker notes:** Read the general objective, then point out that objectives 1 to 3 are the development strand and 4 and 5 the evaluation strand. [Ch1, Research Objectives]

---

## Slide 6. Research questions

**On the slide:**
1. Which competencies can simulation address?
2. How should the loop work in both modes while keeping "accuracy before speed"?
3. How far does VIRAL improve understanding, confidence, and ethics engagement?
4. How do students and instructors rate its usability, realism, accuracy, and value?
5. What design considerations emerge for future newsroom simulations?

**Speaker notes:** Shortened on the slide; the full wording is in Chapter 1. Each later slide on results is labelled with its question number. [Ch1, Research Questions; tbl05]

---

## Slide 7. Scope and delimitation

**On the slide:**
- **In:** AB Communication students in Cavite HEIs; print and newspaper workflow; desktop and laptop browsers; singleplayer and 1v1.
- **Out:** broadcast, multimedia, social media, and PR workflows; accounts, matchmaking, and rankings between players; phones and tablets as targets.
- A local, singleplayer-only career record is saved on the device.

**Speaker notes:** Be precise about the press pass here: it is personal, local, never sent to a server, and never compares students. That pre-empts the scope question. [Ch1, Scope and Delimitation]

---

## Slide 8. Conceptual framework (IPO)

**On the slide:** Input → Process → Output.
- **Input:** competencies, panel recommendations and scope, simulation literature.
- **Process:** ADDIE analysis, design, development, implementation, and evaluation, with revision loops.
- **Output:** a validated game, evidence of effectiveness and acceptability, and design guidelines.

**Visual:** Figure 1 [fig01].

**Speaker notes:** Walk through the three boxes once, left to right. Mention the four theoretical lenses from Chapter 2: constructivism, situated learning, game-based learning, and competitive and collaborative play.

---

## Slide 9. Research design and development model

**On the slide:**
- Developmental, mixed-methods design.
- **Development strand:** ADDIE as an iterative cycle.
- **Evaluation strand:** one-group pre-test/post-test, with descriptive-evaluative usability testing.

**Visual:** Figure 2, the ADDIE model [fig02].

**Speaker notes:** State plainly whether a comparison group was used; if not, say that causal claims are limited, before the panel asks. [Ch3, Research Design]

---

## Slide 10. Participants, instruments, and analysis

**On the slide:**

| Who | How many | Instrument |
|---|---|---|
| AB Comm students | [N = __] (target 30–40) | Pre-test and post-test, confidence and ethics scale, usability questionnaire |
| Student pairs (1v1) | [__ pairs] (target 3–5) | Duel playtest, debrief, focus group |
| Experts: journalism and game development | [__ and __] | Validation forms |
| Instructors | [__] | Interviews |

- Analysis: Shapiro–Wilk, then a paired *t*-test or Wilcoxon signed-rank test, effect sizes, Cronbach's alpha, thematic analysis.

**Speaker notes:** Mention consent, participant codes, and the Data Privacy Act of 2012. [Ch3; tbl06]

---

## Slide 11. The core gameplay loop

**On the slide:** Receive the tip → Investigate → Gather from sources → Fact-check → Publish → Consequences.

**Visual:** Figure 3 [fig03].

**Speaker notes:** The loop mirrors the print production process the instructors described. Dialogue choices never give points; they unlock claims and change trust. Evidence, not the player, decides a claim's state. [Ch4, Core Gameplay Loop]

---

## Slide 12. Claim verification

**On the slide:**
- Unheard → Unverified → Corroborated → Documented, or Contested.
- Corroboration requires two independent sources, at least one of medium or high reliability.
- A strong primary document establishes Documented.
- Conflicting evidence makes a claim Contested.

**Visual:** Figure 4, the state machine [fig04], with the five coloured stamps and their labels.

**Speaker notes:** Stress that colour always comes with a word, for accessibility. These rules are covered by automated tests. [Ch4, Claim Verification State Machine; tbl03]

---

## Slide 13. Scoring: accuracy before speed

**On the slide:**
- Claim points: Documented 40, Corroborated 30, Unverified 10, Contested with both sides 5.
- **Retraction −25**: a false claim printed as fact, the wrong side of a dispute, or a single low-reliability source.
- Secondary: verification depth, source quality, newsworthiness, and a speed bonus **only when accuracy is high**.
- Editor's grade: A, B, C, D, or Retracted.

**Visual:** Figure 6, the scoring breakdown [fig06].

**Speaker notes:** The numbers are designed so that publishing fast and wrong never pays: one retraction costs more than an unverified claim earns. [Ch4, Scoring Rubric; tbl04]

---

## Slide 14. The newsroom and the interface

**On the slide:**
- Low-poly 3D newsroom, light enough for lab PCs.
- In-world controls: a wall clock (deadline), a notepad (questions left), a folder (records), a corkboard (fact-check board), and a spike (Publish).
- Interviews as scenes with expressive portraits.
- A red-string fact-check board.

**Visual:** a screenshot of the newsroom and the HUD, and one of an interview.

**Speaker notes:** The 3D room situates the student; the paper objects carry the information. Why it is not open-world: the skill is deciding, not moving. [Ch4, Art Direction; Game Feel]

---

## Slide 15. Pressure, the rumour feed, and consequences

**On the slide:**
- A "Trending now" phone: the rumour spreads while you check. It never changes the score.
- The last two minutes: a red clock, a ticking sound, and the editor's shouts.
- After publishing: the press, the grade stamp, and reader reactions in the story's own language.

**Visual:** a screenshot of the feed phone, and one of reader reactions with a correction.

**Speaker notes:** The feed makes the temptation to publish quickly visible, but it can never help you, so students learn that a post is a lead to check, not a source. The readers show the human cost of a false story. [Ch4, Game Feel]

---

## Slide 16. Front Page Duel and the reporter career

**On the slide:**
- **1v1 duel:** the same tip, separate investigations, exclusive sources, and a head-to-head front-page reveal.
- **Press pass:** rank from Intern to Editor, earned only by good grades; seven badges that name verification habits.

**Visual:** Figure 5, the duel flow [fig05], and the press pass.

**Speaker notes:** The server holds the ground truth and the scoring in duels. Ranks and badges reward only careful work, and there is no leaderboard between students. [Ch4, 1v1 Front Page Duel; Game Feel]

---

## Slide 17. Live demo (3 minutes)

**Plan:**
1. Open the game (installed offline on the presenting laptop).
2. Start the water-advisory story and read the tip.
3. Interview two sources, tie the red string, and request the lab log.
4. Publish; show the grade stamp, the breakdown, and the reader reactions.
5. Show the press pass on the Main Menu.

**Backup:** a screen recording of the same run, in case anything fails.

**Speaker notes:** Before the defense, reset the career and set the text speed to Instant. Practise this run until it takes under three minutes.

---

## Slide 18. Results: competency basis (RQ1)

**On the slide:** `[TO BE COMPLETED: the competencies emphasized by instructors and curricula, and those weakly represented]`

**Visual:** the competency matrix [tbl01].

**Speaker notes:** `[TO BE COMPLETED from Ch5, Competency Basis]`

---

## Slide 19. Results: effectiveness (RQ3)

**On the slide:**

| Measure | Pre-test M (SD) | Post-test M (SD) | Test | p | Effect size |
|---|---|---|---|---|---|
| Knowledge of news production | `[ ]` | `[ ]` | `[t or W]` | `[ ]` | `[ ]` |
| Decision-making confidence | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |
| Engagement with journalism ethics | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` |

**Speaker notes:** Report the effect size along with the p-value. If there was no comparison group, say "improvement associated with playing VIRAL", not "caused by". [Ch5, Effectiveness]

---

## Slide 20. Results: acceptability (RQ4)

**On the slide:** mean ratings for content accuracy, ease of use, engagement, and perceived learning value, for students and instructors separately, with their descriptive interpretation and Cronbach's alpha. `[TO BE COMPLETED]`

**Speaker notes:** Name the highest- and lowest-rated dimensions, and what you changed or would change because of the lowest. [Ch5, Acceptability]

---

## Slide 21. Results: themes from the focus groups

**On the slide:** one line and one short quotation per theme. `[TO BE COMPLETED]`
1. Verification as a process, not a label.
2. Deadline pressure and sequencing.
3. Singleplayer practice versus 1v1 tension.
4. The debrief as a learning moment.
5. Realism, simplification, and the 3D newsroom.
6. Ethics warnings and publication decisions.

**Speaker notes:** Use de-identified quotations only (participant codes). Report divergent views too. [Ch5, Thematic Findings]

---

## Slide 22. Conclusions

**On the slide:** one conclusion per research question, RQ1 to RQ5. `[TO BE COMPLETED from Ch6, Conclusions]`

**Speaker notes:** Keep each to a single sentence and tie it back to "accuracy before speed".

---

## Slide 23. Recommendations

**On the slide:**
- **For AB Communication programs in Cavite:** `[TO BE COMPLETED]`
- **For instructors:** use VIRAL with a guided debrief; write local scenarios with the editor.
- **For developers of educational simulations:** `[TO BE COMPLETED]`
- **For future researchers:** a larger and more varied sample, a comparison group, and longer use.

**Speaker notes:** [Ch6, Recommendations; Future Directions]

---

## Slide 24. Limitations

**On the slide:**
- Small, purposive, Cavite-only sample.
- Short intervention; possible novelty and testing effects.
- `[No comparison group / comparison group]`: cautious causal claims.
- Simplified verification rules; the story text is not scored.
- `[Game analytics not used / used]`.

**Speaker notes:** Stating limitations first builds trust with the panel. [Ch3, Limitations; Ch6, Limitations]

---

## Slide 25. Thank you

**On the slide:**
- "The journalist who verifies wins, not the one who publishes first."
- Play VIRAL: https://eoghann-dev.github.io/viral/ (with a QR code)
- We welcome your questions.

**Speaker notes:** Invite questions. Keep `defense/thesis_defense_qa.md` printed and at hand.

---

## Backup slides (show only if asked)

- **B1. Technical architecture:** the rules engine, scenario editor, browser client, and match server [Ch4, Technical Stack; architecture.md].
- **B2. Why a browser game, not Unity:** runs from a link, works offline, suits restricted labs [Ch4; decisions.md, Platform].
- **B3. Scenario list:** the nine stories, their languages, and their false claims [Ch4; defense Q&A, question 23].
- **B4. Badges and rank thresholds:** the full table [defense Q&A, questions 9 and 10].
- **B5. Handling sensitive topics:** minors, hazing, a missing student [defense Q&A, question 24].
- **B6. Automated tests:** the count and what they cover [defense Q&A, question 32].
