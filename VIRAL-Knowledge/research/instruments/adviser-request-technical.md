# VIRAL Research Project

**Date:** [DATE]
**Researchers:** [RESEARCHER NAMES]

---

**[ADVISER'S FULL NAME AND TITLE]**
[DESIGNATION]
[DEPARTMENT OR COMPANY NAME]
[INSTITUTION OR COMPANY NAME]
[ADDRESS]

---

**Subject:** Request to Serve as Technical Adviser

---

Dear [PROF. / ENGR. / MR. / MS. ADVISER'S SURNAME / SIR / MA'AM],

Greetings.

We are [RESEARCHER NAMES], [YEAR LEVEL AND PROGRAM] students of [RESEARCHER'S INSTITUTION], currently conducting our thesis entitled **"VIRAL: Development of a Newsroom Simulation 3D Game for AB Comm Students in Cavite."** Because the study's main output is a working game, we respectfully request that you serve as our **Technical Adviser**.

## About the Study

VIRAL is a choice-based 3D newsroom simulation game that teaches AB Communication students the print news production process. The student plays a reporter: they receive a tip, interview sources, request documents, fact-check claims, and publish a front page before a deadline. The game decides from the gathered evidence whether each claim is verified, penalizes publishing false or unverified claims with a retraction, and explains the result in a debrief. It has a singleplayer mode and a 1v1 competitive mode, the Front Page Duel, in which two students investigate the same tip and their front pages are compared.

**General objective:** To design, develop, and evaluate VIRAL, a choice-based 3D newsroom simulation game with singleplayer and 1v1 competitive multiplayer modes that teaches AB Communication students in Cavite the print news production process.

**Development objectives:**

| | Objective |
|---|---|
| 1 | To design a 3D newsroom environment with a choice-based core loop that mirrors the stages of print news production. |
| 2 | To develop the game with a singleplayer mode for individual practice and a 1v1 competitive mode, the Front Page Duel. |
| 3 | To ensure the game runs on low-end school laboratory PCs, from a web browser, with no installation. |

## The Game as Built

| Item                | Details                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Platform            | Browser game, installable as a progressive web app that works offline in singleplayer                              |
| Languages and tools | TypeScript, Vite, Three.js (WebGL) for the low-poly 3D newsroom, HTML and CSS for the interface                    |
| Rules engine        | A pure TypeScript package for verification and scoring, covered by automated unit tests (Vitest)                   |
| Content             | Nine JSON scenarios, authored with a web-based scenario editor that uses the same rules engine                     |
| Multiplayer         | A small Node.js WebSocket match server with room codes, which holds the ground truth and the scoring               |
| Source and build    | Kept on GitHub, with automated checks and deployment; the current build is at https://eoghann-dev.github.io/viral/ |

## What We Request of You as Technical Adviser

|     | Area of Guidance                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------- |
| (a) | Reviewing the game's architecture, rules engine, and code quality                                     |
| (b) | Advising on testing, performance on low-end PCs, and the reliability of the multiplayer server        |
| (c) | Reviewing the technical parts of the manuscript, especially Chapter 4 (Game Design and Development)   |
| (d) | Advising on the game-development expert validation: the criteria, and suitable independent validators |
| (e) | Advising on how the game is prepared for the study sessions in school laboratories                    |

We will send the game link and the relevant chapter sections ahead of each consultation, and keep a record of your comments and the changes we make.

## Proposed Consultation Schedule

| Item                | Details                 |
| ------------------- | ----------------------- |
| Frequency           | [E.G., EVERY TWO WEEKS] |
| Mode                | [FACE-TO-FACE / ONLINE] |
| Target defense date | [TARGET DATE]           |

Thank you very much for considering our request. Your technical guidance would greatly help us deliver a reliable and well-built game for the study.

Respectfully yours,

**[RESEARCHER NAME]**
[ROLE IN THE TEAM]

**[RESEARCHER NAME]**
[ROLE IN THE TEAM]

[RESEARCHER'S INSTITUTION]
[CONTACT NUMBER] | [EMAIL ADDRESS]

---

## Acceptance

I, the undersigned, accept the request to serve as **Technical Adviser** of the study **"VIRAL: Development of a Newsroom Simulation 3D Game for AB Comm Students in Cavite."**

**Name of Technical Adviser:** ______________________________

**Designation:** ______________________________

**Signature:** ______________________________

**Date:** ______________________________

---

**Noted by:**

______________________________
[NAME], [RESEARCH ADVISER]

______________________________
[NAME], [RESEARCH COORDINATOR / PROGRAM CHAIR]
