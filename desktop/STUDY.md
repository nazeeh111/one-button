# Can a shortcut save time without delaying every other control?

Study plan · December 29, 2026 · simulated switch events and software fixtures only

A one-switch user waits as controls are highlighted in turn. A predicted action put first can impose a delay whenever the person wants something else. A permanent button that changes its meaning may be hard to trust. In this experiment the order of real controls stays fixed, and the same preview and independent approval are required no matter how a control was reached.

## Mechanism

A catalog is a fixed ordered list of selectable controls. Start with a reference tree of consecutive groups of up to five. For longer catalogs use five nearly equal contiguous groups at each level. Each list exposes navigation after the selectable items. The first item gets extra time. Count a selection at the midpoint of its visible window. Estimate the cost of reaching a leaf as the sum of these times along its path. The user can pause, abort or decline without selecting any effect.

Try rebuilding only the boundaries of the groups, preserving the order of the leaves. Permit at most five choices before navigation. Fit a local distribution to the history of explicit choices. Use it only to minimize expected access cost subject to a maximum allowed increase per target compared with the reference, including an incorrect prediction. Check exact small cases against enumeration. A cap on computation must fall back to a known feasible layout. Compare no added time and a one-interval allowance. Approval cost is a common suffix and will be reported separately. Press count may change when cost falls. The bound is on the first-pass selection time only.

## Comparisons

1. Fixed reference groups. Also compare a flat linear list and a comparator reordering all controls directly by popularity. The latter can break habitual order and does not have the delay guarantee.
2. Equal weights with a one-interval allowance, to separate grouping from learning.
3. Per-control local counts with zero added time, one interval and no constraint.
4. Optional shortlist or repetition policies can be benchmarked separately without pooling timings.

Use synthetic familiar, shifting, uniform and surprising choices. For each length 6, 12, 20, 30 and 45 use 24 independent synthetic catalogs and 80 selections per catalog and behavior. Set the generator seed to 709031, using the studio's Mulberry32 generator. Choose the first hot index uniformly. For familiar sessions use it with probability 0.8, otherwise choose uniformly. For shifting sessions change the hot index by half the list after 40 choices. For uniform sessions sample uniformly. For surprising sessions request the least frequently selected item so far, breaking ties uniformly. All policies see the same goals. The historical counts for a selected item increment after its outcome. No external user records are involved. Keep the intervals at 1.6 seconds, plus 650 ms for the first choice. Include a 3.05-second confirmation selection at index one in the modeled totals. Compare mean times and presses, target-by-target losses and maxima. Report the profiles that lose. Charge an additional second per changed group screen in a sensitivity analysis. Test dimensions and every supported setting separately. A model cannot settle the attention, interpretation or fatigue cost of changing group boundaries.

Run real program inputs in a contained test surface. Exercise foreground changes, changed rows, rejected and canceled actions, held inputs, slow frames, pointer resolution, screen changes and both keyboard entry and correction. Test cueing a reusable multistep workflow without assuming that the application exposes an exact automation API. Keep the effect gate independent of prediction. Never infer permission from time, a learned label, an answer record or a queued action. Separate software test results from what remains unverified on live applications.
