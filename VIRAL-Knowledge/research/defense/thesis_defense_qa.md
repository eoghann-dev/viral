# Thesis Defense: Possible Questions and Answers

Practice answers for the panel, grouped by topic. Each answer is written to be said aloud in about a minute. "If pressed" adds a second layer for a follow-up question. Answers describe the game as built (see `docs/specs/decisions.md` for the exact rules), not plans.

## Before the defense: gaps to close

A panelist who has read the manuscript closely could catch these. Fix them, or be ready to answer them.

1. **The scope says no ranks or persistence, but the game has both.** Chapter 1, Scope and Delimitation, says "Accounts, matchmaking services, rankings, and persistence are not included." Chapter 4, Design Goals and Scope, says the duel adds no "accounts, ranks". Since T-039 the singleplayer game has a press pass with ranks and badges, saved on the device. Reword the scope to say what is still excluded: accounts, matchmaking, leaderboards or rankings between players, and saving anything on a server. Then add that a local, singleplayer-only career is included (see question 13).
2. **The manuscript does not describe several features that are in the game.** The chapters do not mention the rumour feed (the phone), reader reactions, the editor's grade, the press pass and badges, sound, or the Taglish scenarios. Add them to Chapter 4 (User Interface Design, or a new Game Feel section) before the panel asks about something the paper never mentions.
3. **Every research note is still a placeholder.** Each file in `research/articles/` reserves a slot (`[CITATION NEEDED: …]`) and attributes no findings. Until real sources are retrieved and checked, do not say "research shows…". Say "the design assumes…" and name the kind of source still needed. The answers below do this.
4. **Mobile phones.** The scope says phones and tablets are not supported targets, but the game does work on a phone-sized screen. Keep the scope as written and use the answer to question 29.

---

## A. Presentation and the 3D newsroom

### 1. Why is the game not fully 3D, like an open world?

Because the skill we teach is a sequence of decisions, not movement. A reporter's real work is choosing whom to interview, what to ask, what to check, and what to print, and all of it is carried by text: dialogue, documents, claims, and the front page. An open world would add walking, navigation, and visual detail that use up attention without teaching verification. It would also rule out the low-end school-lab PCs we target (Chapter 1). So the 3D newsroom sets the scene and works as a menu you can see: you click a person to interview them, the corkboard to cross-reference, and the records desk to request documents. The learning happens on the paper screens.

*If pressed:* An open world also needs far more art, testing, and hardware than a small, zero-budget student team can deliver. The project brief rules out physics-driven gameplay, and the Unity desktop plan was dropped for the browser (Chapter 4; `decisions.md`, Platform).

### 2. Then why have 3D at all? Why not a purely 2D or text game?

Two reasons. First, the approved title and general objective commit us to a 3D newsroom simulation. Second, the room puts the player in the role of a reporter inside a newsroom, which is the situated-learning argument of Chapter 2. We kept the 3D deliberately light: low-poly, flat-shaded, a top-down fixed camera, and one amber accent ring on everything clickable. The light visuals keep it readable and fast on weak hardware. If WebGL fails, the newsroom falls back to a plain list of sources, so no student is locked out.

*Evidence to cite:* situated learning (`articles/simulation_game_based_learning/a01_situated_authentic.md`) and low-poly visual clarity (`articles/game_design_technical/a02_visual_clarity_lowpoly.md`), both still placeholders.

### 3. Why low-poly and a limited palette instead of realistic graphics?

For clarity, accessibility, and hardware. Fewer polygons and flat colours run on old PCs. A small palette, with one accent colour used only for things you can click, makes it obvious what is interactive. Realistic textures would compete with the text the student must read. We also never rely on colour alone. Every claim state has a colour, a written label ("Corroborated"), and a stamp, and every source's reliability has stars plus the word ("medium reliability"), for students with colour-vision deficiency.

### 4. Why are the menus, documents, and HUD styled as paper objects (a wall clock, a notepad, a folder, a spike)?

These are called diegetic interfaces: the controls are objects from the world itself. The clock on the wall is the deadline. The notepad's pages are your remaining questions. The manila folder opens the records desk, the corkboard opens the fact-check board, and the spike (where printed copy goes) is Publish. Things you hold stay sepia paper, while the world behind them is in colour, so the eye can always tell "information I am working with" from "the room". This keeps the student inside the newsroom role instead of in a software menu. Keyboard shortcuts (1, 2, 3) remain for speed.

---

## B. The phone, the trending feed, and reader reactions

### 5. What is the purpose of the phone and the "Trending now" feed?

