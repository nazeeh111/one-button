# What runs in the studio

The [group spelling model](../words/SPELLING.md) uses a separate corpus and training procedure. [Weights](group-model.js), [layout search](group-training.json), [earlier-choice plan](word-turns.js) and [proof of its training optimum](turn-certificate.json) are distributed with the project. [Reproduction](../words/SDK.md#reproduce) includes the exact data sources. Personal examples remain separate.

There are two trained artifacts, a local preference table and a symbolic learner. None needs a key or network connection. Training uses synthetic and authored data only. All original weights, examples and training code are under the repository's MIT license.

[Workshop](../workshop/REPORT.md) has a separate trained mixture of 43 feature partitions, with independent [synthetic examples](../workshop/examples.json), [weights](../workshop/model.json) and [training code](../workshop/train.js). Verify this third artifact with `node workshop/train.js --check`. It ranks replies and previews hypothetical completions. It never controls another app.

## Director

[Weights](director.js) · [Training procedure](../training/train.js) · [Curriculum](../training/director.js) · [Network](../src/net.js) · [Decoding](../src/ideas.js)

The director suggests a next shot or a different take. It predicts editable attributes, never pixels or text. A deterministic Canvas renderer turns those attributes into film frames. The 5,749 parameters comprise a sparse input projection to 40 tanh units and a linear projection from those activations plus bias to 69 logits. There are 11 separate categorical distributions. Inputs identify the current attributes and a mode, plus a constant. See [the exact vocabulary order](../src/domain.js).

The curriculum produces 16,000 illustrative pairs of clips from hand-written probabilistic rules for continuity, contrast and visual detours. It includes random exceptions. The target for each head is a single categorical value. Plain stochastic gradient descent trains for 11 epochs, minimizing summed categorical log loss, then rounds parameters to seven decimals. Training seed 741214, synthetic evaluation seed 961871, weight initialization seed 451. Running `node training/train.js --check` retrains in memory and compares both weight files and the report.

In use, the director samples 22 candidates per mode. It trades model likelihood against field differences from the current shot and other offers. It copies locks. **Defy the model** selects from a low-ranked tail, using a fresh local seed. There is no requirement to choose one of those offers. Direct controls keep every value available. Locked values require an explicit release.

### What it learned

On 3,200 fresh pairs from the same generator the top prediction matched 55.0% of individual attributes. Copying the prior shot matched 24.3%. Average negative log likelihood was 1.137 natural units per field, versus 1.794 for uniform probabilities. Lower is better. Fields vary substantially, from 29.4% for duration to 76.3% for scale. This is **attribute accuracy**, not the fraction of complete shots predicted or a rating of artistry.

On the six authored transitions of the example film, forcing Continue gave 28.8% accuracy, exactly tied with copying. Its log loss was worse than a uniform model, 1.976 versus 1.794. Six transitions are too few for a quality estimate. This is a deliberately visible warning against treating the synthetic holdout as evidence of real taste. The film was authored separately and is not a training row list.

In the [proposal audit](../research/results/summary.json), 240 generated starts each protected two attributes, the caption and path. Across 960 outputs all 3,840 locked-field comparisons matched. Continue changed a mean of 6.26 of the nine unlocked attributes. Contrast changed 8.58, Dream 8.11, and Defy 9.00. The mean negative log base two of the Continue probability was higher under Defy, as expected from its construction. This measures a departure from this specific model. It says nothing about whether a human will be surprised.

### Personal adaptation

A kept visual difference increments two bounded scores, one for the chosen value and one for the origin–destination pair. An explicit dislike decrements them. Updates decay earlier evidence by a factor of 0.964, discard tiny entries, and clip scores to the interval from −6 to 6. Weighted scores shift the logits. The underlying neural weights stay fixed. Undo reverses the device preference update together with the artwork. Ordinary rejection does not train. A batch applies a single reviewed transformation without counting it as multiple independent training examples.

The quick move uses recent choices and context. Its suggestion can be disabled. Fixed edit order is separate. Pausing learning suppresses preference updates without deleting prior choices. Clearing preferences also clears the undo history so it cannot resurrect the old profile.

## Completion

[Counts](completion.js) · [Original 83 messages](../training/phrases.js) · [Estimator](../src/letters.js)

The second model estimates next letters from suffixes up to four characters and likely words from up to two preceding words. It combines frequency counts at each order with higher weights on longer contexts. A candidate must preserve the present prefix. Accepting a completion appends only its suffix and a space. A phrase board and the full scanning alphabet are available independently. Counts are fixed. Stored phrases are explicitly saved by the user.

The three suggestions contained the next word in six of 36 word starts on eight small authored probes. That is a diagnostic, not a language benchmark. This is a deliberately small English vocabulary. It misses uncommon names, other languages, novel ideas and many ordinary sentences. Use the alphabet for unfamiliar words. The editor must never represent suggested text as a person's message without a choice.

The optional [row keyboard](../src/keyboard.js) interprets the same underlying counts differently. It interpolates suffix contexts, keeps word endings literal and may rearrange the order of the highlight. With per-draft permission, explicitly saved words can supply local counts. The lexical overlay is discarded on leaving the draft. The [constrained planner](../src/order.js) uses a separate model of time and presses. The [writing study](../research/WRITING.md) evaluates its routes with personal words disabled.

## Rules that keep learning

[Move learner](../src/language.js) · [Gesture transfer](../src/gesture.js) · [Pattern learner](../protocol/sets.js) · [Timeline rules](../protocol/timeline.js)

A demonstration supplies before and after states. Consistent small programs survive. When their predictions disagree, a query tests one distinction at a time. A path can become a portable stroke, reversal or reflection, or the director can deliberately teach a relative bend. Composition concatenates programs and removes earlier writes erased by later constants. Words carry no caption operation.

The second layer learns which positions to affect. Multiple explanations can agree on one film. The person can retain those explanations and refine them on the next project. This is a finite vocabulary of relations with a separate arbitrary-position editor. Only explicit decisions can turn a rule into edits. See the [report](../research/REPORT.md) for the severe effect of changed intent and the costs of correction.

## Outside JavaScript

[One JSON file](portable.json) contains the exact rounded matrices, conditional language counts, ordered vocabulary and intention names. Regenerate it with `node scripts/models.js`. Its [Python reader](../examples/model.py) uses only the standard library. Run `python3 -B scripts/check_models.py` to compare predictions from both languages. The release check used 96 scene and mode pairs, covering all 6,624 probabilities, plus 91 English prompts for completion and next-letter ranking. The maximum probability difference was below 1e-12. Both implementations produced identical suggestions on these prompts.

```sh
echo '{"text":"I made t"}' | python3 -B examples/model.py
```

The exported weights do not include personal edits. The illustrated subjects and new hand-drawn figures are rendered in code. A figure is a separate optional attribute outside the 11 neural outputs. A lesson can distinguish replacing a whole figure, keeping its outline and changing its form, or using a new line while preserving the original form. Each of the latter two operations skips shots without a figure.

## Reproducibility

Run `node training/train.js` to regenerate both JavaScript artifacts and [evaluation.json](evaluation.json), then `node scripts/build.js` to embed them in the app. Version the vocabulary and parameters together. Tests ran on Node 24.14.0. Different math libraries can introduce tiny differences, so inspect any failed byte comparison before adopting retrained weights.
