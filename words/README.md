# My words

[**Name the moth**](https://nazeeh111.github.io/one-button/name.html) · [A temporary pad](https://nazeeh111.github.io/one-button/rewrite.html?words) · [My saved messages](https://nazeeh111.github.io/one-button/rewrite.html?messages) · [The evidence and failures](REPORT.md) · [Build on it](SDK.md)

## Start with a name the computer missed

Press **Space** to start the highlight. Press again on **Take the switch**. The film starts with five groups picked by a simulated writer. The first letter could be any of U, V, W, X, Y or Z. The next one is somewhere between I and P. There are 9,216 five-letter strings that fit all five groups. The two suggestions are *youth* and *youthful*.

1. Think of a name. Try **zivra** or make up a different one. To replace even the first clue, choose **Fix a group**. You can also insert or remove a group.
2. Choose **Exact letters**. Select **z**, **i**, **v**, **r**, **a** in turn. Your choices narrow the remaining letters. Choose **zivra** with **finish here**. The option marked **␣** adds a space for another word.
3. Pick **Use this message → Use this wording**. Try **A question → Watch this cut**. It begins at sea and ends with a word written on paper. Try **Other endings** to ask who gets to name the moth.
4. Choose **Choose this version → Keep this cut**. Change the scenes, draw something else or use **Controls & help → Undo last edit**. **Save a copy** keeps a player, an editable film, captions or other supported exports. This demonstration is temporary.

[Watch the scripted cut](https://nazeeh111.github.io/one-button/zivra.html) · [Read the captions](../demo/zivra.vtt) · [Inspect the switch choices](../demo/zivra.score.json) · [Get the editable project](../demo/zivra.project.json)

The story is a variation of [Ink Tide](https://nazeeh111.github.io/one-button/ink.html). The two sample routes take 15 simulated activations from the clues or 21 from blank spelling. Both include the first wake, an in-memory preview request and a separate decision to keep the result. The clock in the trace skips playback time. Other spellings, exploration and corrections can take many more presses. No person directed this example.

## Take control

The text pad and Workshop also accept Return, 1 or F13. Touch and clicks are optional. Use an ordinary press. Holding the switch adds no choices. An unattended scan comes to rest. Press once for **Continue here**, **Give me more time** or access settings. A press close to a boundary can ask which choice you meant. **Neither** returns to the same decision. A hidden tab pauses the scan. Changing the timing can make a substantial difference.

- **New message** gives a fixed keyboard. Choose letters directly. **Edit & more** includes case, numbers, symbols, undo, cancel and printable Unicode code points.
- **Write by group** is for lowercase English letters. Four alphabetical groups stay in the same order. Choose the group for each letter until you recognize the word. Try **More words** for two more guesses when available. A longer word may match your clues. Read the whole suggestion. Nothing is inserted until you choose it.
- **Exact letters** keeps your group choices. Select one letter per unresolved position. Earlier decisions can guide later ones. **Writing options → Exact letter order** gives alphabetical order, ranking based on the letters already fixed or ranking that also considers future groups.
- **Undo** can reopen a completed word after choosing its space. **Fix a group** changes one earlier clue. Later groups and exact letters remain. To continue beyond 24 groups in a word, resolve them, then use **Writing options → Letters & symbols**. This also lets you finish with a period or another character.
- **Writing options → Offer an earlier choice** occasionally brings one command ahead of the groups. Use **Keep groups first** to switch it off. The initial setting is off. The option stays in this open My words session. [Why this stays optional](SPELLING.md).

## Teach an invented word

In the [temporary pad](https://nazeeh111.github.io/one-button/rewrite.html?words), choose **Write by group**. To start the example from scratch, select the groups **U–Z, I–P, U–Z, Q–T, A–H**, then use exact letters as above.

Choose **Save a pattern → Save these words**. Go back and open **Write by group → Writing options → Use saved words**. Review and approve. With just *zivra* saved, choosing **U–Z** now brings up *zivra*. You can ignore it, add more letters, or use **Stop using saved words**. This permission lasts for one spelling. Only lowercase ASCII words up to 24 letters are indexed. Your saved wording keeps its original case and punctuation.

## Teach which words go together

Start with **Try a repeated word** and save the first pattern. The line reads “Paint blue beside blue. Leave blue alone.”

1. **Change a word → 1 – 6 → 2 · blue → Spell new text**. Enter *gold* and choose **Done**.
2. Choose **Choose each**. Change word 4 and leave word 6 as blue. The result reads “Paint gold beside gold. Leave blue alone.” **Change that group** reopens the decision without spelling gold again.
3. **Teach this example** and confirm. Go back to **My messages**, open this pattern and use its first example. Change word 2 to *gold* again. The first suggestion now changes just the first two blues.
4. Try **Reverse the others**. The first and last blues now change. Leave this as a one-time exception or teach the new example explicitly. **Edit & inspect → Inspect word links** shows which example separated two occurrences.

**Earlier changes** can replace the spelling or scope of a prior edit. A later assignment wins at every position it explicitly touched. Even a later decision to change a word back to its original value counts. **Undo last change** reverses the revision. Neither correction silently rewrites a saved example.

## Use it elsewhere

| Where | How |
| --- | --- |
| A person nearby | Choose **Show large text**. If a suitable local voice is available, choose **Speak aloud** and review. Press to interrupt. Label reading is a different setting and may speak private text. |
| Existing text | On [Rewrite](https://nazeeh111.github.io/one-button/rewrite.html), choose **Write & edit → Fix selected wording**. Change parts on several lines. Read both versions and approve one replacement. Undo restores the original pad. |
| A film | In [Workshop](https://nazeeh111.github.io/one-button/workshop.html), choose **Direct a scene → My words**. Open a saved pattern, edit a copy and approve the caption. Only that text enters the film. |
| Another Mac application | In the [Mac app](../desktop/README.md), use **My words** to compose. In a connected editor, **Write → My words** copies approved wording to the draft. Inserting it needs another decision. For a supported plain-text selection, use **Rewrite selection → Fix selected wording**. Review the read, then the complete replacement. |
| Another device | In the browser choose **My messages → pattern → Export this pattern**. Open the JSON from the pad's home screen. Inspect and choose whether to save. Files can expose every included example. The native shelf is separate. |

## What stays private

Temporary examples read no personal message shelf. In ordinary browser sessions you approve opening the shelf before its labels appear. A saved pattern contains the **entire wording** of each example. Read all examples or choose **Keep only this wording** when saving an edited, previously unsaved pattern. Inspect or forget one example or a whole pattern in **My messages**. Forgetting an example recomputes links. A prior copy, backup, caption or export can still exist.

Browser pages served from the same origin can share saved examples. Separate offline files may have different or unavailable storage. The two Mac modes for practice and normal use have separate shelves. The desktop's direct selection repair does not connect to either. [Where data lives, exposure and limits](../SECURITY.md)

One message holds up to 512 UTF-16 units. Some symbols take two or more. There are up to 48 addressable words. The last position holds any remaining text. **Spaces & punctuation** lets you change a gap or insert text between words. **Split words again** creates a fresh alignment and clears draft history after review. The shelf holds up to 12 patterns with 12 examples each, subject to its total size. A film caption allows up to 160 units in this editor and the guided film title allows 24.

Predictions are English-biased. The fallback accepts printable letters and symbols under the stated limits. The app needs a usable display or supported feedback, an input that produces a fresh activation and enough time to inspect the choices. Independent access on a particular device is unproven.
