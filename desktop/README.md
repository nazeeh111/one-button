# One Button for Mac

[Try it in a browser](https://nazeeh111.github.io/one-button/desktop.html) · [Reproduce the research](Research/REPORT.md) · [Page controls](Browser/README.md) · [Source](Sources/) · [Releases](https://github.com/nazeeh111/one-button/releases)

**One movement can mean “that one.”** To choose something you can see, follow a ring on the control. Press when the ring closes. To point at something the app can't name, choose a location with a line or a grid. Review the result before the computer acts. A separate scanning menu gives you access to every listed option without having to follow a moving target.

## Start in a minute

In [computer practice](https://nazeeh111.github.io/one-button/desktop.html), pick a light in the harbor. The lighthouse is on the left.

1. Press **Space** once. The highlight starts on **Start rings**. Press again to choose it.
2. Keep looking at the same light. Press as the gold ring meets the white circle. Do this three times. Only a proposal appears.
3. If it's right, wait until the second option lights up and press. If it's wrong, choose **Wrong ring**. Keep watching the original light. Your earlier presses narrow the choices. The next round adapts to a fresh timing pattern.
4. Try **Switch task → Calculator**. Enter 7 + 5 =. Try the same approach on **64 lights**. To make a picture, use **Place a star**. **More → Save picture** saves your lights and stars without the controls.

**Watch a correction** plays a scripted error with the actual decoder. The early second tap makes Lighthouse look like Buoy. Ask to reuse the three taps. This replay never changes a light. **Scan choices** is the simpler alternative for someone who prefers a regular highlight. Wait through a missed choice and it comes around. A missed timed pass stops that attempt.

The browser demo operates only its own temporary tasks. It accepts Space, Return, 1 or F13, direct activation and touch. It has no desktop permission. Reloading clears the work.

## Get the Mac app

Mac desktop control is an experimental local application for macOS 14 or newer. A switch that sends a keyboard key works without a custom driver in One Button. Setup, installation and granting macOS permission may require another access method or assistance. Apple's [Switch Control](https://support.apple.com/guide/mac-help/use-switch-control-mh43607/mac) is also available. Keep an independent way to exit and recover.

The build uses an **ad-hoc signature**. It has no Developer ID signature or Apple notarization. A downloaded copy may be blocked. Review the source and build locally if appropriate. [How macOS checks software](https://support.apple.com/en-us/102445)

With Xcode command-line tools, a current Swift compiler and Python 3 installed, run these commands from the project root. The models and standalone web pages are in the repository. The app does not need a service, an account or a model download.

```sh
sh desktop/test.sh
sh desktop/build.sh
```

The app and a verified ZIP appear under `work/native`. The ordinary build targets this Mac. `sh desktop/build.sh --universal` builds optimized arm64 and x86_64 slices with a suitable SDK. Keep copies of settings before upgrading. The app does not install itself, enable permissions or add login items.

The start screen includes **Workshop** and the original **Film studio**. They open bundled HTML pages in your default browser without a desktop-control connection. The browser handles storage and file prompts. [Create and transfer a technique](../workshop/README.md).

### Practice and connect

Open **One Button.app**. Select **Try the desktop**. Use the same key twice, once to wake the highlight and once to choose. Start with **Controls → Select all**, then review **Press Select all**. Choose **Write** and complete a word. **Review text** lets you inspect the draft and then insert it. **Apps & windows → Switch app** offers a calculator, a light table for dragging, and a reading room. This sandbox is isolated from real documents and the system clipboard.

For other applications, return to **Setup → Switch setup → Control my Mac**. Only grant Accessibility to software you trust. This is a broad operating system permission. If access is missing, **Show permission request** asks macOS to show its own prompt. You own the decision in System Settings. [Apple's accessibility access guide](https://support.apple.com/guide/mac-help/allow-accessibility-apps-to-access-your-mac-mh43185/mac)

Choose the switch key. **F13** avoids taking over Space or Return. Other choices include Space, Return, 1, F18, F19 and Option-Space. Check the binding and confirm. One Button reserves that combination, then shows its bar over the current app. A conflicting system binding may be unavailable. The reserved key cannot also be sent to an app through the shortcut menu. The switch must emit a key-down and a key-up. A held key does not cause multiple selections.

- **Rest** stops the scan. **Setup → Park the bar** reduces it to a small prompt. One press wakes it without approving an action. Three unattended cycles also stop a scan. The next press opens a slower menu. Choose **Continue here** to keep your pace, **Give me more time** to slow this session, or return to setup. Waiting again can slow this menu further. A return to a replacement review starts with Cancel.
- **Setup → Switch setup** releases the key. The menu bar has an independent release option and Quit. Sleep and session changes release the global binding. You must reconnect. Quitting discards unsaved material.
- **Setup → Timing & access** adjusts contact bounce, late-press clarification and the timer. Optional speech may read sensitive labels aloud. It requires a suitable installed voice. Choose a pace from 0.8 to 12 seconds. **Larger type** and **Move bar** change presentation.
- **Setup → Learning** offers fixed grouping, a zero added-time bound, or a one-interval allowance for each item in a supported list. This is a model of the group path only. **Turn off & forget** clears the session's estimates and stops ranking. Saved routes have their own forget action.

## Teach with controls

In **Try the desktop**, open **My tools → Window controls → Make a tool**. Choose **Bold** in the Notebook. Check its words, then confirm **Make a tool**. The note stays unchanged. Close tools. Try **My tools → Menu commands**. The Bold action is in a different position there. Select its name and review the actual request, or go back. **My tools → Inspect or forget** works without another app read.

For a set of similar actions, include examples you want and exclude examples you do not. **Teach a difference** offers a label when alternative word rules disagree. Inspect the two reasons, skip the question, undo the last lesson or forget an example. **All controls** remains available even if every rule is wrong. A partial view contains only the actions that the host could observe.

**Quick choice** is a separate option inside **My tools**. After you explicitly enable it, listing Controls or Menus can show an extra shortcut. It uses words and punctuation from at most eight approved control requests during this connection. It can transfer across applications. Confirmations, cancellations and a direct route remain available. Choose **Quick choice** again to inspect, erase a choice or stop. **Setup → Learning → Turn off & forget** also clears recent Quick choice observations. Explicit tool sets remain until forgotten or disconnected.

The native shortcut scheduler checks the remaining waiting-time allowance of each existing route. With No added time or Fixed groups, ordinary controls keep their first-pass time bound against the standard hierarchy. With Guided groups, grouping and the optional extra choice share one regular interval. This schedule excludes the time required to read, learn, miss a pass, correct mistakes or seek help. [How it works](../protocol/CONTROL-SETS.md) · [What failed](Research/QUICK-RESULTS.md)

## What can I do?

| Goal | How to do it |
| --- | --- |
| Choose a control | **Controls** asks the current app for available actions, including focus, press and increment. Groups retain the original order. Review a specific action before requesting it. |
| Reach a visible button directly | **Choose by ring → Allow one slip** tolerates a mistimed press under the [timing assumptions](Research/REPORT.md). **Quick** needs at most four received presses for up to 64 marks. **Wrong ring** lets you correct the first answer. **Check timing** shows how the presses lined up. A mark shared by several actions opens a list. |
| Reach a small drawing handle | **Point by grid**. Narrow the region, choose its center, or go down to one logical point. **Move one point** makes final adjustments. **Point by line** offers four passes for a changing delay and three for a steady delay. Choose **Aim closer** for a smaller area. |
| Drag | Choose the start point, then **Drag** or **Drag by line**. Pick the end. Inspect both points before approving the gesture. There is no button held down while you decide. |
| Open or arrange windows | **Apps & windows** switches, opens, chooses windows, tiles, centers and moves to another display. Restore remembers the preceding frame of one window. |
| Explore a new app | Try **Menus** or **Keys & shortcuts → Focused item**. When controls are missing, try Tab and the pointer. **Build a shortcut** combines four modifiers with a physical key using US key positions. Apps and input layouts interpret the result. |
| Type and correct text | Focus an ordinary editable field. **Write** builds an English draft with local suggestions from the [studio model](../models/README.md). Check the exact text and the field. A draft holds up to 512 UTF-16 units. **123 • More** has punctuation, case, undo and the last insertion. Return is a separate key. |
| Repeat navigation in real time | Choose **Keys & shortcuts → Move** and one of the arrows or Page Up or Page Down. On the review screen choose **Make live key**. Check the app, key and idle limit. Each new press now sends just that key. Wait to leave this mode. |
| Navigate long content | **Scroll** requests 1, 5 or 15 lines in the direction you choose. The pointer must be in the destination. Some apps implement scrolling differently. |
| Teach an operation | **My routes → Teach a route**. Demonstrate, finish, inspect and save. In another app select the route, **Guide me**, and review one step at a time. Skipping, stopping and unrelated actions remain available. |

### Speak or write in your own words

From the welcome screen, choose **My words** and review opening the local message shelf. You can use a large display or approve speech with an installed voice before connecting to a Mac application. During speech, one press stops playback. The practice desktop uses a separate temporary shelf. An active desktop controller also offers **My words** for the current writing draft outside protected input and guided or recorded tasks.

Try **Write by group**. Choose each letter's range. Whole-word guesses are optional. **Exact letters** keeps every clue. A word followed by **␣** adds a space. Choose the other entry to finish. To keep the word, save a pattern after reading what it contains. In a later spelling, enable **Writing options → Use saved words** if desired. Inspect or forget individual examples in **My messages**. [Instructions and demonstration](../words/README.md)

Choosing **Use this message** in a writer session copies text to the local draft. Check that draft and its destination before a separate insertion. The current and earlier drafts can remain available for undo. Quit to clear unsaved work.

### Fix selected wording

In a supported editable text area, select ordinary plain text. Choose **Rewrite selection → Fix selected wording**. After the separate **Read selection** approval, choose a line, change a word or a group, then choose another part. A new spelling can replace a word in the middle. Undo and previous decisions belong to that part. Line endings and tabs stay in place. A selection holds at most 4,096 UTF-16 units. Long lines divide into parts of at most 512 units.

Review the complete proposed replacement. Cancel returns to the draft. On approval the app checks the target, exact range and source text again before requesting the change. **Restore selection** needs the expected result selected at the same position and a separate approval. A receiving application can change formatting or fail to report the outcome. Check the destination before trying again. This flow does not open a personal shelf.

### Rewrite a selection

Choose **Try the desktop → Rewrite selection → Try credits → Load sample → Read selection** in Notebook. The practice notebook is temporary. Pick **Try a pattern → End word & initial → Try on every line**. Choose **Reed**, **J**, **042**. Scan the preview, keep a copy of the rule if desired and choose **Review replacement**. Read the original and replacement, then choose **Replace selection**. Try **Rewrite selection → Restore selection**. Restoration requires its own read and approval. [Learn how to teach, override and reuse rules](../rewrite/README.md).

In a connected app select a short block of ordinary plain text. Use the app's own Select All shortcut only if you mean the entire text area. Choose **Rewrite selection → Use selection**. Check the app name and approve **Read selection** separately. The Mac adapter requires a focused and writable accessibility text area reporting one selected range. Ordinary single-line fields, missing text metadata and recognized secure fields are excluded. Reading happens locally. Do not select secrets. Labels may be visible or spoken.

Check the result as plain text. The destination can lose formatting, collapse a selection or change the result. A request can succeed without a verifiable readback. **Never repeat an uncertain replacement before checking it.** Reselecting the exact result at the same position in the same target may make Restore possible. If the target changes, One Button can discard that recovery data. The app's own Undo may also work. No global undo or third-party app compatibility is guaranteed.

**Saved rewrites** at launch or in Setup lets you read and forget individual saved rules without opening a document. Field rules reveal structure. They are saved only by choice, separately from the Mac settings. **Forget original** drops the temporary recovery copy. The local browser pad under **Rewrite text** is an independent editor. It does not read outside applications.

### When one press should do one thing

For reading or stepping through a timeline, a **live key** temporarily turns the switch into one of six unmodified navigation keys. This is a separate, explicit choice at review. Arming it sends nothing. Each new press is a direct request. There is no automatic repeat. It expires on 8 or 25 seconds of inactivity, 60 key requests or two minutes, whichever comes first. A changed destination, pause or uncertain response ends the mapping. Check what the key means in the receiving app first. Even an arrow can change a setting. Live control is unavailable during teaching and guided routes.

### One route, different work

Teach **Find** with Command-F, a draft, Command-G and Escape. On replay you supply new words. A route can also contain an app choice, a choice of control or a point. Each is a blank to fill against a fresh surface. Coordinates, app identities, labels and the contents of the draft are never stored in the route. Literal shortcuts and individual key names **are** stored. Avoid entering private words with individual key commands while teaching.

The suggestion at the top of the bar comes from repeated sequences of accepted steps. It uses up to five recent steps as context, requires two supporting examples and a two-thirds majority, and can abstain. It has no permission to act. See the [open integration contract](HOST.md).

## Boundaries

The native app asks the foreground app for accessibility metadata. The separate **Read selection** operation can request a limited block of selected text. It does not read the screen, use a general key logger, request microphone input or run an online model. Keep private work out of testing. App and document names, labels and drafts can appear in the bar.

It cannot operate login, authorization and protected input reliably. It excludes recognized password fields. It cannot reliably detect every sensitive surface. It does not reach every system control, custom widget, game, remote session or other user's desktop. It targets the foreground app. Pointing into a different app or dragging between applications is refused. Select the destination first. Menus can be incomplete. Standard keyboard or pointer events can be ignored.

An approval covers a request to one application. The application may interpret that request in unexpected ways. A shortcut could send a message, close a document or delete a selection. There is no universal undo. Use a harmless document first. Read the [security notes](../SECURITY.md) and [verification limits](../VALIDATION.md).

### Reproduce

```sh
sh desktop/test.sh
sh desktop/experiment.sh --check
python3 -B desktop/Research/audit.py
sh desktop/pointing.sh --check
sh desktop/pointing.sh --paired --check
node desktop/Research/pointing.js
node desktop/Research/pointing.js --paired
node desktop/Research/repair.js
node desktop/Research/repair.js --reset
sh desktop/check-rings.sh
node --test tests/desktop.test.js
```

The independent menu optimization replay can take substantially longer than the other checks. Use `python3 -B desktop/Research/audit.py --report-only` for a summary without recomputation. For a separate Mac practice application with system controls disabled, build the app, then run `python3 -B desktop/bundle.py --practice`.
