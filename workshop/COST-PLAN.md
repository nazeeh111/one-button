# What if options cost attention?

Exploratory follow-up to [the prefix protocol](PHRASE-PLAN.md). First held-out replay complete. Of 384 new synthetic projects, 121 were slower with a half-second-per-additional-choice surcharge using the attention objective. Unconstrained response grouping is not the answer to that risk. Keep these results.

## Two simultaneous limits

Suppose the director chooses a reading cost d per extra alternative above two. Model a menu of m choices with a surcharge of (m − 2) times d. At every selected prefix, require both

- total ideal scan time at most that of entering exactly those replies one at a time with the same ordered predictor
- total scan time including this surcharge at most the one-at-a-time scan time plus **one step for the entire dialogue**.

No reset on undo is free in the claim. State separately the time spent making mistakes, looking at details, setting parameters, undoing and approaching the menus. No silence or automatic decisions. A binary menu remains feasible. This models a particular cost of inspecting alternatives. Charge d once per extra available option regardless of which option is chosen. It does not measure any person's reading time. The two limits imply a bound also for any constant or variable cost in the interval from zero to d.

Retest all 384 cases with d of 250, 500 and 1,000 ms. Keep the local objective of the earlier attention arm. Report modeled waits, extra choices, presses, how often charging for extra inspection reverses the advantage and the worst paid loss. Separately replay every case on the actual app controller at its standard pace. Count waking up, entering the lesson and the separate review. Repeat with an intentional wrong first choice in the first menu with a multi-answer alternative. Recover with a whole-group undo. Test other device paces, restart, late and extra inputs, and a changed mind. Replaying the earlier admitted cases does not make this a new holdout.

## A use outside the grid

Apply the same prefix compiler to choosing a text revision line by line. Each line accepts the original wording or the proposed wording, without needing the accept or reject of any other line. A one-to-one editor also offers a deterministic spelling route for a new wording. Keep all offered phrases explicit and permit complete refusal. The order model starts with the same prior for each line and learns whether the person tends to adopt a suggestion in this draft. It can adjust the order but cannot choose. Check positions and versions using the host's original pair of texts. Offer no network operation, link activation or executable payload. Save only after explicit review.

Use 64 independent trials per length and family. Lengths are 8, 16, 32 and 64 editable units. Families are constant accept, constant decline, uniform unpredictable answers, alternating answers with random starting point, runs switching with probability 0.12, and independent answers with probability 0.85 of accepting. One stream uses seed 684015. The initial model is Beta(2,1) on acceptance. Include the obvious whole-list accept-all or decline-all shortcut as a very strong baseline when it exactly fits. For mixed cases also give a pure oracle one press per minority row plus one for final confirmation, no search or pointing cost. Compare grouped and ungrouped interaction, costs of reading alternatives and exact textual agreement. State which methods were informed by the task. Do not treat a correct combination as evidence the proposal is true, safe or useful.
