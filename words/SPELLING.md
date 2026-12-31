# Keep the letters when the guesses fail

[Try the keyboard](https://nazeeh111.github.io/one-button/rewrite.html?words) · [Name the moth](https://nazeeh111.github.io/one-button/name.html) · [Earlier wording experiment](REPORT.md) · [Reproduce](SDK.md#reproduce)

**The useful part of a rejected guess is what the person already told us.** We keep the spelling constraints and allow any one of them to change. If a person selects U–Z, I–P, U–Z, Q–T and A–H, the model suggests *youth* or *youthful*. Choosing five exact letters can still produce *zivra*. A correction to the first letter can preserve the last four.

This work combines two experiments. The first asks what can be recovered from an unsuccessful prediction. The second asks how to offer shortcuts with a limit on what a bad guess can cost. These results concern algorithms and simulated switch opportunities only.

## Where the design comes from

[MacKenzie and Felzer](https://www.yorku.ca/mack/TOCHI2010.html) combined single-switch scanning with ambiguous virtual keys and ranked candidate words. Their Qanti software also provided a general keyboard. [Word and character disambiguation](https://doi.org/10.14236/ewic/HCI2010.47) were studied together in another switch prototype. [FlexType](https://keithv.com/pub/flextype/gaines-flextype.pdf) optimized character groups for a language model and studied the tradeoffs of alphabetical groupings on mobile devices. We use four contiguous groups and no extra physical signal.

[Modeling text input](https://www.yorku.ca/mack/icchp2012.html) draws attention to different costs for a scan step and an activation. [Unequal-cost query trees](https://arxiv.org/abs/1606.02552) model a related optimization problem. Our narrower question concerns moving a draft command to the front of an already complete scan without delaying an arbitrary sequence of unseen letters more than once. The optimization is a weighted antichain on a tree. Its elementary recurrence is available to other hosts through the [SDK](SDK.md#give-a-prediction-a-bounded-turn).

## A small local model

[Training code](../training/word_groups.py) · [Data and 68 layouts](../models/group-training.json) · [Weights](../models/group-model.js) · [Decoder](../protocol/groups.js) · [Prescoring plan](GROUPS.md)

The training text uses nine [public-domain books packaged by NLTK](https://github.com/nltk/nltk_data/blob/550b6625bcef1f2abff2ff770a5a0d272c9c6b2a/packages/corpora/gutenberg.xml) plus [83 original messages](../training/phrases.js) weighted by 40. This is historical English and a small modern supplement. It may suggest archaic, unhelpful or offensive words. No personal information goes into training. When enabled for one spelling, a local overlay can prioritize words from deliberately saved examples.

- The model retains 7,963 lowercase words, 5,500 ordered word pairs and 565 character contexts. Words above 24 letters are excluded from the trained vocabulary. The character model also uses rare words excluded from the list.
- We searched all four contiguous alphabetical groups of size four through eight. The selection objective prices each group, collisions under exact-length matching and estimated spelling fallback. It ignores several costs of the running application. The winning partition is **A–H, I–P, Q–T, U–Z**.
- Up to three compatible words appear at each prefix. The score starts at the word count plus 45 times the retained count after the previous word. Matching the current length multiplies this by four. A word can be longer than the given clues. The full spelling and any space being added must be chosen explicitly.
- The app can use words from personal examples only after a separate choice inside Writing options. Lowercase words are taken literally. A forgotten example does not contribute to a newly built overlay.

### When there is no match

For each next letter the character model uses up to two preceding letters. A start marker fills missing positions. An additional symbol marks the end. Interpolate counts with a uniform distribution and then with shorter contexts, using prior masses 27, 24 and 9. A legal letter always has positive probability.

To order the letters inside a group, compute the probability of each letter given the prefix, multiply it by the total probability of all allowed remaining spellings including an end marker, then normalize. Only the last two letters of the history matter. The code computes suffix weights backwards. A [Python checker](benchmark/groups.py) propagates state weights forward and compares against exhaustive enumeration on 336 small suffix and context cases. Every letter in the selected group remains a separate answer. An alternative ignores future groups, and a third keeps alphabetical order.

[Name the moth](../scripts/name.js) enumerates every string compatible with the five example groups through visible letter choices. Six times eight times six times four times eight gives **9,216**. Each can be the title of three distinct cuts. The script checks 27,648 combinations of title and narrative. The [recorded example](../demo/zivra.score.json) additionally tests preview equality and undo from two starting points. It does not render 27,648 separate movies or measure the subjective originality of the results.

## What changed in simulation?

[Controller driver](benchmark/typing.js) · [Runs](benchmark/groups.js) · [Numeric traces](benchmark/groups.csv) · [Independent reconstruction](benchmark/groups.py) · [Matched comparison plan](MATCHED.md) · [Matched results](benchmark/matched.csv) · [Second solver](benchmark/matched.py)

Start at an open keyboard. Include one activation to wake it and the final choice to finish. A simulated writer takes the earliest correct displayed completion, including the second or third alternative if needed. Otherwise it chooses every group, rejects all suggestions and selects exact letters. Only visible answers enter the application. The clock uses the midpoint of each presented opportunity, 1,600 ms per step with an additional 650 ms on the first position. No late or accidental selections, partner waiting, composition time, setup or output approval in this test. Every target is lowercase ASCII words with ordinary spaces.

The [standard text-entry set](https://www.yorku.ca/mack/RN-PhraseSet.html), 160 six-word Darwin fragments and 20 [uncommon lines](../research/SPELLING.md) had been used in earlier work. The 300 six-word Melville fragments were new for this study. Each was separate from the training corpus. These are transcription tasks and intentionally weak proxies for spontaneous conversation.

| Mean seconds per line | Standard 500 | Darwin 160 | Uncommon 20 | Melville 300 |
| --- | ---: | ---: | ---: | ---: |
| Fixed letter rows in Studio | 264.755 | 298.372 | 99.196 | 279.829 |
| Studio, guided with shortcuts | 196.272 | 233.294 | 89.703 | 218.757 |
| Studio, unconstrained ranking | 179.586 | 215.370 | 87.071 | 197.592 |
| Group entry with a restart on a miss | 166.768 | 168.062 | 104.155 | 189.563 |
| **Group entry keeping the clues** | **145.063** | **150.466** | **76.245** | **162.520** |
| Same vocabulary, direct alphabetical groups | 184.989 | 198.386 | 83.134 | 206.230 |
| Same vocabulary, ranked direct groups | 139.052 | 146.166 | 67.493 | 152.989 |

The restart is a modeled surcharge for asking for the same groups again, preserving all other actions. The last two rows give idealized direct keyboards the same word and character models, an exact prefix after each two choices, no delay to pass by suggestions, and advance knowledge of the cheapest stopping point. They pay for a final selection with the correct spacing. See [the comparator](benchmark/direct.js). No commercial product was tested.

On standard phrases grouped entry required **37.316** activations versus 50.282 with guided shortcuts and 54.814 with unconstrained ranking in the earlier Studio. It lost on time to Studio ranking on 60 of 500 phrases. Giving the direct keyboard the **same model** changed the conclusion. Ranked direct entry took 37.466 activations, was faster on 345 phrases, and had a lower mean time on all four sets. Giving the grouped method advance knowledge of its own best stopping point improved it to 141.245 seconds on standard phrases, still behind the matched reference.

We retained all 980 exact outputs. On standard text 618 of 2,713 words needed exact spelling. On the 20 unusual lines that was 29 of 32 words. For the 3,726 residual letters on the standard set, alphabetical resolution averaged 6.041 modeled seconds **per letter**, earlier-letter ranking 3.121 and using the later clues 2.796. A reading penalty of 325 ms per letter relative to earlier-letter ranking would erase that last advantage. These are conditional on a miss.

The number of items visible at once can matter more than the physical movement count. An adverse charge of 500 ms per choice beyond two, on every screen in the grouped path, raises the standard mean to **280.042 seconds**. Charging only 500 ms per offered prediction screen raises it to 154.463. Neither charge was measured or inferred from a person.

### Invented strings

[256 generated strings and their corrections](benchmark/names.csv)

These are uniform random lowercase strings of 4 to 11 letters. The simulated writer refuses all guesses. The three letter orders cost 44.945 seconds per string for alphabetical, 45.514 from earlier letters and 45.347 with later clues. Future clues lost to alphabetical on 127 of the 256 strings. The English prior offered no meaningful advantage here.

The complete forced-letter route with future clues averaged 17.656 activations and **82.698 seconds**. Repeating all groups after a miss would cost 107.737. Using a direct group and alphabetical letter for each position, with no prediction interface and a separate Done, would cost **73.035**. The exposed full keyboard remains available.

The 768 deliberate errors independently changed the first group, omitted a middle group or inserted an extra one. Repairs kept the other clues. Mean extra time compared with entering the correct groups initially was 16.259, 26.738 and 31.022 seconds respectively. Detecting the mistake was free to the simulator.

Teaching a string cost two additional switches and 12.4 modeled seconds from the completed draft. With that single saved example available, a fresh keyboard took six activations and 27.889 seconds for reuse, including 14.85 seconds for opening the options and consenting. The single relevant word is a very favorable case. Larger or conflicting personal vocabularies need further evaluation.

## How much delay can a prediction impose?

[Plan and held-out condition](WAIT.md) · [Learner](../training/first-turn.js) · [Plan](../models/word-turns.js) · [Optimality witness](../models/turn-certificate.json) · [Checker](benchmark/turns.py) · [Traces](benchmark/turns.csv)

The optional **Offer an earlier choice** can bring one existing command forward once during a word. It never removes an answer. All other entries retain their relative order. This order is fixed by the training run. The suggestions themselves can still depend on the preceding word or on an optional private vocabulary.

**Pointwise bound.** In a first-pass scan with step length *s* and initial extension *e*, moving an item to the front can delay any one earlier item by at most *s* plus half of *e*. The first choice incurs that maximum. Any other displaced choice moves by exactly *s*. Later choices retain their times. The chosen set of prefixes contains no ancestor and descendant pair. Along any uninterrupted path that appends groups, at most one such move can occur. The additional wait against the identical decisions with the feature off is at most **1,925 ms per word** at the tested pace. This holds even for words missing from every vocabulary. The comparison assumes unchanged pace, the same chosen actions and selection at the first displayed midpoint. Revisiting a prefix, extra cycles, recognition time and a mistaken choice are outside the bound.

**Objective.** A menu receives integer action weights from unconditioned dictionary counts. The writer takes the earliest match. When a top word matches, three parts of its mass request a following space and one part requests finishing. Other actions get four parts. For a possible move compute time saved by users of that command minus time added to every displaced action. The best nonnegative saving at a prefix is its weight for the optimization.

**Optimal selection.** Either spend the single move at a prefix, preventing any move below it, or allow each next group to have its own optimal subtree. Take the larger saving, waiting on ties. The subtrees are disjoint. Induction from the leaves proves optimality for this frozen objective. This statement does not cover a changed prior, time preference, other menu layouts or a different strategy for choosing suggestions.

**Certificate without rerunning the optimizer.** Put a nonnegative price on paths ending at observed prefixes. A candidate prefix is covered when the sum of prices on paths through it is at least its best possible saving. For any feasible plan the covered path sets of selected prefixes are disjoint. Therefore the total price bounds the saving of every feasible plan. The independent checker reprices every possible promotion at 3,670 observed menus and checks this coverage. Its upper bound and the achieved saving of the 672 chosen actions agree exactly at 2,917,602,900 frequency-weighted milliseconds. This integer describes the training objective, not elapsed time saved by anyone. The first checker run underweighted exact spellings by a factor of four. The resulting disagreement exposed the error. We corrected the checker and reran the comparison.

| Mean modeled seconds | Fixed groups first | Limited promotion | No limit on promotions | Ideal matched ranking |
| --- | ---: | ---: | ---: | ---: |
| Standard | 145.063 | 141.049 | 139.876 | 139.052 |
| Darwin | 150.466 | 146.968 | 140.414 | 146.166 |
| Uncommon | 76.245 | 77.621 | 82.393 | 67.493 |
| Melville | 162.520 | 159.375 | 158.749 | 152.989 |
| Edgeworth, 300 new lines | 134.721 | 129.363 | 122.467 | 126.650 |
| 256 new forced spellings | 83.746 | 85.052 | 89.499 | Unscored |

The same actions were replayed and repriced. Entry from settings is excluded. On Edgeworth, limited promotion lost to fixed order on 114 of 300 lines. The unlimited strategy did better on average there, but sometimes added 11.225 seconds on a single word. On the new random strings the limited method lost to fixed order on 197 of 256 and never won. Unlimited promotions added up to 12.175 seconds on a single one of these strings. **Fixed groups first remains the default.** All six strata, the previous experiments and both verification programs are available. Do not pool repeated corpora as independent tests.
