# Can one extra switch press cancel a shared delay?

Study plan · December 29, 2026 · synthetic timing data only

The goal is to point at an unlabelled location in a normal application. Users can already use the exact recursive grid. A second path will provide faster *aiming* for someone able to time a press to a moving line. It must also let a person correct, zoom, abandon or switch back to the grid. It must never click on its own.

## Mechanism and prior work

[TBS³](https://www.yorku.ca/mack/icchp2022.html) and the [2024 point-select study](https://www.yorku.ca/mack/icchp2024a.html) explore moving bars and regions for one-switch pointing. [Nomon](https://arxiv.org/abs/2204.01619) provides evidence for learning a distribution of click times. In this experiment, keep the target fixed for three passes. The line goes right, down and left. A user makes one press per pass as it crosses the desired point. The sum of the first and last crossing times should be exactly one sweep duration. Half the excess in the observed sum is an estimate of the common timing offset. Subtract it from both coordinates. The claim concerns this particular code and its behavior, with no claim of historical priority.

## Frozen comparison

Use a 1512 by 982 point display. Use a duration of 4,800 ms, an initial 1,000 ms period and a tail of 2,000 ms on every pass. Implement in Swift and cross-check a separate implementation. Report missed passes as failures. Use integer millisecond presses, the display endpoints inclusive and nearest-integer point coordinates. Accept a final location only with all presses in the timing window and clamp the estimate to the display. No calibration record is stored.

Compare one location per trial under the following estimators, sharing the first two taps.

- Two passes with no correction.
- Two passes with the true mean delay of this condition, an advantaged same-condition calibration baseline.
- Two passes calibrated to a fixed delay of 250 ms, a stale baseline when the offset changes.
- Three passes with in-trial delay cancellation.
- Four passes, adding a reverse vertical pass, averaging independent opposite-direction pairs. This is an extra-time laboratory comparator.

Generate 2,048 independent uniformly sampled integer targets per condition with Mulberry32 seed 571240. Iterate delays 0, 250 and 500 ms, independent jitter half-widths 0, 30, 100 and 250 ms, and profiles in order steady, shift, drift and miss. Uniform continuous noise in the interval plus or minus the half-width is added per pass. The shift profile adds one trial-specific uniform offset in the interval plus or minus 200 ms, shared by all passes. The drift profile adds an extra 80 ms per successive pass starting at zero. The miss profile removes exactly one pass chosen uniformly among the four, including passes unused by a given method. Draw x, y, trial shift, missing index and four noises for every trial regardless of condition. Round once to elapsed integer milliseconds after summing the ideal crossing time, offsets and noise. For half-millisecond ties round toward positive infinity. Keep the random stream shared across every estimator. Treat a missing pass as a full wait until expiry and stop that attempt.

The primary endpoint is landing within a square of half-width 16 points centered on the requested point, inclusive. Also report exact hits, 4- and 32-point half-widths, mean and 95th percentile distance (maximum axis error for a returned point), rejected attempts, total presses and mean time through the last press or timeout. Include the time spent on lead-ins. Exclude entry to the mode, confirmation, pointer motion, application response and any corrective steps. Do not use these results for a speed claim against the grid. Separately verify all four display edges, translated origins, small regions, late input, held keys, cancellation, display changes and press-to-confirm separation.

## Interpretation

A shared delay guarantee says nothing about anticipation, visual tracking, fluctuations, target motion, reading, fatigue, attention, turn-taking, prediction of a bar or a real user's ability to operate it. Expect a calibrated two-pass method to be competitive or better when delays are stable. Report where the extra press or the sensitivity of the second coordinate hurts. A noisy point is a suggestion. No estimated coordinate or elapsed time conveys authority to act.
