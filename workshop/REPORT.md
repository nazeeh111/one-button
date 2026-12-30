# What a switch can say when the prediction is wrong

[Open the experiment](https://nazeeh111.github.io/one-button/workshop.html?rows) · [Take over a film](https://nazeeh111.github.io/one-button/ink.html) · [Data and solvers](benchmark/) · [How to reproduce](SDK.md#reproduce) · [Related work](FRONTIER.md)

**Technical report · December 2026 · Synthetic tasks and software tests.** One implementation effort, including the independent checking code. No recruitment, physical switches, participant data, clinical assessment, or independent replication. A controller finishing a task under simulated input cannot establish what a particular person can do. This is a study of a finite channel and a particular interface.

## Summary

Suppose you control a picture by saying when each light should appear. The first reply can also teach a rule. When a future project needs a case you never encountered, the program can stop there. Can the same physical movement both correct a prediction and supply the next answer?

- **Transfer.** Across 480 pairs with stable intentions, an exact second project needed 30.60 new binary answers on average from scratch and 10.37 with the first project's evidence. The director supplies the missing information. The fitted predictor alone, given that same evidence, recovered 343 of 480. Reuse without checking failed 94 of 96 deliberate changes of mind.
- **Communication.** A menu can keep the most likely first answer in place and split its opposite into two complete, longer replies. Under the standard visual scan this gives a timing guarantee for every possible answer sequence. The optional group compiler spends earlier savings on richer choices while keeping the cumulative bound.
- **Costs.** On 384 fresh projects the default grouped controller used 27.78 switch activations including entry and approval, versus 32.21 one at a time. Modeled scan time averaged 57.35 versus 62.22 seconds. A single deliberately wrong choice followed by immediate correction raised the grouped mean to 66.11 seconds. Reading can reverse the gain. Earlier, more aggressive grouping needed far fewer answers but offered many more alternatives.
- **Creative freedom.** One press can choose among several explicit continuations. Nothing requires a hidden truth table to match a built-in family. For an arbitrary drawing a simple construction produces its exact minimum number of exceptions for a fixed rule language. Every one of the 384 unrelated drawings replayed exactly. The cost to draw them is separate.

## 1. A finite test of authorship

The working object is a row of lamps at each beat. A 1 means lit. Every noninitial position sees six facts. These are the three lights above it, itself two rows earlier, whether it is an edge and whether the destination row is odd. There are 64 possible situations. A table assigns each an on, off or open response. A scene can change tables on any beat. Its first row, wrapping and individually pinned lights are outside the table. Pins override responses. A different decision can change all future situations.

A private intention is a complete hidden function and the desired rendered cells under given starting conditions. The machine sees those starting conditions and earlier replies. The scorer holds the goal. On a fresh encounter the director answers with the hidden bit. An unsolicited alternate ending is an error even if visually appealing. We score exact equality and also count wrong cells. A grid alone usually does not identify every value of its generating rule.

[The original plan](STUDY.md) preceded scoring. The [generator and scorer](benchmark/run.js) and [planner](benchmark/planner.js) run in separate Node processes in the first study. The planner's protocol has no target, family, seed for the random generator, task number, goal or future answers. It does receive the scene's visible initial row, dimensions, wrap, pins and inherited confirmed slots. This tests the data path. It is not process isolation against malicious software. Later in-process replays separate the creator policy from the offer function. The [independent Python implementation](benchmark/check.py) reconstructs goals, replies, costs and outputs.

We drew 96 pairs in each of six families. A new project is wider, longer, starts differently and reverses wrap. Stable pairs use a random three-neighbor function, a random function of three selected features, the complement of the prior, independent random bits, or a neighborhood function with randomly placed pins. The final family reverses every response with an active center on its second project. The stage is given to all methods. Pins are explicit side information. Editing or discovering them costs extra.

### Why this channel can be exact

Fix the scene, including schedule, starting row, pins, boundary rule and all inherited known responses. Consider the K unknown table locations, identified by both technique and situation. For a completed grid, collect the q distinct unknown locations it actually used. Any variable first encountered in row t is determined by earlier rows and the public scene. Changing its answer changes at least one visible unpinned bit at that row. Conversely, agreeing on all q responses suffices to reproduce the grid by induction over the rows. The other locations can be arbitrary. The grid has exactly **2 raised to K − q** completions.

For independent fair bits each grid therefore has probability 2 to the power −q. The ordinary question path has length q and terminates exactly at a complete work. No such path can be a proper prefix of another. Its mean length equals the entropy of the output in bits, so there is no shorter mean lossless binary dialogue under these assumptions. This argument concerns binary replies and the final grid. A structured prior can give a shorter code. A switch press in a timed menu has multiple possible arrival windows and is not a binary reply. [Shannon's source coding framework](https://people.csail.mit.edu/dmoshkov/courses/codes/shannon1948.pdf)

For 144 tiny scenes the checker enumerated all possible outputs, rejected inconsistent histories and counted all 546,662,028 assignments of potentially reached variables across the scenes. It found 2,622 distinct outputs summed over scenes and verified every path multiplicity. This uses exact inverse counting plus direct enumeration of the smaller cases. The optional `--full` check enumerates each input explicitly. Tiny exhaustive cases use one table. The multi-table argument is structural and multi-table use is also covered by tests.

### A drawing that disagrees with itself

For a fully specified target, the previous rows fix each cell's context even before we know the rule. Group unpinned positions by context. If a group asks for a on-values and b off-values, any deterministic answer requires at least min(a,b) exceptions. Choose its majority and pin the minority. Induction reproduces the supplied grid, attaining all the lower bounds simultaneously. Ties choose off. Existing pins must agree with the target. This proof fixes the geometry, context definition and one common table. Another representation can have different costs.

[384 arbitrary grids](benchmark/literal.csv) needed **18,210 pins among 62,615 later cells**. The [second checker](benchmark/reject.py) counts minority conflicts with tuple-valued contexts and renders the result independently. This is an exact minimum for this task. It conveys nothing about the number of actions needed to draw an image, compression in bytes or artistic value.

## 2. A small learned assistant

[Training](train.js) uses 32 original, fully specified synthetic laws. Each expert treats a subset of features as relevant. Equal inputs in that subset must have equal outputs. We include all subsets of up to three features and one unrestricted expert, 43 in total. An expert's likelihood is zero on a conflict and otherwise one half to the number of distinct observed input groups. Each group contains one unknown fair bit. For 24 iterations assign posterior responsibility, add 0.5 to each component count and normalize. [Weights](model.json) and [examples](examples.json) ship in the repository. Reconstructing 320 out of 320 held positions within training examples checks internal consistency only.

At use time the [learner](learner.js) conditions these weights on the current table. A saved technique with a known answer votes according to how often it agrees and disagrees with the active example. The personal mixture is capped at 80%. Ties favor preserving the center. Library voting is off in the benchmark. No automatic timing or browsing record is stored. Forecasts extend a separate hypothetical copy until the grid is complete. An accepted forecast has a different provenance from direct input. Directions, examples, predictions, combinations and derivations are distinguishable in the table. Derivation is a coarse source label, not a full ancestry graph.

### First study

The following are means across the same 480 stable pairs. The literal method answers every editable non-seed cell. The row/column comparator starts from whichever of all-dark and all-light requires fewer toggles and pays just two presses per toggle. The perfect corrector pays one per wrong forecast cell, with the location known and a one-press replacement. The full-table method always pays 64 answers. The two open teacher columns differ only in menu order.

| Project | Literal cells | Toggle presses | Forecast exact | Perfect corrections | Exact teacher answers | Fixed seconds | Ranked seconds |
|---|---:|---:|---:|---:|---:|---:|---:|
| First | 133.00 | 102.68 | 3/480 | 67.28 | 28.33 | 60.30 | 44.38 |
| Second, fresh | 178.94 | 137.40 | 2/480 | 91.83 | 30.60 | 65.12 | 47.58 |
| Second, inherited | 178.94 | 137.40 | 343/480 | 13.80 | 10.37 | 22.41 | 14.23 |

The exact teacher achieved 480/480 in each row with accurate replies. Excluding pins hides a mean of 3.93 decisions on the first project and 5.34 on the second across these families. In the pinned family alone the second-project mean was 26.71. The question count can lose to correction. With prior evidence the perfect corrector used fewer actions on 358/480 projects and more on 120/480. The other two were ties. Among independent random second projects without evidence, ranking improved time on 45/96 and hurt on 44/96. At the 95th ordered percentile, those projects required 51 answers. [Raw decisions](benchmark/cases.csv)

### What the first comparison missed

The original plan discussed distribution knowledge. The first perfect corrector was given exact locations of errors in the frozen learned rollout. Its predictor did **not** know the generating family. We [specified an additional, stronger comparison](ORACLE-PLAN.md) after the original results, using the same data. Give the comparator the generating family. For changes give it the exact operation. The correct family is powerful extra information.

Enumerate every compatible generator, preserving multiplicities. The three-feature prior has 20 subsets times 256 functions. The neighborhood prior has 256 functions. The contrary family has just one. For reuse condition on the earlier evidence. The most probable complete grid maximizes exact-match probability. Per-cell posterior majority minimizes expected wrong cells even if the composite is impossible to animate under the family. The restricted teacher asks on the first encountered disagreement between surviving hypotheses. That is a feasible policy with privileged information. We have no claim of global optimality for its question order.

| Second project, fresh | Open answers | Restricted answers | Modal successes out of 96 | Mean optimal exact probability | Mean errors of per-cell vote |
|---|---:|---:|---:|---:|---:|
| Three neighbors | 29.93 | 7.40 | 2 | 2.72% | 78.52 |
| Three arbitrary features | 25.55 | 13.10 | 1 | 3.40% | 87.37 |
| Contrary to the prior | 19.16 | 0 | 96 | 100% | 0 |
| Independent bits | 39.94 | 39.94 | — | ≤0.145% | — |
| With pins | 38.44 | 7.88 | 2 | 1.26% | 66.68 |
| Changed | 29.13 | 7.58 | 0 | 1.85% | 79.58 |

For the independent case, search all answer paths until a completed leaf or depth ten. If the shortest completed or truncated path has length d, every grid has probability at most 2 to the power −d. The entry is a mean of these upper bounds. With transferred evidence the same bound is 5.43%. The deliberately contrary stratum ceases to be surprising once its common rule is disclosed. Transferred neighborhood cases needed only 0.49 answers on average with family knowledge. With the change operator supplied, the restricted teacher averaged 0.69 answers and the modal forecast got 72/96 correct. [Oracles](benchmark/oracles.csv) · [Second solver using bit sets for all candidate rules](benchmark/oracles.py)

This changes the product. In [Choose what matters](https://nazeeh111.github.io/one-button/workshop.html?facts) the director can declare exactly which facts may affect an output. Each pair of opposite observations requires at least one selected feature where they differ. Hitting all such differences is necessary and sufficient to fit the observations. The [solver](features.js) lists every smallest compatible subset and shows a counterexample to a conflicting one. The director can also keep all six.

Evidence alone is insufficient. Among 96 neighborhood cases, the first smallest fit was compatible with 85 second works. For arbitrary three-feature cases it was 81/96. Trying all equally small fits only raised the latter to 86/96. On changed intentions none of the earlier fits could reproduce both works as one fixed table. A declared correct feature set plus exact completion reproduced the first hidden rule for all 576 cases. The assumption of a correct declaration does substantial work in this comparison. [Feature evidence](benchmark/facts.csv)

## 3. Changing one's mind

Blindly carrying a table into 96 scenes with a changed intention preserved only two exact works. We defined a [second experiment](REVISION-PLAN.md) with every distinct predicate on at most two of the six features. A query shows a situation and asks whether the previous answer should reverse. It is a relationship, not an on/off response. Split the remaining predicates as evenly as possible until one fits. Never equate an inferred rule with approval.

The 164 leaves have 92 paths of length seven and 72 of length eight, total 1,220 questions across the tree. Worst case eight and uniform mean 1,220/164 attain the unrestricted binary prefix bounds. For equal leaf probabilities the shallowest full binary tree has depths differing by at most one. Otherwise replacing a deepest sibling pair by their parent and splitting a shallow leaf shortens total depth. A balanced depth-seven/eight tree with 164 leaves has exactly these counts. This tree achieves the bound using concrete feature queries. An expert already knowing the menu position of the intended condition could select it faster. In the in-family cases that direct comparator averaged 13.63 seconds versus 15.59 seconds for probes alone.

| Second intention | Pairs | Compact rule exact | Compact questions including further answers | Fresh answers | Reject interpretation, keep grounded replies |
|---|---:|---:|---:|---:|---:|
| Original motivating change | 96 | 96 | 22.98 | 29.13 | 34.67 |
| New change within the family | 384 | 384 | 21.56 | 39.57 | 43.57 |
| New change outside the family | 384 | **0** | 21.03 | 38.81 | 42.88 |

Every outside case fitted the limited answers and still failed its final work. Detecting the failure after completion and restarting cost 59.84 questions on average. [Use replies only](REJECTION-PLAN.md) keeps an answer exactly where a known old bit grounds the stated relationship. An unknown previous response cannot supply a new value. Rejecting the fit and completing the remaining questions recovered 864/864 cases. Starting fresh cost less than that path on 378/384 outside cases. The UI gives it its own route.

**Check every choice** avoids preliminary probes entirely. A predictor ranks each freshly encountered answer by surviving change patterns. A contradiction can eliminate them all. The question itself remains available. This required exactly the fresh number of replies on every task and reached 864/864 with truthful answers. Against always offering a known old response first, within-family modeled time improved in 357 and worsened in 9 of 384 cases. Outside the family the corresponding numbers were 170 and 176. Only elapsed scan time of the answers is counted. Noticing a mistake is unmeasured. [Revisions](benchmark/revisions.csv) · [Rejection](benchmark/rejection.csv) · [Rechecking](benchmark/encounters.csv)

## 4. A correction can carry a second answer

First scan slot midpoint is 1,125 ms. The next two are 3,050 and 4,650 ms. Here **0** means agreeing with the current prediction and **1** means choosing the other response. Re-evaluate the prediction after every hypothetical answer. These relative codes are for the explanation. The app displays actual positions and their values.

| Single selectable reply | Separate entries | One selection |
|---|---:|---:|
| 0 | 1,125 ms | 1,125 ms |
| 10 | 4,175 ms | 3,050 ms |
| 11 | 6,100 ms | 4,650 ms |

The code covers every continuation exactly once, even a deliberate contradiction. A different prefix set, such as 00, 1, 010, 011, can compress common agreements too. The first of these four replies communicates two decisions in one activation. Multiple visible times carry information. No physical capacity limit has been bypassed.

### A menu compiler with a pathwise limit

[Plans](PHRASE-PLAN.md) · [Implementation](phrases.js) · [Grid binding](groups.js) · [Exhaustive comparison](benchmark/dialogues.py)

Enumerate complete binary prefix trees over one to four available answers on the same beat, at most five leaves. A decision within that row cannot change the context of a sibling. The conditional model still changes after each answer. Use branch probability 0.01 + 0.98 times its estimated probability of one, with the complement for zero. The floor ensures that surprising branches keep nonzero weight. No branch can be removed for being unlikely.

For a leaf let B be its separate binary time under the exact same predictor, and T the proposed slot time. Start with zero credit C. Require T ≤ B + C for every leaf. After selection set C to C + B − T. By induction C is nonnegative at every selected prefix. The guarantee compares the sum of ideal scan times for the same decisions on the same unchanged regular clock. No distributional assumption is needed for this inequality.

For a fixed tree assign slots from latest to earliest. Among leaves whose deadline permits that position, choose the one of lowest probability. Any feasible assignment placing another leaf here can exchange the two. The displaced leaf moves earlier and the less probable leaf moves later, preserving feasibility and weakly decreasing expectation. Induct to finish or prove infeasibility. The tree's expected number of answers is independent of ordering. Compare trees by expected cost divided by expected answers, choosing the local minimum. This is a one-menu optimization. No optimality is asserted across future dialogue states. The Python checker compared 240 optima against 162,480 ordered alternatives.

The attention objective adds 900 ms per activation and 400 ms per extra alternative over two when selecting a tree. An objective is different from a hard guarantee. Here is the [first holdout](benchmark/holdout.csv), 64 cases per family, including independent noise, parity involving at least four features, random exceptions, and mechanically opposing or following every first suggestion. The latter two targets were frozen by a preparatory binary run. They intentionally depend on this model.

| 384 fresh tasks, answer phase only | Presses | Scan seconds | Mean extra alternatives | Slower on scan alone | Slower adding 500 ms per extra option |
|---|---:|---:|---:|---:|---:|
| Single responses | 28.21 | 58.55 | 0 | 0 | 0 |
| Plain row-major pairs | 16.04 | 54.56 | 24.35 | 127 | 243 |
| Pairs by probability | 16.04 | 48.61 | 24.35 | 22 | 208 |
| Split the contrary reply | 21.05 | 48.96 | 15.93 | 0 | 166 |
| Independent budget per offer | 17.33 | 44.04 | 29.16 | 0 | 241 |
| Spend earlier savings | 16.33 | 42.56 | 30.20 | 0 | 184 |
| Include attention in the objective | 16.91 | 43.33 | 25.10 | 0 | 121 |

The last policy broke even on mean modeled cost at 606 ms per extra alternative. At one second it lost on 348 cases. With 500 ms, it lost on 56/64 parity cases and 49/64 independent-bit cases. With no surcharge and an adversary always opposing the next prediction, it cut answer presses from 24.98 to 16.42. In the earlier 480 cold second scenes it averaged 15.31 presses against 30.60 and 31.69 seconds against 47.58. A perfect oracle that knows the requested row in advance and needs just one approval per beat would use only 7.73 seconds on the fresh 384. This oracle has access to the answer.

[All 14,784 paths](benchmark/dialogues.csv) include the failed blind transfers. Each trace triple records the number of choices, zero-based selected slot and number of answers chosen. [Summary](benchmark/summary.csv) includes success counts, alternative charges at 250, 500 and 1,000 ms, visible opportunities through selection, and an alternative one-second cost per press. The code uses one draw of each supplied random stream. Repeated generator strata are not independent participant samples. No population inference is intended.

### The shipped control

A [follow-up](COST-PLAN.md) addressed the 121 losses. Also require that scan time plus d per additional offered alternative exceed the same binary scan time by at most one ordinary step over the **whole** answer session. Start a second balance R at one step. For a menu with m leaves, impose the deadline B + min(C, R − d × (m − 2)). After choosing, add B − T − d × (m − 2) to R. Both balances stay nonnegative. This bound also holds for any lower nonnegative charge. A binary choice always remains feasible. Changing pace discards carried savings. Undo restores the previous logical state. The time to make and undo the mistake is additional.

[Production controller traces](benchmark/controller.csv) start with the given scene, a wake-up press, entry to the lesson, answers and final review. The default is one at a time unless **Choose by row** is selected. The default grouping surcharge is 500 ms. Altering it requires visiting the setting, which costs two extra selections. All 1,920 runs matched every target cell. These are replays of the 384 cases, not a second fresh test. All simulated presses arrive halfway through a displayed slot.

| Mode | All presses | All scan seconds | Answer scan seconds | Answer seconds including charge | Charged answers slower |
|---|---:|---:|---:|---:|---:|
| One at a time | 32.21 | 62.22 | 58.55 | 58.55 | 0 |
| 250 ms | 25.80 | 66.93 | 46.92 | 51.54 | 115 |
| 500 ms | 27.78 | 57.35 | 51.75 | 56.83 | 269 |
| 1,000 ms | 32.42 | 73.76 | 55.35 | 58.94 | 346 |
| 500 ms with correction | 29.78 | 66.11 | 51.75 | 56.83 | 269 |

The maximum paid loss for the answer sequence was 1,600 ms. The default guard reduced the size of bad losses, and **increased their frequency**. Once a safe allowance is used up the method can revert to single choices. The 500 ms arm including both navigation and the inspection charge costs about 62.43 seconds on average, slightly longer than single choices. The last row counts the wrong attempt and undo in the first two columns. They added 5.775 to 12.5 seconds, mean 8.756. It assumes immediate detection of one wrong answer. Long missed cycles, interruptions, slow devices, misunderstanding, voice output and visual fatigue can all cost more.

## 5. Beyond the picture

The [same engine reviews pairs of texts](../protocol/wording.js). Positions are independent. A Beta(2,1) prior over acceptance updates only in this draft. The user can choose either wording or supply new words. A host can recheck the offered combinations against the exact original request. The result remains a draft. [Try it](https://nazeeh111.github.io/one-button/workshop.html?wording).

[1,536 synthetic tasks](benchmark/wording.csv) used 64 trials per family per length of 8, 16, 32 and 64 differences. Single choice mean was 30 presses across lengths. Every tested result matched the target text. These are answer costs without opening the editor, final approval or time to read the words.

| Intent | Group presses | Single seconds | Group seconds | With reading charge | Privileged correction presses |
|---|---:|---:|---:|---:|---:|
| Accept all | 9.50 | 33.75 | 10.69 | 21.44 | 1 |
| Decline all | 10.50 | 37.60 | 15.66 | 26.41 | 1 |
| Random | 26.77 | 62.71 | 59.74 | 63.55 | 14.12 |
| Alternating | 28.93 | 62.63 | 62.28 | 64.04 | 16 |
| Runs | 23.24 | 55.58 | 49.57 | 55.66 | 10.90 |
| 85% acceptance | 22.50 | 42.33 | 36.63 | 42.02 | 5.43 |

A whole-draft choice wins outright when appropriate and is present in the interface. The last column gives perfect knowledge of the better starting side, one direct press for each minority choice and a final approval. Alternation exposed a weakness of the popularity model. Adding the reading charge made all 256 alternating cases slower than single choices. Independent replay of [timing and decision counts](benchmark/costs.py) is included. Separate tests exercise mixed scripts, custom text, undo and changed source rejection. Correct word assembly is no guarantee that a message says what someone intended.

## 6. The demonstration as a reproducible object

The [synthetic director](../scripts/ink-score.js) starts in the empty Workshop, draws a question mark, teaches a rule, extends it in two other scenes and reuses it in a poster project. The [444 edge timestamps](../demo/ink-tide.score.json) alone reconstruct the film, print and both simulated export requests using this build and its ideal display clock. The [replay](reprise.js) uses temporary storage and does not replay browser downloads. Instruction labels and target information are unnecessary for playback reconstruction.

The question mark yields 23 learned responses and six pins. The director supplies 26 more answers in 25 groups across both works. In 13 groups a different reply was selected from the first offered one. The film has 45 known situations. The print starts with the exact same 45, no transferred pins, and adds four. At press 258 the director chooses darkness at the center while the first option proposes light. You can take over and choose light. The input sequence is curated for the story. Its 2,255.7 seconds of modeled authoring time are compressed to a 52-second presentation. The completed film itself lasts 19.575 seconds. The presentation includes separately composed intertitles. None of these is a recorded human action.

## Limits and next tests

A bit-table task admits exact scoring. It excludes many things that make directing difficult, including evaluating style, inventing the target itself, holding a scene in memory and deciding which imperfection matters. The highest leverage comes from reusing commitments and expressing structure. A wrong structural assumption can dominate every gain. The results justify keeping an open path, grounding corrections and developing better tests. They establish no human superiority over a commercial access system, AAC tool, human assistant, language model or BCI. [Related work and boundaries](FRONTIER.md) · [Verification record](../VALIDATION.md)
