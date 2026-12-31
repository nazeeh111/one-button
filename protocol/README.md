# Proposals, decisions and receipts

[Personal language](../words/SDK.md) adds [literal messages and linked positions](utterance.js), [conditional letter choice](groups.js), [versioned visible menus](choice.js) and a [certified first-choice schedule](first-turn.js). The [selection adapter](selection.js) keeps editing separate from a fresh effect approval.

An agent should be able to help arrange a film without being able to read a private caption, move an unrelated file or grant itself permission. In this implementation, the **host** is the editor or local file tool. A **planner** receives a deliberately limited request and returns data. It has no callback into the host. The human can cancel, correct and authorize the final result.

The wire format is open, version 1. All code is local. The [portable core](review.js) runs in current browsers and Node 24. [Files](files.js) and [timelines](timeline.js) are two small adapters. [Example planner](../examples/planner.py) works with standard Python without any package or credentials. The planner need not be a language model.

For a demonstration that teaches the host a new field operation, use the [Rewrite SDK](../rewrite/SDK.md). [Single selections](selection.js) bind a review to an exact target, start, revision and original. [Multiple fields](columns.js) recheck source and destination before returning values for a host transaction. These interfaces are separate from the version 1 planner wire format.

## Try the entire boundary

In the [practice desk](https://nazeeh111.github.io/one-button/?trial&desk), choose **Try six sample files → Agent proposals → Try a local proposal → Resolve differences**. Keep the caption with Writing, leave out each draft, check the four resulting files and build the ZIP. Save its receipt. The example planner is a deterministic demonstration. You can replace it with a program that reads the request format below.

To exchange a real request, use **Agent proposals → Export a request**. Review the disclosure. This creates a JSON file. Pass it to a planner independently. Choose **Open a proposal** to inspect its output. A file choice dialog belongs to the operating system. Nothing is uploaded by this tool. Treat request files as potentially sensitive.

The same loop is available for a timeline under **My moves → Use a move → Across the project**. Pick a scope and choose **Agent proposals**. The external planner can suggest skipping an eligible position. It cannot replace the chosen move with another instruction. **Review & apply** commits all accepted changes as one undoable edit. Export the latest batch receipt through Export. It is historical and stays available during the session, even after Undo.

## Integrate a planner

A planner can be a local executable, an agent tool, an OS service or a person. Give it only the request data it needs. In particular, do not give an untrusted planner the host's filesystem permissions. There is no daemon, account link, shell-command schema, URL fetch or shared signing secret.

```js
import { propose } from './protocol/review.js'

// A different planner could use a classifier or a model here.
const reply = propose(requestFromHost, row => {
  if (row.label.endsWith('.vtt') && row.allowed.includes('Film')) return 'Film'
  return row.expected
})
```

The packet shapes are illustrated in [request.json](../examples/request.json) and [proposal.json](../examples/proposal.json). The host accepts the parsed object using its own copy of the contract. It never trusts a returned request, label, authorization field or summary. The command-line example uses JSON files. Use authenticated, scoped transport appropriate to your product when crossing process or network boundaries.

| Object | Producer | Contents |
|---|---|---|
| `one-button.request/1` | Host | Adapter domain, basis, and open cases with an identifier, local label, expected value and complete list of allowed values |
| `one-button.proposal/1` | Planner | Same basis and exactly one identifier and value per open case, in any order |
| Review | Host only | All cases, including withheld locks, offered and locally chosen values, unresolved differences |
| `one-button.plan/1` | Host only | Domain, basis, the complete ordered effect vector and its content identifier |
| `one-button.receipt/1` | Executing adapter | Domain and exact effect identifier. The file adapter adds ZIP and member digests. The editor adds affected positions, field names and save status. |

Names and hashes are not anonymity guarantees. A planner sees the number of open items, their identifiers, local labels and the allowed decisions. Gaps in identifiers can reveal the existence of withheld positions. A basis can be linkable across requests. Limit disclosure even when the underlying bytes are never shared.

## Check the intended scope

A planner can also offer a **prediction** over a finite family of effects. Keep that family in the trusted host. The [witness module](witness.js) treats a prediction solely as advice on question order. Every different allowed outcome remains available. Its output is an inference to inspect. It cannot authorize a plan.

```js
import { witness, verifyWitness } from './protocol/witness.js'

// A toy host permits all three effects or just one of them.
const alternatives = ['111', '100', '010', '001']
const options = { preferred: ['111'], allowance: 1 }
const answers = []
let result = witness(alternatives, answers, options)
while (result.question) {
  const i = result.question.index
  // This example simulates someone who wants all three changes.
  answers.push([i, true])
  result = witness(alternatives, answers, options)
}
if (result.proof && result.proof.allowance === options.allowance)
  console.log(verifyWitness(alternatives, result.proof)) // '111'
```

A host exports a [one-button.witness/1 transcript](../examples/selection.witness.json) with the distinct ordered binary alternatives, zero-based [position, boolean] answers, an allowance of 0 or 1 and the unique remaining selection. The limit is 24 alternatives, 256 positions and 48 answers. The film adapter compares actual effects, including protected fields. No filenames or shot content appear in this transcript. Positions and answer patterns can still be private.

For verification, independently regenerate the alternatives and enforce the expected allowance. Reject a stale context. Verify that exactly one supplied outcome has at most that many mismatches. There is no signature or evidence that a real person produced a file. An application must keep the review, hard locks, final authorization and readback steps. **Never substitute this transcript for a plan or a receipt.** If an intended outcome might be outside the host vocabulary, offer direct correction. See [guarantee and counterexamples](../research/WITNESS.md).

## Checking an arbitrary subset

An optional [question engine](proofread.js) can elicit a selection before the host prepares a plan. For each editable row, define two independent and exhaustive outcomes. In the film editor, 0 means keep the original and 1 means use the preview. In File desk, 0 means leave out and 1 means keep the existing destination. An excluded or unavailable row uses `null` and receives no question. A file check can only narrow a set already resolved in the host.

```js
import { pairs, answerPair, pairTranscript, verifyPairs } from './protocol/proofread.js'

const suggestion = [1, 0, null, 1]
const oneAtATime = false
let session = pairs(suggestion, oneAtATime)
// In a trusted interface show session.page and each complete option in
// session.choices. Simulate choosing rows 0 and 1, leaving row 3 alone.
const goal = [1, 1, null, 0]
while (session.page.length) {
  const explicitChoice = session.page.map(i => goal[i])
  session = answerPair(session, explicitChoice)
}
if (!session.result) throw Error('Ask again or use direct selection')
const evidence = pairTranscript(session)
const candidate = verifyPairs(suggestion, oneAtATime, evidence)
console.log(candidate)
```

Each question covers one or two entries. The reader checks the presentation order and the complete reply to each question against the supplied context. On a clean run it uses exactly one reply per editable item for two or more, and two replies for a single editable item. There may be one extra reply to resolve a conflict. The [proof and counterexamples](../research/REVIEW.md) assume a fixed intention, correct presentation, and at most one wrong **reply**.

The optional general method `proofread(sizes, initial, options)` accepts 1–64 values per row and a screen width of 1–8. Provide one zero-based value per position. Use `reply(state, [index, newValue])` to correct only one shown position, or `reply(state, null)` only after an explicit agreement with every position shown. A missing value is an error. These are separate response languages. The studio uses `pairs` for free selection.

Both interfaces handle 1–1,024 rows. Keep the mapping, current policy, session and effect snapshot inside the trusted host. Treat state as immutable. For an externally supplied record, bound bytes and use strict parsing. The [independent reader](../scripts/check_pairs.py) rejects duplicate keys. An attacker can manufacture a plausible transcript. Matching answer vectors are portable across distinct tasks, so a correct replay does **not** identify the original task, authenticate anyone, transfer authorization, or permit changing the host's policy. Neither adapter accepts uploaded answer files as commands. Keep any retraction or final approval separate, and invalidate the view when a policy or project changes.

## Reusing a selection across adapters

The [rhythm learner](rhythm.js) accepts a nonconstant binary strip of 2 to 60 positions. Each switch answer narrows a set of consistent primitive repeats. To try the seven-shot example directly, run this from the repository root with Node 24.

```sh
node --input-type=module <<'JS'
import {teachLoop, repeatSelection} from './protocol/rhythm.js'
const example = '0101001'
const {next} = teachLoop(example)
const {choice} = teachLoop(example, [{query:next, value:false}])
const eligible = [true,false,true,true,true,true]
console.log(next.i+1, choice, repeatSelection(choice,eligible))
JS
```

It asks about position 11 and infers `01010`. Only the fourth row of this six-item list stays selected. The second position is fixed but still consumes a position in the pattern. All state is finite data. The same string can mean applying a film edit, styling message cards or keeping files already approved for inclusion. The host must define the local meaning and must never use a pattern as proof of authorization. See [the teaching experiment](../research/RHYTHM.md) for the question types and assumptions.

## Host implementation

1. **Measure.** Read only the selected values. Derive a deterministic domain-specific snapshot. Compile all possible effects into finite rows. Use one allowed option for a lock. Inputs must be bounded. Never infer a hard rule merely from a historical choice.
2. **Offer.** Compute a SHA-256 basis over a fixed UTF-8 JSON array of version, domain, snapshot and ordered rows. Export only rows with at least two choices. The planner echoes the basis unchanged. It does not need to calculate any digest.
3. **Compare.** Reject version mismatches, missing or extra values, repeated or unknown identifiers, stale bases and unauthorized alternatives. Agreement with a local expectation fills that row. A difference leaves the row empty until a person chooses a permitted value. The user may correct even an agreement.
4. **Rehearse.** A plan cannot be prepared with unresolved disagreements. Show the concrete output names or exact edited timeline. The host computes an effect identifier over this ordered vector and basis. Only an explicit final action in the trusted host can commit.
5. **Recheck.** Rebuild the contract against current data, validate the plan, and execute the corresponding bounded effect. Never execute arbitrary text supplied by the planner. Refuse when the state or approved effect differs.
6. **Read back.** Check the actual result. Record its identity. The next attempt must distinguish no effect, an incomplete operation, an already completed operation and a different result. Decline on a conflicting result. Retraction must not discard later user changes.

The exact canonical encoding is in [review.js](review.js). Objects crossing the boundary are parsed and tested for exact key sets. The core receives semantic JSON values, with ordinary JavaScript JSON parsing. Senders should emit unique object keys. It is not a canonical JSON signature standard.

### A small invariant

Let each case have a fixed set of allowed values and one local default inside it. A proposal must cover exactly the non-singleton cases and choose inside those sets. For each disagreement the initial chosen value is empty. Only the trusted decision function supplies an allowed value. Preparation rejects an empty value. Validation reconstructs every row, in order, under the current basis. Therefore a completed plan respects every singleton and has a decision for each disagreement **provided that the host owns the review and accurately represents the effects**.

This statement concerns the program state. It cannot establish user comprehension, whether a malicious host called the decision function, or whether the adapter missed a real-world side effect. [The finite check](../research/scope.js) enumerates 256 states for one miniature contract. The system does not attempt a proof about unrestricted computers.

## Reference desktop host

Use Node 24 from the repository root. The six files under `fixtures/desk` are throwaway examples. Choose a new empty output directory you control. The sample below uses a POSIX shell and writes only under `work`.

```sh
mkdir -p work/hand-off
node host/one-button.js request --dedupe --omit-token draft -- fixtures/desk/* > work/request.json
python3 examples/planner.py < work/request.json > work/offer.json
node host/one-button.js preview --dedupe --omit-token draft --proposal work/offer.json -- fixtures/desk/*
```

The pending result for F001 has no effect ID. To choose Film for the captions, preview the same request with your local decision.

```sh
node host/one-button.js preview --out work/hand-off --dedupe --omit-token draft --proposal work/offer.json --choose F001=Film -- fixtures/desk/*
```

For the **unchanged example only**, the reviewed effect is `9b931ad9bf7705b542649208a97a2243d66efa8efc83474234904431395ca1dd`. Compare the listed files, absolute paths and operation. The package effect is portable. The required confirmation differs by machine, folder, action and package bytes. Replace `LOCAL_ID` below with the entire **local.confirm** from that preview only if you approve it. Keep the preview private. The planner never receives the destination or the local confirmation.

```sh
node host/one-button.js publish --out work/hand-off --confirm LOCAL_ID --dedupe --omit-token draft --proposal work/offer.json --choose F001=Film -- fixtures/desk/*
python3 -B scripts/verify_delivery.py work/hand-off/One-Button-9b931ad9bf7705.zip --receipt work/hand-off/One-Button-9b931ad9bf7705.zip.receipt.json --originals fixtures/desk
```

The same publish command checks the existing effect before any retry. To retire a copy, obtain a separate preview. Use the new **local.confirm** in place of `RETRACTION_ID` only after checking the action and paths.

```sh
node host/one-button.js preview --for retract --out work/hand-off --dedupe --omit-token draft --proposal work/offer.json --choose F001=Film -- fixtures/desk/*
node host/one-button.js retract --out work/hand-off --confirm RETRACTION_ID --dedupe --omit-token draft --proposal work/offer.json --choose F001=Film -- fixtures/desk/*
```

The [local adapter](../host/filesystem.js) binds the action, resolved folder, device and directory identifiers, destination names, portable effect and digests of the archive and receipt to this confirmation. It rechecks that binding before acting. The CLI keeps a `.retracted` recovery copy. To publish again, review in a new empty destination. Retraction cannot recall external downloads or other copies. The browser builds in memory. Its **Discard built copy** button clears that in-memory result only.

### Operating limits

- The host handles 1–256 regular files up to 128 MiB total, with portable distinct names. Unknown extensions are omitted. The allowed type table is in [files.js](files.js). The type table is for organization. It does not inspect or sanitize documents. Supported files may contain private metadata, active content or malicious bytes.
- ZIP output stores byte-for-byte copies and a `CONTENTS.json` inventory. Archive paths come from fixed destinations, host sequence numbers and validated input names. Omissions do not enter the inventory. The Python verifier checks the ZIP against the provided receipt and optionally a directory of originals. It cannot establish the identity of the author of a receipt.
- The CLI uses exclusive temporary files, hard links and readback in a stable private local directory. Use a filesystem that supports hard links. It refuses symlinks at the leaf and refuses conflicting destinations. Repeated calls compare contents. If only a matching archive exists, it completes the missing receipt. An identical pre-existing result is indistinguishable from a completed write. A receipt without an archive is not enough to republish automatically.
- A crash can leave a temporary partial file or a preserved retraction link. The archive and receipt are two separate publications. There is no cross-filesystem transaction or guarantee of power-loss durability. Do not use a destination concurrently controlled by another process. The reference host cannot prevent another actor from rewriting files between system calls.
- A SHA-256 identifier detects differences when compared with a trusted reference. It is public and forgeable by a party that controls the data and comparison. It is not an authentication mechanism. The CLI confirmation argument records an explicit choice by the caller. **A planner with shell access as that caller can grant itself the same privileges.** Use a separate principal and a trusted approval surface for an actual isolation boundary.
- Preferences and local projects share a browser origin. Use a dedicated trusted origin for sensitive deployments. No browser sandbox, elevated agent access, operating-system-wide policy, unrestricted command approval or unattended scheduling is included.
