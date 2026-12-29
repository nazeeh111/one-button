# Pointing and choosing on an unfamiliar screen

Follow-up design · December 29, 2026. This work follows the observed failure of three-pass pointing in [the first study](SWEEP-PLAN.md). This is a repository design record, with no prospective participant registration or human data.

A person can recognize a control before knowing its name, hierarchy or shortcut. Test whether pressing at the same visual event on a control several times can identify it among 64 visible controls, without knowing the person's average response time. A second goal is recovery when one press lands arbitrarily early or late. This is a conditional engineering guarantee. A person who cannot track motion should retain direct access through stable scanning and a reversible grid.

## Freeze the mechanics first

1. For a point, try four passes. Move right, left, down, up. If the delay in milliseconds on pass i is a + b i plus noise, the difference of the two opposite-pair sums estimates four times b. Correct both axes. Use the original display, timing, seed and full 48 conditions from the first study. Preserve its results. Test all 256 four-pass sequences of signed coordinate axes with exact rational arithmetic. Among sequences that identify both coordinates for unknown offset and linear drift, minimize the largest sum of absolute reconstruction coefficients on either axis. This measures worst-case amplification of bounded noise in time units.
2. For a visible choice, use a small ring with a repeatable contact event. Give each of 64 choices a different sequence of desired press times. Start with the paired code [p, 7−p, q, 7−q], where p and q range independently from 0 through 7. Time slots are 440 ms apart with 1200 ms lead and 2400 ms tail at normal speed. Use a per-pass error envelope of ±160 ms. Accept a candidate if a line of any intercept and slope could pass within the envelope of the observed offsets. Ask for more only while multiple candidates remain. Return to a conventional choice if none remain, a pass is missed or the code ends ambiguously. An answer always proceeds to a separate review. Time cannot grant consent.
3. Optimize a suffix for an optional single-error-correcting code. One arbitrary badly timed press may be ignored. A missed press that never arrives is an interruption. Verify every pair of complete schedules under every possible pair of ignored coordinates using exact inequalities in a second implementation. The length and schedule are design decisions to be frozen before measuring synthetic cases. Cover all smaller subsets by inheritance. Include bounds and a constructive failure outside the assumptions.

## Evaluation after design

Compare uncorrected sequential scan time, the fixed groups, and both ring modes separately. Use fresh 5-, 12-, 24-, 40- and 64-item permutations with targets chosen uniformly. Use 512 targets per size and profile. Use a single Mulberry32 stream with seed 620847 and iterate sizes in increasing order, then profiles in the following order.

- Stable response at 250 ms with independent uniform noise of half-width 50 ms.
- New common offset per target, uniform from 100 to 600 ms, and per-pass slope uniform from −70 to 70 ms with independent uniform noise of half-width 160 ms.
- The same drifting model, replacing one of the first three press times with a uniform random in-window time.
- A quadratic timing change of 42 ms times the square of the pass index, starting at 100 ms with jitter of half-width 100 ms.
- A common 250 ms with independent jitter of half-width 340 ms.
- Two distinct replacements, first among positions 0 and 1 and second among 2 and 3, otherwise the same as the drifting model.
- One lost press among the first three, otherwise the same as the drifting model.

Draw a fresh permutation by descending Fisher–Yates, a uniform target identity, the shared offset, slope, two indices, two replacement times, then one independent jitter sample per position in the full protected code. Reuse each draw across methods. Round complete tap times to the nearest millisecond, ties up. Explicitly count exact suggestions, wrong suggestions, no answer and interrupted attempts. Count delivered taps and elapsed time until proposal or stop, including lead-ins and timeouts. Report fixed midpoint scan costs as ideal traversal references, with no reading, errors or motor delay. Exclude the common entry and confirmation for each method. No live hit or completed-task rate can be inferred. Also exercise actual controller inputs on unseen geometry, visually duplicated controls, revised content, permission loss, exact action review and user corrections.

Prior art includes [Nomon](https://pmc.ncbi.nlm.nih.gov/articles/PMC2760780/), [its longer evaluation](https://arxiv.org/abs/2204.01619), [Huffman scanning](https://pmc.ncbi.nlm.nih.gov/articles/PMC3828203/) and [two-bar pointing](https://www.yorku.ca/mack/icchp2022.html). The research contribution to test is the explicit timing-error model, decoder and checkable schedule. Testing a new design does not establish priority or superiority to these systems.
