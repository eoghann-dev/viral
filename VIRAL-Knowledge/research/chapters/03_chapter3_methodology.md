# Chapter 3: Methodology

## Chapter Overview

This chapter describes the research design, development model, participants, instruments, data-collection procedures, and analysis plan of the study. The study employs a developmental research design—specifically Design and Development Research (DDR)—with a quasi-experimental pre-test/post-test component and a descriptive-evaluative usability testing component. It follows an ADDIE model with iterative revision cycles, draws on mixed quantitative and qualitative data, and evaluates VIRAL with AB Communication students in Cavite, a small multiplayer playtest sample, and expert validators from journalism and game development.

## Research Design

The study uses a developmental, mixed-methods design appropriate to the creation and evaluation of an instructional product. [CITATION NEEDED: design and development research methodology — peer-reviewed journal article or scholarly book — 2007–2024] The research proceeds in two interrelated strands.

The **development strand** documents how VIRAL is analyzed, designed, built, validated, playtested, and revised. It addresses Research Objectives 1, 2, and 5 and Research Questions 1, 2, and 5. The **evaluation strand** examines the game's effectiveness and acceptability using a quasi-experimental pre-test/post-test component and descriptive-evaluative usability testing. It addresses Research Objectives 3 and 4 and Research Questions 3 and 4.

The evaluation strand uses a one-group pre-test/post-test structure in which participating students complete a knowledge check and confidence/ethics measures before and after playing VIRAL. If a suitable comparison section is available, a non-equivalent comparison group may be added; absent such a group, causal claims are limited and the design is reported transparently as a one-group pre-test/post-test study within the developmental frame. [CITATION NEEDED: one-group pretest-posttest design and its threats to validity — research methods textbook or peer-reviewed article — 2010–2024] The usability and acceptability component is descriptive-evaluative: it characterizes how students and instructors judge content accuracy, usability, and pedagogical value, and triangulates questionnaire scores with focus group discussions and interviews.

## ADDIE and Iterative Development Model

The development strand follows the ADDIE framework—Analysis, Design, Development, Implementation, and Evaluation—operationalized as an iterative cycle rather than a linear sequence (see `figures/fig02_addie_development_model.md`).

**Analysis.** The team identifies print news-production competencies expected of AB Communication students through curriculum documents, instructor interviews, and relevant literature. [CITATION NEEDED: competency identification methods for instructional design — peer-reviewed journal article — 2010–2024] It also analyzes the target hardware, the approved scope, panel recommendations, and the verification logic to be modeled.

**Design.** The team specifies the core loop (receive topic, investigate, gather information from sources, fact-check, publish), the scenario schema, the claim verification state machine, the scoring rubric, the 1v1 Front Page Duel flow, the user interface screens, and the visual direction (top-down low-poly, flat shading, restricted palette, one accent color, strong silhouettes).

**Development.** The rule engine is implemented first as a standalone TypeScript package of pure functions with automated unit tests (Vitest). A web-based scenario editor exports JSON scenarios and reuses the same engine to preview claim states. The browser client, which uses Three.js for the 3D newsroom and HTML/CSS for the interface, is built around the validated rule engine, beginning with a minimal scenario containing one NPC, one claim, and one document before expanding to fuller scenarios.

**Implementation.** Expert validation, playtesting with students, and the 1v1 multiplayer trials are conducted. Feedback is logged and translated into design changes.

**Evaluation.** The pre-test/post-test knowledge checks, usability and acceptability questionnaires, focus group discussions, interviews, and optional game analytics are analyzed. Evaluation findings feed back into the next iteration of the game and inform the final design guidelines.

Each iteration records the problem identified, the change made, the evidence supporting the change, and the date, in keeping with the documentation requirements of design and development research. [CITATION NEEDED: documentation standards for design-based development research — peer-reviewed journal article — 2010–2024]

## Participants and Sampling

### Student Participants for Pre-Test and Post-Test

The target sample is 30 to 40 AB Communication students enrolled in higher education institutions in Cavite. Participants are selected through purposive sampling based on program enrollment and relevant coursework. [CITATION NEEDED: sampling in developmental educational research — research methods textbook — 2010–2024] Inclusion criteria include current enrollment in an AB Communication program, computer literacy sufficient to operate a PC desktop game, and informed consent to participate. Students who have already participated in the multiplayer playtest may still be included in the pre-test/post-test evaluation unless doing so would compromise independence of observations.

### Multiplayer Playtest Participants

The multiplayer component is tested with 3 to 5 student pairs (referred to in the project brief as student multiplayer teams), yielding 6 to 10 participants for 1v1 Front Page Duel matches. [TO BE COMPLETED: final number of pairs and whether participants are drawn from the same pool as the pre-test/post-test sample] This sample is treated as a feasibility, usability, and debrief-quality sample; it is not powered for inferential tests of learning gains.

### Expert Validators

Expert validation involves journalism and communication instructors and game-development experts. [TO BE COMPLETED: final number of validators per category] Journalism and communication experts review content accuracy, curriculum alignment, ethical framing, and scenario plausibility. Game-development experts review gameplay clarity, the rule engine and state-machine design, usability, technical stability, and educational-game design quality. Validators are selected based on relevant teaching or industry experience and familiarity with the target learners.

## Data Collection Instruments

The study uses the following instruments, which are drafted in the `instruments/` folder and summarized in `tables/tbl06_data_collection_instruments.md`.

