# Teach a rewrite with one switch

[Open a temporary pad](https://nazeeh111.github.io/one-button/rewrite.html?trial) · [Keep a local rule library](https://nazeeh111.github.io/one-button/rewrite.html) · [Try it in a film](https://nazeeh111.github.io/one-button/workshop.html?credits) · [Mac practice](../desktop/README.md) · [Developer guide](SDK.md) · [Measurements](REPORT.md)

A credit reads **Mina Park / 007**. You want **Park, M. — 007**. A machine might remember “second word” or “word before the slash”. Both work for Mina. Only one works for June Ana Reed. One Button keeps both, then asks you about **Ana** and **Reed** when it matters.

## A first run

Press Space, Return, 1 or F13 once to start the highlight. Press the same switch again when your choice lights up. A direct click or tap also works. For a single mouse switch turn on **Access settings → Click anywhere**. Settings in the browser pad last for this tab. If you need more time, let the highlight stop. The next press offers a slower return, a pause or an exit. Waiting by itself never chooses.

1. Choose **Try the credits**. Watch the example on the left. As you scan a choice, the preview shows the effect on other lines. Dots in a draft mark unresolved parts.
2. Choose **Reed**, **J** and **042**. This is one possible direction. You can choose the middle word, protect a line or invent a different credit.
3. At **Check the rewrite**, choose **Save this rewrite → Save rewrite** to keep the rule. Saving is optional. The first four results still fit 24 candidate programs. **What if?** lets you try invented lines. **Keep the alternatives** leaves the unanswered possibilities open.
4. Choose **Review replacement**. Read the original and replacement in parts if you like. **Cancel** returns to the draft. Only **Replace text** changes the pad. **Undo** brings back the original.
5. Choose **Another example → Scene list → Use a saved rewrite → 1 → Use on these lines**. The new text includes “The High Tide / 03”. This time you can go straight to review. Notice where **Tide, T. — 03** came from.

Try [the same lesson on a film](https://nazeeh111.github.io/one-button/workshop.html?credits). Select **Try the credits**, make the three choices and select **Try on the scenes** twice. Review the new lines. The second comparison shows the actual captions that would be replaced. **Replace captions** makes a single timeline edit. Play the result or save the caption track. **Controls & help → Undo last edit** restores every prior caption.

## When every suggestion is wrong

- **Just this line → Spell my own value** lets you make up a word or phrase. You can also choose another occurrence or leave the whole line unchanged. A spelling exception belongs to one line. It will never be learned as a universal instruction.
- After the choices agree, use **Inspect every line** to revisit any line. A missing field keeps the complete line. Choose **Review a missing field → Teach a backup** to state what to use when that position is absent. Backups use the same style.
- **Inspect meanings → Part → Teach this part again** replaces the interpretation of one field while preserving other parts and exceptions. **Choose one meaning** fixes an exact position. Use **Undo last answer** to reopen alternatives. Reusing an existing rule makes a working copy. Select **Save this rewrite** to keep a separate version.
- For full control choose **Teach a rewrite → Build an example**. Pick a word or number, then a style. Append punctuation, repeat fields or edit any earlier part. **Try on every line** starts the questions. A different teaching line, explicit question order and a route back to the original remain available.

The working text and undo history live in the tab. **Write & edit** starts from a blank first line or lets you compose, change, move and remove lines with the switch. **Keep or clear text** reads the pad, downloads the wording or clears the session's text and undo history. You can optionally paste ordinary text at the home screen or open a small UTF-8 text file. These extras depend on the system clipboard or file chooser. You can complete the lesson without either.

## Reuse and privacy

The ordinary pad keeps only explicitly saved rules in this browser, up to 12. Use **Use a saved rewrite → Choose a rewrite → Inspect meanings** to see the rules, **Export technique** to download a structural JSON file, or **Forget this copy** to remove it. Open that file in another pad to try the operation. Working words, exception text and location are excluded. The field positions themselves can reveal patterns. Keep private files private.

In [Workshop](https://nazeeh111.github.io/one-button/workshop.html), choose **Controls & help → Rewrite scene text**. Use the browser's rule library after confirming access. Try changing names, captions or deriving captions from names. When deriving captions, unchanged source lines, protected lines and absent fields preserve their original destination. An invalid result stops the entire edit. The browser's regular editors need the same trusted origin to share the rule library. Temporary examples, editable portable films and Mac practice have isolated rule libraries. A Mac selection uses a separate local file.

The [Mac guide](../desktop/README.md#rewrite-a-selection) covers ordinary editable text areas, which require separate read and write decisions. The portable pad cannot reach into other programs.

## Limits

This version works on short, plain records with up to 64 lines and 4,096 UTF-16 code units in a selection. Some characters take two units. Each line can have 256 units and 32 fields of 64 units each. The output has up to 16 parts. It preserves raw Unicode text and line endings. Automatic casing uses ASCII letters, initials require ASCII words, and numbers use digits 0–9. Empty and punctuation-only lines pass through when the selection has at least one usable field. This is a structural operation. “Last word” will not always be a family name. Check each proposal.

The browser pad supports 32 undo entries for text changes. A draft has 64 steps of correction history. Existing downloaded copies and backups are outside the application. Read [the storage and permission boundaries](../SECURITY.md) before using personal material.