It shows the pressure a real reporter works under: a rumour is spreading while you are still checking it. During the round, posts about the tip appear on the phone, and the share count climbs steeply as the deadline approaches. Each story's posts are written in that story's language and voice, such as a Purok page, a parents' group chat, or a confessions page. The lesson is the core one of the study: the rumour is fast, but the verified story wins. The feed makes the temptation to publish quickly visible and felt. It is drawn from the Philippine misinformation context (Chapter 1).

### 6. Does the feed affect the score? Could it mislead students?

No. The feed is flavour only. It never changes the score, trust, claims, or any action (`decisions.md`, Rumour feed). That is deliberate: if the feed were rewarded, students would learn to chase virality. Some posts are rumours and some hint at the truth, just as a real feed does, so the student learns that a post is a lead to check, never a source to cite. Nothing on the phone can be used as evidence. Claims only come from interviews and documents.

*If pressed:* A version where the feed affects scoring, for example a penalty for printing a claim after it went viral, was considered and left out. It would change the requirements and risk teaching speed over accuracy.

### 7. What are the reader reactions after publishing for?

They are the consequence stage of the loop. After the grade, a second phone shows how readers responded to your page. A claim printed correctly draws a reader who believed it. A retracted claim draws the paper's own correction and an angry reader who had already shared it. A claim you left out draws "why is nobody reporting this?" It turns an abstract score into a human effect: misinformation reaches real people and corrections come too late for some of them. The lines are written per claim and per outcome, in the scenario's language, with the Filipino stories in Taglish.

### 8. Why do the reactions never praise the student for checking?

Because the readers don't know how you checked; only your editor does. Judging the method is the editor's grade and the score breakdown. The readers react to what was printed, which is realistic, and it keeps two kinds of feedback apart: process (the editor) and public consequence (the readers).

---

## C. Ranks, badges, and the press pass

### 9. What is the purpose of the ranks (Intern, Staff reporter, Senior reporter, Editor)?

To give a reason to play more than one story, and to make every promotion depend on quality, not just volume. Rank rises with stories filed and with grades. Staff reporter needs 3 stories, 2 of them graded B or better. Senior reporter needs 8 stories, 5 graded B or better and 1 graded A. Editor needs 15 stories, 10 graded B or better and 3 graded A. A retracted story counts as filed but never as good. You cannot be promoted by filing many careless pages; you can only be promoted by filing accurate ones. The ranks mirror a real newsroom career ladder, which supports the role-play.

### 10. What do the badges reward, and why these seven?

Each badge names a habit of a careful reporter:

- **No retractions:** nothing on your page had to be corrected.
- **Three-source story:** a claim backed by three or more supporting sources or records.
- **Filed early, still accurate:** at least half the deadline left, and accurate enough to earn the speed bonus.
- **On the record:** every claim on the page is Documented.
- **Both sides:** a disputed claim published with both sides.
- **Didn't take the bait:** the story had a false rumour, and you kept it off the page as fact.
- **Front-page material:** an A from the editor.

There is no badge for speed alone, for the number of questions asked, or for virality. The one speed badge requires accuracy first, matching the thesis line "the journalist who verifies wins, not the one who publishes first."

### 11. Isn't this gamification? Won't students chase badges instead of learning?

That is a real risk, and the design addresses it by making every reward point at the learning goal. Badges and ranks are earned only by verification behaviour. The score itself puts accuracy first: a retraction costs −25 points, and the speed bonus is given only when accuracy is above a threshold. Badges also do not change the score or give any advantage in play, and there is no leaderboard comparing students. Whether students actually read them this way is something our focus groups can check (Chapter 3), and Chapter 5 should report it honestly.

*Evidence to cite:* gamification and reward misalignment (`articles/simulation_game_based_learning/a03_gamification_risk.md`, placeholder).

### 12. Why does the tutorial count only once?

So the career cannot be inflated by replaying the easiest story. The first tutorial page counts as a story, and later tutorial pages change nothing. The Results screen says so plainly.

### 13. Your scope says there are no rankings or persistence. Isn't the press pass against your own scope?

Be ready for this one, and fix the wording first (gap 1). The answer: what the scope rules out are accounts, matchmaking, and rankings between players. The press pass is none of these. It is local to one device, singleplayer only, needs no account, sends nothing to a server, and never compares one student with another. Duels do not count towards it. It is a personal record of practice, like a training log, and Settings can reset it after a confirmation.

### 14. Why a letter grade (A to D, or Retracted) on top of the points?

Points are precise, but a grade is what a student understands at a glance. It is also how an editor actually judges copy. The grade follows from the share of the best possible score for that page: A at 85% or more, B at 70%, C at 50%, D below that. Any retraction gives "Retracted" regardless of points, because in journalism one false claim can sink the whole page. The full breakdown stays available below it for the debrief.

