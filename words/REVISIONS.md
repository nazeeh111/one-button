# Change the first decision without losing the next one

Follow-up after the [message experiment](STUDY.md) at [a87d675](https://github.com/nazeeh111/one-button/commit/a87d675). That test found 615 presses with links, versus 654 for independent edits. The larger gain came from local editing. When an incorrect direct group was chosen, the measured average cost to reach the same question again was 13.625 modeled seconds on the 3,072 generated cases. This already assumes the replacement word was saved. For a name the computer has never seen, even perfect Undo can require entering the name all over again.

## Preserve subsequent choices

Keep an ordered ledger in the open draft only. Each selected change fixes a replacement and the positions that should receive it. All positions are aligned to the original spans. Revising a scope edits one prior assignment. It does not rerun later decisions using a new prediction. A later assignment to the same span wins, even if someone changed it back to an earlier value. Replaying the ledger must preserve every later explicit assignment. The latest 64 changes can be inspected. Fold older ones into the in-memory base. No ledger may enter a saved example or a public file.

A correction can be canceled before it changes the draft and undone after. Do not silently revise saved examples when the current draft changes. When an early word is now much longer, check the size of the actual final draft. A revision must leave a legal message.

## Follow-up tests

- Keep the earlier wording benchmark available using the original menu arrangement. Rerun all seven-message scripts with the new options present. Charge their cost even when the writer does not make a mistake. Preserve results for the original interface.
- Replay all 3,072 non-exhaustive cases from the earlier mask benchmark. Introduce the identical direct error, then reopen the last proposed scope with a single visible repair choice. Use the earlier deterministic target route. Verify the message exactly. Price the shortcut and the earlier undo path. Deliberately test a *new* replacement spelling as well. The spelling may be kept only in the current draft.
- Generate 1,024 previously unscored overlapping edit histories with a fresh seed of 111207. Select 3 to 12 copies of the same word. Replace an arbitrary subset containing the first. Make between one and five later explicit edits to individual positions, allowing repeats, reversal to the original and changes to punctuation. Revise the first scope arbitrarily, including complete reversal. Verify every final value against a second implementation with no knowledge of the production learner. Check cancellation, undo and redo, report the overlapping cases and the number of overwritten positions. Also test a history that exceeds the memory limit.
- A different problem arose with independent and adversarial masks. Keep an optional deterministic mode for the person who prefers a single choice at a time. Compare a visible reversal of all follower decisions on the earlier cases. Reversal leaves the chosen anchor intact. This is a post hoc test on a known failure mode. Do not present it as evidence for a new distribution.

The goals are exact wording, preserving revisions and measuring the explicit cost of correction. None of these tests establishes human performance.
