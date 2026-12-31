# When should a suggestion get the first turn?

Prospective follow-up after [matched controls](MATCHED.md) at [22f328e](https://github.com/nazeeh111/one-button/commit/22f328e). The keyboard saved time against the earlier keyboard with the small model. It lost on average in every corpus to a favorable ranked comparison with the same vocabulary. For example, the standard set took 145.063 seconds per phrase in simulation. The comparison took 139.052. Better choice timing cannot make up for all failures or remove recognition costs.

## Constraint

Move at most one command to the beginning of at most one letter-group menu per word. Keep every other action in the same order. Four contiguous groups always spell all lowercase letters. No promotions at the empty prefix or while selecting exact letters, no new menus and no changes to any output text. Keep a switch-accessible fixed order. Compare this policy with no promotions and promotion without a budget.

For a path that enters consecutive groups then selects an action, this guarantees at most one added first-pass interval plus half the extra time allowed for the first item. This applies even to a word absent from every model, an intentionally unhelpful answer and the slowest route. The guarantee is relative to the same path without promotions. No guarantee for corrections, extra cycles, hidden controls, changing the pace or the time someone needs to understand the choice. A path that revisits a prefix after a correction can see the same promotion again.

## Optimization

At each prefix, count the intended actions under the training vocabulary and frequency weights alone. Assume the first match is taken. Three times out of four a word is followed by another. Choose the best single action from the next-word, last-word, alternatives and exact-spelling choices. Compute weighted time saved for the matching choice, less the cost of displacing every earlier action. Either move that choice now, or wait and allow each child to spend its one promotion later. Compare with the best local decision at every depth. Resolve ties deterministically in favor of waiting. Use only the fixed unconditioned training dictionary to decide when and which command to promote. The words displayed in the application may still depend on prior text. The effect of that mismatch must be measured.

[Single-switch input modeling](https://www.yorku.ca/mack/icchp2012.html) and [unequal query cost](https://arxiv.org/abs/1606.02552) provide context. We optimize placement of an occasional action inside an existing complete keyboard. We do not claim a new coding theorem.

## Evaluation before deployment

1. Reuse the four scored sets and compare to [the matched visible references](MATCHED.md). Include the actual app's first-match policy. Check that all menu choices and all phrase outputs are preserved. Compare with an unbudgeted policy and the original fixed policy under the same offered words. Include the number of promoted menus encountered. Report losses, worst excess per word, and the charges for recognition that would reverse the result.
2. Test a new set consisting of 300 successive groups of six lowercase ASCII words from the first 1,800 words of the unused Edgeworth file including its header in the NLTK archive. No further adaptation on that file. Include failure counts. Use the same exact timing model and compare to the same matched references.
3. Check every training decision and the optimum in a separate implementation. Evaluate non-dictionary spellings using 256 independent four-to-eleven-letter strings from a fresh seed 814207, with the same generator as [the first test](GROUPS.md). Resolve every letter exactly, including any coincidences with known words. Check the bound for arbitrary continuations by inspecting the complete set of promoted prefixes. Also test cancellation, switching to fixed order and editing an earlier group with the current build.
4. Do not assume the result justifies changing the default. Keep the zero-promotion policy. Distinguish available improvement, idealized simulation and completed implementation.
