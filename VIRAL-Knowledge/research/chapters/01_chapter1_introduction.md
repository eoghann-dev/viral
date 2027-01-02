# Chapter 1: Introduction

## Chapter Overview

This chapter establishes the context and rationale for VIRAL, a choice-based 3D newsroom simulation game designed for AB Communication students in Cavite. It describes the gap between lecture-based journalism instruction and the situated, decision-heavy work of print news production, introduces the game's two modes of play (singleplayer practice and the 1v1 competitive Front Page Duel), and states the study's general and specific objectives, research questions, scope and delimitations, and significance. The chapter positions the study as a developmental research project that produces both a validated instructional game and empirical evidence on its effectiveness and acceptability.

## Introduction and Background

Journalism education in the Philippines is delivered primarily through lecture-based coursework in which students study news values, sourcing, verification, and ethics as concepts rather than as decisions made under time pressure. [CITATION NEEDED: status of journalism and communication education in Philippine higher education — CHED policy document or peer-reviewed article — 2015–2024] Students in AB Communication programs can often define the inverted pyramid, enumerate the elements of news, and explain the ideal of two independent sources, yet many graduate without having practiced the sequence of receiving a tip, investigating it, gathering information from sources, fact-checking claims, and publishing a front page within a deadline. [CITATION NEEDED: gap between journalism theory and newsroom practice in Philippine AB Communication curricula — peer-reviewed journal article or thesis — 2015–2024]

This gap matters for several reasons. First, news production is a process in which earlier decisions constrain later ones: the questions asked in an interview determine which claims become available, the sources consulted determine whether a claim can be corroborated, and the evidence gathered determines what may responsibly be published. Lecture-based instruction tends to present these stages as separate topics, making it difficult for students to experience their interdependence. Second, the professional environment rewards accurate and ethical judgment under deadline pressure, a disposition that is developed through practice and feedback rather than through memorization. Third, the circulation of unverified claims and misinformation has raised the stakes of verification and fact-checking competencies for entry-level communication professionals. [CITATION NEEDED: misinformation in the Philippine information environment — peer-reviewed journal article or report — 2018–2024]

Simulation and game-based learning offer a way to approximate authentic professional practice without placing students in a real newsroom. [CITATION NEEDED: simulation-based learning in journalism and communication education — peer-reviewed journal article or systematic review — 2010–2024] Authentic tasks embedded in a situated context allow learners to make consequential choices, observe outcomes, and revise their understanding through reflection. VIRAL operationalizes this approach for print news production. The player receives a tip, manages a limited interview budget, uncovers claims by interviewing non-player characters (NPCs), gathers documents, and uses verification actions to move each claim from an unverified state toward corroboration, documentation, or contestation. At the end of the round, the player submits a front page, receives a detailed score breakdown, and reviews the consequences of the decisions made.

VIRAL is a browser-based game for low-end desktop and laptop PCs: it runs in a current web browser without installation, renders its 3D newsroom with WebGL through the Three.js library, and presents its interface in HTML and CSS. Its presentation is top-down low-poly with flat shading, a restricted color palette, one accent color for interactive elements, and strong silhouettes, so that the interface and text carry the cognitive work. Beneath the presentation sits a deterministic, JSON-driven rule engine implemented as pure TypeScript functions without rendering or interface dependencies. A claim's verification state is never declared by the player; it is computed from the evidence gathered, subject to explicit rules on source independence, reliability, documentary precedence, and contradiction. The game includes a singleplayer mode for individual practice and a 1v1 competitive multiplayer mode titled Front Page Duel, in which two players receive the same tip, work in parallel and independent workspaces, may compete for exclusive sources, and submit front pages that are revealed and compared head-to-head at the end of the round.

VIRAL is conceptualized as a supplementary instructional tool rather than a replacement for formal instruction. Its development follows an input–process–output (IPO) model: curriculum competencies, panel recommendations, and simulation literature inform the design and development process of expert validation, playtesting, revision, and evaluation, which in turn yields a validated game and evidence of its effectiveness and acceptability.

## Research Objectives

### General Objective

To design, develop, and evaluate VIRAL, a choice-based 3D newsroom simulation game with singleplayer and 1v1 competitive multiplayer modes that teaches AB Communication students in Cavite the print news production process.

### Specific Objectives

