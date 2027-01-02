# Thesis Checklist: From Now to the Final Defense

Everything left to do for the study, in roughly the order it has to happen. It follows the phases in Chapter 3 (Data Collection Procedure) and the open items in the chapters. Tick items as they are done and add the date. Items marked *(game)* concern the build, not the manuscript.

## 1. Advisers and approvals

- [ ] Secure a **research adviser** (thesis methods, manuscript, ethics). Record their name and designation in `instruments/consent_form_draft.md`.
- [ ] Secure a **technical adviser** (game development or software). They also help with the game-development expert validation.
- [ ] Show both advisers the current build (https://eoghann-dev.github.io/viral/) and Chapters 1 to 4, and get their comments.
- [ ] Settle with the research adviser whether the design is "quasi-experimental" with a comparison group, or a one-group pre-test/post-test design (`notes/research_log.md`, Chapter 3 Research Design).
- [ ] Get adviser sign-off on Chapters 1 to 3 and the instruments before contacting any participant.
- [ ] Submit the study to the **ethics review committee**. Record the committee name, approval number, and date in Chapter 3 (Ethical Considerations) and the consent form.
- [ ] Choose the **cooperating institutions** (Cavite HEIs with AB Communication programs) and send permission letters to each dean or program chair.
- [ ] Attach the panel's recommendations from the proposal defense to the research log and confirm the status of each (`notes/research_log.md`).

## 2. Manuscript placeholders

- [ ] Replace every `[CITATION NEEDED]` (44 across the chapters: Ch1 3, Ch2 13, Ch3 11, Ch4 10, Ch5 5, Ch6 2) with a real source you have read. Keep a citation tracker: placeholder, source found, read by, where used.
- [ ] Fill in each note in `articles/` with the source it reserves, removing the "Placeholder" status once the source is verified.
- [ ] Use one reference style throughout (check with the adviser, for example APA 7th) and build the reference list.
- [ ] Chapter 3: final number of multiplayer pairs, and whether they come from the same pool as the pre-test/post-test sample.
- [ ] Chapter 3: final number of expert validators per category.
- [ ] Chapter 3: target dates, venues, and cooperating institutions.
- [ ] Chapter 3: decide on game analytics (see section 5).
- [ ] Chapter 4: the final accuracy threshold and secondary-score formulas after playtesting (Scoring Rubric).
- [ ] Chapter 4: the final list of scenarios, build version, and iteration dates (Development Process and Iteration). There are nine scenarios: the tutorial, the water advisory, and seven Filipino stories.
- [ ] Record each design iteration in the research log: problem, evidence, change, outcome, date.

## 3. Analysis phase: interviews (Research Question 1)

- [ ] Fill in the placeholders in `instruments/interview-request-professor.md` and `instruments/interview-request-abcomm-student.md` (date, researcher names, institution, addresses).
- [ ] Have the adviser approve the request letters and the interview guides (`instruments/interview-guide-professor.md`, `instruments/interview-guide-abcomm-student.md`).
- [ ] Print and sign the letters, or send them through the department, to the professors and students.
- [ ] Schedule each interview and confirm the day before.
- [ ] Get written consent and permission to record before each interview starts. Give each participant a code; never use names in notes.
- [ ] Conduct the interviews using the guides (about 20 to 30 minutes each).
- [ ] Transcribe each recording within a few days, using participant codes only.
- [ ] Code the transcripts and update the competency matrix (`tables/tbl01_competency_matrix.md`).
- [ ] Send each interviewee a thank-you note.

## 4. Instruments

- [ ] **Pre-test/post-test** (`instruments/pretest_posttest_draft.md`): have experts validate the content, and write a parallel Form B for the post-test (or plan to report using the same form as a limitation).
- [ ] **Confidence and ethics scale:** finalize the items and have experts validate them.
- [ ] **Usability and acceptability questionnaire** (`instruments/usability_acceptability_questionnaire_draft.md`): confirm which validated scale it adapts, and cite it.
- [ ] **Expert validation forms** (`instruments/expert_validation_form_journalism.md`, `instruments/expert_validation_form_gamedev.md`): finalize the criteria (`tables/tbl07_validation_criteria.md`).
- [ ] **Focus group and interview guide** (`instruments/fgd_interview_guide.md`): finalize it. Consider adding questions on the rumour feed, reader reactions, and the press pass and badges.
- [ ] **Consent form** (`instruments/consent_form_draft.md`): fill in researchers, department, adviser, ethics approval, and contact details.
- [ ] Pilot-test the pre-test and the scales with a few students outside the sample, and check reliability (Cronbach's alpha).
- [ ] Prepare the participant code list (kept separately from the data) and the storage plan under the Data Privacy Act of 2012.

## 5. Game readiness *(game)*

- [ ] Freeze the build for the study: no changes to the rules during data collection. Record the version (the commit on `main`) in Chapter 4.
- [ ] Test the build on the lowest-specification lab PC at each venue, in each browser there (Chrome, Edge, or Firefox).
- [ ] Load the game once on every lab PC while online, so that singleplayer works offline during the session.
- [ ] **Reset the press pass between participants on shared PCs.** The career and the reporter name are saved in the browser, so the next student would see the previous student's rank and badges. Use Settings, then Reset career, and clear the name, or use a fresh browser profile per student.
- [ ] Before each duel session, open the match server once (https://viral-match.onrender.com) to wake it. The free host sleeps when idle and takes a while to start.
- [ ] In duel playtests, check that every duel story can still be verified when a player loses an exclusive source (see `defense/thesis_defense_qa.md`, question 28).
- [ ] **Decide on game analytics.** The game does not log any events yet. Either ask for an analytics ticket before the build freeze (decision paths, time on investigation and fact-checking, questions used, documents requested, claim states at publication, speed bonus), or state in Chapters 3 and 5 that analytics were not used and report it as a limitation.

## 6. Expert validation phase

- [ ] Invite the validators: journalism and communication instructors, and game-development experts.
- [ ] Send each validator a letter, the game link, a short guide to play it (the tutorial first), and their validation form.
- [ ] Collect the completed forms.
- [ ] Revise the game and the scenarios from the feedback, and log each change in the research log.
- [ ] Put the validators' numbers and summary ratings into the Chapter 5 tables.

## 7. Multiplayer playtest phase

- [ ] Recruit 3 to 5 student pairs and get their consent.
- [ ] Run the 1v1 Front Page Duels (wake the server first).
- [ ] Debrief each pair after the reveal, then hold a focus group discussion with recording permission.
- [ ] Record bugs, usability issues, and observations; fix or log them.

## 8. Evaluation phase (pre-test, play, post-test)

- [ ] Confirm the schedule with each cooperating instructor; the target is 30 to 40 students.
- [ ] Run the session:
  - [ ] Consent forms, signed.
  - [ ] Pre-test and the confidence and ethics scale.
  - [ ] Gameplay: the tutorial first, then assigned stories.
  - [ ] Post-test, the confidence and ethics scale again, and the usability and acceptability questionnaire.
- [ ] Hold focus group discussions with a subset of students.
- [ ] Interview the instructors after they review the game.
- [ ] Store all forms securely under participant codes.

## 9. Data analysis (Chapters 5 and 6)

- [ ] Encode the test and questionnaire data.
- [ ] Check normality of the difference scores (Shapiro–Wilk); run the paired *t*-test or the Wilcoxon signed-rank test; report effect sizes and confidence intervals.
- [ ] Compute Cronbach's alpha for each multi-item subscale.
- [ ] Transcribe and code the focus groups and interviews; run thematic analysis; do member checking or peer debriefing.
- [ ] Fill in every `[TO BE COMPLETED]` in Chapter 5: respondent profile, results tables, themes with quotations, and the thematic map.
- [ ] Write Chapter 6 conclusions and recommendations from the actual results, including the design considerations for future newsroom simulations.
- [ ] Have the adviser review Chapters 5 and 6.

## 10. Final defense preparation

- [ ] Review `defense/thesis_defense_qa.md`, and update any answer the results change.
- [ ] Prepare the presentation slides: problem, objectives, method, the game, results, conclusions.
- [ ] Plan a live demo, with a backup: the game installed offline on the presenting laptop, and a screen recording in case of trouble.
- [ ] Rehearse the presentation and a mock question session with the adviser or classmates.
- [ ] Format the manuscript to the institution's guidelines; print and submit the copies required by the deadline.
- [ ] Bring signed consent forms, the ethics approval, and the validation forms, in case the panel asks.

## 11. After the defense

- [ ] Record every panel recommendation in the research log, with its status.
- [ ] Make the revisions (manuscript and game); get the adviser's sign-off.
- [ ] Submit the final approved copy and any required forms.
