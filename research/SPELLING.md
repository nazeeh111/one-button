# Do suggestions earn their place in the scan?

*Prospective follow-up, after releasing [v0.1.0](https://github.com/nazeeh111/one-button/releases/tag/v0.1.0) and spelling an unfamiliar message through the live editor. No candidate keyboard results have been generated.*

A word suggestion can spare many activations. Every wrong suggestion can also stand between a person and the intended letter. Keep every letter in a fixed place. Let the computer spend a limited amount of scanning time on a shortcut. A successful shortcut can make more time available later. Can this reduce effort while putting a concrete limit on the delay of bad predictions?

## Data locked before evaluation

Use all 500 lines of the [MacKenzie and Soukoreff set](https://www.yorku.ca/mack/phrases2.txt) for evaluation only. Fetch the [authors’ description](https://www.yorku.ca/mack/RN-PhraseSet.html) for provenance. Strip surrounding whitespace on each line, lowercase, join with LF and include a last LF. The resulting UTF-8 SHA-256 is `4a0fdb068f4e6f3db0c713c51aa7a0dd15c50bc530bf628a95c630341fba7650`. There are 14,310 characters excluding newlines and 2,713 words, a small difference from the counts in the historical description. Use the checksum to identify the test version. Do not modify or train on these phrases. Publish numeric results indexed by line. Keep the downloaded text separate from the distribution.

Use the original fixed v0.1.0 English counts trained on [83 messages](../training/phrases.js). Use an interpolated character model with nonzero probability for unseen symbols and suffixes up to length four. Candidate word endings require an existing matching prefix. Permit at most two offered shortcuts, with different initial characters. A shortcut must name every character it appends. The scored action is an append only, with no silent whitespace, replacement, publication or voice output.

Also use the following original, deliberately uncommon strings as a small challenge. The question behind this set is whether a user who gets little useful help must pay for predictions on every character.

```text
zig
quokka
xzzy
vellum fjords
waxwing
xylophone
zqv zqv
kip vext
fizzbuzz
wry quartz
joyeux
glyph
twixt two crags
nymphs
vqzqjx
za za za
equinox
quill ink
puzzling ivy
waltz by dusk
```

## Conditions

1. **Original.** The v0.1 writer with letter groups, direct Space and its existing next-word completions. Use a completion if its full appended text matches and is longer than one character. This gives the simulated director perfect foresight about those suggestions.
2. **Rows.** A persistent row and column keyboard with no shortcuts. Space is first. Keep the five existing alphabet groups and their internal order. Each letter otherwise needs two activations.
3. **Always eligible.** Rows with the shortcut policy allowed to insert zero, one or two suggestions directly after Space. It can always consider two.
4. **Limited.** The same policy with a time budget. Start with two scan intervals. Credit 110% of the fixed-row cost of the entered text and debit the actual ideal scan time. A candidate menu must be affordable even if no suggestion is used. Cap credit at six intervals. Do not remove or reorder a regular choice.
5. **Ranked.** As an additional comparison, reorder both fixed rows and their letters by current probability to minimize expected scan time within each level. Include Space as a single-choice row. This strategy may move the scan across the alphabet in an unfamiliar sequence. Give it error-free recognition. It can be implemented as a simulated scanner ordering without a second UI.

For shortcut choice, estimate the gain from appending each candidate against entering it on Rows. Include avoided presses valued at one scan interval apiece and the delay of the other choices. This is a one-step forecast. Candidate probabilities, their estimator and the menu optimizer will be released. The safety bound must be independent of those estimates. Preserve the first run. Report later revisions separately if needed.

## Endpoints and failure cases

Start inside each empty writer at 1.6 s per choice, 0.65 s extra on the first one, with an activation to start scanning. Choose each target halfway through its displayed window. Finish with Done. Use the production scanner. Ignore search, reading, preview and device latency. For each method verify the final text character by character. Failure to complete a phrase counts as a failure. Report total activations, elapsed scan time, corrections, characters on shortcuts, direct shortcut acceptances, exact outcomes, slower phrases, median and worst changes. Compare paired phrases, including every loss.

The primary comparison is Limited versus Rows on the 500 phrases. Check the same measures on the uncommon challenge. Use the original writer to isolate the benefit of removing one navigation layer. Use the unconstrained and ranked variants to expose the cost of a time guarantee and the value of moving the scan. Publish changes separately by policy. Do not pool the challenge with the external data.

**Deliberate mistake.** On each run at the first boundary at or beyond half the target, insert a wrong letter, then remove it and continue. Use x unless the intended letter is x, then use q. If the last shortcut reaches the end, insert the mistake before Done. Include the mistake and repair. Preserve the answer before the mistake. This is a controlled error, not an estimate of typical errors.

**Guarantee to check.** On every uninterrupted case-sensitive run of supported plain symbols, at a fixed speed and with ideal midpoint selections, check each prefix against 110% of the fixed row and column scan cost plus two intervals. This bound pertains to the time to append text. It excludes wake, correction, case switches, settings, Done, audible cues, timing ambiguity, missed cycles, thinking and actual wall-clock time. Compare complete tasks separately. Stress the invariant across timing settings, adversarial letters and intentionally ignored suggestions. The bound must hold even when a suggestion is poor. Letter locations and draft contents must be unaffected by accepting a wrong prediction and immediately undoing it.

**No human outcomes.** These are software simulations. A short path can cost extra attention. Report a sensitivity analysis adding 0.5 s, 1 s and 2 s of non-overlapping recognition time at each menu with suggestions. Keep a fixed-order alternative and direct character correction available.
