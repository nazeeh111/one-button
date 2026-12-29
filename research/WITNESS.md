# A question can test a prediction without giving it authority

*Technical note 02 · 29 December 2026 · [fixed protocol](https://github.com/nazeeh111/one-button/blob/94fc0bbf1a2e854fe0e519cc4160bc7659fc1445/research/CHECKS.md) · [all transcripts](results/checks.jsonl)*

**Follow-up.** [Checking arbitrary selections](REVIEW.md) revisits the 253 failures below without assuming the target follows a listed rule. The studio offers both methods. The narrower one can need fewer questions.

A director's word meant “change every shot of the whale” yesterday. Today it means “change every shot of the lighthouse”. If a studio carries yesterday's choice forward without asking, the director must find the wrong edits unaided. Our [first experiment](REPORT.md#experiment-4--keep-uncertainty-across-projects) showed how often this fails under deliberate changes of mind. What evidence would let the studio propose a few revealing questions instead?

**Give memory a say in the next question. Give it no power to exclude a possible answer.** In a declared set of possible selections, a computer can check which one the answers support even when its original prediction was wrong. A director can also choose to tolerate one wrong Yes or No.

[Try the studio](https://nazeeh111.github.io/one-button/) · **My moves → Use a move → select a move → Across the project → Check my intention**. Start with the move you want to test. The lesson assumes your starting position belongs to the pattern. Change exact positions to override that assumption. A slip allowance can lead to repeated questions. There is no automatic application or automatic update to personal vocabulary.

## A three-question example

Suppose the possible effects on three items are to change all, only the first, only the second or only the third. The prediction is “all”.

- With perfect answers, asking about any two items suffices to confirm “all”. One answer cannot rule out the matching singleton.
- To tolerate one slip, checking each of those two items twice costs four answers on a clean run.
- Instead ask once about each of the three. Three Yes answers disagree **twice** with each singleton. None of the three alternatives can explain that transcript with just one mistake.
- A No may mean a different intention or a slip. More questions are then needed. There is no guarantee that every route ends in three.

The short route exploits overlaps between the differences. This example is available as an [executable test](../tests/witness.test.js).

## A small guarantee

Let a trusted host list all allowed outcomes as different strings of zeroes and ones, with one position per possible edit. A one means to make a specific change. A zero means to keep the original. Each position must have the same meaning across the alternatives. A question asks for the intended bit at one position. The host can ask again. In a film it first applies the move and protections in memory and compares the results. Positions that cannot change are zero in all alternatives. Different names for the same effect share a single string.

Let **b** be the allowed number of wrong answers. This release permits zero or one. Let **d(m)** count how many answers conflict with outcome **m**, counting repeated questions separately.

**Stopping rule.** Retain every outcome with d(m) at most b. Propose a selection only if exactly one distinct outcome remains. If the intended outcome was listed, stayed constant throughout the check and at most b answers were wrong, it always remains in the set. Therefore the only survivor must be that outcome. This conclusion is independent of the prediction and question order.

**Termination.** Ask only positions with both values among the survivors. Add up b + 1 − d(m) over the survivors. Either response reduces that positive integer sum by at least one. With K initial possibilities, the number of questions is at most (b + 1)K − 1. Distinct strings guarantee that a separating position exists whenever more than one remains. This loose bound assumes the director continues answering the prompts.

**Optimal clean confirmation of a specified prediction.** Suppose all future answers agree with a prediction P that has contradicted no answers so far. For each other surviving outcome M, collect the positions where it differs from P. To eliminate M, at least b + 1 − d(M) future questions must come from its difference set. Conversely, any multiset of positions meeting all these requirements eliminates every competitor along the clean route. This is both necessary and sufficient. The shortest such confirmation is a minimum set multicover. It is a target-specific result. It does not optimize the longest path, responses to slips or elapsed time.

The [implementation](../protocol/witness.js) uses a memoized search for the short route. Choose a competitor with the fewest distinct ways to challenge it. Try each position that challenges it, reduce the required evidence for every competing result it contradicts, then solve the smaller problem. Replacing a position by one that challenges a superset of its competitors cannot lengthen an optimal confirmation when repeats have unit cost. The solver removes dominated choices. If a search exceeds 4,096 states for one question, the system switches to a balanced question. The stopping rule is unchanged. Zero such fallbacks occurred in this run.

After a contradiction with the predicted result, or in the absence of a unique uncontradicted prediction, the policy tries to balance the possible continuations. For a horizon of h remaining answers, each survivor with a spare error could account for h + 1 different transcripts, one for no error and one per possible error location. Each other survivor can account for only one. Choose the smallest h where their sum fits into the 2 to the power h possible binary transcripts. Ask the position that minimizes the larger child count at horizon h − 1. This is a heuristic under the restriction to real positions.

## What we measured

The [protocol](CHECKS.md) was committed before building the checker. We generated 288 new films, 96 each with 6, 12 or 24 shots. Each received a random starting shot, a random original film rule and a second, different rule. The move reverses a movement category, changing every selected shot. Code outside the studio computes each reference mask directly. The generator and the studio share field names and domains. This is a controlled software test with no participants.

The two rule choices had different effects in 266 of the films. We retained the 22 cases in which the two meanings happened to coincide. Both intentions were tried on every film. Each question asks whether to change one specific position. All methods reached all 576 targets without injected errors.

| Method | Stable, mean answers | New rule, mean answers | Single-error routes | Wrong results on those routes |
|---|---:|---:|---:|---:|
| Fresh, perfect answers assumed | 4.201 | 4.222 | — | — |
| Quick check with advice | **2.861** | 4.347 | — | — |
| Ask Fresh questions twice, break ties | 8.403 | 8.444 | 4,852 | 0 |
| One slip, no advice | 6.729 | **6.788** | 3,893 | 0 |
| One slip with advice | **5.576** | 7.111 | 3,654 | 0 |

For the one-slip methods without injected errors, a correct prior helps. A changed intention costs 0.323 more answers on average with advice than without. On the 266 pairs with visibly different effects, the corresponding means were 7.105 and 6.711. In the stable case, tolerating a slip used 33.6% fewer answers than asking Fresh questions twice. A much stronger comparison is to double the shortest Quick check. That would have cost 1,648 answers. The optimized checks used 1,606, saving 42 across 288 films. Only 40 films saved anything against this baseline.

An injected flip can change the questions that follow. For each protected policy and each intended selection, the script ran the clean path, then forked it at every possible first wrong answer. All subsequent answers were correct. This covers every single flip of a membership answer under the deterministic policy. The longest route for One slip with advice required 16 answers. The path counts differ because longer clean paths offer more places to inject a flip. They are not independent trials or estimates of a person's error rate.

**The hard failure.** A third target chose each non-starting position by an independent coin flip. Thirty-five of the 288 targets happened to fit. The remaining 253 were outside the language. Both checkers missed all 253. In all 253, the one-slip checker still found an apparently consistent selection. Unasked positions can hide a disagreement. With two wrong answers even two listed alternatives can be confused. For example, twice answering No when the only intended bit is Yes leaves No as the only survivor under a one-error allowance.

A short check cannot establish that the listed choices cover the person's intent. The application displays what will change, exposes all positions, supports manual changes and requires separate review. Checking a scope says nothing about choosing the right move or navigating to the intended lesson. Viewing, scan time, menu presses, stopping and confirmation are outside this count. The study supplies no evidence that extra checking will improve human satisfaction or safety.

## Relation to existing work

Finite teaching sets and [teaching dimension](https://www.jmlr.org/papers/v17/15-630.html), [generalized binary search](https://papers.neurips.cc/paper_files/paper/2009/hash/556f391937dfd4398cbac35e050a2177-Abstract.html) and [one-lie search games](https://math.iit.edu/~rellis/papers/9how.pdf) already study these ideas in different forms. [PRIMA](https://people.cs.nycu.edu.tw/~armuro/pubs/lin-et-al-2026-mobilehci-ea.pdf) explores user control over agent behavior through preferences, review and intervention. We combine a restricted set of concrete questions, effect equivalence, target-specific confirmation, explicit error allowance and a host that keeps approval separate. We make no priority claim for the underlying mathematics.

## Check the check

From the repository root run these commands with Node 24 and Python 3.

```sh
node research/checks.js --check
python3 -B scripts/check_witness.py
node --test tests/witness.test.js tests/scope.test.js
```

The [Python reader](../scripts/check_witness.py) validates the evidence directly. It checks the error position and matching prefix of every fork, reconstructs the Ask twice votes, recomputes compatible results, checks summary tables and brute-forces minimum confirmations on all 96 six-shot films for both budgets. All 192 minima matched. A separate test enumerates all 255 nonempty classes of binary strings of length three, every target in each class, each single prediction or no advice and all single flip positions. The Python reader also accepts an exported answer check as its only argument.

[Simulation code](checks.js) · [3,456 rows](results/checks.csv) · [Grouped results](results/checks.json) · [Paths](results/checks.jsonl)

In the paths file, a positive integer means Yes at that one-based position. A negative integer means No. In a protected arm, element j of the branches array flips answer j in the original route, counting from zero. The answer file exported by the studio uses zero-based positions and boolean answers per the [protocol](../protocol/README.md). Neither file authorizes any edits.