1. To identify the print news-production competencies of AB Communication students in Cavite higher education institutions (HEIs) that can be addressed through simulation-based instruction.
2. To design a 3D newsroom environment with a choice-based core loop mirroring the stages of print news production: receiving a topic, investigating, gathering information from sources, fact-checking, and publishing.
3. To develop the VIRAL game with a singleplayer mode for individual practice and a 1v1 competitive multiplayer mode, Front Page Duel, in which both players receive the same tip and perform parallel investigation, sourcing, fact-checking, and publishing scored comparatively.
4. To evaluate the effectiveness of VIRAL in improving students' understanding of the news-making process, their decision-making confidence, and their engagement with journalism ethics.
5. To determine the acceptability of VIRAL in terms of content accuracy, usability, and pedagogical value as perceived by students and instructors.

## Research Questions

1. What print news-production competencies of AB Communication students in Cavite can be addressed through simulation, as reflected in curriculum documents, instructor perspectives, and existing competency frameworks?
2. How should the investigation, sourcing, fact-checking, and publication loop be designed to operate in both the singleplayer mode and the 1v1 Front Page Duel mode while preserving the verification lesson that accuracy precedes speed?
3. To what extent does participation in VIRAL improve students' understanding of the news-making process, decision-making confidence, and engagement with journalism ethics between the pre-test and post-test?
4. How do students and instructors perceive the usability, realism, content accuracy, and educational value of VIRAL after playing and reviewing the game?
5. What design considerations emerge for future newsroom simulations intended for Philippine AB Communication programs, particularly regarding verification mechanics, competitive multiplayer, debriefing, and textual versus 3D presentation?

## Scope and Delimitation

The study covers AB Communication students enrolled in higher education institutions in Cavite. The subject of instruction is limited to the print and newspaper production workflow: receiving a topic or tip, investigating, gathering information from sources, fact-checking, and publishing a front page. Broadcast reporting, multimedia story production, social media distribution, and advertising or public relations workflows are outside the scope of the game.

VIRAL is a browser-based game for desktop and laptop PCs, developed in TypeScript with Three.js (WebGL) and installable as a progressive web app for offline singleplayer use, featuring a top-down, low-poly, flat-shaded 3D newsroom and a choice-based branching structure. The gameplay is driven by deterministic rules and JSON-authored scenarios. Multiplayer is limited to host–client 1v1 matches, joined through a room code and relayed by a small match server, that synchronize investigation and publishing events and state rather than frame-by-frame character movement. Accounts, matchmaking services, leaderboards or rankings between players, and server-side storage of player data are not included. The only saved data is a singleplayer career record (the reporter's name, rank, number of stories filed, and badges), kept in the browser's local storage on the player's own device. The career record is never sent to a server, 1v1 matches do not contribute to it, and it can be reset from the Settings screen. Mobile phones and tablets are not supported targets in this study.

Evaluation is conducted through pre-test and post-test knowledge checks, validated usability and acceptability questionnaires, focus group discussions and interviews, and optional game analytics that record decision paths and time spent on investigation and fact-checking. The pre-test and post-test sample targets 30 to 40 AB Communication students, while the multiplayer component is tested with 3 to 5 student pairs. Expert validators include journalism and communication instructors and game-development experts.

The findings are bounded by the participating institutions, the purposive sample, and the duration of the intervention. VIRAL is intended as a supplementary tool and is not positioned as a replacement for formal instruction. Generalization beyond Cavite requires further validation with larger and more diverse samples.

## Significance of the Study

**For AB Communication students.** VIRAL offers a low-risk setting in which students can experience the consequences of sourcing and verification decisions, practice sequencing news production tasks under a deadline, and reflect on ethical choices before entering a professional newsroom.

**For journalism and communication instructors.** The study provides a validated supplementary instructional resource, a scenario-authoring format, and evidence on whether and how a newsroom simulation contributes to learning outcomes. The design guidelines produced by the study can inform decisions about integrating simulation into existing courses.

**For curriculum designers and higher education institutions.** The competency map and validation evidence can support curriculum review and the design of practice-oriented journalism courses, while the low-end hardware requirements and low-cost tooling make the approach accessible to resource-constrained programs.

**For future researchers.** The study contributes a documented rule engine, scenario schema, instruments, and an evaluation design that can be extended to broadcast and multimedia modalities, mobile platforms, and larger samples.

**For the journalism profession and the public.** By rewarding verification over speed and making retraction consequences visible, VIRAL reinforces the professional norm that accurate reporting serves the public interest and that publishing unverified claims carries real costs.