---

## D. Verification rules and scoring

### 15. How does the game decide if a claim is verified? Can the student just say it is?

No. Verification is computed from evidence, never declared; this is the second design goal in Chapter 4. Each claim moves through states: Unheard, Unverified (one source), Corroborated (two independent sources, cross-referenced, at least one of medium or high reliability), Documented (a strong primary record), or Contested (evidence on both sides). The student gathers evidence; the rules engine decides the state. This is what we unit-test, with hundreds of automated tests, so the rules are consistent for every student.

### 16. Why two sources? And why can't two low-reliability sources corroborate a claim?

Two independent sources is the corroboration norm taught in journalism. We treat it as a minimum, not a guarantee. Independence matters: the same person told twice counts once. A corroboration needs at least one source of medium or high reliability, so two rumour-spreaders repeating each other do not make a fact. A strong document outranks people, because a primary record is stronger evidence than hearsay. These are simplifications of real practice, and we say so in the debrief and in Chapter 6.

*Evidence to cite:* `articles/fact_checking_misinformation/a02_two_source_rule.md` (placeholder).

### 17. What is a retraction, and why −25 points?

A retraction is what a real paper must print when it publishes something false: a correction. In the game it applies when a false claim is printed as fact, when a disputed claim is printed as if only one side were true and it is the wrong side, or when a claim rests on a single low-reliability source. The −25 penalty is large enough that one careless claim costs more than a single-source claim is worth (10 points), so publishing fast and wrong never pays. There is no stacking: one claim gets at most one retraction. The values are tunable and recorded in `decisions.md`.

### 18. Why the "both sides" option for disputed claims?

Because some claims cannot be settled by deadline, and the ethical move is to report the dispute honestly rather than pick a side. Publishing a contested claim with both sides is never retracted, but it earns fewer points than a settled claim. That teaches the trade-off: it is safe and honest, but it is not a scoop.

### 19. Why is there a deadline at all? Doesn't a timer push students to rush?

Deadlines are part of real print production, and the study is about deciding under pressure. The timer creates the trade-off; the scoring decides which way it resolves. Speed is worth at most 10 points and only when accuracy is high, while a retraction costs 25. In the last two minutes the clock turns red, the editor shouts, and the room light warms. This pressure is felt but not rewarded for its own sake. Requesting a document costs time (45 seconds in most stories), so checking has a visible price.

### 20. Why a limited number of interview questions?

To make sourcing a choice. With unlimited questions a student could ask everything and never have to judge which source matters. With a budget (for example, 7 questions in Ghost Project), they must decide whom to interview and which angle to pursue, as a reporter with limited time does. Dialogue choices never give points directly; they only unlock claims and change trust.

### 21. What are the ethics warnings?

Before publishing, the game warns when a claim rests on a single anonymous source, on a single low-reliability source, or on a risky question the student asked, such as pushing a source to name someone. Warnings never change the score. The student can go back or publish anyway. This mirrors an editor's "are you sure?" and keeps the ethical decision with the student.

### 22. Is the story text scored? What stops a student from writing nonsense?

The free-text story is not scored; the engine scores the headline choice, the claims selected, and the evidence behind them. We cannot fairly score prose automatically without an AI grader, which would be opaque, inconsistent, and outside our zero-cost, offline constraints. The story field is there for practice and for the instructor's debrief, where the writing can be discussed with a human.

---

## E. Content and scenarios

### 23. Are the stories real?

No. All scenarios, people, places, and the paper (*The Viral Gazette*) are fictional. They are modelled on kinds of misinformation common in the Philippines: a supernatural explanation for a fire, a "ghost project", a school shooting rumour with an inflated death toll, diverted relief goods, a recycled kidnapping hoax, "plastic rice", and a hazing death rumour. Fictional cases let students practise without defaming real people, and let us control the ground truth for scoring.

### 24. Some topics are sensitive (a shooting, hazing, a missing student). How did you handle them?

With the same care we expect from students. In Putok sa Paaralan the student whose gun went off is a minor: they are never named or shown, and no line blames them. The Grade 11 witness is a source but is not named either. The hazing and missing-student stories centre on the families' privacy, and readers in those stories ask others to stop sharing photos. The lesson in these stories is that a false rumour ("three dead", "he planned it", "she was kidnapped") causes real harm. Expert validators from journalism review the content (Chapter 3).

### 25. Why are most stories in Taglish but the tutorial and first story in English?

