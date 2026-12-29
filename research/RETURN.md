# When the next question needs a different form

Exploratory extension · 29 December 2026 · [first window plan](WINDOWS.md)

The window experiments all reached the binary information bound for worst-case depth. Looking for a failure after seeing that result, we constructed the following adversarial example. Begin with 01 repeated 30 times. Replace the one at position 30 with a zero. There are 15 distinct compatible repeats. Every question about the presence of a change or a rest within a contiguous window in the next 60 positions can separate at most one of them from the others. The longest path is 14 replies. This deliberately chosen example is a counterexample to extrapolating from the earlier families.

## Additional question

We propose asking when the entire observed arrangement first starts again. For a primitive repeating unit, the next exact occurrence of the whole strip starts immediately after one unit. This supplies an additional question about the future that is equivalent to a threshold on primitive period. It assumes the person can reason about recurrence, which may be much harder than checking one position.

Use ordinary interval questions when they can attain the binary information bound on depth, with a preference for a single position when sufficient. Otherwise split the possible returns at their median. Let the user decline that question format and continue with individual positions. Do not silently switch to a guessed meaning.

Compare these policies on the same recorded examples and an additional deterministic challenge set. For each even length 14 to 60, generate an alternating strip starting with zero and toggle each possible position individually. Test both complemented and original versions. Check the longest route, number of return questions, maximum number of point or interval replies, count of unit choices, and whether any goal is lost. Include a proof of what works at arbitrary lengths. Report the assumption that the operator can identify the first return and the consequences of failing it. The previous window data are development data here. We selected the alternating examples precisely because of the discovered failure. There is no independent validation or user study implied by these simulations.
