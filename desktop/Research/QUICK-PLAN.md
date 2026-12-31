# Can carrying out one task teach the next?

[Explicit lessons](CONTROL-RESULTS.md) often did not repay their cost. This next experiment replaces a trip into a custom list with a single optional extra copy of a control in the existing list. The actual control stays in its ordinary group. A miss should cost at most one scan interval on the ordinary uninterrupted path. Each offer needs its own review, including after an identical request. The test is whether this trade can be worthwhile when someone works across unfamiliar labels, changes their mind or has a private intention that nobody can infer.

This is a new simulation after seeing the explicit-lesson results. Commit these screens, methods and measurements before scoring. This is not a randomized clinical experiment or external preregistration. No participant work or app actions.

## Design commitments

Keep at most eight approved action names in normalized word sets, only during an explicitly enabled session. Never infer approval from a cancellation, a wait or the highlighted item. No values, app handles, URLs, selectors, keystrokes, device data or documents enter the predictor. Users must be able to inspect, delete and switch it off. Removing an observation must not teach a fictitious transition between its two neighbors.

Try an analogy on actual consecutive commands. If one operation preserved a subject while replacing some words, try the same replacement in the latest label. Only consider an exact, unambiguous control already offered on the new screen. Also count observed continuations after the same label or a longer repeated suffix. More specific exact continuations have more weight. Keep an explicit uniform reserve for surprising choices. Do not tune weights on these traces.

In the fixed page hierarchy, allow one optional shortcut into a separate review, inserted in the first menu at any position after its first ordinary choice and before Home. Never reorder or remove an ordinary choice. Maximize the estimated scan saving minus 500 ms for the extra visible alternative. Compare all possible eligible labels and legal positions including no shortcut. Use the same bound in native menus over the actual current hierarchy. Quantify the maximum additional cost of taking the unchanged original route, including when the predictor is wrong. No claims about waiting through additional cycles, interruptions or a user's response distribution follow from a first-cycle bound.

## Tasks

Use [the exact generator](quick-cases.js) at seeds derived from 611030. There are 96 runs for each of eight conditions with 24 requests per run. Vary screen size from 24 to 96 labels, shuffle positions and swap word order on every presentation. Four sets of labels include English, German and Arabic words, short phrases and mixed scripts. They are generated tokens, not a localization test. Intentions are withheld until after prediction. Start each session with empty history. Every competitor sees the same screens, chooses the exact same requested action for the simulated user and observes it only after review.

- Pair and chain tasks apply two or three operations to objects whose combinations have never been chosen.
- Reverse keeps the first operation and changes the successor halfway through.
- Transpose keeps the object change but varies the operation.
- Repeat uses short runs of the same request. Cycle repeats a four-request sequence.
- Temptation changes the next desired operation in a repeating three-way rotation.
- Unrelated requests are independent uniform draws from a stable command grid with shuffled labels. This is a deliberately hostile condition.

## Comparisons and outcomes

Use the unmodified balanced list, exact recency, frequency, an exact first-order continuation with recency fallback, longest repeated suffix, analogy only, combined evidence and the privileged correct next control. For individual evidence methods assign 80% of predictive mass proportional to votes and 20% uniformly. When evidence is absent make no offer. Score each with the same insertion optimizer. Also evaluate a fixed second-slot shortcut for the combined scores with no estimate of savings. Count abstentions, right and wrong offers, novel hits on labels whose exact word sets were never chosen, extra or saved intervals, presses and elapsed time. Compare each session to the ordinary route and publish the losses. A true-next-action reference can only insert a shortcut. It receives no free activation.

Use [the default page schedule](CONTROL-CASES.md) including wake, List controls, all groups, the final address check and cancel-first approval on every retrieval. Price the deliberate one-time consent for Quick choice separately and include it in session totals for every predictive competitor. From rest it takes wake, Pace and learning at position six of seven, Quick choice first of seven, and Enable second of two. The list and privileged reference have no setup cost. Report both raw time and the additional half-second reading variant for each visible alternative beyond two. Assume exact knowledge of the target address. If the shortcut is correct, take it when faster, else take the unchanged list path. A win for one ideal operator may disappear with reading, mistakes or unfamiliar layout. No finding here measures cognition, usability or independence.

[Findlater and McGrenere](https://www.cs.ubc.ca/labs/edapt/papers/findlater2004.pdf) compared split menus with different degrees of user control and found a static design faster than an automatically adapting one in their study. This motivates keeping all ordinary positions available and counting predictable losses. [Bonaker and colleagues](https://arxiv.org/abs/2204.01619) studied a different single-switch method in writing and picture selection, including response variability. We cannot substitute the deterministic scan assumptions here for that kind of human evidence.

Check every suggested index, measured path and maximum penalty with an independent implementation. Check the optimizer separately on small exhaustive distributions. Test the packaged interface with software switch edges, fresh observations, review refusal, expiry, duplicate labels, deletion, a changing goal and an app transition in isolated practice.
