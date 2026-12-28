# Checking the choice at a boundary

This follow-up was designed after inspecting the timing results in the main simulation. It uses fresh random seeds. The hypothesis is that a short clarification after the scan moves can reduce unintended selections. The extra waiting and extra presses could outweigh the benefit.

When a press arrives within the first 240 ms after the highlight changes, offer the previous and current labels, followed by Cancel and Rest. The first item after a new menu never triggers clarification. The clarification uses a floor of 2200 ms and a first-item extension of at least 650 ms. It has no further clarification. The system does not silently substitute a previous choice.

Use the pre-recorded relative-task traces, all four conditions of the controller, 16 fresh timing seeds, three scan speeds and the same three delay families. Couple primary target response and skip draws by seed, turn and attempt. Simulate the extra press on the clarification screen with new independent timing noise from the same delay family. Record wrong selections, cancellations, additional prompts, accepted presses, total time and automatic wakes. A cancellation requires a fresh attempt at that choice. Bound reattempts and count unfinished choices. Straying by more than a slot may put the target outside the pair. A simulated user who recognises this aims for Cancel.

This is a conditional risk calculation on the demands of ideal navigation. No mistaken action is enacted on a user's behalf. Unmeasured cognition, recognition and fatigue could change the result. Prompts are optional. Do not infer a default for people from these artificial distributions.
