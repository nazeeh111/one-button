# What would make the meanings disagree?

Follow-up defined after the [paired-document study](PLAN.md) and [missing-value study](EXCEPTIONS.md), before evaluating this option. Reuse the same synthetic tasks. This is exploratory.

Two rules that agree on every example so far can disagree in a new document. A person can wait, choose a named selector, or deliberately ask for a small *invented* case where the outputs would differ. The case must come entirely from public symbols. No fragment of the current or earlier text should enter its construction. It must be marked as invented, optional and undoable, with a visible way to decline it without changing the existing interpretation. It must never appear in the document.

## Testable claim

For the current grammar, without backups, field selectors form a finite class. Construct a small set of legal test lines that separates *every pair* of distinct selectors on every form unless both always fail. The only expected permanently unavailable selectors are word selectors under numeric normalization, and numeric selectors under the ASCII initial transform. Bound the alphabet, width, length, and allowed syntax to those of the actual interpreter. Show why this works, then independently check every pair under every form in Python. When a backup exists, only offer a disagreement observed on the test set. Do not claim completeness for those cases.

## Comparison

Starting with every rule left after document A, use the ordinary answer to a minimax question on the public test lines until all separable choices resolve. Construct the prompt without the hidden target or the B document. Prefer a short example in ties. Provide the target only to an oracle deciding the answer from the shown outcomes. Check the retained choices against the hidden selector, then apply to B. Count the number of cases and unresolved fields, simulated choices and midpoint costs now and later. Compare optional challenges, direct selector choice, deferred disambiguation on B, and simply guessing. Show the cost of asking too early. A selector can be more expensive to specify than to leave open forever. Count individual failures and cases of harm in a reversal condition where the old answer is deliberately changed to a competing selector on document B. Preserve output vectors even when a missing value hides a disagreement in the rendered line.

This is a study of formal alternatives and simulated answers. The person's intentions may lie outside the grammar, and a test example may be difficult to read. It cannot certify the person’s future intent. Spelling an exception, skipping the question, returning to the source, and explicit approval are part of the task.
