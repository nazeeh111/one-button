# Add teachable operations to an editor

[Use the app](README.md) · [Study and calculations](REPORT.md) · [General approval protocol](../protocol/README.md) · [Mac adapter](../desktop/HOST.md)

The modules are MIT-licensed JavaScript with named exports. There is no network dependency, model service, generated code or interpreter of user commands. A learning session produces choices and requests. The host retains authority over its records, persistence and effects.

## Start with an actual field

```js
import {parseLine, demonstrate, separator, recipe, Rewrite} from './protocol/rewrite.js'

const row = parseLine('Mina Park / 007')
const rule = recipe([
  demonstrate(row, 1), separator('comma'),
  demonstrate(row, 0, 'initial'), separator('dot'),
  separator('dash'), demonstrate(row, 2)
])
const learner = new Rewrite('Theo Lane / 011\nJune Ana Reed / 042', rule)
const question = learner.plan().first
console.log(question.options.map(o => o.value)) // ['Ana', 'Reed']
```

After the person chooses a displayed option, call `learner.answer(index, plan.generation)` with the generation captured from that same plan. Re-render immediately. Never use elapsed silence, model rank or a default index as an answer. Use `previewAnswer` during highlighting. It returns a hypothetical report with no write approval. Once `plan().first` is null, inspect `preview()`, show the actual before and after, and call `output(generation)` only for a valid changed result. This returns plain text. It has no host access.

`protect` toggles preservation of a row. `override` chooses an existing field on one row. A null token removes an exception. `writeOnce` inserts a literal value on one row only. `backup` assigns or clears a missing-field fallback. `teachAgain` replaces one output part's retained interpretations. `undo` advances the generation and restores the last saved state. For a public distinguishing example call `probeFor(atom)` from [probes.js](../protocol/probes.js) and use `narrow` only after a person picks the displayed group.

## Use the complete interaction

```js
import {Session} from './rewrite/session.js'
const session = new Session(text, {step: 1600, mode: 'time', library: []})
let frame = session.state
function picked(visibleId, presentedSerial) {
  frame = session.choose(visibleId, presentedSerial)
  show(frame)
}
function reviewed(presentedSerial, saved) {
  frame = session.resume(presentedSerial, saved)
  show(frame)
}
show(frame)
```

Here `show` is your trusted renderer. Render each frame in order. Present `title`, `note`, `original`, `proposed` and each item's `title` and `detail`. A `glimpse` or `draft` is a preview. For a review, make the complete text available, including line breaks and whitespace. Do not interpret labels as HTML, URLs or instructions. Use a stable visible ID and the original serial. The serial prevents stale use within one session. Create a new session identity when changing target. Reset timers on every new frame. [The pad](station.js) and [the film editor](../workshop/credits.js) are complete examples.

On a pending effect, stop accepting item choices and handle the effect separately.

| Request | Host behavior |
| --- | --- |
| close | Drop the session and any unused authority. |
| review | Check the final text and original binding. Show cancel first, full review, target, effect and restoration limits. On cancel, resume with false. On success, close the draft. An uncertain outcome requires inspection. |
| remember or forget | Ask explicitly. Recheck the original library and verify the new version after writing. Resume with true only after successful verification. |
| export | Offer the structural recipe as JSON, separately from the working text. Honor cancellation. |

The ordinary app uses the [Conductor](../workshop/conductor.js) and [SwitchScan](../src/scan.js) clocks with a release guard, boundary clarification and rest. A Mac runtime loads [one bundled function](mac.js) in JavaScriptCore. No callback exposes the OS to it. Treat all external data as untrusted, including JSON from another application. The SDK is code in a trusted process. It does not isolate mutually untrusted scripts on one page.

## Bind an effect

**Single selection.** Implement [SelectionGate](../protocol/selection.js) with synchronous `read(expected)` and `replace(previous, after)`. Call `read()` on the gate only after a deliberate request to inspect the selection. Return a stable target, revision, start offset, exact selected text, editable true and protected false. The port should refuse unrelated selections before reading them. Use `prepare(after)` to obtain the immutable review for the host. Only a separate explicit decision calls `approve(review)`. Cancel or close it on any change of intent. The gate consumes an approval once. It rechecks the target, revision, start and exact text and rejects stale objects. The port must still perform its own compare-and-replace at dispatch. A promise or unrecognized result is uncertain. Implement a transaction in the host if possible.

For a plain textarea outside a form, a trusted site can mark its own element `data-one-button="plain-text"` and pass the object directly to `ordinaryTextArea(element)`. Keep the returned gate private. Call `disconnect()` on teardown. This helper works with the element's normalized text and emits a standard input event. Editors with input formatting, validation, private fields, framework state or their own undo systems should integrate at their transaction layer. An unchanged visible string cannot attest to everything a website does in an event handler.

**Record collections.** [Columns](../protocol/columns.js) accepts source values, destination values and a version. Use its `source` for the Session. `prepare(frame, accept)` validates the proposal and returns actual destination pairs for display. `accept` validates each changed value against the host's constraints. `take` consumes the proposal after approval, requires fresh source and destination arrays and returns the new values. Commit them as one reversible operation against the same revision. Keep an unchanged source from erasing a different destination. See [the film integration tests](../tests/rewrite-timeline.test.js).

**Mac.** [SelectionPort](../desktop/Sources/Rewriting.swift) is separate from ordinary control discovery. The [system adapter](../desktop/Mac/SystemPort.swift) uses a focused writable AXTextArea with a single available selected range, verifies target and range again and requests one replacement. [Practice](../desktop/Sources/Practice.swift) is an in-process port. Authorization to read is distinct from authorization to write. AX provides no generic compare-and-swap guarantee. Formatting and side effects remain application-specific.

## Portable format

```json
{"format":"one-button.rewrite/1","atoms":[{"form":"raw","via":["w0","</"],"backup":"W0"}]}
```

Each atom has a form and an ordered set of alternatives. `F` and `E` select absolute fields from the front and end. `W` and `w` select words, `N` and `n` numbers. Indices start at 0. `>/` selects immediately after a unique slash and `</` immediately before it. The backup is optional and has the same form. A separator has a fixed name and an empty alternatives array. Use [the validator and canonical builder](../protocol/rewrite.js) for the exact alphabet, grammar and size limits. `loadRecipe` reads a single file. `loadCollection` and `collection` use the separate `one-button.rewrites/1` format for a whole shelf.

Only selectors, fixed punctuation and style names may persist in a rule. No arbitrary literal, original field, timestamp, app identifier or launch instruction is accepted. Even structural alternatives can convey information. Export is an explicit action.

## Verify

```sh
node scripts/build.js
node --test tests/rewrite*.test.js
npm run check:rewrite
sh desktop/test.sh
```

The last command needs macOS and the Apple command-line tools. The other commands need Node 24 and Python 3.11 or later. The simulation and controller tests do not request OS control.
