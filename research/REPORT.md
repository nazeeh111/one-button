# Can a button carry a directing language?

*One Button · technical report 01 · 28 December 2026*

[Try the studio](https://nazeeh111.github.io/one-button/) · [Inspect the data](results/) · [Reproduce](#reproduce)

**One Button reduces the work of repeating a relation in a controlled simulation.** In a 12-edit session, the simulated director used an average of 76.8 presses after teaching a relative move. Saving a literal preset and repairing it took 184.3. When the goal was to repeat literal values, the preset needed three fewer presses. On arbitrary changes there was no clear advantage between the two.

The most interesting result concerns *when to ask*. In a film containing only one whale, “this shot” and “every shot of the whale” can have identical effects. Instead of requiring a decision between those descriptions immediately, the studio can save the compatible meanings together. A later film with two whales makes the question concrete.

Everything measured here comes from **software, scripted intentions and synthetic examples**. There were no participants, hardware trials, clinical observations, paid studies or claims of independent adoption. The code measures how the editor responds under defined assumptions. Human control, cognitive cost, fatigue, communication speed, satisfaction and creative quality remain unmeasured.

## A concrete exchange

A director edits a small subject to make it large. Several programs fit the example. One sets the scale to Large. Another adds two levels. A third reverses the size scale. One Button constructs a starting point where the outcomes disagree. Starting at Medium, those programs would produce Large, Immense and Medium respectively. The director chooses the intended outcome or cancels. The saved program can affect the size of text on a card without changing a single character.

A move can also encode spatial structure. Draw a wave, choose **Borrow the bend**, and try it on a second trip. The studio subtracts the straight line connecting the original endpoints, expresses the remaining displacement along and across the trip, and rotates it into the new route. One scale factor reduces the whole gesture when necessary to keep its sampled points inside the frame. The destination's first and last route points stay fixed. Zoom, drawing order, actor size and camera movement can still crop the visible subject. A closed gesture uses the screen's horizontal axis when its direction is undefined. This operation uses at most 24 samples and can lose fine detail. It is related to keyframe-based [motion warping](https://www.cs.cmu.edu/~aw/pdf/motion_warping.pdf).

The director can teach *where* the move belongs, then review the whole film, revise a single position and undo the batch. Rules permitted in a file handoff differ from those in a film. Both use the [same host review protocol](../protocol/README.md).

## Why this design

- **A press is a physical action plus a timing decision.** A scanning menu exposes information through the waiting interval. Counting one press as one bit would be misleading. [Roark and colleagues](https://aclanthology.org/W10-1304.pdf) explored how language models and coding change switch selection. [Bonaker and colleagues](https://www.keithv.com/pub/nomonusability/bonaker_usability.pdf) compared Nomon and scanning with seven people with motor impairments. Outcomes varied by task, and a faster method could require more activations. We count time and presses separately. There is no direct comparison here to either published interface.
- **A useful shared label needs a shared operation.** In [McCarthy and colleagues' assembly study](https://arxiv.org/abs/2107.00077), people developed compact ways to refer to procedures. [Experiments on human–model vocabularies](https://ijcai.org/proceedings/2025/1144) show that the nature of the partners matters. One Button operationalizes an agreed meaning as a small executable rule, plus a test of what it does in a new setting. This does not demonstrate human language emergence.
- **Make disagreement inspectable.** [Wrangler](https://vis.stanford.edu/papers/proactive-wrangling.html) previews transformations. [Programming by example](https://www.microsoft.com/en-us/research/publication/programming-examples-applications-data-wrangling/) turns examples into procedures. [DreamCoder](https://people.csail.mit.edu/asolar/papers/EllisWNSMHCST21.pdf) studies reuse of learned abstractions. We use a much smaller, bounded language. A neural model proposes scene attributes. An explicit learner handles the editor's rules. Their errors have different consequences.
- **Keep authorship visible.** In a [study with 12 people who use augmentative and alternative communication](https://storage.googleapis.com/gweb-research2023-media/pubtools/7049.pdf), personal style mattered alongside effort. A later [autoethnographic study](https://arxiv.org/abs/2509.13671) explores the intimacy and costs of personalized suggestions. One Button stores visual preferences locally, skips message text in the visual lesson history and never lets an imported move supply a message. Text output requires a user choice.
- **Treat timing as adjustable.** [CALL Scotland](https://www.callscotland.org.uk/information/alternative-access/switches/) discusses the timing settings involved in switch use. W3C describes [adjustable timing](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html) and [control over moving content](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html). The studio has a first-item extension, configurable dwell, contact suppression, a no-edit practice mode and pause. No conformance claim is made.

## Experiment 1 · When does a lesson pay for itself?

The [prospective protocol](PROTOCOL.md) is in commit [bba61b2](https://github.com/nazeeh111/one-button/commit/bba61b2). There are 32 seeded scenarios for each workload, replayed through four menu policies. Each starts with six different film shots followed by six message cards. Target fields are three of size, exposure, duration and camera. Match every field of every target, including preserved text. A test aborts on any discrepancy. The experiment runs the production [editor](../src/editor.js) and [switch scanner](../src/scan.js). The origin for all sessions is an empty personal model.

**All 512 noiseless sessions reached their 6,144 target states.** These are repeated workloads across policies, not 6,144 independent samples. The simulation knows the desired interpretation and the output of a shortcut. It applies a shortcut whenever that reduces the number of remaining fields, then repairs the rest. It knows where to find the next command and never has to watch a preview to understand it. It starts with prepared material. Creating those inputs is outside the comparison. No planner can change which targets count as correct.

Mean physical presses, lower is better.

| Workload | Fixed controls | Ranked controls | Exact preset | Learned rule |
|---|---:|---:|---:|---:|
| Set the same values | 190.3 | 188.6 | **73.8** | 76.8 |
| Apply the same relation | 195.3 | 194.8 | 184.3 | **76.8** |
| Change intent after shot six | 191.0 | 190.5 | 188.3 | **137.9** |
| Independent choices | 217.0 | 216.5 | 201.6 | 201.3 |

Mean ideal scan time in seconds, including teaching, menu navigation, paging, the switch to Messages and repairs.

| Workload | Fixed controls | Ranked controls | Exact preset | Learned rule |
|---|---:|---:|---:|---:|
| Same values | 722.7 | 699.9 | 244.5 | 242.7 |
| Same relation | 751.6 | 736.9 | 734.9 | 267.6 |
| Changed intent | 724.9 | 710.2 | 757.2 | 548.5 |
| Independent choices | 830.1 | 826.0 | 802.4 | 800.4 |

The direct comparison with a literal preset matters. Reuse alone is useful. The incremental gain came from **transferring the right relation**. The learner spent seven presses teaching, versus four for the literal preset. With stable relative intent the learned rule recovered that difference by the second edit on average. With fixed values those extra presses were unnecessary. With independent choices both could exploit accidental partial matches. An isolated session could still prefer either one.

We subtracted rule cost from preset cost within each seed and resampled 32 entire paired differences 3,000 times. For the relative workload the mean saving was 107.5 presses, with a 95% percentile interval of 103.7 to 111.3. The change-of-mind workload saved 50.4, interval 47.2 to 53.7. The independent workload saved 0.28, interval −3.69 to 4.56. A negative saving favors the preset. The fixed-values case cost exactly three more presses for every seed. The intervals characterize the generator and controller, with no human sampling interpretation.

The released timing traces include the additional Draw a figure and Write a message choices. These lengthen a full missed cycle in Motion & camera and Studio. This changed the simulated delays in the timing stress tests without changing the session table or wrong-selection counts.

The default dwell is 1.6 seconds. The first item receives 0.65 seconds more. The ideal controller selects halfway through each target's window. A press on an early item can finish before a single late selection on a different menu. This explains why three additional presses in the fixed-values case can coexist with slightly less waiting.

[Paired sessions](results/sessions.csv) · [One full relative-task trace for each policy](results/trace.json) · [Summary and intervals](results/summary.json) · [Target generator](tasks.js)

## Experiment 2 · What did the director mean?

The field learner enumerates a set of programs for each changed property. For a single property these can include a constant, a bounded displacement, reversal, or a path reflection. The joint set is the product of the field sets. A distinguishing example maximizes entropy of possible outcomes on one property under a uniform prior over remaining candidates. Once answered, **only that property** is filtered. This last constraint fixed a failure found during the first multi-property pilot, where an answer accidentally eliminated unrelated hypotheses.

Across 438 changed input–output pairs, 132 permitted several interpretations. Testing each compatible program produced 582 cases. The solver used 276 questions in total, at most one per single-field case. Across 3,610 other starts it matched the intended program 3,610 times. A literal copy matched 2,786. In the ambiguous subset a literal copy matched 908 of 1,732. The original categorical values were enumerated. The later handmade figure extension is covered by [separate tests](../tests/figures.test.js). For paths the finite table uses seven specified examples, not every possible stroke.

This tests the internal consistency of the language. The solver and oracle in this enumeration share the same interpreter. A separate handwritten path oracle checked 1,080 transfers on previously unseen generated strokes. The end-to-end editing simulation uses an independent reference implementation of its target transforms. Two thousand additional [bend tests](../tests/gesture.test.js) check endpoints and grid bounds. None of these tests measure whether a director understands the question.

[Mechanism tests](mechanisms.js) · [Language implementation](../src/language.js) · [Gesture code](../src/gesture.js)

## Experiment 3 · Learn where the move belongs

The scope learner groups rules by the set of positions they select on the current project. If eight rules agree here, they require just one candidate outcome. The learner asks about a position that maximizes the smaller branch, reducing the largest possible remainder. It never changes a shot during the lesson.

For each size we sampled 96 timelines and drew target sets uniformly among the distinguishable choices in the grammar. In this artificial problem the mean number of binary answers has a lower bound equal to the mean of log₂ of the number of distinct choices. This is the usual [entropy bound for prefix codes](https://web.stanford.edu/class/ee376a/files/lecture_notes.pdf), applied to yes/no answer trees. It is **not** a lower bound on seconds or physical presses. A yes/no question can take several scan steps. Navigation, review and committing cost extra.

| Shots | Lower bound in binary answers | Adaptive | First discriminating position | Ask every other position |
|---:|---:|---:|---:|---:|
| 6 | 3.401 | 3.427 | 3.573 | 5 |
| 12 | 4.075 | 4.156 | 4.906 | 11 |
| 24 | 4.285 | 4.292 | 5.146 | 23 |

The 24-shot result is close to the bound on these generated instances. No optimality claim follows. The exact-match count before correction was 96 of 96 at each size. Independent position choices expose the cost of the prior. The learner got 31 of 96, 1 of 96 and **0 of 96** correct at 6, 12 and 24 shots. The 24-shot case needed a mean of 9.36 position changes after questioning. The studio therefore lets the director select any positions directly, including those outside the learned pattern. A [switch-route regression](../tests/scope.test.js) verifies an unreachable-by-rule subset through review, commit and undo.

[Protocol](SCOPE.md) · [Output](results/scope.json) · [Every case](results/scope.csv)

## Experiment 4 · Keep uncertainty across projects

The next experiment compares three approaches over 192 sequences of four films. Each begins with six shots, arranged so a subject and a world coincide. The subsequent 12-shot films have independently generated fields. The true predicate is drawn from the 21 implemented film predicates. **First** stores one arbitrary fitting rule. **Fresh** relearns each time. **Carry** stores all still-compatible rules and asks questions only if they lead to different current effects. The simulation assumes the person chooses to remember each refinement. Navigation to save it is not counted here.

| Stable intention | Film 1 | Film 2 | Film 3 | Film 4 |
|---|---:|---:|---:|---:|
| Fresh, mean questions | 3.354 | 4.271 | 4.229 | 4.245 |
| Carry, mean questions | 3.354 | 1.266 | 0.177 | 0.036 |
| Carry, exact sets | 192 | 192 | 192 | 192 |
| First, exact sets | 192 | 111 | 101 | 101 |

The cost of forgetting ambiguity was visible in the **First** condition. It asked no follow-up questions. The fourth film still needed 1.49 changed positions on average. Carrying alternatives preserved the true rule by construction under consistent, error-free answers. In the studio, saving and reusing a pattern always requires a person to choose it.

**Counterexample.** Change the true predicate after film two. Carry now predicts only 15 of 192 and 13 of 192 later subsets exactly, before correction. A low question count can conceal a system that is confidently wrong. We added **One position is wrong**, which reopens the whole grammar while keeping the new evidence. In 256 fresh pairs of different rules, 243 produced a visible disagreement. With perfect recognition of the first wrong position, the follow-up required 243 interventions and 731 more answers. All visible disagreements resolved. In 102 cases more than one rule remained compatible. This optimistic repair assumes a single known prior, consistent feedback and a representable new intention. It does not establish that people will spot omissions or prefer this interaction.

[Study and follow-up](TRANSFER.md) · [Four-film records](results/transfer.csv) · [Repair records](results/revision.csv) · [Summary](results/transfer.json)

## Experiment 5 · Mistiming and correction

Under the variable-delay assumption the learned-rule controller made 5,316 wrong selections out of 15,643 opportunities at 0.8 seconds per choice, 265 at 1.6 seconds and zero at 3 seconds in this run. Slower schedules carry a waiting cost. This test measures conditional wrong-item risk along ideal traces. It does not follow an accidental branch as a person would.

We added an optional clarification for a press just after the highlight moves. A second simulation used 16 fresh timing seeds per trace, four policies and a slower clarification menu. At the default scan pace with a slowing response, errors went from 548 to 127 per 10,864 demands, at a cost of 541 more physical presses. With steady responses there were zero errors in either condition and 782 extra presses. At 0.8 seconds and slowing responses, the clarification still left thousands of mistakes. The setting is off by default. The two timing experiments differ in trace set and handling of rest. Compare rows only within their own experiment.

These response delays are chosen stress cases, neither estimates of disability nor a validated physiological model. Eighteen additional scripted errors were actually committed, undone and followed by deliberately choosing the lowest-ranked alternative. All restored the prior project and preference state. One live browser run also landed a choice late. It opened an intermediate picker. Back restored the decision screen.

[Timing assumptions](timing.js) · [Follow-up](BOUNDARY.md) · [Raw results](results/boundary.json)

## Experiment 6 · Which effects may proceed?

For each of 16 possible offers on four writable positions plus one locked item, enumerate every partial pattern of human decisions on the differing positions. Each disagreement is either unresolved, returned to the local choice or changed to the proposed alternative. This yields 256 states. The host refused all 175 incomplete cases. The remaining 81 had the exact chosen values and unchanged lock. These are bounded implementation checks. They assume the host's effect list is complete and the adapter maps it faithfully into the outside world.

The separate [filesystem tests](../tests/host.test.js) interrupt the host before publication, after creating the archive, after recording it and during retraction. They check changed sources, collisions, modified output, symlinks and repeat attempts. A separate [Python reader](../scripts/verify_delivery.py) verifies ZIP structure, output digests and optional source bytes. No human-permission proof, malware detection or system-wide confinement is claimed.

This design is informed by research on [permission patterns across 18 commercial agents](https://hcirxiv.org/2026.chi-ea.569/), [agent identity and bounded access](https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems), [approval and resumption across execution layers](https://arxiv.org/abs/2611.19237) and [modeling the cost of excessive approval gates](https://arxiv.org/abs/2606.08919). The latter two are preprints. Their results are not One Button measurements.

## Follow-up · Can the studio find a changed intention?

A [new experiment](WITNESS.md) gives a prediction influence over question order while keeping every possible outcome available. It checks actual effects and offers a mode that tolerates one wrong membership answer. Across 288 new simulated films, this recovered all 576 stable and changed in-language targets and all 3,654 single-error branches of the advised policy. The same mechanism produced an apparently consistent, wrong answer for every one of the 253 out-of-language targets. The filmstrip labels affected positions and the director can change them individually before review.

The [next study](REVIEW.md) returns to the unlisted targets with a new question that permits every combination. It trades more replies for wider coverage. Compare individual review, grouped counterexamples and complete pair answers in the [interactive example](https://nazeeh111.github.io/one-button/results.html#pairs).

## When exceptions become reusable

The [continuation study](RHYTHM.md) asks the director about a shot the film does not yet contain. It records the resulting repeat as a new move. The study includes a constructed case where a plausible question policy needs fourteen answers, a restricted five-answer bound with a different question, real editor traces and a case where all available examples hide an exception. [Try deciding who gets the light](https://nazeeh111.github.io/one-button/eleven.html).

## Writing beyond the phrase board

A [separate writing study](WRITING.md) tests how the scanner should spend time on suggestions. An explicit time limit protects a route to ordinary letters in the timing model, even when the model's shortcut is ignored. The [interactive explorer](https://nazeeh111.github.io/one-button/results.html#writing) lets the reader charge extra time for recognizing changing scan order.

## What would change the conclusion?

The learned-rule advantage is most exposed to navigation and recognition costs, changing intent, the richness of competing editors and the assumption that a user knows exactly when a shortcut will help. The next useful comparison would hold target complexity constant and measure wrong final effects, self-initiated corrections, abandonment, elapsed time, physical effort and perceived authorship separately. It would have to include real switches, personally meaningful projects, fatigue over multiple days and participant-directed success criteria. The director must be free to reject the available vocabulary and the task itself. This release contains no participant data.

## Reproduce

From a clean checkout with Node 24 and Python 3, no package installation is needed for these checks.

```sh
node scripts/build.js
node --test tests/*.test.js
node training/train.js --check
node research/experiment.js --check
node research/boundary.js --check
node research/scope.js --check
node research/transfer.js --check
node research/revision.js --check
node research/checks.js --check
python3 -B scripts/check_witness.py
```

The long run repeats the production editor menu choices. Running the experiment scripts without `--check` rewrites the corresponding files under `research/results`. See [model details and training limits](../models/README.md) and [validation instructions](../VALIDATION.md).
