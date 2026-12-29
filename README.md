# One Button

**Direct an animated film with one switch. Draw a line, teach it a meaning and carry it into another project.**

[Open the studio](https://nazeeh111.github.io/one-button/) · [Write a message](https://nazeeh111.github.io/one-button/?write) · [Find your pace](https://nazeeh111.github.io/one-button/?pace) · [Watch the switch replay](https://nazeeh111.github.io/one-button/?trial&demo) · [Download the offline app](https://github.com/nazeeh111/one-button/releases/download/v0.3.0/One-Button.html)

[![Two possible endings for The Eleventh Shot. A whale crosses the moon or a moth brings the last light home.](demo/last-light.jpg)](https://nazeeh111.github.io/one-button/eleven.html)

[**Play The Eleventh Shot**](https://nazeeh111.github.io/one-button/eleven.html) · [Download the interactive film](https://github.com/nazeeh111/one-button/releases/download/v0.3.0/The-Eleventh-Shot.html)

A moth lends the last light of day to the world. Who gets to keep it? Your choice teaches the studio how the light should return. **Edit my film** takes you straight into your cut with the new move. This screening is temporary. Export what you want to keep.

Press **Space** to start scanning. Press it again when the frame reaches what you want. A missed choice comes around again. Waiting never means yes. The same key works for every studio control. No typing, speech input, pointing, holds or double presses are required.

A switch mapped to **Enter**, **1** or **F13** also works. For a switch that sends a mouse click, [start in click-anywhere mode](https://nazeeh111.github.io/one-button/?switch=click). Mouse, touch and keyboard navigation work alongside the switch.

## Teach the film about a shot that does not exist

Give shots **2, 4 and 7** the same warm light. The demonstration fits two rhythms. Even if you could see shots 8, 9 and 10 you still could not tell which one was intended. [The studio asks about shot 11](https://nazeeh111.github.io/one-button/?trial&rhythm). Choose **No, keep shot 11 → Save a new move → Try on 12 new shots → Review selection**. Watch your five-step pattern play out across a new film. Try the other answer. It changes who carries the last light.

[How the learner works](research/RHYTHM.md) · [Try your own selection](https://nazeeh111.github.io/one-button/?trial&pairs) · [Check the assumptions](research/REVIEW.md)

## Draw the cast

[![The same hand-drawn line becomes a constellation, the fins of a glowing fish and the folded wings of a butterfly.](demo/three-forms.jpg)](https://nazeeh111.github.io/one-button/?trial&line)

[**Remix A Question Takes Wing**](https://nazeeh111.github.io/one-button/?trial&line). Choose **Draw a new line**. Try Up, Right, Down, Down, Left. Choose **Bring it to life → Redraw every figure → Watch entire preview**. Your drawing becomes a constellation, a fish and a pair of wings. Each keeps its movement and place in the story. You can apply the whole edit and undo it in one step.

This link opens a temporary session. Export your version to keep it. In the regular studio, open **More → Projects → A Question Takes Wing** to start a copy on this device.

## What else can one movement do?

| Try it | What you control |
|---|---|
| [Direct a film](https://nazeeh111.github.io/one-button/) | Change a shot, ask for variations or choose **Defy the model**. Protect details, direct timing and camera moves, draw a path and export the cut. |
| [Teach a move](https://nazeeh111.github.io/one-button/?trial&demo) | Change a subject from small to large. Did you mean “always large” or “two steps bigger”? Show what should happen on another subject. Name the rule and reuse it. |
| [Choose any combination](https://nazeeh111.github.io/one-button/?trial&pairs) | Try lighting just shots 2, 4 and 7. Give one wrong answer on purpose. Each position appears twice. When needed, one more question resolves a single mistake. Review before applying. |
| [Check an intention](https://nazeeh111.github.io/one-button/?trial&check) | The studio remembers “same subject”. Try changing your mind to “same world”. Include shots 1, 6 and 7. **Allow one wrong answer** can recover from a slip within the listed patterns. Inspect the result or choose exact positions. |
| [Write a message](https://nazeeh111.github.io/one-button/?write) | Choose a row, then a letter. The alphabet stays in place. Use fixed order or let the studio guide the highlight. Undo a whole word ending in one action. Show or copy exact text, use a local device voice, or save a card and apply a film movement. |
| [Review a file handoff](https://nazeeh111.github.io/one-button/?trial&desk) | Try six example files. Keep drafts private, correct a planner and build a separate ZIP with an inventory and a checkable receipt. |

## Decide how much help you want

The [keyboard](https://nazeeh111.github.io/one-button/?write) makes a different kind of prediction. It can change the order of the moving highlight. It can offer a word ending. It cannot silently finish a thought. **Writing options → Scan order** offers four styles. Saved personal words stay out of suggestions unless you explicitly enable them for this draft.

Each time the keyboard offers a shortcut, the person still needs a reasonable route to any ordinary letter. The guided modes bound the ideal scanning time of that route, including when the prediction is wrong. [See the calculation and its limits](research/WRITING.md).

## Take it home

The [single HTML file](https://github.com/nazeeh111/one-button/releases/download/v0.3.0/One-Button.html) contains the renderer, art, font and both trained models. Open it locally in a current browser. You can also install the web version from a supporting browser. There is no account, telemetry, API key or remote inference service. Browser storage can be cleared or shared with other pages on the same origin. Keep a [private backup](GUIDE.md#keep-a-private-copy).

- [Download the complete source kit](https://github.com/nazeeh111/one-button/releases/download/v0.3.0/one-button-0.3.0.zip) or [get both trained models in JSON](https://github.com/nazeeh111/one-button/releases/download/v0.3.0/one-button-models-0.3.0.json). [Verify the downloads](https://github.com/nazeeh111/one-button/releases/download/v0.3.0/SHA256SUMS).
- Watch [When the Sea Looked Up](https://nazeeh111.github.io/one-button/film.html) or [A Question Takes Wing](https://nazeeh111.github.io/one-button/line.html). The [release](https://github.com/nazeeh111/one-button/releases/tag/v0.3.0) includes silent MP4s, a switch replay with on-screen explanations and timed captions.
- [Read the guide](GUIDE.md) for pacing, spelling, drawing, transferring moves, backups and exporting to other software. The operating system controls file pickers, installation and download prompts.

## For people building agents and operating systems

An agent can propose a change. A trusted host decides which effects are possible, withholds protected items, shows disagreements, and checks the exact result again when the person approves it. The [open review protocol](protocol/README.md) has two working adapters, a [Python planner](examples/planner.py), a [local file host](host/one-button.js), interruption tests and a separate [archive verifier](scripts/verify_delivery.py).

For binary choices, [paired review](research/REVIEW.md) now covers **every subset** of the editable items. The planner can affect which choice comes first. It cannot remove choices. A [separate Python reader](scripts/check_pairs.py) can check an exported [answer record](examples/selection.pairs.json). The record is evidence about the replies and confers no authority to act.

The [question algorithm](protocol/witness.js) lets a model influence what to ask first while keeping every possible answer available. The host can ask concrete questions until only one listed result fits, even with one wrong response. A transcript cannot grant permission. The host needs an accurate effect model and a separate trust boundary from an untrusted planner. Read the [operating limits](SECURITY.md).

## What the experiments found

**Simulation only.** No people or switch hardware took part. These tests measure the software under scripted intentions. They cannot establish accessibility, independence, fatigue, usefulness or ease of learning for a person.

- On the [500-phrase writing task](https://nazeeh111.github.io/one-button/results.html#writing), Guided + shortcuts used 28.7% fewer presses and 15.5% less ideal scanning time than the original writer. It was slower on 50 phrases. Adding a second of overhead to each changing decision reversed the average speed advantage.
- In 32 paired scenarios repeating a relative change over 12 edits, a learned rule averaged **76.8 presses**. An exact preset plus corrections averaged **184.3**. With fixed values, the preset saved three presses. [Explore all 512 simulated sessions](https://nazeeh111.github.io/one-button/results.html).
- In the [rhythm experiments](research/RHYTHM.md), 12,654 strips had 52,313 compatible interpretations. Up to five truthful follow-up answers distinguished a repeating unit of up to the demonstrated length, for strips up to 60 positions. In a 48-shot example, reusing a saved rhythm took five presses from the open move through approval. Rechecking every position took 55. Those are two distinct measurements.
- The [pair study](https://nazeeh111.github.io/one-button/results.html#pairs) recovered all 253 targets that the earlier method missed and all 135,090 simulated one-error paths across 1,944 cases. On 600 fresh cases, pairs cut ideal scan time 24.4% against asking twice individually. Two consistent mistakes can still pass. [Read the bounds and limits](research/REVIEW.md).
- The advised one-slip checker recovered all **3,654** tested single-error paths when the target was in its vocabulary. It proposed a wrong selection for **253 of 253** targets outside that vocabulary. The director can inspect every position and override the selection. [Inspect the proof, counterexamples and transcripts](research/WITNESS.md).
- The scene model predicted 55.0% of individual fields on a synthetic test. On the six transitions in the original short, it tied copying the prior shot at 28.8%. [See the model card](models/README.md).

[Technical report](research/REPORT.md) · [Raw evidence](research/results/) · [Validation and limitations](VALIDATION.md) · [Contributing](CONTRIBUTING.md)

## Build it

From a clean checkout, use Node 24. The studio, training and core tests require no package installation.

```sh
node scripts/build.js
node --test tests/*.test.js
node training/train.js --check
node scripts/models.js --check
```

Open `docs/index.html` or run `npm start` and visit [the local studio](http://127.0.0.1:4186/). Run `npm run check:research` to regenerate the experiments in memory and compare their outputs. With Python 3, `npm run audit` also recomputes published counts and compares model inference across languages.

[MIT](LICENSE) covers the original code, models, training examples, artwork and demonstrations. Bundled fonts and icons retain their [own licenses](CREDITS.md).
