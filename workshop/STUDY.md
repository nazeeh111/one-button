# Do private intentions survive a new project?

Plan recorded before computing the benchmark. December 30, 2026. All inputs synthetic. A separate implementation should be able to decide whether any saved technique and any sequence of replies could have produced the claimed work.

The task is to direct an evolving visual score. The rows are moments, columns are places. Each place can be active or quiet. The same decision repeats at identical situations. The person may instead pin a single cell, including a contradiction to a rule. A pin takes precedence and can influence subsequent rows. This is a constrained form of creative authorship with an exact test, not a theory of all creativity.

## Freeze the task

The context has six yes/no features in order from least significant to most significant. They are the left neighbor, this position, the right neighbor in the last row, this position one row further back, whether this is an edge, and odd destination row number. Row zero is a fully supplied seed. The row before the seed is quiet. Missing neighbors are quiet unless wrap is enabled. The hidden program has one bit for each of 64 contexts. The visible work has 6 to 16 columns and 8 to 24 rows. The machine receives dimensions, seed, boundaries, locked cells, prior explicitly learned entries and the answers given. It must never see the hidden program, its class, future answers or desired output. The simulator may evaluate production code, but the chooser must not receive a private target as an argument. Separate the planner from the private scorer in independent processes in the final benchmark. Score every cell including the seed, and report editable-cell errors separately.

Does asking only about previously unknown contexts encountered in chronological order recover the requested work? Reveal no guesses by default. A learned preference can change menu order. Commit the chosen answer to a candidate technique, recompute the score until the next unknown, and keep a literal route to either value. Transfer the same partial technique to a different project with different dimensions, wrap and seed. Reopen only the decisions that the new work needs.

## Comparisons

1. Autonomous completion with no answers on each fresh project, using the model's own consistent simulated rollout. Record cells wrong and exact scores. This provides a task-specific zero-human-input comparator.
2. A literal walk through all editable cells with binary decisions, in chronological order, one switch selection per cell. Also measure a configured row/column toggle baseline starting from the better of a blank or full sheet. Give it knowledge of the cheaper order and no cost for setup, completion or visual search.
3. A strong copy-and-correct baseline. Give a machine full prior knowledge of the training distribution and initial project and charge only one ideal press per erroneous editable cell to fix a rendered prediction, no pointing or search cost. Explicitly label the oracle.
4. An entire independent 64-decision table. Include never-reached settings.
5. The encounter-only method with fixed first option and with learned option order. Compare fresh and transferred projects. Separate semantic answers from the final approval and any menu entry, scrolling or setup. For sequential binary decisions the first position costs 1,125 ms and the second 3,050 ms at midpoint, at 1,600 ms per step plus 650 ms initially. Charge one additional second per question for an alternative attention sensitivity analysis. Report head-to-head wins and losses, means by family and tails, including targets on which prediction hurts.

Create 96 pairs in each of six families in this order, with one frozen Mulberry32 stream seeded 4401927. Draw base width from 6 to 15, height from 8 to 20, wrap, and each seed bit independently. The transfer width increases by one, height by three, seed is fresh and boundaries flip. Use these families.

- A causal rule on the three neighboring lights. Draw a uniformly random 8-bit table.
- A function of three uniformly selected, distinct features. Draw a uniformly random 8-bit table.
- The complementary value of the most common prediction from the frozen prior for every context.
- A uniformly random independent bit for each of the 64 entries. Withhold these tables completely from the learner.
- A relation with exceptions. Use an independent 8-bit neighborhood function and pin every cell independently with probability 0.15 to an independently drawn bit. Both projects have their own pins. Report these pin decisions separately.
- A change of mind. Start with a uniform 8-bit neighborhood function. On the second project reverse the result for every context whose middle light is on. Show what happens if old answers are trusted. Measure a separate explicit reset and a correction with one human inspection decision for each previously known reached context. Do not hide the cost of noticing drift.

Additionally check a family of tiny cases by exhaustive enumeration. Compute the number of distinct outputs and the distribution of lengths of their terminal answer paths. Verify the mass sum and each path's inverse multiplicity. Vary pin patterns, wrap, seed and technique order. Test cancellation, repeated input, partial authority, exceptions, storage failure, lossless reload, branching and inspection after transfer.

## Interpretation

This is a finite task. It does not operationalize the value of an idea or prove how a real person would direct. Arbitrary pinned works may be expensive. Compare two unrelated renderers on the same programmable score to show mechanical transfer. Words such as presses, attention charge and latency refer only to inputs in the simulation. The clock excludes some production work in every arm. Do not convert it to human typing speed, fatigue, sensory access or autonomy. No participant or outreach is part of this project.