The tutorial and the water-advisory story teach the controls, so they are in English, the language of the interface. The seven other stories are in Taglish because that is how Filipino communities actually talk and post: sources, rumours, and reader reactions sound like a real barangay or campus. This supports the situated, authentic-task argument and fits the Cavite AB Communication context. Headlines and claims follow the story's language.

### 26. Who writes new scenarios? Can an instructor make their own?

Yes. The project includes a scenario editor, a web form where an instructor fills in sources, dialogue, documents, claims, rumour posts, and reader reactions. It checks every field with the same rules engine the game uses and previews how each claim's state would change as a student plays. It exports a JSON file the game loads. An instructor can write a local story without programming.

---

## F. Multiplayer

### 27. Why a 1v1 duel, and not teams or a class leaderboard?

A duel gives a direct, fair comparison: the same tip, the same sources, the same deadline. The head-to-head reveal shows two front pages side by side with the deciding difference explained. This makes for a strong debrief conversation ("why did your page win?"). A class leaderboard would reward rank over learning and discourage weaker students. Teams would need roles and coordination far beyond our scope. The duel's decider is verification, not speed.

*Evidence to cite:* `articles/multiplayer_educational_games/a01_competitive_learning.md` and `a03_peer_comparison_debrief.md` (placeholders).

### 28. Exclusive sources: isn't it unfair that the first player to ask gets the source?

It mirrors real competition for a source, and both players get the same chance. The server decides who asked first. The other player is told plainly that the source was taken and spends no question on it. Stories are written so that other sources and documents still bear on the claims, which makes losing an exclusive source a setback rather than the end of the story. Check this with your duel playtests before claiming it for every scenario. Players cannot sabotage each other.

---

## G. Platform and technology

### 29. Why a browser game and not Unity or a downloaded app?

School lab PCs often block installations, and internet connections are slow. A browser game runs from a link with a small download, and after the first visit it works offline as an installable web app. The game is text-heavy, turn-based, and physics-free, which HTML and CSS handle better than a game engine's UI. One language, TypeScript, serves the rules engine, the scenario editor, the game, and the match server, so the editor and the game can never disagree on the rules.

*If pressed about phones:* The layout adapts to a phone screen and was checked at phone size, but phones and tablets are not supported targets of this study, and no claims are made about learning on them.

### 30. Why does offline play matter?

Because many school labs have unreliable internet. After the first load, singleplayer, including the tutorial and every story, works with no connection. Only the 1v1 duel needs the internet, because it needs the match server.

### 31. Can a student cheat by reading the scenario file in the browser?

In singleplayer, a determined student could open the developer tools and read the answers, as with any browser game. We accept this because singleplayer is practice, and cheating only cheats yourself. In the duel, where fairness matters, the ground truth and scoring stay on the server; each player's browser only receives what that player has uncovered.

### 32. How do you know the rules are correct?

The rules engine is pure code with no graphics, so it can be tested on its own. It has close to 400 automated tests covering every claim state, every retraction rule, the scoring formulas, the badges and ranks, and each shipped scenario. The editor and the server have their own tests. Every change runs the tests before it is deployed.

---

## H. Learning, evaluation, and limitations

### 33. How will you know the game actually teaches anything?

Through a pre-test and post-test on news-production knowledge with 30 to 40 AB Communication students. This is supported by validated usability and acceptability questionnaires, focus group discussions, and expert validation by journalism instructors and game developers (Chapter 3). We are careful with the claim: a short intervention may show novelty and testing effects, and without a randomized control group we speak of improvement associated with the game, not proof that the game caused it.

### 34. Is the game too simple compared to real journalism?

Yes, deliberately, and we say so. Real verification is messier: reliability is not a fixed label, documents can be forged, and sources can be independent in name only. The game isolates the core decision (verify before you publish) so that a student can practise it repeatedly and see consequences immediately. It is a supplementary tool, not a replacement for instruction or a real newsroom (Chapter 1). The debrief with the instructor is where the simplifications are discussed.

### 35. What would you add with more time?

- Scoring the written story with instructor review, not automation.
- Optional instructor dashboards of class decision paths (analytics are optional in Chapter 3).
- A mode where the rumour's spread affects the story.
- More scenarios written by instructors.
- Testing on a larger and more varied sample beyond Cavite.

### 36. What is the single most important lesson the game teaches?

That accuracy comes before speed. Everything is built around it: verification computed from evidence, a retraction penalty larger than any speed reward, a rumour feed that races you but cannot help you, readers who feel the harm of a false story, and badges and ranks that only careful work earns. In the game, as in the newsroom, the journalist who verifies wins, not the one who publishes first.
