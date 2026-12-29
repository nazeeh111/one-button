# Can two choices at once remove the cost of rereading?

Follow-up experiment · 29 December 2026 · simulation only

[Grouped correction](PROOFREAD.md) needed fewer replies than individual checks but showed 73,365 positions instead of 53,472. At an extra second for every appearance its aggregate time was slightly worse. We saw these results at [f52cf6e](https://github.com/nazeeh111/one-button/tree/f52cf6e) before designing this comparison. All 1,344 cases are reused as development cases.

## Change to the question

Show two positions. Offer four complete answers giving both intended values. One answer asserts **both** values, regardless of which was displayed first. This asks the operator to make a stronger statement than just correcting a single row. The intended binary values remain constant across replies. At most one whole reply can be wrong, even if it misstates both values.

Use the editable positions in presentation order. Pair the first and second, third and fourth, and so on. Pair the last with the first when the length is odd. Finish by pairing the second and third, fourth and fifth, and so on, closing the cycle. For two positions show the same pair twice. Ask twice individually for one. Each position appears twice. A reply to a later question may disagree with the earlier one. Consider both explanations of a discrepancy and ask for another answer if the result is still ambiguous. Never silently select a majority independently on two conflicting items if no single faulty answer can explain both.

Put the current prediction first. Update the prediction for positions just answered. Order alternatives by changing the first, the second or both, in that order. Where a pair contains one fresh item, rank changing that item ahead of changing the repeated one. Every answer names its exact effect on both items. The scanner and midpoint rule are those of the first comparison.

## Tests before defaulting to this method

1. Test whether clean routes always attain the minimum number of replies under the two-item limit, whether they show every row precisely twice and whether every one-answer fault still recovers the target within one extra question. Give a proof or counterexample. Enumerate all answer strings for small problems directly. Check locks, empty cases, an impossible transcript and a plausible undetected mistake outside the allowance.
2. On the 1,344 development cases reuse the exact recorded starts and intentions. Add a held-out deterministic stress test. For n from 1 to 60 and j from 0 to 9, draw n fair start bits with the studio generator starting at 728351. Then flip each independently with probability j/9. Include every position. Inject each possible false answer at each step on the clean route, with true answers afterward. Report clean and mistaken answers, recovery, exposure count, times, and a comparison to both individual and group correction. Compare total time and counts of worse cases, not just mean percentage. A separate checker should recompute results from the recorded cases.
3. Verify a per-route time comparison against the one-at-a-time policy under zero reading cost using the default parameters, then sweep all available step and first-item settings. Also model one additional second per position shown, a separate penalty per paired decision, and a missed cycle. Report how much extra search would erase the group's time gain. Reading four complete choices may take longer than reading two, even though the number of appearances of each source item is identical. No human or hardware outcomes will be inferred.
4. In the studio allow full freedom over which editable positions are selected, without silently including an anchor. Make group questions understandable with an unknown proposal. Permit inspection, a change of answer and an explicit choice to do nothing. Require a separate preview and confirmation before committing any edit. Check local file use as well as creative work, including exclusions. Use the verified 0.2.0 installation as the reference for preservation, replay and exports.

Release only a procedure that can be explained, tested in the actual editor, and declined. Keep the simpler single-item check available. A simulation cannot determine which method suits a person.
