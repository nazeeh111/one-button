# Build on the switch channel

A user should be able to indicate a choice on an unfamiliar screen without letting the selector run the screen. The timing channel consumes numbers. The host owns the actual document, controls and the authority to request changes.

## Learning control names

The [control SDK](../protocol/CONTROL-SETS.md) accepts names in the current observation. Preserve duplicate positions. A result can refer to one index in that observation only. Recheck the actual element before taking an example, opening a review and submitting an approved control. On target drift, invalidate any outstanding observations and approvals. The native host uses [stillHere](Mac/SystemPort.swift) and the page controller checks [sameDestination](Browser/surface.js).

Only after a distinct opt-in may a host call appendQuick for accepted control requests. Record a submitted request as a request. It can fail downstream. The first slot is reserved. When other adaptive layouts are active, compute the [earliest feasible slot](Sources/AccessPlan.swift) from the complete current tree. For each target that cannot afford another interval, require insertion after its first group. This protects its available budget even when the extra suggestion points at something else.

## Two kinds of wording

[Personal messages](../words/SDK.md) can use saved literal examples only after opening the personal library. A message choice can request a draft update or separately reviewed playback. A host must never route it directly to an external field. An active voice request has its own lifetime. Discard late completions and make a fresh press stop the utterance.

For multi-line editing start [PassageSession](../words/passage.js) after a separate read authorization. It receives only the selected text. A proposal becomes an effect only after the host has shown the whole change and destination, obtained a fresh approval and checked the target and original again. See [the native adapter](Sources/RewriteMenus.swift). There is no automatic retry after a lost reply. Releasing the target also clears the pending session.

## Smallest integration

[Web/rings.js](Web/rings.js) is an ES module with no dependencies. Supply the bundled [schedule](Web/rings.json) and 2 to 64 stable choices. Each entry in `codes[i]` is a desired contact time, in milliseconds from the **start of that round**. Draw an indicator at each surviving target. At the beginning of a round display a fixed small circle. Start an outer circle shrinking 1,200 ms before contact times the chosen scale. At contact the two circles meet. Hold the mark until the next press or the deadline.

```js
import {Contact} from './Web/rings.js'

const attempt = new Contact(schedule, snapshot.length, {protect:true,scale:1})
function nextRound() {
  const turn = attempt.taps.length
  return attempt.left.map(i => ({index:i, due:attempt.codes[i][turn]}))
}
function onNewPress(millisecondsSinceRoundStart) {
  const proposal = attempt.press(millisecondsSinceRoundStart)
  if (proposal.kind === 'review') showReview(snapshot[proposal.index])
  else if (proposal.kind === 'more') present(nextRound())
  else showAll(snapshot)
}
```

The snippet assumes a trusted host supplies `schedule`, `snapshot`, `showReview`, `present` and `showAll`. See the [running web controller](Web/controller.js), [Swift decoder](Sources/Timing.swift) and [Mac adapter](Mac/SystemPort.swift). Do not substitute arbitrary schedules and assume the same guarantee. `checkBook` validates shape. The [certificate](Research/certificate.py) verifies separation for the included schedule.

- Start measuring only when the corresponding cue is presented. Use monotonic time, a physical release between presses and the user's contact guard. On a missed round end the attempt. Never synthesize a time for the user. A pause, obscured view, clock discontinuity or focus change is a reason to start fresh.
- Keep every index attached to the exact same item until review. Never compact the indices when candidates disappear. Visually overlapping entries can share a code if the result opens a second explicit list. Always provide a route to every choice without animation.
- After a Quick attempt, a person's explicit rejection can call `attempt.reconsider(wrongIndex)`. Pass `null` to admit one slip without excluding an item after no match. The prefix identifies possible targets. Surviving symbols receive new timings for the next three or four presses, indexed after that prefix. Read the new times from the same object. Handle the returned result just as for a press. A change of target, a mistaken rejection or a second outlier can break the error model.
- The estimator knows nothing about action effects or successful execution. An empty result, a match or a learned preference must never grant authority. Even the exact certificate is a conditional statement about symbols.

## Teaching an operation on a selection

A host can adopt [SelectionPort](Sources/Rewriting.swift) without adding text reads to discovery. [RewriteMenus](Sources/RewriteMenus.swift) asks before reading, asks again before changing text, checks the selected range and exact UTF-16 spelling and shows a separate path for restoration. [The app adapter](Mac/SystemPort.swift) asks for [AXSelectedTextRange](https://developer.apple.com/documentation/applicationservices/kaxselectedtextrangeattribute) and [AXSelectedText](https://developer.apple.com/documentation/applicationservices/kaxselectedtextattribute), then requests a single [attribute change](https://developer.apple.com/documentation/applicationservices/1460434-axuielementsetattributevalue). The API cannot bind that request to a future application revision. Race conditions and loss of rich formatting remain possible.

The offline engine uses [JSContext](https://developer.apple.com/documentation/javascriptcore/jscontext) to load one trusted bundled module. Working text is a JSON argument to a function, with no exported native callbacks. See [the SDK](../rewrite/SDK.md), [isolated tests](Tests/RewriteTests.swift) and [platform limits](README.md#rewrite-a-selection).

## Application and OS contract

[DesktopPort](Sources/Types.swift) separates observation, preview and execution. [Practice](Sources/Practice.swift) is a reference host with zero external effects. An application that can expose exact semantic changes should also use the [review protocol](../protocol/README.md). Prefer the most restrictive operation the application can describe.

1. The trusted host identifies the app, document or window, focus, displays and current revision. Enumerate permitted controls and their effects. An untrusted agent can rank proposals from this finite set. Do not accept code, absolute execution destinations or authority from it.
2. Show the intended effect and destination from trusted state. Reserve an independent cancellation path. Keep estimates separate from approvals. The Mac implementation uses local models only. It has no listener for remote agent requests.
3. After a separate action-specific approval, reacquire the target. Recheck the original object, role, label, frame, enabled state and permitted operation. Refuse on a mismatch. Disable additional submissions during an outstanding operation. Do not use a new element that happens to occupy the old location.
4. Prefer a transactional API with a revision check. Classify the response. **Confirmed** means a property was observed or a practice effect completed. **Submitted** means a request was made, with no guarantee about the result. **Refused** means the host declined the request. **Uncertain** requires inspection before continuing. Do not replay on a missing reply.
5. Keep a human-accessible correction path. Generic pointer and key events do not identify a complete effect. A user-facing explanation must make that limitation explicit. For consequential operations, prefer a tightly scoped preview inside the receiving application.

The generic Mac port is a best effort. A foreground PID, window and accessibility element are weaker than a document revision. Text, content under a crosshair or a handler can change without these fields changing. The check and action are separate OS calls. The adapter cannot guarantee atomicity, exact-once execution or a security boundary against a malicious local program. Review data can itself be sensitive. Do not log it by default.
