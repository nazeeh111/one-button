# Checking a remembered meaning

*Follow-up protocol · written before implementing the checker or generating its outcomes*

After project two, a change of rule made memorized choices unreliable in [our transfer simulation](TRANSFER.md). An intervention helped when the simulated director already knew where the error was. Can the studio ask for the right evidence itself?

## Testable claims

1. If the intended selection is among the declared alternatives and answers are consistent, the quick check must recover the intended selection even after the rule changes.
2. With an allowance of one incorrect answer, every completed in-language transcript with up to one flipped answer must give exactly the intended effect set. This includes a flip on the final question. Discarding any such case or returning an ambiguous set counts as failure.
3. If the remembered result is still right, the evidence needed to distinguish it may cost less than learning from scratch. Measure the sign and size separately for changed intentions. Expect a cost for checking stale advice. Test whether exploiting the relationship between examples saves questions relative to asking twice and resolving ties.
4. The guarantee cannot extend to arbitrary selections. Measure those misses as well. Demonstrate a failure when two answers are flipped.

## Inputs and comparisons

Use the existing seeded generator in `src/domain.js`, seed 931728. Draw 96 new films for each of 6, 12 and 24 shots, in that order. Independently draw each field using its finite domain. Randomize the starting shot. Draw an original rule uniformly among the 21 film rules, a second uniformly among the 20 remaining rules, and one independent coin per non-starting shot for an arbitrary selection. The anchor is included. Enumerate the effects in a separate reference implementation. Use a move that changes every selected position. A distinct rule can still have the same effect on one particular film. Keep these cases. Report the frequency.

Test four policies on exactly these instances, with both the original and the second intention.

- **Quick** prioritizes a short set of checks for the original result. No wrong answers are expected.
- **Fresh** uses balanced questions without consulting the original result and expects no wrong answers.
- **One slip** uses the same original result as Quick. It permits a single wrong answer. After contradictory evidence the algorithm may change question strategy. It must keep every outcome still possible.
- **Ask twice** asks each Fresh question twice and resolves disagreement with a third answer. With perfect responses its length is exactly twice Fresh. One injected mistake adds one answer.

Also run the one-slip algorithm without advice to isolate the value of carrying a prediction. For each one-slip policy inject a single flipped answer at every position along its truthful path and answer truthfully thereafter. This covers every possible first-error position for a deterministic protocol. Count directed paths separately from films. Report exact successes, mean questions without errors, maximum questions, errors and total checks with errors. For Quick and One slip, measure exact success against the arbitrary targets, stratified by whether the target is in the language. No truncation, tuning or dropping of difficult instances. Record any solver fallbacks.

These counts are **membership answers**. They omit viewing time, scan delays, navigation, leaving the lesson, saving, review, correction and authorization. A wrong menu action outside Yes or No, an incorrect interpretation of the anchor, inconsistent intent or an incomplete host model is outside the assumption. No inference about human effort, attention, comprehension or safety is warranted. Keep manual selection, preview and a separate final approval in every version.

## Reproduction and falsification

Publish a per-instance table with alternative masks, selected target, prediction, answers, changed cases and all first-error branches, plus summary data and source. Check certificates with a separate implementation that takes no advice from the question strategy. For small instances independently solve the exact covering problem and compare the truthful cost for the predicted result. Include a concrete example that requires fewer questions than duplicating a shortest error-free check, if one exists. Treat any pre-specified failure as a failure. Document changes if required for correctness.
