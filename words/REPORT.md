# Can I reject your answer and keep my work?

[Try it in a message](https://nazeeh111.github.io/one-button/rewrite.html?words) · [Name the moth](https://nazeeh111.github.io/one-button/name.html) · [Spelling and timing](SPELLING.md) · [Reproduce](SDK.md#reproduce)

The clearest gain in these simulations came from preserving earlier work. On 21 scripted messages, spelling everything again took 1,206 activations. Replacing one word at a time took 654. Learning which words might go together saved another 39. A board configured in advance with the correct groups needed just 342. That last result is an optimistic model.

All inputs here are scripts or generated text. The simulations know what they want and can read the choices without error. The application gets only the prior examples and the selections already made. Exact software reachability, assumed waiting time and human usability are different questions. These tests did not measure anyone's independence, recognition time, fatigue, attention or preferred pace.

## A failure that matters

Imagine editing “Paint blue beside blue. Leave blue alone.” Two occurrences may refer to the same decision. The third may be an instruction to preserve a color. Replacing all three is an easy way to damage the sentence. And if the intended change is a new name, ordinary undo can force the person to spell it again.

We let the writer change where a replacement goes independently of what it says. A saved contrast such as “Paint gold beside gold. Leave blue alone.” is evidence about which positions may belong together. An unsaved edit changes this draft alone. A later explicit assignment to the same position takes priority even when the user rewrote it back to the original value.

### What the learner knows exactly

Use a family of equal-width rows of literal text spans. A replacement can be a phrase. Its position is stable until the writer deliberately splits the words again. Two positions are in the same class when they have the same role and exactly the same sequence of values down their two columns. Every partition consistent with equality constraints alone splits these classes or leaves them intact.

**Why.** If a proposed class joined different columns, at least one observed row would contain different values in that class, or the roles would differ. The partition would contradict an example. Conversely every subset of one class agrees on every example and has a common role, so splitting a class in any way is consistent. This gives a compact representation even when many partitions fit. It does not prove that any equality was intended.

On a particular edit the engine considers only identical, nonempty words in the current draft. A match outside the proposed class can be added explicitly. With *m* other matches there are 2 raised to the power *m* possible subsets. For equally likely arbitrary subsets a lossless communication channel needs at least *m* bits on average. A timed press among four visible options carries more information than a yes or no response. It also takes time to wait and recognize the option. A shortcut helps when the distribution is concentrated. There is no way to deduce an unconstrained private subset from the examples alone.

### Correction without replaying later decisions

For each draft operation store its original anchor, candidate positions, explicit selected positions and literal replacement. Revising an earlier operation changes that assignment. Other assignments keep their original indices and values. Read each final position from the last assignment that covers it, or from the starting row if no assignment covers it. The production code [replays assignments forward](../protocol/utterance.js). The [separate verifier](benchmark/revisions.py) looks up the final owner of each position.

The last 64 operations are editable. Older operations fold into the draft base. This is a finite, private editing history. Only the final examples the author chooses to keep can enter a saved pattern. Changing the alignment is an explicit history boundary.

## Whole messages

[Study plan](STUDY.md) · [Scripts frozen before measurement](benchmark/MESSAGES.md) · [Current traces](benchmark/current.jsonl) · [Earlier layout](benchmark/messages.jsonl) · [Repair layout](benchmark/updated.jsonl) · [Replay](benchmark/messages.py)

Three chosen families cover direction, conversation and code. Each has seven intentions, including an unfamiliar replacement, a repeated message, a contradiction and an unrelated line. The writer pays for the first message, optional saving, reviews, changes and the return to the text pad. A fresh temporary shelf starts each family. The 84 live controller paths and 21 ideal costs below are for the current layout. The two previous layouts use the same tasks. Counting them as additional observations would exaggerate the sample size.

| Method | Activations | Total modeled seconds | Seconds with extra reading cost |
| --- | ---: | ---: | ---: |
| Spell from scratch | 1,206 | 5,930.65 | 9,209.15 |
| Save and recall exact phrases | 1,067 | 5,226.25 | 8,060.25 |
| Change one occurrence | 654 | 2,778.10 | 4,225.60 |
| Change a proposed group or override it | 615 | 2,631.675 | 3,998.175 |
| Ideal board with free configuration | 342 | 1,302.95 | Unmodeled |

The linked method saved 49.0% of activations against spelling from scratch but only 6.0% against local editing. It needed **125.3 modeled seconds per message**. In each script the cumulative cost became strictly lower than either spelling or local edits from message two onward. It never caught the configured board. These are designed examples of structure being reused. The results do not predict what fraction of someone's conversations will have that structure.

The extra reading column adds 500 milliseconds for every visible choice beyond two on each visited menu. The base model selects at the midpoint of each displayed opportunity. One step is 1,600 ms with a 650 ms extension on the first choice, and at least 2,200 ms per choice at review. One initial wake is counted. No physical delay, lost cycles or playback time is included. The baseline and linked scripts both use the fixed spelling path, so the [separate experiments with prediction](SPELLING.md) do not multiply these savings.

## Every possible group, including the opposite

[Original hypotheses](PLAN.md) · [Case generator](benchmark/masks.js) · [11,256 records](benchmark/masks.csv) · [Independent prices and search](benchmark/masks.py)

First remove the cost of finding and spelling the first word. Score only which other occurrences should change. The author takes a direct result when available, then a single exception if offered, otherwise answers in pairs. Any pair of follower decisions can be indicated, including neither. Hence at most one entry plus the ceiling of *m* divided by two pair selections is sufficient. Entering the question and subsequent output approval are outside this bound.

We exhausted all targets for one through ten followers under four proposed group shapes. Duplicate instances at small sizes remain. A separate 3,072 trials combine 3, 7, 15 and 31 followers with six equally represented synthetic regimes. The proposal is exactly right in one regime. Others cover a single exception, sparse errors, fair coin targets, reversal and keeping only the anchor. These proportions are assumptions.

| Method in the original study | Exhaustive mean seconds | Six regimes, mean seconds | Six regimes, activations | Six regimes, seconds with reading |
| --- | ---: | ---: | ---: | ---: |
| Binary answers, predicted answer first | 18.808 | 26.366 | 14.000 | 26.366 |
| Pairs ranked by differences | 17.046 | 22.503 | 7.500 | 29.003 |
| Budgeted prefix menu | 17.085 | 21.203 | 7.460 | 31.331 |
| All or only, then pairs | 21.569 | 20.697 | 7.051 | 26.499 |
| Original live route | 22.356 | 18.834 | 4.531 | 27.673 |
| Fastest feasible route given the answer | 22.327 | 18.697 | 4.667 | 27.776 |
| Already configured with the exact group | 1.125 | 1.125 | 1.000 | 1.125 |

Every intended subset was reachable. Blindly accepting the prediction would have failed 2,383 of the 3,072 structured cases and 8,144 of the 8,184 exhaustive cases. The original live route was slower than binary on 1,184 structured cases and 7,992 exhaustive cases. With the surcharge it even lost on the structured mean. The ideal menus omit navigation. The production menu pays for all its visible rows. The worst live route took **103.05 seconds** on the specified clock.

The prediction model is deliberately transparent. Forecasts that always agree are favorable. The mean was 1.125 seconds for exact matches, 13.661 for single exceptions, 15.273 for sparse flips, 32.117 for fair targets, 47.777 for reversals and 3.050 for only the anchor. A person may prefer a small, predictable menu. Choose **Edit & inspect → Ask one at a time**.

## A follow-up prompted by the failures

[Plan](REVISIONS.md) · [New controller runs](benchmark/revisions.js) · [Correction prices](benchmark/repairs.csv) · [Overlapping histories](benchmark/overlap.jsonl) · [Independent checker](benchmark/revisions.py)

An extra choice lets a person invert every follower while keeping the selected occurrence. On the same 3,072 cases it reduced the mean to 12.258 seconds and 3.329 activations. It applied in 451 cases. This is a post hoc repair for a known distribution. The individual, fixed-order route still won on 614 cases, or 737 with the reading charge.

Next we deliberately chose the first incorrect direct group. The cost from that mistake to the same question, including the wrong selection but excluding the second answer, was as follows.

| Repair strategy | Mean presses | Mean seconds |
| --- | ---: | ---: |
| Undo and reselect a saved alternative, original version | 5.75 | 13.625 |
| Undo and spell the previously unseen *quor* again | 14.75 | 75.0005 |
| **Change that group**, retaining *quor* | 2 | 2.6817 |

The cost of finding the error is missing. A four-letter new word makes the restart particularly expensive. The comparison reused the same error positions. Adding a visible repair option cost the no-error linked message script 29.775 seconds across all 21 messages with no extra activations.

In 1,024 independently generated edit histories, 903 contained later assignments to positions relevant to the old or revised group. In 687 histories the later assignments prevented 1,058 individual values from being overwritten. There were 882 visible revisions, 46 identical scopes and 96 different scopes whose entire effect was superseded by later decisions. Cancellation left the draft alone. The tests checked undo and redo when applicable. All are deterministic software checks.

## Boundaries

The tests use synthetic intentions, short English examples, exact matching and known answers. There is no semantic understanding test. There are no participant data, communication partners, physical device trials, usability results or head-to-head product trials. An expert board already configured for a person's needs may be better. A rare word, unexpected relationship or habit of editing out of order can change what works. [Related research](../workshop/FRONTIER.md) explains why access, authorship and effort require different measurements.
