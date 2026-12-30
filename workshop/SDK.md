# Embedding the dialogue

The modules are dependency-free ES modules. A host owns the meaning, display, current version and permission to act. A suggestion can affect order. A transcript can reproduce a result. Neither is permission to run another program. Keep side effects behind a separate trusted review. See the [existing action contract](../protocol/README.md) and the [Mac interaction boundary](../desktop/HOST.md).

## A program taught with a switch

```js
import { readFileSync } from 'node:fs'
import { readPacket } from './workshop/archive.js'
import { stage, interpret, projectRows, answer } from './workshop/core.js'

const { value } = readPacket(readFileSync('demo/undertide.technique.json', 'utf8'))
const s = stage(3, 8)
s.seed = '010'
let table = value.law
const inspect = () => interpret(s, table)
const reply = bit => {
  const question = inspect().ask
  if (!question) throw Error('This scene is complete')
  table = answer(table, question.code, bit)
}
const score = inspect()
if (score.complete) {
  console.log(projectRows(score, ['north', 'center', 'south'], ['rest', 'glow']))
} else {
  console.log(score.ask)
}
```

An answer is the character `'0'` or `'1'`. An open slot is `'?'`. Each table has 64 slots. The index is left + twice center + four times right + eight times the value two beats ago + sixteen times edge + thirty-two times odd beat. Each feature has value zero or one. Row zero is the seed. Missing neighbors are off unless the scene wraps. A later cell can be pinned, which overrides the rule. Indexing is zero-based. All characters and bounds are validated before evaluation. The optional project schedule assigns one rule per beat after the seed.

An exported JavaScript technique is a pure ES module with one table and a function. Its arguments are six booleans in the same order. A result of `null` asks the host to return to the author. Treat user files as data. Use `readPacket` for untrusted Workshop files. Do not evaluate a file as code merely because it has the expected filename.

## Offer complete alternatives

```js
import { offer, reviewOffer } from './workshop/phrases.js'

const query = prefix => ({value: '0', prob: 0.2})
const plan = offer({depth: 2, policy: 'contrary', query})
reviewOffer(plan, 2)
console.log(plan.leaves.map(v => v.bits)) // 0, 10, 11
```

Here zero is the first suggestion. After a zero only the first question has been answered. After either two-character reply both questions are settled. Every possible continuation has exactly one valid route. Render the full meaning of each offered prefix. Never extrapolate a missing suffix.

For `policy: 'attention'`, pass `clock: {step, extra}`, `credit: 0` and `reading: {cost: 500, balance: step}` to begin. Use a depth from 1 to 4. The callback gets a string of hypothetical earlier answers. It returns a recommended character and the conditional probability of **one**. It must be pure, deterministic and unable to see private future answers. Store the chosen leaf's `nextCredit` and `nextReading` as the credit and reading balance for the next decision. Restore both on undo. Reset carryover when the clock changes. The [proof](REPORT.md) holds for the specified midpoint clock. A slower presentation, an inspection or a mistaken choice can take more time.

For a real switch, see [Conductor](conductor.js) and the [shared scanner](../src/scan.js). Capture one edge only. Unattended highlights expire to rest. A late input can ask which item was intended. A replay must never inherit a live app's access grants. [Ink Tide](reprise.js) reconstructs a fresh in-memory editor and replaces previous downloads with in-memory markers.

## Let someone rewrite drafts

```js
import { align, Wording, verifyWording } from './protocol/wording.js'
const request = align('Meet by the river.', 'Meet by the library.')
const review = new Wording(request)
const page = review.choices()
console.log(page.lines)
review.write('orchard', page.generation)
const text = verifyWording(request, review.result())
console.log(text) // Meet by the orchard.
```

The alternative to `align` is `wording(pairs)` with an ordered array of original and proposed string pairs. Both sides concatenate exactly with no automatic delimiters. Equal pairs are fixed. Up to 64 differences and 129 pairs are accepted. Each segment is at most 160 Unicode code points. Plain text includes tab and LF. Format controls, malformed surrogate pairs and several bidi overrides are rejected. The automatic aligner accepts drafts up to 160 code points each. It groups grapheme clusters using an available native segmenter and preserves whole drafts when segmentation is unavailable. Review segmentation when exact linguistic boundaries matter.

`review.choose(leaf.bits, page.generation)` accepts exactly one displayed combination. `write` replaces the current difference. `allRemaining` requires an explicit side. `undo` reopens the previous choice. `fixed: true` presents the original first in a binary dialogue. A decision record reproduces the full text and includes both originals. Verify with the original request and options you retained. Do not trust a request supplied inside a receipt. This check establishes internal consistency only. No identity, consent or delivery is inferred.

## Reproduce

Run the following commands at the repository root with Node 24 and Python 3.11 or later. Nothing in the experiments needs a network connection.

```sh
node scripts/build.js
node --test tests/*.test.js
npm run check:workshop
```

The long check rebuilds model weights in memory, verifies the sealed case tables, audits the timing menus, replays each controller trial and reconstructs the works from switch times. The full direct enumeration of more than half a billion effective tiny-world assignments is optional. The standard audit counts the same assignments by inversion and directly cross-checks smaller cases.

```sh
python3 -B workshop/benchmark/check.py --full
```

On a Mac with the Swift toolchain, Core Graphics and FFmpeg, render the demonstration using `node scripts/ink-film.js --stills` and `node scripts/ink-film.js --movie` in separate runs. The movie job requires a fresh output path. The native renderer interprets trusted project drawing instructions only. It uses system typography, so pixels can differ from the web editor. The 52-second explanatory film is a compressed presentation of the longer switch performance. Its audio is original synthesized ambience from the three scenes.
