# An extra choice that earns its place

[Try Night Shift](https://nazeeh111.github.io/one-button/tools.html) · [Study plan](QUICK-PLAN.md) · [Cases](quick-cases.js) · [Scoring](quick-score.js) · [Independent checker](quick-audit.py) · [Full results](quick-results.json)

A person frames the train, lights it, moves to the harbor and frames the ferry. Could the controller recognize the move *frame something → light that same thing*? In this example the last control is called *Ferry light*. The person has never used it. If the actual page offers that control, Quick choice can offer a second route to its review. They can use it, wait for another choice or light the beacon instead.

In 768 simulated sessions of 24 selections, the combined policy was ahead of the ordinary list in 663 and behind in 105, including the cost to enable it. **All 96 sessions of unrelated requests were slower.** This is an opt-in feature. No speed or independence result for people follows from these simulations.

## A lesson during actual work

[My tools](CONTROL-RESULTS.md) asks the person to explicitly teach a set of labels. Its cold cost motivated a second design. With permission, Quick choice keeps normalized words and punctuation for the last eight approved control requests. A [subsequent catalog test](CATALOG-RESULTS.md) led to the punctuation check. It left every synthetic sequence result here unchanged. For a label pair it can identify the words that stayed, disappeared and appeared. The previous time *frame* became *light*, *train* stayed. If *frame* recurs with *ferry*, try replacing *frame* with *light* and retaining *ferry*. The order of the words may differ.

The learner requires a nonempty shared context, nonempty removed and added words and an actual unique result on the new screen. It cannot infer that *illuminate* means *light*. It does not know whether a command is appropriate or has worked. It cannot submit anything. The host must show and recheck the current target. A word match could even be the name of a destructive command.

Observed continuations after a matching suffix are a second source of evidence. A context of depth one gets two votes. Two, three and four exact preceding choices get four, eight and sixteen votes respectively. Each transformed label gets one vote. A deleted observation breaks the sequence. It cannot make its former neighbors appear consecutive. Inspect and erase entries, or stop and clear everything, in **Quick choice**. The tool examples and these observations occupy separate memory.

## When is the extra choice worth it?

Every eligible result competes for one slot after at least one ordinary group. We assign one fifth of the mass uniformly across all current commands and distribute the remaining four fifths by votes. This is a scheduling heuristic. It is not calibrated confidence. A candidate must have evidence, be faster than its own original route and yield positive expected savings after charging for other rows that would be delayed and an extra 500 ms for showing a choice. Ties favor a later slot, then the earlier original row. The first group, all original rows and all ordinary submenus remain available.

In an uninterrupted first pass, any original route may encounter the extra choice **at most once**. Since the first slot is protected, the longer first highlight cannot be added a second time. A person who ignores the proposal waits at most one extra regular scan interval and presses no additional time on that route. At the default pace this costs at most 1.6 seconds. The optimizer can abstain. The native implementation uses the node times of its current list tree. The simulation clocks the web adapter.

This is a bound on scheduled dwell along one original path with and without the added slot. It does not cover setup, display latency, reading or finding an item, a missed pass, mistakes, recovery, subsequent menus or time spent investigating a suggestion. The user can lose time repeatedly. A moving location within a menu can also be harder to learn.

## Private intentions

The [protocol](QUICK-PLAN.md) and [tasks](quick-cases.js) were fixed in commit 436a4d3. The predictor and scorer are in 7a42136. A sequence generator chooses a private target among 24, 48, 72 or 96 controls. The names, word orders and positions vary. The predictor sees the present labels and previously approved requests. The simulator supplies the answer after the proposal, takes the faster available route and confirms the exact choice. The stronger privileged comparator receives the next target itself. It has the same single-slot restriction and no setup charge. Performance on every row depends on an ideal operator and no interruptions.

Each session includes all 24 wake-ups, List controls entries, groups, 1.6-second address checks and cancel-first confirmations. For every predictive system except the privileged reference the total includes another four switch movements, 12.9 seconds, to enable the feature. The last time column also charges half a second for every visible alternative after the second. This sensitivity check represents a fixed price, not measured attention. The 95th percentile is per retrieval before setup.

| System | Proposals | Correct | New and correct | Session presses | Session s | With reading s | 95th percentile s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary list | 0 | 0 | 0 | 137.745 | 369.332 | 598.972 | 21.60 |
| Most recent | 10,977 | 1,544 | 0 | 138.214 | 382.667 | 617.223 | 22.05 |
| Frequency votes | 15,321 | 831 | 0 | 139.897 | 390.165 | 630.997 | 22.55 |
| First-order with recency fallback | 10,997 | 3,185 | 0 | 134.441 | 363.562 | 590.421 | 21.60 |
| Longest matching suffix | 3,400 | 2,513 | 0 | 135.990 | 358.709 | 583.798 | 21.60 |
| Label changes alone | 5,722 | 4,582 | 4,577 | 131.224 | 337.089 | 553.985 | 20.95 |
| Combined votes in a fixed second slot | 9,330 | 7,421 | 4,781 | 125.296 | 315.703 | 522.707 | 20.95 |
| Quick choice | 8,937 | 7,084 | 4,576 | 125.499 | 313.283 | 520.565 | 20.45 |
| Next answer supplied | 17,623 | 17,623 | 13,779 | 97.315 | 193.853 | 352.324 | 8.10 |

Of 18,432 requests, 14,405 had an exact normalized word set that had never been selected in that session. **4,576 of these new requests received a correct Quick choice.** This is label recombination in synthetic grids. It says nothing about how often the needed action exists on a real screen. The fixed second slot actually won on presses and correct offers. The placement optimizer saved a modest further 2.420 modeled seconds per session on average compared with that strong alternative. It delayed 1,265 original retrievals, compared with 1,606 under fixed placement. A person who prioritizes fewer presses might choose differently.

| Task | List s | Quick choice s | Faster out of 96 | Worst saving s |
| --- | ---: | ---: | ---: | ---: |
| New subject, two operations | 370.368 | 302.502 | 96 | 29.70 |
| New subject, three operations | 371.167 | 279.626 | 96 | 45.00 |
| Change the next operation halfway | 369.741 | 317.030 | 96 | 10.25 |
| Keep a subject change across operations | 366.991 | 299.580 | 96 | 28.60 |
| Exact repetitions | 366.460 | 327.316 | 96 | 3.25 |
| Repeated four-step cycle | 369.455 | 244.145 | 96 | 62.85 |
| Rotate among three possible successors | 368.763 | 346.607 | 87 | −14.40 |
| Independent uniform requests | 371.715 | 389.461 | 0 | −32.10 |

For example, in run zero on the 14th request of a reversal, the controller offered *Monitor Lake* while the person wanted *Light Lake*. Taking the ordinary route added 1.6 seconds. In the worst session, number 36 of unrelated requests, setup and wrong offers cost 32.1 seconds. The balanced mixture gives equal weight to artificial patterns and includes a high proportion of repeated structure. A different mix could reverse the headline result. Repeated measurements within each script are not independent participants.

## Reproduce and challenge

Run these commands from the root. No external inputs, browser automation, paid service or installation required.

```sh
node desktop/Research/quick-score.js
node desktop/Research/quick-score.js --trace | python3 -B desktop/Research/quick-audit.py
node --test tests/quick.test.js tests/web-host.test.js
```

The Python checker takes the generated traces, rebuilds the preceding histories, derives predictions in a separate implementation and integrates the counterfactual cost for every potential target and slot. It replays the 165,888 priced routes across nine methods, compares actual choices and verifies timing aggregates. The source tests include small enumerated distributions and the first-pass bound through 256 actions and nine scan rates. The scripted Night Shift test runs both packaged programs in a controlled document fixture. Its demonstration uses 52 simulated presses including cancellation, undo and the final file request. These checks cannot substitute for real operation by a person.
