# Pointing through time with one switch

**Research preview · simulated input and software checks only.** No participants, clinical assessments, physical switches or private interaction histories were used. No measured gains in human independence, speed, comfort or reliability are claimed.

[Try a correction](https://nazeeh111.github.io/one-button/desktop.html) · [Source](../Sources/) · [Run the checks](../README.md#reproduce)

Can someone select an unfamiliar object by watching only that object? Our approach separates *describing the target* from *authorizing the action*. Timing offers evidence about a location or a control. The host displays a proposal that can be checked, rejected or repaired.

Three results are narrow enough to test independently.

- A small set of timing schedules distinguishes 64 visible symbols in at most four received presses under an unknown constant offset, linear drift and bounded jitter. A second mode uses up to eight and tolerates one arbitrarily mistimed **received** press.
- For pointing, changing the order of four passes cancels both common delay and linear drift. The selected order ties for the smallest worst-axis amplification of bounded error among all 256 four-pass, axis-aligned designs studied.
- A learned grouping of a conventional scan can put a hard limit on the additional modeled time for **every** control. The learned distribution helps with repetitive goals and can lose to a nonlearning partition with uniform or deliberately surprising goals.

## What came before

[Apple Switch Control](https://support.apple.com/guide/mac-help/use-switch-control-mh43607/mac) already offers broad single-switch computer control. [Nomon](https://tamarabroderick.com/files/nomon_tech_report.pdf) and the [longer Nomon evaluation](https://arxiv.org/abs/2204.01619) are important precedents for distributing time-based indicators across arbitrary targets and inferring selections from noisy timing. [Huffman scanning](https://pmc.ncbi.nlm.nih.gov/articles/PMC3828203/) uses predictive distributions in switch communication. [Two-bar scanning](https://www.yorku.ca/mack/icchp2022.html) and [the follow-up comparison of pointing techniques](https://www.yorku.ca/mack/icchp2024a.html) study automatic spatial scans. [Hybrid Computer Use](https://microsoft.github.io/Hybrid-Computer-Use/assets/Hybrid-Computer-Use.pdf) combines different ways to operate software.

The contributions evaluated here are the particular constraints, schedules, decoders, correction path and integration. There is no priority claim and no head-to-head human comparison with these systems. The demo does not need to learn a person's timing distribution. Personalization elsewhere in the application changes suggestions, menu partitions and reusable routes.

## 1. An address for a visible control

Think of a ring closing around a lamp. The ring has its own timetable. A user presses each time that ring closes. The relative intervals can identify the lamp even if every press arrives late. Multiple rings can move at once. The user never needs to know the code.

Let the target be symbol j, the pass number i starting at zero, the assigned contact time s, and the received time t. Time restarts for each pass. In milliseconds the model is

    t[i] = s[j,i] + a + b × i + e[i]

Here a is a common offset, b is the change per successive pass and the ordinary error e has magnitude at most 160 ms. Both a and b are unknown. The model concerns drift **by pass number**, not necessarily by elapsed wall time. In protected mode one received time may violate the error bound arbitrarily. At normal speed each scheduled contact is 1200 + 440 times its slot number, in milliseconds. Slots run from zero through seven. Only events arriving within the round count. An expired round stops. Early presses rejected by the input guard, repeated contacts, missing releases and extra physical activations that shift the intended sequence are outside the claim. Slower modes multiply all time limits and slot times by the same scale.

### Construction and proof

Number the 64 targets from zero. Write j = 8q + p with p and q in 0 through 7. The first four slot numbers are [p, 7−p, q, 7−q]. The ordinary decoder can often stop earlier. The protected decoder can ask up to four more times. The [deterministic search](design.js) appends slots in increasing weighted time cost, rejecting schedules without a separation witness against every earlier schedule. It placed 2, 29 and 64 symbols at lengths 6, 7 and 8 respectively. Those are greedy search results, not lower bounds on length. The [1,230-byte table](../Web/rings.json) was frozen before the synthetic task evaluation in commit `3e08844`. No human data trained the table.

For a candidate, subtract its scheduled times from the taps. Call the remaining observations r. A candidate survives if an affine line in the pass number fits the observations within the error bound E, after an optional single omission in protected mode. For any two retained observations i < k, the possible slopes are the interval

    (r[k] − r[i] − 2E) / (k − i)  through  (r[k] − r[i] + 2E) / (k − i).

All intervals must intersect. This test is sufficient. At a common slope, the feasible intercept intervals overlap pairwise, so they have a common point. The [JavaScript module](../Web/rings.js) intersects slope intervals by integer cross multiplication. The [Swift implementation](../Sources/Timing.swift) instead checks all triples. A triple fails if its middle residual differs from linear interpolation of its endpoints by more than 2E. The feasible regions for offset and slope are convex strips in two dimensions. By the planar Helly theorem, feasibility of every triple suffices for the whole collection. With one omission, a single index must occur in every failing triple.

Suppose the same observation could represent two symbols. Omit the union of their alleged bad positions. This deletes at most two indices. On the others, subtract the two fitted models. The difference between the two schedules must lie within 2E of an affine line. The [independent exact checker](certificate.py) proves that this is impossible, using rational arithmetic on the schedules alone.

| Symbols | Passes available | Arbitrary bad press | Separations checked |
| ---: | ---: | ---: | ---: |
| First 8 | 3 | 0 | 28 |
| 64 | 4 | 0 | 2,016 |
| 64 | 8 | 1 | 56,448 |

The last count is 2,016 pairs of symbols times 28 ways to remove two positions. Removing fewer positions cannot help a collision. Every subset inherits separation. The true symbol stays in the candidate set for each valid prefix, so stopping early when only one candidate remains preserves this guarantee. The count concerns the **visible marks**, not the number of commands in the computer. One mark can lead to a second list for overlapping controls. It excludes starting, reviewing and approving.

**The boundary is real.** For the first three passes of the first eight symbols, increasing 160 ms to 165 ms permits a collision. The schedule difference between the first two symbols is [−440, 440, 0]. Its deviation from the line through the first and third values is 660 ms in the middle. Shifting that line up by 330 ms makes the maximum deviation 330 ms. Splitting the deviation evenly between the two hypotheses gives 165 ms each. The certificate checks this example.

### Correction without throwing away the work

Three received times of 1890, 2110 and 1450 ms can look like symbol 4 even when the user aimed at symbol 1 and pressed early on the second pass. In [the trial](https://nazeeh111.github.io/one-button/desktop.html), **Watch a correction** replays this ambiguity. Explicit rejection rules out the wrong mark. The decoder reopens every other possibility with one omission allowed. It keeps all observations as evidence about the possible targets. Then it assigns the surviving choices fresh contact times. The person can return at a different pace. The list is always available as a fallback.

#### Keep the choices and reset the clock

[Follow-up plan](REPAIR-PLAN.md) · [Original failure](repair.csv) · [Paired retest](repair-reset.csv) · [Fresh draws](restart.csv) · [Recovery code](../Web/rings.js)

In the first implementation a person who rejected a Quick proposal continued the same timing trend. We tested every target in every set size from 2 to 64. A deliberately replaced press took one of three fixed times in each of three positions. Of 18,711 attempts, 1,156 were already correct. For the other 17,555 the method recovered every target with an unchanged clock. But adding a 480 ms shift after the interruption gave **4,533 wrong proposals** and 5,434 abstentions. We published this failure before retesting the new approach.

The key observation is conditional. Suppose the person keeps the same target and correctly rejects a wrong Quick answer, or Quick has no candidate. If every press had fit the ordinary timing bound for the intended target, that target could never have been eliminated. So under the single-outlier model the exceptional press must already have occurred. Recompute the possibilities for the original prefix under the wider model and remove the explicitly rejected target. A unique survivor is ready for review. Otherwise the remaining candidates can use a completely fresh offset and slope with ordinary jitter, because the allowed outlier has already been spent. Both clocks are independent. An extra outlier violates the model.

| Recovery policy on the same failed attempts | Mean extra contact taps | Correct after timing shift |
| --- | ---: | ---: |
| Continue the original timing trend | 2.29 | 7,588 / 17,555 |
| Keep surviving choices, fresh timing | 3.87 | 17,555 / 17,555 |
| Restart protected from the beginning, no further errors | 6.21 | Fresh-start cost reference |
| Restart Quick from the beginning, no further errors | 3.97 | Fresh-start cost reference |

The practical savings against a clean Quick restart are small. The result of interest is error recovery with a new clock, and a bound of at most four additional contacts. The menu and decision to correct are excluded. The [follow-up](repair.js) reuses the motivating inputs. The restart costs come from separate uncorrupted attempts at the same target, with the initial clock. No claim about time or fatigue follows.

A separate [fresh-clock generator](restart.js), seed 9417003, used all 6,237 combinations of size, target and initial outlier position. It sampled independent offsets, slopes and jitter before and after the break. The initial attempt succeeded on 719. All remaining 5,518 were recovered under the model. In two of those cases a single possibility remained without another press. For the other 5,516, replacing the first new tap again gave **914 correct, 2,264 wrong and 2,338 abstentions**. Swift and JavaScript agreed on all 11,036 post-interruption outcomes. The Mac and web apps keep explicit review and access to the list.

#### Why ten remaining choices fit in three presses

Let the second difference of three times be the first plus the third minus twice the middle. It removes any affine offset. Independent errors bounded by E can change this contrast by up to 4E in either direction. All intermediate contrast values are achievable. Two triples with the same contrast differ by an affine line. Thus, in the unbounded-offset model with observations available and no side information from window edges, contrasts must differ by **more than 8E** for unconditional separation. With E = 160 ms that gap must exceed 1280 ms.

A schedule spanning at most 3080 ms has second difference between −6160 and 6160 ms, a range of 12320 ms. Eleven symbols would need ten gaps totaling more than 12800 ms. At most ten fit. With k choices and rank j starting at zero, take c = 330 × (2j − k + 1) milliseconds. Assign three waits of max(c, 0), max(−c, 0) and max(c, 0) on top of the lead-in. This places contacts in the allowed range for k up to ten. Consecutive contrasts differ by 1320 ms. The construction attains the bound in this model. Larger sets use two complementary pairs. The exact checker tests all **43,680 pairs** over all set sizes 2 through 64. These conclusions exclude adaptive schedule designs, erasures and real-world tracking behavior.

### Fresh simulated tasks

[Design record](RING-PLAN.md) · [Generator](rings.js) · [All 140 rows](rings.csv) · [Second decoder replay](Replay.swift)

There were 17,920 tasks with fresh permutations at five screen sizes. Each method saw the same identities and draws. These unfamiliar mappings test the decoder's independence from labels and layout order. They do not test whether a person can find a control, separate adjacent rings, stay on the same mark or read changing content. A count below is a **proposal**, including wrong ones. It is never evidence that a real action was applied.

| Timing profile, 2,560 tasks each | Quick exact | Quick wrong | Quick abstain or stop | Protected exact | Protected wrong | Protected abstain or stop |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stable | 2,560 | 0 | 0 | 2,560 | 0 | 0 |
| New offset and linear drift | 2,560 | 0 | 0 | 2,560 | 0 | 0 |
| One replaced press | 300 | 1,056 | 1,204 | 2,560 | 0 | 0 |
| Quadratic timing change | 2,560 | 0 | 0 | 2,491 | 0 | 69 |
| Wide jitter of ±340 ms | 1,604 | 285 | 671 | 1,888 | 193 | 479 |
| Two replaced presses | 111 | 1,021 | 1,428 | 437 | 884 | 1,239 |
| Lost press | 0 | 0 | 2,560 | 0 | 0 | 2,560 |

The two implementations agreed on all 35,840 timed attempts including the number of taps consumed, abstentions and wrong proposals. The protected scheme also makes mistakes when the assumptions fail. With the quadratic profile it can take more rounds and exceed the envelope after a shorter method has already finished.

| Stable profile | Flat scan | Fixed groups | Quick rings | Protected rings | Mean protected presses |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 5 targets | 4.71 s | 4.71 s | 7.43 s | 14.52 s | 5.41 |
| 12 | 9.91 s | 6.49 s | 10.33 s | 15.44 s | 5.96 |
| 24 | 18.61 s | 8.65 s | 11.96 s | 16.04 s | 6.24 |
| 40 | 31.85 s | 9.91 s | 11.96 s | 16.07 s | 6.23 |
| 64 | 51.68 s | 11.43 s | 11.96 s | 16.13 s | 6.25 |

Times stop at the proposal. Scans are ideal midpoint paths, with no reading, mistakes or motor delay. Rings include the generated delays and lead-ins. Fixed groups win every stable size on this clock. The reason to try rings is direct visual selection without finding the target's branch in a hierarchy. The potential attention benefit is unmeasured.

## 2. Point anywhere with changing reaction time

[Initial plan](SWEEP-PLAN.md) · [First results](pointing.csv) · [Follow-up design](RING-PLAN.md) · [Paired results](paired.csv) · [Swift](Sweeps.swift) · [JavaScript](pointing.js)

The first study moved a line right, down, then left. Subtracting the sweep duration from the sum of the horizontal times yields twice a common offset. It cancels a constant delay, but drift of 80 ms per press moved the inferred horizontal coordinate by about 25 points on a 1512-point-wide display. Only 68 of 6,144 targets were within tolerance in that condition with no independent noise. This failure prompted the follow-up. The original fourth-pass comparator averaged opposite passes independently. It did not estimate drift.

### Why order matters

Model the horizontal and vertical target positions as crossing times x and y between zero and the duration T. Move right, left, down and up, in that order. The ideal times are x, T−x, y and T−y. Call received times r, l, d and u. In the model above, without noise,

    b = (d + u − r − l) / 4
    x = (T + r − l + b) / 2
    y = (T + d − u + b) / 2

The first two observations sum to T + 2a + b. The last two sum to T + 2a + 5b. This proves cancellation. For x the four noise coefficients in order are 3/8, −5/8, 1/8 and 1/8. For y they are −1/8, −1/8, 5/8 and −3/8. Each row has absolute sum 5/4. With errors bounded by E the worst axis error is at most 1.25E **in time units**, before mapping back to points. Include the rounding of the elapsed times in E. For an axis of W logical points, multiply by (W−1)/T and allow another half point for rounding the final coordinate.

Each pass can have one of four axis directions. Subtract T from a reverse direction to make it a signed coordinate. The four columns of each design matrix are the two signed axis coefficients, a constant and the pass number. Of 256 matrices, 160 have full rank. Inverting every full-rank matrix over the rationals gives eight minimizers with maximum absolute row sum 5/4. Alternating right, down, left and up and inverting that system gives 2. Since four observations have to identify two coordinates and two independent nuisance parameters, fewer than four cannot identify both continuous coordinates for all affine offsets. This result is restricted to the stated linear design and equal sweep durations. It says nothing about other trajectories, priors, unequal intervals or human visual tracking.

### Synthetic comparison

Each cell below pools three mean delays, 2,048 new targets each. A hit is at most 16 logical points away on **each** axis. Display size is 1512 by 982. Each pass has a 1-second lead, 4.8 seconds of motion and a 2-second tail. A missed tap ends the attempt. All numbers are counts out of 6,144.

| Profile | Two passes with known mean | Three passes | Independent opposite pairs | Four with drift cancellation |
| --- | ---: | ---: | ---: | ---: |
| Stable, no noise | 6,144 | 6,144 | 6,144 | 6,144 |
| Shared random offset, ±30 ms jitter | 1,545 | 6,144 | 6,144 | 6,144 |
| Shared random offset, ±100 ms | 1,005 | 3,371 | 4,604 | 4,377 |
| Drift, no noise | 6,144 | 68 | 68 | 6,144 |
| Drift, ±30 ms | 6,144 | 95 | 53 | 6,144 |
| Drift, ±100 ms | 2,686 | 1,286 | 834 | 4,362 |
| Drift, ±250 ms | 462 | 602 | 806 | 1,109 |
| One missed pass, ±30 ms | 3,052 | 1,511 | 0 | 0 |

The four-pass method costs another press and fails completely if one of four passes is lost. At 250 ms mean delay without noise, four passes take 14.6 seconds before review. The three-pass method is faster under a stable offset. High jitter remains hard. The untimed spatial grid, slower passes, closer aiming and explicit correction are important.

The follow-up reuses the first study's targets and noise draws. It is an explanation and retest of an observed failure, not a new held-out sample of people. The initial code for the calibrated baseline subtracted the base delay on both axes even in the drift profile. Before comparison we corrected the 12 drift rows to use the known mean for each pass, including the 80 ms increment on pass two. The other 228 rows were unchanged. Percentiles conditional on a returned point are blank when all attempts were rejected.

## 3. Can learning preserve access to a surprise?

[Plan](../STUDY.md) · [Solver](../Sources/AccessPlan.swift) · [Synthetic requests](requests.csv) · [Raw results](performance.csv) · [Independent optimizer and bootstrap](audit.py)

A reference menu splits its ordered items into up to five consecutive, nearly equal groups until each item is reachable. Guided groups can move the boundaries. They cannot reorder the leaves. In a fresh catalog each item receives weight 1 plus eight times its count before the next choice. The model has no access to future requests.

The solver enumerates trees with two to five children at each internal node, limited to the depth of the reference tree. A state records the remaining contiguous range, sibling slot, depth and time already spent. A transition proposes a first group, prices the time of its slot for every item in that group, and optimizes the child and remaining siblings. Any legal tree has such a first group. Induction on the remaining range and depth gives the least weighted cost in this family. Each leaf is checked against its own reference cost plus its allowance. A prefix already over the first item's budget is infeasible. Unsupported list sizes, a missing solver or a computation cap fall back to the feasible reference.

The guarantee is on **modeled first-pass traversal inside a catalog**. At a 1.6-second interval and 650 ms first-item extension the five slot costs are 1125, 3050, 4650, 6250 and 7850 ms. A common 3050 ms approval is included below. The one-interval policy can cost each target at most an extra 1600 ms under this model. It can require more presses. It does not bound navigation to the catalog, optional suggestions on the home screen, writing predictions, reading, retries, an app's response or overall completion time.

| Simulated goals | Fixed | Equal weights | Learned, one interval | Popularity list | Saving versus fixed, 95% paired interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Familiar | 10.81 s | 10.53 s | 9.77 s | 7.95 s | 0.85–1.23 s |
| Shift halfway | 11.07 s | 10.79 s | 10.15 s | 8.88 s | 0.81–1.02 s |
| Uniform | 11.06 s | 10.69 s | 10.78 s | 21.95 s | 0.25–0.31 s |
| Least visited | 10.99 s | 10.66 s | 10.88 s | 29.86 s | 0.10–0.12 s |

For each profile the interval resamples 24 entire synthetic sessions with replacement within each of five sizes, 5,000 times. These intervals describe variation of the scripted sampling process only. A fixed zero allowance tied the reference throughout. A free optimizer was faster on familiar selections but could delay individual items by over nine seconds. For least-visited targets the one-interval policy was slower on 2,263 of 9,600 choices. Adding one second for every changed group screen on the path raises its mean to 11.06 seconds, behind the 10.99-second reference. The break-even overhead is about 622 ms. An unchanged equal-weight partition wins over learning on uniform and least-visited goals.

The Swift replay and independent Python reconstruction agree on all 38,400 requests and all 3,360 method-by-session records. The native tests also check small exact optima by exhaustive enumeration, history updates and display geometry.

## 4. Repetition in the running controller

The [reading test](../Tests/LiveTests.swift) moves through the practice story by twenty Down-arrow events after the user has entered the app. It drives the same menus, highlights, press guards and confirmation logic as the desktop. It holds the requested sequence fixed, with a fresh session for each path.

| Path | Switch presses |
| --- | ---: |
| Choose the key through the full menu every time | 100 |
| Take the learned suggestion whenever available | 49 |
| Arm a live key, then press once per arrow | 26 |

All three generated the same sequence. The first path deliberately ignores suggestions. The second starts cold and still reviews each request. The third spends six presses on setup and changes the consent model. Each new press immediately requests one unmodified key in a bounded, reviewed context. That tradeoff matters. The test measures presses only. It does not compare reading speed, waiting for the idle exit, choosing a larger scroll, or the consequences of an accidental press.

## What remains unknown

The maps, signals and clocks are models. No test here represents a person. A real window can obscure a mark, a switch driver can bunch deliveries, motion can be tiring, and recalculating groups can impede recall. Actual effects depend on application semantics. An initial Mac practice GUI check aimed at Bold returned Undo once, then Bold on the next attempt. No effect was submitted. This motivated the explicit repair path. It is not a timed benchmark or evidence about switch users.

A human study would need consenting participants with diverse access methods, their own tasks, independent exits and participant control over pacing, stopping and privacy. Measure completion of a chosen task without intervention, time, corrections, wrong effects, workload and abandonment against each person's existing tools. No such study was run. Do not infer a deployment recommendation from the simulated scores.
