# A word rule can be right about the words and wrong about the person

Simulated evidence only. This report covers the explicit **My tools** route. It can reduce the work of identifying an agreed class of commands. In the primary twelve-command test the savings usually failed to repay the teaching. This negative result led to [a separate design for repeated work](QUICK-PLAN.md).

## What the switch teaches

Suppose the person keeps *Mute guitar* and excludes *Mute all*. Two irredundant word tests remain. One requires *guitar*. The other requires *mute* and forbids *all*. They disagree about *Mute voice*. The interface can explain both. Including *Mute voice* leaves a single test, which also finds *Piano · Mute*. It can get *Do not mute piano* dangerously wrong. No inferred membership is an execution request.

A lesson uses sets of normalized words. It cannot distinguish word order, role, punctuation, application semantics, homonyms or two controls with identical word sets. Material that cannot be represented can still go to direct review. A lesson with no shared positive word is rejected without modifying prior answers.

### Why the answer is exact in this language

The possible positive tests are the words common to all kept examples. The possible negative tests are the words in excluded examples that never occur in a kept one. A positive test covers the obligation to require a word. Each test also covers the exclusions it would reject on its own. A valid conjunction covers every obligation. Irredundancy means that every test owns a private obligation that no other selected test covers.

For a test to belong to *some* irredundant rule, try each obligation it covers as its private one. Combine this test with all tests that do not cover that obligation. If the union covers everything, remove redundant tests until none remain. The private test cannot be removed. Conversely, a valid irredundant rule containing the test already witnesses such a private obligation, so the union check must succeed. This proves the criterion in [controls.js](../../protocol/controls.js).

Keep only these usable tests. A new row satisfies every possible rule precisely when it satisfies every usable test. A rule accepting that row exists precisely when the usable tests satisfied by the row can still cover everything. All remaining cases have both an accepting and a rejecting witness. The interface constructs the two by removing redundant tests, keeping a failing test private for rejection. Adding an answer can change the available tests, so the next screen need not be less ambiguous. The question chooser models both updates on the current screen.

The [independent enumeration](control-proof.js) tried 2,059 assignments with a positive on the seven nonempty word sets over a three-word alphabet. 1,155 were inconsistent. The 904 remaining lessons gave 2,245 matches, 315 disagreements and 3,768 exclusions. All 6,643 returned witnesses were verified, including both witnesses in each disagreement. In a separate case *node* is required, with 11 negative examples each containing *node* and 11 disjoint new words. Each rule must forbid exactly one word from each group. That gives 11 to the eleventh power, or **285,311,670,611** possible irredundant rules. The implementation used 122 conditions and produced two witnesses for a contested label. This is a constructed size test. No timing or novelty claim follows from it.

## Costs of explicit teaching

[Questions](TOOLS.md) and [generator and accounting](CONTROL-CASES.md) preceded scoring. The ledger prices deliberate switch choices on the default page scanner. It includes wake, entry, grouping, confirmation, a 1.6 s final address check and a full alternate route for each missed target. The person has perfect knowledge of the route and never makes a timing error. This favors a complex tool. A sensitivity variant adds half a second for each visible alternative after the second. Time is modeled in seconds throughout.

Over 128 teaching screens, minimax questioning took 6.055 examples and 64.024 s on average. Screen order took 6.961 examples and 70.471 s. Minimax was faster 80 times, tied 48 and slower zero times. Minimax exactly classified all 7,680 training rows. Screen order left seven undecided. Only two examples left 1,748 undecided. No training answers were read in the test screens.

Each of six independent transfers per lesson requested 12 commands. The warm column excludes teaching. The session column includes teaching once and all 12 retrievals. The last column counts sessions strictly faster than List controls at the end. Each row has 768 sessions and 9,216 retrievals.

