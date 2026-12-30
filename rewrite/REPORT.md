# When a good interface should leave a question unanswered

[Teach the credits](https://nazeeh111.github.io/one-button/rewrite.html?trial) · [Carry the lesson into a film](https://nazeeh111.github.io/one-button/workshop.html?credits) · [Protocol](PLAN.md) · [Code and reproduction](SDK.md#verify)

A person demonstrates a change on one line. There may be thousands of short programs consistent with it. We wanted to know how much additional effort is needed to apply the change to an unfamiliar document, and when to ask for that effort.

**Our most useful result was negative.** On 512 synthetic transfers, fully resolving remaining ambiguities with invented examples cost 1,226 answers. Waiting until different programs actually disagreed on the second document cost **90**. The optional examples made the second document question-free in all cases under a stable rule. The extra work up front usually had no payoff within this two-document horizon. This is why the app keeps unresolved meanings and makes **What if?** voluntary.

All responses were simulated. This is a comparison of deterministic decision procedures on generated inputs. The author of the implementation also wrote the two checkers. No claims of observed human time, fatigue, attention, comfort, hardware reliability, market superiority or scientific priority follow from these measurements.

## A specific choice

In *Mina Park / 007*, “Park” is at once field two from the left, field two from the right, the second word, the last word and the word before the slash. On *Theo Lane / 011* all five selectors still agree. On *The Red Door / 002*, two produce “Red” and three produce “Door”. Answering “Door” settles the text. It leaves three ways to compute it in a future document. The input *Bay* distinguishes a last word from both a second-to-last field and a word before an absent slash.

This builds on [Flash Fill's programming by example](https://www.microsoft.com/en-us/research/publication/automating-string-processing-spreadsheets-using-input-output-examples/), [interactive disambiguation](https://www.microsoft.com/en-us/research/publication/user-interaction-models-for-disambiguation-in-programming-by-example/) and [PROSE's treatment of groups of indistinguishable examples](https://www.microsoft.com/en-us/research/project/prose-framework/interactivity/). Generating distinguishing inputs is an established synthesis technique. Our contribution here is a small, auditable question language with exact scan costs, a finite set of separating examples, explicit missing fields, and a transfer test that charges for clarification. We did not run those commercial products or require their users to solve these tasks.

## What was measured

The [original plan](PLAN.md) was committed before scoring in [b11ce1a](https://github.com/nazeeh111/one-button/commit/b11ce1a). It fixes the data generation, costs, comparisons and failure behavior. The [second-meaning experiment](EXCEPTIONS.md) was specified after seeing missing results. The [invented example plan](PROBES.md) was also a follow-up, committed in [687bc98](https://github.com/nazeeh111/one-button/commit/687bc98). These are local, versioned protocols, with no external preregistration.

[The generator](generate.js) uses seed 563931. Each task gives the solver a demonstration, one to six chosen fields and styles, fixed punctuation, and two new sheets of four to twelve lines each. A scoring oracle holds one compatible selector per field. It answers a presented question with the value or absence under that selector. The solver receives no selector index, unseen answer or future document. The public [task records](tasks.jsonl) contain the hidden values so anyone can audit them. The oracle and solver run in one process with separate interfaces. This is a logical separation, without adversarial isolation.

There are 128 pairs in each of four families. Stable changes the contents while keeping the layout. Variable changes the number of names and numbers. Punctuation also changes order, anchors and missing fields. Repeated restricts the vocabulary and numbers so two positions can look the same by accident. All are synthetic and draw from related distributions. The second document can have more fields than the first.

Every method starts with the same observed example. A and B are evaluated independently from this starting point, then B is evaluated again using what A taught. We count only the questions needed to determine the value **or absence of every output position on each active row**. This is stricter than matching final strings. A missing field can conceal other disagreements. A system willing to ask less about a line it cannot rewrite has a different objective.

We count decisions, displayed position, modeled midpoint wait and the maximum remaining wait under each policy. The model gives 1,600 ms per alternative and 650 ms extra on the first. The first two positions cost 1,125 and 3,050 ms. An answer is always correct in this experiment. Entry, teaching the initial example, spelling, reading, correction, protection, permission, review, waiting for a program and a motor response are outside those numbers. The [actual switch path tests](../tests/rewrite-host.test.js) include these screens where applicable. A path test is evidence of reachability, not an estimate of ease.

## Main comparisons

Means per document over 512 pairs. B starts from the demonstration alone in the first two columns and retains the alternatives consistent with A in the last two. All four adaptive procedures reconstructed the entire oracle field vector in all 1,536 trials per procedure, including absent values. These tasks were constructed inside the implemented rule language.

| Policy | Fresh B answers | Fresh B seconds | Reused B answers | Reused B seconds |
| --- | ---: | ---: | ---: | ---: |
| Ask on every initially ambiguous cell | 20.408 | 55.585 | 0.611 | 1.175 |
| Expert selects exact named positions | 3.510 | 15.872 | 1.545 | 5.530 |
| Ask at first disagreement | 4.328 | 10.720 | 0.174 | 0.334 |
| Balance the largest group | 3.469 | 10.484 | 0.164 | 0.322 |
| Minimize worst answer count | 3.508 | 10.550 | 0.164 | 0.322 |
| Minimize worst midpoint wait | 4.695 | 9.927 | 0.176 | 0.329 |

The expert knows the hidden rule and its exact name, scans the available names in demonstration order and pays nothing for singletons. The reused expert row counts identifying the remaining alternatives after the interactive A session. An expert who **already paid** to name every exact selector during A pays **zero questions** on B. Direct selection can be excellent when a person already knows which rule they want.

The wait-optimized policy improved average fresh B time by about 0.79 s against the first disagreement. Its average *worst* cost was 13.192 s against 16.171 s. But it took longer on **124 of 512** realized targets. Adding half a second per offered value beyond two gives 10.897 s against 11.999 s. Adding one second per answer instead gives **14.622 s** against 15.048 s, while balancing wins at 13.953 s. Real reading and motor costs could reverse the ranking again. The editor supports time, question count and deterministic first-difference modes.

Averaging hides the transfer distribution. On A, the time policy required 2,441 answers. B from scratch took 2,404. Reusing A took 90, with median zero and maximum four. In 450 cases the second sheet required no question. No question does not mean a successful transformation.

| B family | Pairs | No extra question after A | Lines changed | Lines held for missing fields |
| --- | ---: | ---: | ---: | ---: |
| Stable | 128 | 128 | 1,024 | 0 |
| Variable | 128 | 117 | 707 | 307 |
| Punctuation | 128 | 110 | 402 | 603 |
| Repeated | 128 | 95 | 465 | 600 |
| Total | 512 | 450 | 2,598 | 1,510 |

**Eighty-one second documents had no change at all.** Of 4,108 lines, 36.8% had at least one missing value and retained the whole original. Taking the first compatible selector silently was exactly right on just 181 fresh B texts, and only 151 complete vectors. With transfer this rose to 492 texts and 482 vectors. A visible text match can hide a failure. Blind selection was scored without granting any write.

## What is optimal here?

One output position retains up to six candidate selectors. A question chooses one position and one available row. Outcomes are the distinct displayed values, including absence. Identical values are one answer even if they arise from different positions. A correct answer keeps every selector in the corresponding group. Skip, exception, restore and other editing actions are always available in the application. They are outside this identification game.

1. For one output position, a state is a subset of surviving selectors. If all rows have one outcome, the future cost is zero. Otherwise try every informative row. Its children are strictly smaller subsets. There are at most 63 nonempty subsets.
2. For a fixed row, order its children by decreasing optimal future cost. A later slot has a greater or equal wait. If a more expensive child sits later than a cheaper one, exchanging them cannot increase the maximum of wait plus future cost. Repeated exchanges give the claimed order. Take the row with the smallest resulting maximum. Replacing each slot cost by one gives minimax depth.
3. With independent fields, feasible programs are a Cartesian product. Doing each field separately costs at most the sum of its optimal values. For the lower bound, whenever the editor asks about one field, an adversary can choose an answer whose cost plus that field's remaining optimal value is at least its current value. Other fields' states are unchanged. Summing these inequalities to completion gives the same bound even for interleaved questions. This reasoning fails with coupled fields, variable costs that depend on history or a goal that accepts merely equal final strings.

The largest task contained 38,880 compatible programs. The [production solver](../protocol/rewrite.js) works with per-field subsets. The [Python verifier](audit.py) separately tokenizes the records, derives selector sets, reconstructs all time-policy choices, tries alternative row splits and enumerates slot orders. It checked **5,391** field problems including **2,800** with disagreement and **217,214** ordered alternatives. The verifier coalesces identical partitions within a subset. The other policies and the exact retained sets are additionally replayed in [JavaScript](score.js).

## Optional invented lines

The [public set](test-lines.json) contains 456 synthetic lines, independent of the text being edited. Five forms and 234 selectors give 136,305 unordered pairs within forms. The [Python check](probes.py) evaluates every pair and compares its output table with the JavaScript engine. **132,273 pairs** have a witness on the public set. The remaining **4,032 pairs** both always fail. A word cannot produce digit-only normalization, and a numeric token cannot produce an ASCII letter initial. Each such family contains 64 selectors, giving twice the number of ways to choose two of 64.

This is a finite certificate for the declared base grammar. A single witnessed mismatch suffices to show that a pair differs on some valid input. The only remaining pairs have the type obstruction just described. These statements cover the five base styles without backup selectors. With a backup, the editor offers only disagreements it can exhibit and makes no completeness claim. “No more disagreements” refers to this finite test set.

After A, 297 tasks had alternatives in 791 positions. [The challenge runner](probes.js) asks its minimax questions on the public lines without seeing B. Asking until every position is fixed requires 1,226 answers and 2,623.975 modeled seconds in aggregate. Selecting the exact remaining positions costs 791 answers and 2,831.500 seconds. Waiting for B costs 90 answers and 168.625 seconds. Invented tests were more expensive than waiting in **247** tasks, tied in 262 and cheaper in three. The “fewest answers” and “least scan time” objectives can disagree.

We also deliberately changed every still-ambiguous position that would give a different value somewhere on B. The first such competing selector became the new target. This is a targeted reversal, not a prevalence estimate. A completely fixed old program would have missed **293 field values on 232 rows in 62 documents**. Missing values masked many errors. Only 110 rows in 41 documents differed visibly. The user can decline a challenge, reopen a choice, teach one field again or spell a one-off exception.

## Missing values and an explicit second choice

After the original run we tried a specific extra instruction on the same data. Only if a selector has no value, take the last number for numeric normalization or the last word for the other styles. Keep the style. Under this newly stipulated intent, **1,484** previously held lines now have enough values to change and **26** still lack a value. Every available primary field remained intact. The new policy can be inappropriate, particularly for credits where the last word can be a role. No accuracy gain against the original intentions is claimed. An actual person must choose any backup. [Counterfactual code](backup.js) · [Independent replay](backup.py) · [Counts by task](backup.csv)

## Reproduce and inspect

```sh
npm run check:rewrite
node --test tests/rewrite*.test.js
```

The commands need Node 24 and Python 3.11 or later. No npm installation or network access is required. The scripts regenerate results in memory and compare them against the published [scores](scores.csv), [decision traces](questions.jsonl), [challenge outcomes](probes.jsonl) and [backup counts](backup.csv). Fields with suffix `ms` use milliseconds. `first`, `fresh` and `reuse` in the trial column mean A, B alone and B after A. In the question traces the four numbers are zero-based row, output part, selected option and number of options. The challenge traces use output part, public line and option. For broader context see [the creative-agency study](../workshop/REPORT.md), [the interaction research](../workshop/FRONTIER.md) and [the desktop timing study](../desktop/Research/REPORT.md).
