# Teaching a film about a shot that does not exist yet

Technical note 05 · [Play The Eleventh Shot](https://nazeeh111.github.io/one-button/eleven.html) · [Try the lesson directly](https://nazeeh111.github.io/one-button/?trial&rhythm) · [Implementation](../protocol/rhythm.js)

A director puts the first light of morning on shots **2, 4 and 7**. The studio has never seen this combination. Did they mean to repeat the first five positions, including the pauses? Or repeat all seven? Both interpretations agree on the whole film. More surprisingly, both would also put light on shot 9.

| Interpretation | First seven | Next five | Last light in a 12-shot film |
|---|---|---|---|
| Five positions per loop | 2, 4, 7 | 9, 12 | The moth at home |
| Seven positions per loop | 2, 4, 7 | 9, 11 | The whale in the sky |

**Ask about shot 11 before it exists.** In the [interactive film](https://nazeeh111.github.io/one-button/eleven.html), the decision is who gets the last light. In the editor, it is whether an imagined shot should receive the move. The two interfaces call the same learner. The actor, exposure, locations, captions and narrative possibilities are authored. The system infers the repeating selection. Someone else can make their own selection, teach a different operation and reuse it, without either character.

[![The two possible final lights. A whale crosses the moon over a lighthouse. A moth returns to the same bay.](../demo/last-light.jpg)](https://nazeeh111.github.io/one-button/eleven.html)

## Result and limits

If a nonconstant strip has n positions, and the intended rule is a pure repeat with a unit of at most n positions, the studio can identify the rule with at most **five binary follow-up answers for n ≤ 60**. This assumes the answers are correct, the intention stays fixed, and the person can reason about the first return of an entire pattern when asked. The number of follow-ups in the worst case is optimal among binary questions, given that vocabulary. We do not know whether the shortest lesson is the easiest for a person.

The inputs were simulated. No people or assistive hardware were involved. **Five excludes the original example, navigation, reading, saving and approval.** This is a result about teaching a restricted selection program. It does not cover arbitrary behavior, changing one's mind, attention costs, mistiming, or a mistake in a teaching answer. The [one-error guarantee](REVIEW.md) is for the preceding selection step only.

## What exactly gets learned?

An accent is a position to change. A rest leaves it alone. Write 1 for an accent and 0 for a rest. A seven-shot example becomes `0101001`. A repeat unit begins at position 1. The unit `01010` generates `010100101001…`. The full example as a unit generates `010100101010…`.

Every unit of length p that fits the observed strip must equal its first p symbols. Try each p from 1 to n. Keep a unit only if repeating it reconstructs all n observations. Reduce exact powers of shorter units to the shortest one, called the **primitive** unit. The infinite outputs of the remaining units are all different. A single repeated choice carries no useful contrast, so the studio handles it with the ordinary all or none controls.

The learner does not receive shot descriptions, captions, filenames or file contents. Saving creates a **new copy** of a move, including a short string of digits. That string can travel through a move file or private library. The film and message adapters interpret the move in their respective domains. File desk borrows only the positions and can narrow an already reviewed file set. A fixed position counts in the order. It becomes a rest when teaching from a check. On reuse, protections override a proposed accent and never shift the remaining pattern. Review is separate from permission.

## The questions and why they suffice

The first policy can ask about one future position. The second can also ask whether at least one change, or at least one rest, occurs in a contiguous group of future positions. Both look ahead by at most n. If multiple questions make an equally even split, prefer a shorter group, an earlier start, and a question about a change.

The deployed policy adds a third kind of question when necessary. **Should the entire observed pattern start again by position t?** The repeat may overlap the example. A first return by position 6 means that the pattern begins again after at most five positions. Someone who finds that question difficult can switch to individual positions and keep all prior answers, or decline the lesson altogether. The five-answer bound may no longer apply after that switch.

### 1. The next n positions distinguish every pair

Suppose repeats with units of lengths p and q agree for at least p + q positions. Consider the first p positions of the first infinite sequence. Each equals the position q places later, since the second sequence agrees at both locations and repeats every q. Repetition every p now propagates this equality through the first sequence. It too repeats every q. The sequences agree on a whole q-length block, hence everywhere. In this experiment p and q are at most n. Agreement on the example and the next n positions would imply identical output. A distinguishing single position always exists for distinct candidates.

### 2. There are at most ⌈n/2⌉ different repeats

Let p be the shortest compatible primitive unit length. If p exceeds n/2, there are at most ⌈n/2⌉ possible lengths from p to n. Otherwise another primitive candidate of length q must satisfy p + q > n by the preceding argument. This leaves the last p possible lengths. Among those p consecutive integers there is a multiple of p. Its prefix repeats the p-symbol unit exactly and so cannot be a different primitive unit. Including the original p, there are at most p candidates. Each possible length has just one prefix.

The bound is attained, for example, by a single accent as close to the center as possible. With 60 positions and only position 30 accented, the 30 possible unit lengths are 31 through 60.

### 3. A first return can halve any remaining set

In the infinite sequence generated by a primitive unit of length p, the earliest second copy of the entire observed strip begins at p + 1. The copy there is immediate from repetition. An earlier copy, at shift d with 0 < d < p, would make the first p symbols identical under rotation by d, since the strip contains at least p symbols. Stepping repeatedly by d visits the indices in each residue class modulo the greatest common divisor of d and p. All entries in each class would be equal, making the unit a repeat of that shorter block. This contradicts primitivity.

Different compatible units therefore have distinct first returns. A threshold at the lower median of the surviving returns separates them into groups whose sizes differ by at most one.

### 4. Worst-case depth

For k > 1 possibilities let d be the smallest integer with 2ᵈ ≥ k. No binary decision tree of depth less than d has k leaves. A question is sufficient at this step if each answer leaves at most 2ᵈ⁻¹ candidates. Try a single position first. If it fails that test, try the best interval. If neither is sufficient, split the first returns at the median. Recursion needs at most d answers, matching the lower bound. For a film of up to 60 positions there are at most 30 candidates and 2⁵ = 32.

This proof concerns questions that the operator can answer. The median split would be immediate if the director already knew the unit length. The design prefers concrete examples so that knowing the length is often unnecessary. Choosing a more legible question can increase the **average** number of answers even while minimizing the worst case.

## Experiments in order

Each compatible repeat counts once for each example it fits. For example, a strip with six candidate repeats contributes six intentions. That weighting is a declared test convention. It says nothing about which choices people usually make. Several stages reuse inputs. Do not add their totals as if they were independent trials.

### Stage 1. Point questions

The [study plan](https://github.com/nazeeh111/one-button/blob/46d68f136a2978ab950ffccb192a363f6bbb64d4/research/CONTINUATION.md) specified all nonconstant binary strips of lengths 2 through 12, plus longer, deliberately sparse strips. Of 8,166 small examples, 5,826 had more than one meaning. Always taking the shortest repeat recovered 8,166 out of 15,862 intentions. Always repeating the demonstrated strip recovered exactly as many because each policy chooses one compatible intention per strip.

Both truthful question methods recovered all 15,862. Asking about the earliest disagreement took 17,640 answers. The most even split took 17,406. A separate minimum worst-case search matched the balanced policy's depth for every small strip. There is no general optimality claim for that heuristic.

For a single accent in longer examples, each candidate has its next accent at the demonstrated position plus its own period. All compatible periods exceed n/2. In the next n positions an accent after the first return can come from at most one period at each position. A second repetition requires a displacement greater than n, so it cannot coincide with a first repetition from another allowed period. A point question can therefore isolate at most one possibility. The worst case needed 29 answers. [All rows](results/continuation.csv)

### Stage 2. Look at an interval

This [follow-up](https://github.com/nazeeh111/one-button/blob/89ca6bb9ef88b8ba2f4c483a85c479bf9d68a9f0/research/WINDOWS.md) was prompted by that failure. A question can ask whether the next accent arrives by a given position. For a single accent the possible first returns are distinct. An interval can split any surviving set at its median.

| Family | Strips | Intentions | Point answers | Interval policy answers | Total positions in intervals | Longest route, point → interval |
|---|---:|---:|---:|---:|---:|---:|
| All small | 8,166 | 15,862 | 17,406 | 17,322 | 17,604 | 5 → 3 |
| Single accent | 1,752 | 19,172 | 156,520 | 73,322 | 265,104 | 29 → 5 |
| New stress set | 960 | 6,919 | 41,957 | 23,080 | 68,388 | 28 → 5 |

The new set uses seed 607159. It includes a single rest, two accents, a repeated bit with one exception and shorter repeating units. Across these 960 strips, if every extra position in a question costs 0.417 of one reply, the aggregate saving disappears. For the single-accent cases the break-even value is 0.434. At a half-reply cost, the interval policy costs 169,213 units on that family against 156,520 for point questions. No human reading costs were measured. [Data](results/windows.csv)

### Stage 3. Deliberately break the interval method

Take 30 copies of 01. Turn position 30 from 1 to 0. The possible unit lengths are 32, 34, …, 60. An odd period changes the phase of the alternating sequence, and an even period of at most 30 would copy the missing accent to another observed position or require it to have been present. All larger even periods fit.

In the next 60 positions the possible missing accents occur at 30 + p, and possibly 30 + 2p. They are distinct across the candidate periods. A window containing two or more even positions must contain an accent for every candidate, since no candidate misses consecutive even positions. A window with just one even position distinguishes at most one candidate. For a question about a rest, every window containing an odd position already has a rest. An all-even contiguous window has length one. So an informative window question can remove at most one candidate on its worst branch. This example requires **14** interval replies. The first-return policy needs **4**.

We selected this family after inspecting the first results. We then [fixed the extension](https://github.com/nazeeh111/one-button/blob/0eda6b20764cfd3c979e013c7f36287612eaf3e8/research/RETURN.md) and tried every single toggle of both alternating phases at even lengths 14 to 60. These are constructed challenges. The deployed policy used at least one return question on 1,200 of 1,776 such strips. No return question was needed on the earlier sets.

| Family | Compatible intentions | Individual questions | Group questions | Return questions | Worst depth |
|---|---:|---:|---:|---:|---:|
| Small | 15,862 | 17,116 | 220 | 0 | 3 |
| Single accent | 19,172 | 29,728 | 45,968 | 0 | 5 |
| New stress set | 6,919 | 11,029 | 12,762 | 0 | 5 |
| Alternating challenge | 10,360 | 15,328 | 0 | 15,152 | 4 |

The 52,313 scripted intentions over 12,654 example rows were all identified. The worst-case depth matched the stated binary lower bound for every example. In the single-accent family the deployed policy used 75,696 answers, **more** than the pure interval policy's 73,322. It prefers a single position when that still suffices. [Data and worst depths](results/return.csv)

## How many presses does this actually save?

The [editor replay](rhythm-routes.js) starts with the same learned move open. It counts a wake press, the actual menus and a separate approval. It checks every final shot field, then undoes the result. The 12-shot fixture is *After Dark*. Longer versions repeat those 12 original shots. All positions are editable. The teaching cost from a completed seven-shot selection was three additional presses in either case, including saving the new copy. Modeled scan times for those three presses were 7.225 s for the five-step loop and 5.300 s for the seven-step loop.

| Length | Manual position presses | Pair check | Repeat and approve | Repeat, recheck every position and approve |
|---|---:|---:|---:|---:|
| 12 | 14 / 14 | 20 / 20 | 5 / 5 | 19 / 19 |
| 24 | 22 / 22 | 32 / 32 | 5 / 5 | 31 / 31 |
| 48 | 37 / 38 | 56 / 56 | 5 / 5 | 55 / 55 |

Each cell gives five-step / seven-step results. At the default 1.6 s scan and a 650 ms first-position extension, direct repetition took 8.35 ideal seconds on each case. The optional full recheck took 69.725 seconds on 48 shots. Entering positions manually took 192.975 or 196.025 seconds. The scripted director knew exactly which option to choose at each point. We did not include the time needed to learn the original move, decide what to do, find it in a library, watch playback, inspect every planned effect, or recover from navigation errors. Five presses do not imply that forty-eight edits have been individually verified. The manual path took fewer presses than every full recheck. [Raw menus and midpoint timestamps](results/rhythm-routes.json)

The tests also carry the five-step selection to 12 message cards while protecting their text and exposure. Applied to a six-file list with both drafts excluded, it leaves only position 4. It cannot bring back position 2. That staged list can be undone before making a ZIP. These are executable examples and bounded tests, not measurements of usefulness to a person.

## When the whole exercise gives the wrong answer

Suppose the next seven positions of `0101001` fit the five-step loop and the director wants an unexpected accent at position 15. The example and all available point and interval questions can look identical to the five-step case. A real intention can also have no first return at all. Only the person can decide whether the repeating language makes sense. Use **Keep this choice once**, **Adjust positions** or an individual review instead. A saved pattern is never an authorization.

## Prior work and replication

[Programming by example and interactive disambiguation](https://www.microsoft.com/en-us/research/wp-content/uploads/2015/11/uist15.pdf) motivate asking about examples on which consistent programs disagree. The argument about periods is related to the [Fine–Wilf periodicity theorem](https://www.cambridge.org/core/books/abs/algebraic-combinatorics-on-words/periodicity/52A7CE3F231644A3E23AE75BD49CD2C9). The elementary p + q argument above is sufficient here. The five-question bound follows from the restricted program family and an extra question about when the film repeats. It is not a new general theorem of communication or evidence of a breakthrough in accessibility.

```sh
node research/continuation.js --check
node research/windows.js --check
node research/return.js --check
node research/rhythm-routes.js --check
python3 -B scripts/audit_rhythm.py
python3 -B scripts/audit_return.py
node --test tests/rhythm.test.js tests/premiere.test.js
```

The [first Python audit](../scripts/audit_rhythm.py) compares the next n values explicitly, merges equal futures, enumerates informative windows and recomputes minimum point-question depths on the small problems. The [second](../scripts/audit_return.py) finds the first return by literal string search and checks the reported tree depths, question totals, menu targets and timing. These are separate calculations in the same project. External reproduction and evaluation with people remain open.
