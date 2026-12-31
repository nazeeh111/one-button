# Personal language and editable selections

[Guide](README.md) · [Experiment](REPORT.md) · [Spelling policy and proof](SPELLING.md) · [Mac contract](../desktop/HOST.md)

The modules run without a network or model service. The [controller](messages.js) consumes a visible choice ID with a menu serial number. A suggestion has no authority to save, type, speak or control software.

## Repeated positions

```js
import {WordDraft} from './protocol/utterance.js'

const d = new WordDraft('blue sky, blue sea, blue moon')
const q = d.scope(1)                    // the first word
const preview = d.preview(1, 'gold', '10', q.generation)
console.log(preview.text)               // gold sky, gold sea, blue moon
d.apply(1, 'gold', '10', q.generation)  // local change, separately chosen
const pattern = d.remember()            // returns examples, no storage I/O
const next = new WordDraft(pattern)
console.log(next.scope(1).proposal)     // '10'
```

Odd indices identify words. Even indices identify the leading, intermediate and trailing gaps. Each digit represents another exact match in reading order. The selected occurrence always changes. A one changes that other occurrence. A zero keeps it independent. Never pass an evaluation target as an input to the model.

- `previewRevision(i, mask, generation, value?)` evaluates a new scope or wording for an earlier operation. Inspect `old`, `text`, `kept` and `allowed`. Use `revise` only on a current author decision. Changes apply to the positions that existed when that operation was made. Later operations retain their literal assignments.
- `history(true, generation)` undoes and `history(false, generation)` redoes. History is bounded at 64. A new operation clears the redo path. The folded base and operation ledger are private to this draft.
- The portable family type is `one-button.pattern/1`. The shelf is `one-button.messages/1`. Use `checkFamily`, `messages` and `readMessages` in [utterance.js](../protocol/utterance.js). They check the shape, alignment, allowed characters, caps and duplicate rows. The stored rows are readable text. The constants are counts of UTF-16 units, including the serialized shelf limit of 160,000.

## A visible menu

```js
import {WordSession} from './words/messages.js'

const page = new WordSession({source: 'light the sea', destination: 'a draft'})
let frame = page.state
function explicitChoice(id, serial) {
  frame = page.choose(id, serial)
  return frame
}
```

Offer every member of `frame.items` with its title and detail. An optional `draft` is a preview. `frame.proposed`, `parts`, `position`, `selected` and `groups` describe the working view. Keep the exact spelling and escape options. Never infer an answer from a timeout. After a blurred or canceled interaction restore the unfinished decision, starting on a safe item when reviewing. The [shared clock](../workshop/conductor.js) is an example.

While an `effect` is pending, freeze selection. The host must distinguish a local draft from a request affecting someone else. The session can request closing, copying approved wording to a named local destination, saving or forgetting a shelf, exporting a pattern or speaking. Open personal data only with explicit consent. Refuse a changed shelf. Check readback and surface uncertainty without retrying. Use `resume(frame.serial, ok)` once, or discard the session after a completed handoff. Invalidate old callbacks even when a new session has the same serial. The [browser adapter](host.js) and [Mac bridge](../rewrite/mac.js) demonstrate the separation.

## Change a selection

```js
import {PassageSession} from './words/passage.js'
import {SelectionGate} from './protocol/selection.js'

// port implements read and replace for one ordinary editable target.
const gate = new SelectionGate(port)
const input = gate.read() // only after the person approves reading this target
if (input !== null) {
  const draft = new PassageSession(input)
  display(draft.state)
}
```

Use an initial read only after target-specific authorization. [PassageSession](passage.js) keeps the original addresses of parts between line endings and tabs. Parts over 512 UTF-16 units divide near a space or between Unicode code points. A grapheme with multiple code points can cross a boundary. Whitespace-only fields stay untouched. Up to 4,096 units in the entire selection may be replaced. The effect `review` proposes the full replacement. It does not authorize writing.

Call `gate.prepare(after)` for that proposal. Show both texts and the destination. Cancel the gate and return to the same session on refusal. Use `gate.approve(review)` on a separate, current approval. Never retry an uncertain result. The [gate](../protocol/selection.js) checks the revision, object identity, exact contents and start offset. The port must also check these inside its own write. macOS cannot make this fully atomic. [Selection SDK](../rewrite/SDK.md#bind-an-effect)

## Give a prediction a bounded turn

[First-turn planning](../protocol/first-turn.js) is general to finite draft menus. A path is a nonempty string of lowercase letters and digits with one symbol per answer, up to 64. Each row has a unique ID, a nonnegative integer weight, a movable flag and kind `draft`. Never include an authorization prompt. The host supplies the actual semantics and must enforce them independently.

```js
import {planTurns, checkTurns} from './protocol/first-turn.js'
const rows = [
  {kind:'draft', id:'next', weight:1, movable:false},
  {kind:'draft', id:'idea', weight:4, movable:true}
]
const observed = [{path:'a', rows}, {path:'ab', rows}]
const plan = planTurns(observed)
checkTurns(observed, plan)
console.log(plan.turns) // one leading choice, never both on this path
```

For each prefix in the checked plan, move only that item to the start. Leave the others in place. Do nothing if the choice is absent. The bound concerns an uninterrupted, increasing path. A restarted answer, correction, timing change or second cycle needs separate accounting. The proof and separate verifier are in [the technical report](SPELLING.md). The application ships only the list of allowed moves. It never uses it to reorder authorizations.

## Reproduce

These run from the repository root with Node 24 and Python 3.11 or newer.

```sh
node scripts/build.js
node --test tests/messages.test.js tests/groups.test.js tests/passage.test.js tests/first-turn.test.js tests/rewrite-bundle.test.js tests/name.test.js
npm run check:words
npm run check:names
node training/first-turn.js
python3 -B words/benchmark/turns.py --certificate
```

For the optional corpus checks place the [NLTK archive](https://github.com/nltk/nltk_data/raw/550b6625bcef1f2abff2ff770a5a0d272c9c6b2a/packages/corpora/gutenberg.zip) at `work/words/gutenberg.zip`. The verified SHA-256 is `2d3c3ab548c653944310f37f536443ec85d0a0ad855fcae217a0c9efdce2d611`. The [standard phrases and Darwin prose](../research/WRITING.md) use `work/phrases2.txt` and `work/unseen.txt`. The normalized digests are enforced. Downloaded texts and personal messages are excluded from the source kit.

```sh
npm run check:groups
npm run check:turns
npm run check:typing
```

The JS group, matched and turn scripts and the corresponding Python verifiers also accept three positional paths in the order phrases, prose, NLTK ZIP. For a different corpus archive location, pass its filename to `python3 -B training/word_groups.py`. The scripts check existing artifacts by default. Output creation requires a separate `--write` and absent files. The original studio scripts use their own older conventions.