1. **Pre-test and post-test knowledge checks.** Parallel or equivalent 15-item instruments aligned with the competency matrix assess understanding of the news-making process, claim verification states, source evaluation, and publication ethics. The items use general concepts and vignettes rather than the specific facts of the playable scenario to reduce contamination of gameplay. [CITATION NEEDED: test blueprint and content validation procedures — peer-reviewed journal article or psychometrics textbook — 2010–2024]
2. **Decision-making confidence and ethics engagement measures.** A short Likert-type scale measures students' confidence in making newsroom decisions and their self-reported engagement with journalism ethics. Construct definitions and items are validated with experts and pilot-tested for reliability. [CITATION NEEDED: self-efficacy and confidence measurement in journalism education — peer-reviewed journal article — 2010–2024]
3. **Usability and acceptability questionnaire.** A post-intervention survey adapted from a validated game usability scale, with sections on content accuracy, ease of use, engagement, and perceived learning value, using a Likert response format. [CITATION NEEDED: validated game usability scale — peer-reviewed journal article or technical report — 1996–2024]
4. **Expert validation forms.** Separate forms for journalism/communication validators and game-development validators, using criterion-referenced ratings and open-ended feedback (see `instruments/expert_validation_form_journalism.md` and `instruments/expert_validation_form_gamedev.md`).
5. **Focus group discussion and interview guides.** Semi-structured guides explore students' experience of singleplayer versus 1v1 play, verification decisions, the usefulness of the debrief, and perceived learning value; instructor interviews explore curriculum fit and perceived pedagogical value. (See `instruments/fgd_interview_guide.md`.)
6. **Game analytics (optional).** If enabled, the game logs decision paths and timestamps for investigation and fact-checking, interview questions used, documents requested, claim state transitions, publish choices, and match outcomes. Analytics are linked to participant codes rather than names and are used to triangulate self-report data. [TO BE COMPLETED: final decision on whether analytics will be included in the study and which events will be logged]

## Data Collection Procedure

The study proceeds in phases. In the **expert validation phase**, validators review the game design, scenario content, and build, and accomplish the validation forms. In the **playtest phase**, student pairs play the 1v1 Front Page Duel and participate in a debrief and focus group discussion; bugs, usability issues, and design observations are recorded. In the **evaluation phase**, participating students complete the informed consent form, the pre-test, and the confidence and ethics measures; play VIRAL; and complete the post-test, the confidence and ethics measures, and the usability and acceptability questionnaire. A subset participates in focus group discussions. Instructors participate in interviews and review the game. Optional analytics are exported after each session and matched to participant codes.

All sessions are scheduled with the cooperating institutions and instructors. The researchers explain the purpose of the study, clarify that participation is voluntary and has no effect on grades, and remind participants that they may withdraw at any time without penalty. [TO BE COMPLETED: target dates, venues, and cooperating institutions]

## Data Analysis Plan

Quantitative data are analyzed using descriptive statistics (means, standard deviations, frequencies, percentages) and inferential tests appropriate to the design.

**Pre-test/post-test knowledge and confidence comparisons.** Difference scores are computed and assessed for normality using the Shapiro–Wilk test and visual inspection. If the assumption of normality is tenable, a paired-samples *t*-test is used; if not, the Wilcoxon signed-rank test is used. Effect sizes (Cohen's *d* for *t*-tests or *r* for Wilcoxon tests) and confidence intervals are reported alongside *p*-values. [CITATION NEEDED: paired-samples t-test and Wilcoxon signed-rank test guidelines — statistics textbook or peer-reviewed article — 2010–2024] If multiple outcome measures are tested, the primary outcome is specified in advance and corrections for multiple comparisons are considered.

**Usability and acceptability.** Item-level and composite scores are summarized descriptively. Internal consistency (Cronbach's alpha) is computed for multi-item subscales. Where appropriate, scores of student and instructor respondents are presented separately rather than pooled.

**Qualitative data.** Focus group discussions and interviews are transcribed, coded, and analyzed using thematic analysis. [CITATION NEEDED: thematic analysis procedure — peer-reviewed journal article — 2006–2024] Codes are developed deductively from the research questions and inductively from the data; themes are reviewed against the coded extracts and the full dataset, and representative quotations are selected to illustrate each theme. Member checking or peer debriefing with the research team is used to support trustworthiness. [CITATION NEEDED: trustworthiness criteria in qualitative research — peer-reviewed journal article or textbook — 1985–2024]

**Game analytics.** If collected, event logs are summarized descriptively—for example, time spent in investigation and fact-checking, number of interviews used, verification actions taken, claim states at publication, and whether the speed bonus was earned—and compared with pre-test/post-test gains and questionnaire responses where sample size permits.

**Triangulation.** Quantitative findings, qualitative themes, expert validation comments, and analytics are integrated in the discussion chapter to answer the research questions. Divergences are reported rather than reconciled by suppression.

## Ethical Considerations

The study observes the ethical standards of Philippine higher education research, including institutional ethics review, informed consent, and the Data Privacy Act of 2012 (Republic Act No. 10173). [CITATION NEEDED: Philippine data privacy guidance for research — government policy document or ethics guideline — 2012–2024] Participants receive a written consent form explaining the study's purpose, procedures, risks, benefits, confidentiality measures, and their right to withdraw. Data are anonymized using participant codes, stored in password-protected repositories accessible only to the research team, and reported only in aggregate or de-identified form. Because the study involves students in an educational setting, the researchers make clear that participation is voluntary and that non-participation will not affect course grades. [TO BE COMPLETED: ethics review committee name and approval number]

## Limitations of the Design

The design is limited by the small purposive sample, the single-site or limited-site context within Cavite, the short duration of the intervention, and the absence of a randomized control group unless a comparison section can be included. Immediate post-test gains may partly reflect novelty and testing effects. The multiplayer sample is too small for inferential evaluation and is used only to explore feasibility, usability, and debrief quality. These limitations guide the cautious interpretation of findings in Chapter 5 and the recommendations in Chapter 6.
