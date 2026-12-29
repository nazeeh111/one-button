# A follow-up prompted by 29 questions

Plan · 29 December 2026 · software simulations only

The first [continuation run](https://github.com/nazeeh111/one-button/tree/5927e8e3a8ca65501df3c211a5796e48da35c8af/research/results) found a 29-question path. One bright shot among many dark ones makes it hard to learn a repeating pattern by asking about a single future shot at a time. Many questions only distinguish one candidate.

Let a question ask whether a specific contiguous window anywhere in the next n positions contains an accent. Permit asking about a rest too. Maximize the size of the smaller answer group. Among ties prefer the shortest window, then earliest start, then an accent. This includes the earlier one-position questions. A larger window can be harder to understand. A correct answer reports presence or absence across the window and supplies no additional labels.

Re-evaluate the same 8,166 small strips and 1,752 single-accent strips as an exploratory comparison. Add a separate deterministic stress set. With the studio generator at seed 607159, generate 20 examples per length 13–60. Use a single rest in an otherwise solid strip, two distinct uniformly selected accents, an initial block of identical bits followed by a different one and then the starting bit, or a primitive or reducible short repeat. Cycle through these four families five times per length. Ensure each example is nonconstant. Use exactly the same candidate weights as the first run. Test every compatible repeat.

Count answers, longest paths, total positions queried including repeated ones, maximum window, and the number of strips where the worst-case depth is above the unrestricted binary information bound. Compare a cost of one unit per reply plus a variable cost for every additional position in the question. Report the break-even point and at least one case where simpler questions win, if present. Verify the single-accent depth mathematically. Check a direct enumeration of windows separately. Keep the individual-question route in the studio. Do not claim that a simulator can decide how hard a particular question is for an individual.
