# Control labels as a portable lesson

[Try the lighting desk](https://nazeeh111.github.io/one-button/tools.html) · [Mac host](../desktop/HOST.md) · [Word-set evidence](../desktop/Research/CONTROL-RESULTS.md) · [Sequential evidence](../desktop/Research/QUICK-RESULTS.md)

The host owns access to the foreground application, action objects, presentation, target identity, expiration, approval and effects. The library owns candidate membership and optional ranking only. It requires no install, server or model file. Import the ES modules in a local application or bundle them for a sandboxed interpreter.

## A transferable rule with two answers

```js
import {learnControls,sampleControl,libraryText,readToolSet} from './protocol/controls.js'
const kept = name => sampleControl(name,true)
const examples = [kept('Mute guitar'),sampleControl('Mute all',false)]
const question = learnControls(examples).explain('Mute voice')
console.log(question.status, question.yes, question.no)  // open, two compatible rules

// Only after the person includes this example
const text = libraryText([[...examples,kept('Mute voice')]])
const rules = learnControls(readToolSet(text)[0])
console.log(rules.classify('Piano · Mute'))  // match
console.log(rules.classify('Mute ALL'))      // outside
console.log(rules.classify('Silence piano')) // outside
```

A match is agreement of all irredundant conjunctions in a small word language. An open result has both accepting and rejecting explanations. Outside means no such rule accepts. Manual means the label is ineligible. None gives approval, predicts safety or implies a task is complete. Offer the ordinary list including every unmatched label, both explanations for disagreements, and an independent way to teach additional examples.

Names are NFKC-normalized and lowercased. Runs of Unicode letters or marks and runs of numbers form separate words. Order and punctuation are discarded. Use at most 256 labels, 12 distinct words and 160 UTF-16 units per label, 12 examples per set and eight sets. A file is a JSON object with format one-button.control-sets/1 and sets of examples. Each example contains an ordered array of distinct normalized words and a boolean keep. Accept only the validated format via readToolSet. Never attach an action identifier, URL, callback or permission. The SDK supports explicit local transfer of these examples. The shipped control panels keep them in session memory and have no automatic file import or export.

## Drive the menus

```js
import {ToolBook,ToolSession} from './protocol/tool-session.js'
const book = new ToolBook()
const view = new ToolSession(['Mute guitar','Mute voice','Mute all'],{book})
let frame = view.state
for (const id of ['new','teach0','keep','teach','teach2','no','teach','teach1','yes']) {
  // In a host, render the current frame and await a fresh switch selection each time.
  frame = view.choose(id,frame.serial)
}
const next = new ToolSession(['Copy','Piano · Mute','Mute all'],{book})
const request = next.choose('control1',next.state.serial).effect
console.log(request) // {kind:'inspectControl', index:1}
book.clear()
```

Render the title, note, proposed text and the items in order. An item can name a zero-based control or a list of group members to outline. Each serial belongs to that one live session. Invalidate its host ticket on view replacement, app switch, stale page, loss of focus, target change or disconnect. Recheck the example before accepting a lesson. Stop at a pending effect. Close or show the actual observed target with Cancel first and a separate approval. For a return to the previous menu, call resume with the pending frame's serial and false. Never reuse an index across observations. Never serialize the live frame or the host action. A shared book rejects stale writers. A new library object must also invalidate old views.

## Quick choice

```js
import {appendQuick,quickText,forgetQuick} from './protocol/quick.js'
import {pageChoice} from './desktop/Browser/shortcut.js'
let history = null // off
history = quickText([]) // only with explicit session consent
for (const name of ['Frame train','Light train','Frame ferry']) {
  history = appendQuick(history,name) // only after a reviewed control request
}
const labels = ['Reset','Undo','Moon phase','Frame ferry','Show lamp','Ferry light']
console.log(pageChoice(history,labels,1600)) // offer or abstain
history = forgetQuick(history,1) // keep a gap
history = null
```

Quick choice keeps the normalized punctuation and math signs of a label, with middle dots and spaces treated as separators. The matching word set must still be unique. The current-page example uses the actual five-way hierarchy. For a different host use quickChoice with the session text, observed names, paths, slots and step. For each label supply [zero-based first group, total scheduled time in milliseconds through the ordinary path]. Supply the costs of highlighting a shortcut after one ordinary group, after two, and so on. Each time must include the response delay. The final argument is a regular scan interval in milliseconds. The helper returns null or a zero-based index, slot, reason and kind. A slot of 1 means insert *after* the first group. A sixth optional argument specifies the earliest legal slot for an already adapted tree. Do not remove any original command. Offer the plain path even if the person ignores every prediction.

Use [QuickMenu](quick-menu.js) for a switch-operable consent and erasure flow. A null history is off. A null entry is a gap. The last eight normalized sets of words and marks can reveal private text, subjects or workflow. Discard them on disconnection. Store no access capability with them. An accepted host request may fail downstream. Tell the user what is known. Never train from a highlight, timer, cancel, refused target, duplicate callback, unconfirmed proposal or hidden event. See [page adapter](../desktop/Browser/overlay.js) and [native practice](../desktop/Tests/ControlTests.swift).
