# How much waiting can a prediction cost?

*Technical note 03 · 29 December 2026 · [try the keyboard](https://nazeeh111.github.io/one-button/?trial&write) · [vary the assumptions](https://nazeeh111.github.io/one-button/results.html#writing)*

A person spelling a name the computer has never seen should still have a predictable way to get to every letter. A fast suggestion that keeps missing can turn into a toll on each character. We gave the scanner a limit on that cost and let it choose shortcuts and the order of the highlight together.

On a standard 500-phrase task, the combined method needed **28.7% fewer activations and 15.5% less ideal scanning time** than our original writer. The fastest comparison used a different scan order and no shortcuts. On uncommon strings, the combined method needed fewer presses but took **2.7% longer** than the original after one deliberate mistake per line.

These are exact software routes under scripted intent. No people, switches, reaction-time measurements or clinical outcomes are involved. The combined method still needed over three minutes per standard phrase on average. Reading a changing order can erase the apparent advantage. The limit below covers only one component of waiting.

## From observation to experiment

In a live browser test, entering four characters and correcting a typo required repeated visits to the alphabet. We first removed that extra menu. The alphabet stays visible. Press when the desired row is highlighted, then press again for the character. The first experiment used the same alphabet groups as the original writer. It let the studio offer up to two one-press shortcuts after Space.

The [first protocol](https://github.com/nazeeh111/one-button/blob/8317cff9c3db996224bffc0cd2a97565de433e35/research/SPELLING.md) was committed before building the new keyboard. The [initial results](results/spelling.csv) include a useful loss. Fixed rows with limited suggestions used fewer presses than our original writer but needed more modeled time on 397 of 500 lines. Probability ranking alone beat that combination on all 500. We preserved the run at [46091e0](https://github.com/nazeeh111/one-button/commit/46091e05ce766ad38b35d01df1f34a9a74042427).

That result prompted an [exploratory follow-up](https://github.com/nazeeh111/one-button/blob/0e3d94ee83dc061d3046907f449284448a293b07/research/ORDER.md). The second study added a separate source of prose, a constrained order without shortcuts and the joint optimizer. Reusing the first benchmark made its results exploratory for the new method. We specified the prose check before implementing the optimizer.

## Data and procedure

- **Standard.** All 500 [MacKenzie and Soukoreff phrases](https://www.yorku.ca/mack/phrases2.txt), lowercased. The [historical description](https://www.yorku.ca/mack/RN-PhraseSet.html) gives 14,304 characters. The downloadable version used here contains 14,310 and 2,713 words. Both the row count and a digest of the normalized file are checked.
- **Prose.** The first 960 alphabetic tokens of the introduction to Darwin's [1859 first edition](https://www.gutenberg.org/ebooks/1228), split into 160 consecutive six-token segments. These are slices of a single book, not independent utterances or conversation samples.
- **Uncommon.** Twenty short strings fixed in the [first protocol](SPELLING.md). Their purpose is to expose costs when useful suggestions are scarce. They are deliberately unrepresentative.

Neither external dataset was used to fit the model. The [text counts](../models/completion.js) come from the same 83 authored messages as the first release. The private saved-word overlay was off. The simulation assumes perfect recognition of the highlight and of the exact letters a suggestion will add. It enters lowercase text, spaces and the declared challenge strings. Capitalization, world languages, punctuation discovery, multi-turn conversation and finding the writer are outside the comparison.

Each trial starts inside the empty writer with a wake-up press, ends at Done and checks the exact resulting text. Every selection occurs halfway through its visible window in the production [switch scanner](../src/scan.js). Scan time per item is 1.6 seconds. Each new menu gives its first choice 0.65 seconds extra. Processing, reading, fatigue, interface discovery and motor delays are excluded. The [test driver](spelling.js) checks every prefix, including those produced by shortcuts.

For the correction condition the simulated writer deliberately inserts an incorrect letter at the first boundary at or beyond half the target length, erases it and continues. It includes both the error and the repair. In two standard phrases the deliberately wrong letter was available as a one-press suggestion under the limited fixed-order policy. The audit accounts for those cheaper mistakes. A slip that reaches a different tool, a missed cycle, or a mistaken completion the writer does not notice could cost much more.

## Results

Means per line on the standard set. **Order** means the sequence in which highlights arrive. The printed alphabet stays put. The always-eligible shortcut row comes from the first study. All other rows come from the follow-up.

| Method | Presses | Ideal seconds | Presses with mistake | Seconds with mistake |
|---|---:|---:|---:|---:|
| Original writer, with matching completions | 70.50 | 232.41 | 74.50 | 253.89 |
| Fixed order | 54.81 | 264.76 | 57.81 | 293.11 |
| Fixed order + always eligible, first experiment only | **45.77** | 249.08 | **48.76** | 280.52 |
| Fixed order + limited shortcuts | 47.10 | 248.68 | 50.10 | 279.55 |
| Ranked, no time limit | 54.81 | **179.59** | 57.81 | **204.56** |
| Guided order, bounded | 54.81 | 186.14 | 57.81 | 211.26 |
| Guided + shortcuts, bounded | 50.28 | 196.27 | 53.28 | 222.56 |

The joint method reduced total presses from 35,249 to 25,141. It was faster than the original on 450 lines and slower on 50. The median time saved was 35.275 seconds. Its worst loss was 32.225 seconds. It was slower than the unconstrained ranking on 457 lines. The software exposes the four fixed and guided modes. The unconstrained ranking and always-eligible policies are research comparators.

| Text | Original seconds | Guided + shortcuts seconds | Press reduction | Time reduction | Slower lines |
|---|---:|---:|---:|---:|---:|
| Standard | 232.41 | 196.27 | 28.68% | 15.55% | 50 / 500 |
| New prose | 269.06 | 233.29 | 29.56% | 13.29% | 22 / 160 |
| Uncommon | 91.66 | 89.70 | 30.48% | 2.14% | 11 / 20 |
| Uncommon with correction | 113.14 | 116.24 | 29.73% | −2.74% | 11 / 20 |

The combined method recovered the intended text on every tested line. This follows partly from the scripted writer's full knowledge of the goal. The [first table](results/spelling.csv) contains 5,200 records. The [second](results/order.csv) contains 8,160. They share 4,160 records. They should not be pooled as distinct trials.

### How much attention would erase the gain?

Adding a hypothetical 0.5 seconds after each selection with variable scan order raises the combined average from 196.27 to 220.91 seconds. A full second raises it to 245.55 seconds, above 232.41 for the original. The break-even charge is **733 milliseconds**. With one mistake it falls to 599 milliseconds. On uncommon strings it is only 119 milliseconds before the deliberate error. This sensitivity deliberately gives fixed order a free pass for any additional reading cost.

Another sensitivity charges only the menus that offer predictions, across all methods. At a charge of one second per menu, the original writer rises to 246.15 seconds and the combined keyboard to 205.51. The two analyses make different assumptions. Neither charge was measured. The [interactive comparison](https://nazeeh111.github.io/one-button/results.html#writing) varies the order cost. The [machine-readable results](results/order.json) contain both analyses.

## How the guarantee works

The **reference** is the new fixed row and column layout with Space first. A regular letter takes two choices. Space takes one. At a fixed pace, every character has a known reference time. For example, from the start of a fresh menu the first item costs half its extended window. A later item costs the complete windows before it plus half its own window.

Let **s** be one scan interval. Let **B** be time credit, initially 2s. For one insertion let **R** be the reference cost of spelling the inserted characters, and **A** the cost of the chosen route in the current layout. Every ordinary route must satisfy **A ≤ B + 1.1R**. A one-press shortcut comes before the corresponding two-press route and therefore also fits. After the insertion set

```text
new credit = min(6s, B + 1.1R − A)
```

The fixed order with zero shortcuts is always feasible. Each step preserves nonnegative credit. Since capping credit only discards savings, summing the inequalities gives a bound for **every completed prefix** of an uninterrupted run.

```text
total modeled insertion time ≤ 1.1 × fixed-row insertion time + two intervals
```

This is a deterministic guarantee against the specified fixed layout. It does not depend on the quality of the language model or on taking a single suggestion. The bound concerns the modeled time for entering letters, the four punctuation marks on the alphabet grid and spaces with first-pass midpoint selections. It does not bound total elapsed time, original-writer cost, delay versus unconstrained ranking, recognition, starting, pausing, Done, corrections, case or symbol tools, or changes of timing settings. Undo restores prior credit for the undone insertion. That does not refund the person's actual time.

In the 500-phrase test, the largest prefix excess over 110% of fixed time was 3.200 seconds for the joint method. It reached 16.510 for unbounded ranking and 48.498 for the always-eligible first experiment. [Adversarial code tests](../tests/spelling.test.js) exercise every pace and first-item extension, checking even the ordinary route to letters that are also offered as shortcuts.

## What the optimizer actually minimizes

The [language estimator](../src/spelling.js) interpolates next-character counts from suffixes of length zero through four. More specific contexts borrow probability from shorter ones. Word endings need an existing prefix of at least two letters. The keyboard does not silently add a space. The optional personal overlay uses only explicitly saved phrases, with a weight of six, and lasts for the draft. It is excluded from the results above.

The [optimizer](../src/order.js) scores one step using the estimated scan time plus one interval of cost per activation and an extra 0.35 intervals for a menu with any shortcuts. A completion also gets credit for the later characters it would save at fixed-layout prices. This forecast cannot anticipate all future menus. Its weights are design choices. They are separate from the reported time and press totals.

For zero, one or two leading shortcut slots, consider a particular row assigned to one scan position. Each allowed shortcut names a literal append. Forbid two shortcuts with the same first letter to avoid counting overlapping probability mass. Subtract the probability assigned to the shortcut from its first letter's ordinary route. Keep the ordinary route available.

With that row position and its assigned shortcuts fixed, each letter has a deadline for its within-row choice. Fill the last column slot with the lightest remaining letter that meets the deadline, then work backward. This is optimal for that row. In a feasible alternative schedule, swapping that letter with the one in the last slot makes the latter earlier. Both deadlines hold and the swap cannot increase expected waiting. Repeat the argument for each earlier position.

Finally, a dynamic program records which rows and shortcut slots have been assigned. Each transition chooses the next unassigned row and an available subset of shortcut slots. The local optimization above gives the least cost for that transition. Future costs depend only on the unused rows, remaining slots and next position. Taking the minimum over transitions gives the lowest one-step score for this restricted menu family. We checked it against full enumeration of 96 smaller problems. No optimality claim extends to user comprehension, a whole conversation or unmodeled policies.

## Related work

[MacKenzie](https://www.yorku.ca/mack/icchp2012.pdf) models scanning layouts and text distributions. [Roark, Fried-Oken and Gibbons](https://lanzaroark.org/docs/Roark.FriedOken.Gibbons.2015.HuffmanScanning.pdf) study language models and fixed-grid Huffman scanning. [Unequal-cost prefix coding](https://www.cs.ucr.edu/~neal/Golin02Huffman.pdf) provides broader context for nonuniform action costs. [Nomon](https://www.keithv.com/pub/nomon/bonaker_nomon.pdf) treats noisy timing as a central design problem. The current experiment is not a head-to-head comparison to any of those interfaces.

[Reflections by an AAC author and collaborators](https://www.pokristensson.com/pubs/WallerEtAlCACM2025.pdf) describe the personal costs of evaluating predictions. [Yang and colleagues](https://boyiny.github.io/files/yang2023imperfect.pdf) investigate more realistic surrogate writers. [Work on the number of predictions](https://www.keithv.com/pub/predictionsdwell/adhikary-predictions-dwell.pdf) distinguishes saved keystrokes from entry rate. These concerns motivate the sensitivity tests and the option to turn assistance off. The contribution here is a bounded implementation for a specific scanner and a reproducible comparison. We make no general priority claim.

## Reproduce

Numeric records and tests run offline with Node 24 and Python 3. External text is excluded from the kit. The audit can recompute the published tables and verify their internal consistency without it.

```sh
node --test tests/spelling.test.js
python3 -B scripts/audit_spelling.py
```

For complete replays, save the authors' [phrases](https://www.yorku.ca/mack/phrases2.txt) and the [book text](https://www.gutenberg.org/cache/epub/1228/pg1228.txt) locally, then run the following from the repository root. Each task file must match the normalized checksum in the protocol. An incorrect version stops the run.

```sh
node research/spelling.js --check phrases2.txt
node research/spelling.js --check --order phrases2.txt pg1228.txt
python3 -B scripts/audit_spelling.py --standard phrases2.txt --prose pg1228.txt
```

The optional inputs let Python independently check text lengths and fixed-layout timings, as well as totals, pairings, overlap, shortcut accounting and correction costs. This is a separate implementation within the same project. It is not an external replication.
