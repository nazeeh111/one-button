# How to check an edit the computer cannot predict

Technical note 04 · [Try the film](https://nazeeh111.github.io/one-button/?trial&pairs) · [Interactive example and comparisons](https://nazeeh111.github.io/one-button/results.html#pairs) · [Pair data](results/pairs.csv) · [Study plan](https://github.com/nazeeh111/one-button/blob/bd4855bb1b6d28571642a5a7bbc8485011da8e1f/research/PAIRS.md)

**A director wants the first light of morning to touch the boat in shot 2 and the whales in shots 4 and 7.** A previously saved rule would change all the whales, including shots 1 and 5. The new choice is absent from every pattern available to the earlier system. In the studio, try choosing “Change both” for shots 1 and 2 by mistake. Answer the rest as intended. One question about shot 1 resolves the conflict. You can still decide to leave the film alone.

The [previous study](WITNESS.md) supplied a reason to change the question. Even perfectly truthful answers led to an incorrect result for **all 253 unlisted targets**. The new method can ask about any subset of an ordered set of editable positions. It asks more about a familiar choice in exchange for covering every exception. In the 253 cases it recovered the target on every clean run and all 11,466 routes with one injected wrong reply. We reused those cases explicitly. They are a regression test.

## The result in plain language

1. Give the computer a guess for each editable position. It can be completely wrong.
2. Show two positions. The operator may choose both, the first only, the second only or neither. Each reply reports **both** intended values. Entering the menu, waiting, pausing and looking at a detail are not replies.
3. Show each position again alongside a different neighbor when possible. Order answers using the last reported values. Keep all four outcomes available.
4. If one position disagrees with itself, ask once more. If two adjacent positions disagree, consider whether both discrepancies came from the same wrong answer. Reject inconsistent evidence.
5. Show the selected positions. The host still needs a separate decision about applying the result. Changes to the underlying task can invalidate a check.

**For n ≥ 2 independent binary choices, n replies without an error and at most n + 1 with one erroneous reply suffice.** These two bounds are optimal in the question model below. Two appearances per position suffice on a clean route. The time claim is narrower. On the initial scan of each answer list at the midpoint of each target's window, with the order below, a clean route costs no more scan time than checking every position individually twice. An extra cost for reading four choices, a missed cycle or a different confirmation interface can reverse the comparison.

These are mathematical and software results under stated assumptions. No switch users, hardware trials or participant outcomes are involved. No priority claim is made.

## What happens on seven shots

The first three pairs are disjoint. The last shot wraps to the first, then the remaining questions fill the gaps. An answer here gives the exact subset to change **within that question**.

| Question | Shots shown | Answer | Consequence |
|---|---|---|---|
| 1 | 1 and 2 | Both | Wrong about shot 1 |
| 2 | 3 and 4 | 4 only | 3 stays unchanged |
| 3 | 5 and 6 | Neither | Both stay unchanged |
| 4 | 7 and 1 | 7 only | Now two reports about 1 disagree |
| 5 | 2 and 3 | 2 only | Both agree with their earlier reports |
| 6 | 4 and 5 | 4 only | Both agree |
| 7 | 6 and 7 | 7 only | Both agree |
| 8 | 1 | Keep | The only remaining selection is 2, 4 and 7 |

[Check this exact record](../examples/selection.pairs.json) with a separate [Python implementation](../scripts/check_pairs.py). The saved record uses zero-based indices, with 1 meaning selected, 0 left alone, and null reserved for fixed items. It contains neither images nor filenames. The position count and selection can still be sensitive.

## Definitions and proof

**Model.** A trusted host fixes an ordered list of n editable positions, and two independent, unchanging alternatives per position. It can show at most two positions in a question. A reply states the requested values at those positions. The chooser has a fixed intention, which can be any of the 2ⁿ binary vectors. At most one entire reply can report an incorrect value for either or both positions. No timing or hidden information is interpreted as an answer. The host may choose new positions and order its offer using earlier replies.

**Schedule.** For n at least three, put the positions around a cycle. Ask every neighboring pair once, starting with disjoint pairs (1, 2), (3, 4), and so on. For an odd length, ask (n, 1) next. Finish with (2, 3), (4, 5), and so on. For even lengths the last pair is (n, 1). For two positions, ask the pair twice. For one position, ask it twice individually. No question is needed for fixed rows.

**Decoding.** Reject a candidate if more than one reply disagrees with it. If two reports of a bit agree, at least one must be true. If reports on just one position conflict, removing either conflicting reply gives the two possible values. Ask the position once more. The two initial replies already contain an error, so the extra reply must be correct. If two positions disagree, the one faulty reply must contain both positions. For a cycle of at least three positions there is at most one such edge. If there is one, ignore that edge and take the remaining values. If the same pair was asked twice and both entries disagree, ask both once more. Reject when no single discarded reply can resolve all contradictions. The [implementation](../protocol/proofread.js) finds one contradictory pair of reports, discards each in turn and intersects the remaining assignments. This needs at most two partial vectors, independent of the number of possible subsets. It never constructs 2ⁿ possibilities.

**Why fewer replies cannot work here.** On a truthful transcript every position needs at least two reports. If only one mentions a position, changing just that bit of the true intention gives another explanation with at most one error. With two positions per reply, at least n replies are necessary. Suppose an adaptive policy guaranteed completion in n replies even with an error. On each clean route it would have to spend all n replies and see every bit exactly twice. Answer the first n − 1 questions truthfully. On the last question, reverse one bit that was reported once earlier. Two intentions differing only on this bit now fit. Either the earlier reply or the last reply was wrong. The transcript determines the same questions under either explanation. This contradicts guaranteed completion. For n = 1 the analogous minimum is two clean reports and three in the worst case.

This lower bound does not apply to questions about more than two positions, arbitrary logical questions, dependent choices, other input channels or a language that excludes some selections.

## The order is part of the experiment

A switch activation selects a highlighted answer. For pair (A, B), list the current suggestion first, then the versions that change A, B or both relative to the suggestion. The labels always state the resulting choice. Put a previously unseen item first when wrapping an odd cycle. A reported value becomes the next suggestion for that position. It cannot remove an option.

Let s > 0 be the scan interval and e ≥ 0 the extra time given to the first choice. At midpoint selection the first answer costs t₀ = (s + e)/2. Later answers at zero-based index j cost tⱼ = (j + 1/2)s + e. Our individual reference asks each item twice. A wrong prediction on its first view costs t₁. A correct prediction costs t₀. Its second view always costs t₀ on a clean run.

For each disjoint pair first encountered, charge it its first answer and one later all-familiar pair, which costs t₀. The latter is an accounting assignment, independent of the actual neighbors. For even n there are equally many of each. For odd n the remaining wrap question introduces one fresh position and repeats one familiar position. Compare it to two individual answers for the fresh position. The table gives the reference cost minus the paired cost.

| Predictions wrong on first visit | Two individual checks per item | Paired cost | Savings |
|---|---|---|---|
| Neither | 4t₀ | 2t₀ | 2t₀ |
| A only | 3t₀ + t₁ | t₁ + t₀ | 2t₀ |
| B only | 3t₀ + t₁ | t₂ + t₀ | e |
| Both | 2t₀ + 2t₁ | t₃ + t₀ | 3e/2 |
| Odd remaining item | First cost plus t₀ | First cost | t₀ |

Each difference is nonnegative. This result is independent of prediction accuracy. It covers the first-cycle midpoint metric **only**. The simulator uses a guard of 280 ms, no boundary prompt and the production scanner. It swept all nine built-in step lengths and four first-window extensions. Other guards, disambiguation, pauses, scan restarts, missed activations and attention have different costs. The study does not compare against an ideal code or all single-switch keyboards.

## Why we also tested groups of three

We specified a [different interaction](https://github.com/nazeeh111/one-button/blob/dd8ff29dc2e0201178c0ad125828c4e3efcd1ccb/research/PROOFREAD.md) first. A page shows up to w proposed effects. The operator reports that all are correct or gives **one** counterexample. The other positions on a correction page receive no evidence. Only explicit corrections change a proposal. This version permits more than two choices per position and is included in the library. The studio uses full binary answers for individual and paired checks.

Let h proposals initially differ from the fixed goal. Under clean answers and an allowance b of zero or one wrong reply, at least h corrections are needed. Each initial mismatch must be explicitly corrected before everyone can agree. Each position needs at least b + 1 statements for the same indistinguishability reason used above. After corrections, an initially correct position therefore needs b + 1 group agreements, and a corrected position needs b. Let D = (b + 1)n − h be the total outstanding number of required group statements. Let m be b + 1 if h < n and b otherwise. The minimum number of truthful replies under these restrictions is

**h + max(m, ⌈D/w⌉)**, for a nonempty set of editable positions.

The ceiling rounds the required group screens up to a whole number. Each group supplies at most w reports, and cannot mention a position twice.

**Attainment.** Fill a page with positions having the fewest reports, ignoring completed positions. A truthful correction consumes the unique correction for that item. For analysis, reserve that correction in advance. It changes no remaining need for group agreements. When the user agrees with a whole page, every displayed item is correct. Any item needing b + 1 agreements is then an unreported, initially correct one. Every displayed item with fewer required agreements is used only after all such higher-demand items, or in a tie. An uncorrected wrong item with zero group demand when b = 0 cannot occur on an agreed page. Thus every agreement serves up to w of the largest **positive** remaining demands. If M = max(m, ⌈D/w⌉), at most w demands can equal M. All of them are served. The new maximum is at most M − 1 and the remaining total is at most w(M − 1). Repetition attains the lower bound.

For this method, conflicts also reduce feasible intentions to at most two partial vectors. With no conflict, a position mentioned in more than b replies is fixed. With a conflict, remove one of the two disagreeing replies and intersect the rest, trying both. Ask only on unfixed positions. Each reply mentions at least one such position. A position mentioned in three replies cannot remain ambiguous with one allowed mistake, since two of those reports must be truthful. The procedure therefore terminates in at most 3n replies. This is a loose bound. The optimum above concerns truthful paths.

## Experiments and negative results

The [first study](results/proofread.csv) includes 864 starts and goals from 288 older film timelines plus 480 new cases up to 60 positions. These share inputs and should not be treated as independent people. The new cases include reversing every bit and choosing nothing. We scripted the earliest displayed mismatch as the one to correct. Group readings used a first-choice agreement, followed by one possible binary correction per item.

| Method | Clean replies | Position appearances | Ideal seconds | Seconds with 1 s per appearance |
|---|---:|---:|---:|---:|
| Check one twice | 53,472 | 53,472 | 79,319.375 | 132,791.375 |
| Fixed groups of up to three | 26,560 | 73,092 | 64,678.575 | 137,770.575 |
| Pool remaining positions, up to three | 24,824 | 73,365 | 59,642.375 | 133,007.375 |
| Pool up to three, no allowance | 15,878 | 45,938 | 48,472.525 | 94,410.525 |

Pooled checking with one mistake allowed matched the clean lower bound in every case. It used 53.6% fewer presses than checking one at a time, but repeated more items. With a second added per item appearance its aggregate time increased beyond the individual comparison. It was also slower in 160 cases on ideal time alone. All 65,203 branches with a single false reply reached the intended goal. These branch counts follow the stated truthful correction order. They are not empirical error rates.

**The second experiment** followed this finding. It reused these 1,344 development cases and added 600 separately specified cases. Each new length from one to 60 was paired with ten rates of proposal errors spanning 0 to 100 percent. There was one generated case per length and rate. The goal generation used seed 728351. We tested every choice that could replace a truthful answer at every step of the clean route and re-ran the rest of the interaction truthfully, including any tie question.

| Cases | Individual replies | Pair replies | Individual seconds | Pair seconds | Groups of three, seconds | Pair fault paths | Wrong outcomes |
|---|---:|---:|---:|---:|---:|---:|---:|
| Development, 1,344 | 53,472 | 26,744 | 79,319.375 | 56,167.750 | 59,642.375 | 80,200 | 0 |
| New, 600 | 36,600 | 18,310 | 58,696.350 | 44,347.475 | 49,648.900 | 54,890 | 0 |
| All, 1,944 | 90,072 | 45,054 | 138,015.725 | 100,515.225 | 109,291.275 | 135,090 | 0 |

- Every clean pair route reached the integer lower bound. All 135,090 one-answer fault paths reached the intended result within one additional question. 90,108 needed that extra question. The longest used 61 replies. The counts include alternatives that reverse both values in one reply.
- On the 600 new cases, pairs used 50.0% fewer presses after rounding and 24.4% less ideal scanning time than the individual reference. Ten single-position cases tied. The other 590 were faster. An **extra 785 ms of search per paired decision** would erase the aggregate scan-time advantage if the individual comparison received no added time. No attention cost was measured.
- Adding a second for every position shown preserves the comparison with checking each individually, because the counts agree. It is a poor proxy for the burden of reading more answers or changing partners.
- With a missed first cycle for each method, the paired method was slower in 27 of 600 new cases. A missed cycle traverses all choices plus Inspect, Cancel, Back and Pause. When only the paired method misses that cycle, 177 new cases take longer.
- Compared to pooled groups of three, pairs took **more** presses on 1,004 of 1,944 cases and more ideal time on 850. For unchanged predictions, pooled groups cost 3,024 seconds against 4,536 for pairs. The two methods ask different things of the operator.
- The much shorter old pattern method is still useful with a genuinely known vocabulary. Its one-slip policy with advice averaged 5.576 membership answers over the 288 stable cases. Pairs used 14 complete answers on average there. A fixed vocabulary can exclude the actual goal.

### The case the checker misses

If the intended value of shot 1 is “keep” and the chooser twice answers “change”, with all other answers consistent, the result looks perfectly coherent. No check on these replies alone can reveal the mistake. The same applies when a confusing preview causes correlated errors, an effect is missing from the host description, or the operator changes their mind. Inspect the affected positions, adjust any of them, start over, or decline the edit. No part of this guarantee covers entering the wrong mode, authorizing a change by accident or misunderstanding the underlying effect. The two-file choice in File desk only narrows the currently included set. It does not verify the contents of those files.

## Relation to prior work

- [Angluin and Dohrn](https://proceedings.mlr.press/v76/angluin17a.html) study learning from random counterexamples. [Braverman and colleagues](https://proceedings.mlr.press/v336/braverman26a.html) revisit equivalence queries with restrictions on how a counterexample is selected. Our first interaction restricts a question to a few visible items, lets a person choose the counterexample, and handles a bounded number of false reports. The second asks for complete labels on a pair.
- [Search with a lie](https://math.iit.edu/~rellis/papers/9how.pdf) and [teaching sets](https://www.jmlr.org/papers/v17/15-630.html) address related information problems. Here the question size, exact response alphabet, displayed choices, error unit, choice order and fixed host effects determine the result. The argument uses elementary redundancy and overlap. It makes no claim that these are new general principles.
- [Chen and colleagues](https://arxiv.org/abs/2604.04918) compared human oversight strategies for computer-use agents. Seeing an action and successfully intervening are distinct outcomes. This work tests whether a narrow input channel can express an exact intervention. How people use it remains an open empirical question.

## Reproduction

From a clean checkout, with Node 24 and Python 3, run these commands. The generator and checks require no remote service.

```sh
node research/proofread.js --check
node research/pairs.js --check
node --test tests/proofread.test.js tests/pairs.test.js tests/pair-menu.test.js
python3 -B scripts/audit_reviews.py
python3 -B scripts/check_pairs.py examples/selection.pairs.json
```

The [group experiment](proofread.js) and [pair experiment](pairs.js) replay the JavaScript engine. The [Python audit](../scripts/audit_reviews.py) recalculates clean question costs, the minimum for grouped correction, branch counts, aggregate pair fault costs and all 36 scan profiles from the recorded starts and targets. For the pair fault costs it computes which later suggestions were changed by each fault. It does not enumerate the true effects of arbitrary software, rebuild the random inputs separately or give an independent human replication. The [reader](../scripts/check_pairs.py) compares whole reports against per-position counts. Tests also enumerate possible intentions and all complete reply strings for small cases. Authorizations are outside these records.