| Method | Presses per retrieval | Warm s | 95th percentile s | Session s | With reading s | Misses | Faster at 12 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Balanced list | 5.739 | 15.420 | 21.600 | 185.037 | 299.876 | 0 | — |
| Exact bookmark | 6.750 | 22.614 | 29.800 | 287.948 | 423.185 | 9,216 | 0 |
| Correct verb supplied | 6.125 | 15.070 | 25.000 | 197.418 | 313.656 | 1,536 | 368 |
| A shortest rule | 5.750 | 15.774 | 28.200 | 253.313 | 404.213 | 3,072 | 104 |
| Two examples | 6.635 | 25.270 | 33.000 | 340.070 | 496.350 | 8,832 | 0 |
| Ask in order | 5.758 | 15.823 | 28.200 | 260.351 | 417.300 | 3,117 | 77 |
| Ask by minimax | 5.750 | 15.774 | 28.200 | 253.313 | 404.213 | 3,072 | 104 |
| True set supplied free | 4.667 | 11.036 | 14.050 | 132.433 | 220.433 | 0 | 750 |

The single shortest rule and the unanimous rule gave identical aggregate results after full minimax teaching here. The two-answer comparison shows the cost of preserving unresolved alternatives. The verb reference gets a good cue for free and includes 2,688 unwanted rows. The exact phrase never survives this generator, including when the same two words are reversed. These comparisons are conditional on the selected tasks.

| Transfer after minimax | Wanted matches | Unwanted matches | Wanted missing | Warm s | Ahead at 12 out of 128 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Change subject | 512 | 0 | 0 | 11.488 | 32 |
| Reorder words and rows | 512 | 0 | 0 | 11.488 | 30 |
| Similar negatives | 512 | 384 | 0 | 13.331 | 6 |
| Synonym | 0 | 0 | 512 | 22.607 | 0 |
| Private exception | 384 | 128 | 0 | 11.606 | 36 |
| Reverse intention | 0 | 512 | 384 | 24.126 | 0 |

Unanimity still admitted 1,024 unwanted labels. The first such case was *Mark except beach*. The first modeled time loss after teaching was *Mark cliff* at 14.55 s versus 11.8 s. For 664 sessions there was no break-even through 12. The first successful prefix was six choices in five sessions. The full [results](control-results.json) include each prefix count, the first win, loss and mismatch for every applicable comparison, and the per-condition results. A miss always returned to the full list. Exact final review is guaranteed by the simulated chooser, so it provides no evidence about human completion.

## Held-out static input

A separate input used 158 English Git command entries from the [VS Code localization blob](https://api.github.com/repos/microsoft/vscode/git/blobs/f2a574ebb785b55f2820b0f16f272964830f8c71), from [Microsoft's MIT-licensed repository](https://github.com/microsoft/vscode/blob/main/LICENSE.txt). The [54 token tasks](control-external.json) gave 195 wanted matches, 28 unsettled wanted rows, 76 unsettled other rows and 8,044 correctly excluded rows. Fourteen tasks had unsettled rows. For *copy* all five held-out positives were unresolved.

There were no unanimous false positives or unanimous false negatives here **by construction**. The target is a literal word common to the positives and missing in the negative. The one-word true rule is always among the consistent irredundant explanations. This check probes ambiguity on genuine command names. It cannot estimate semantic accuracy or verify control of a running editor.

## Reproduction

Run in the repository root with Node and Python 3.10 or newer. The external input is optional. The last command checks its SHA-256 before scoring. No labels are fetched by the application.

```sh
node desktop/Research/control-proof.js
node desktop/Research/control-score.js
node desktop/Research/control-score.js --trace | python3 -B desktop/Research/control-audit.py
mkdir -p work
gh api repos/microsoft/vscode/git/blobs/f2a574ebb785b55f2820b0f16f272964830f8c71 -H 'Accept: application/vnd.github.raw+json' > work/git-labels.json
node desktop/Research/control-score.js --external work/git-labels.json
```

The [Python checker](control-audit.py) independently enumerates fitting rules, reconstructs the questions, every row chosen, membership, fallback and review, and recomputes the score summaries over 73,728 paths. It takes the generated screens and private intentions as given. The study is deterministic. The comparison is with specific implemented scanning policies, not measurements of people or product-level comparisons with assistive technologies.
