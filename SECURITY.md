# Trust, local data and disclosure

This release is a creative application and research preview. It is unsuitable as the sole means of communication, an emergency system or an unattended controller for consequential actions. A user can miss a prompt or choose an unintended action. Maintain an accessible alternative.

## Temporary workspace

[My workspace](https://nazeeh111.github.io/one-button/start.html) embeds fixed copies of the distributed editors. Each runs in a separate [sandboxed frame](https://html.spec.whatwg.org/multipage/iframe-embed-object.html#attr-iframe-sandbox) with scripts and downloads enabled. The host accepts only three fixed signals from the active frame with an opaque origin. These mean ready, return to the chooser or loading error. It receives no draft, label, URL to open, script or request to approve an action. There is no command to send one app's data to another.

Switching keeps a live frame in this tab. Closing an individual app discards that frame. Reloading the entire workspace or closing the tab ends the session. There is no workspace autosave. Browser eviction or a crash can lose temporary work. Make a deliberate export. Downloaded files, browser session recovery, installed voices, screen reading and access to the device are outside this isolation. The standalone editors can access their own libraries as described below.

## Workshop and two drafts

Workshop uses a separate browser key, `one-button/workshop-v1`. The reader checks the stored version, fields, lengths and sizes before the first edit. An unreadable or changed library is protected against an ordinary overwrite. A racing write between the comparison and update can still cause data loss. Browser storage can be unavailable, cleared or shared with other scripts on the same origin. Save a backup. A library restore retains current access preferences. Undo is local to the session.

An editable copy includes the project, all of its technique tables, unused scenes' settings and any private text in that project. A player includes the performed rows, visible art, captions, scene names and audio settings. Neither includes unrelated personal projects. A wording record includes both drafts, typed corrections and the final text. Share a finished text file if you do not wish to disclose that information. Local voice output and copying to the clipboard require explicit actions. Optional spoken scanning can reveal private words to bystanders.

Treat downloaded or received HTML and JavaScript as executable software. Check its origin before opening. For exchanging untrusted project data, use validated Workshop JSON with the trusted editor. The public Ink Tide replay accepts only the built-in synthetic trace. A replay uses a temporary editor, with historical downloads captured as in-memory markers. The replay conveys no OS authority. [Developer boundary](workshop/SDK.md)

## My words and private messages

Saved personal examples contain exact words and punctuation. Browser storage uses `one-button.messages/1` on this origin. The normal Mac app uses `~/Library/Application Support/One Button Switch/messages.json`. The practice desktop keeps a separate, temporary shelf. There is no cloud synchronization or encryption. Use a private device. Other pages on the origin, software on the device, backups and anyone who can read an exported pattern may see these words. The local storage check cannot make simultaneous writes atomic.

**My messages** can remove one example or a pattern. A saved contrast is removed from future matching. Forget cannot remove copies already used in another document, stored in another tab, included in undo, exported or backed up. Close other copies. Selecting **Use saved words** permits a temporary local index of saved lowercase words for this spelling. The public group model and timing plan never contain those examples. The direct selection editor does not request the personal shelf.

A speech confirmation can expose the entire message to anyone nearby. Label reading and accessibility software can also announce proposed and saved wording. The browser requests a voice marked local by the platform. The Mac app uses a system voice. Voice availability and actual processing depend on the device. Waiting cannot approve a save, an utterance or a replacement. The [message guide](words/README.md) explains review, recovery and exposure.

## Rewrite

The text pad holds words, one-off exceptions and history in the current tab. It accepts deliberate pasted plain text on its home screen and optional UTF-8 files. It never requests clipboard reading permission. Clearing the pad replaces the text and undo history with the example. Saved techniques are a separate choice. The browser key is `one-button.rewrites/1`. Workshop requests confirmation before connecting to this shelf. Temporary pads and portable or temporary Workshop examples use separate in-memory shelves. A browser origin and its scripts can access local storage. A file or an old backup can outlive Forget.

The Mac app can request selected plain text only through the dedicated read review. Later checks re-read that selection for approval and may compare the expected output. The last replaced words can remain in process memory for restoration. Clear the original, change target or quit. Saved field rules use `~/Library/Application Support/One Button Switch/rewrites.json`. They cannot contain arbitrary text literals, application bindings or instructions to run software. Selector choices and punctuation can reveal information. Keep files private. These stores are unencrypted. A read-before-write check and readback do not give simultaneous writers a transactional guarantee.

Replacement checks the target, start, length and exact UTF-16 contents before dispatch. macOS accessibility requests cannot make the check and change atomic. A host may change the contents or formatting, collapse the selection, reject a request or apply it before losing its reply. Inspect uncertain results in the destination. The [selection contract](rewrite/SDK.md#bind-an-effect) requires host enforcement.

## Mac control preview

The [native app](desktop/README.md) is experimental. It can issue real keyboard, pointer, application, menu and window requests after you explicitly connect a switch and grant Accessibility. This is broad access. Restrict it to software you have verified and trust. An ad-hoc signature is an integrity check, not a verified publisher identity. The app is not notarized. Do not disable OS protections. [Apple on access](https://support.apple.com/guide/mac-help/allow-accessibility-apps-to-access-your-mac-mh43185/mac) · [Apple on checking software](https://support.apple.com/en-us/102445)

During control the app queries foreground and accessibility metadata including labels, names, identifiers, geometry, focus and action support. It can list applications in standard folders. It reserves one selected accelerator. It does not use a general event tap, capture the screen, log other keyboard input, or read the system clipboard. Choosing the Paste shortcut asks the destination app to use the clipboard. Voice output and visual labels can reveal private content to bystanders.

The app saves preferences and explicitly saved routes at `~/Library/Application Support/One Button Switch/preferences.json`. This is ordinary unencrypted JSON, not protected storage. Routes can reveal key combinations and individual literal key names. Do not build secrets using key commands. Typed drafts, the previous insertion, teaching in progress and estimates stay in process memory. The practice notebook is temporary. Return to switch setup to release the key. Quit to clear the in-memory session. Remove Accessibility access in System Settings when no longer needed.

A live navigation key is a temporary direct mapping with no per-press dialog. It requires an explicit choice of the key, target and idle limit. Each physical press requests that single key. No other keys, scripts or pointer events can be attached to that mode. Do not arm it where a stray arrow could change a consequential value.

A review is a human check on a requested event. The receiving app decides its meaning. Standard controls can be missing, stale or mislabeled. Points and documents can change between checks. Key events, pointer sequences and OS calls do not form a transaction. Recognized protected input is excluded from ordinary editing, but this is not a password detector. Never use this preview for passwords, privileged prompts, financial decisions, destructive actions or anything requiring guaranteed delivery. Inspect the receiving application before repeating an uncertain request. [Host contract and limits](desktop/HOST.md)

## Control names and learned choices

Labels themselves can reveal sensitive information. **My tools** keeps normalized words only after an explicit lesson. **Quick choice** is off by default. If enabled it keeps words and punctuation from the last eight approved control requests, including choices made in another app on the same Mac connection. Delete individual entries or stop and forget. Disconnecting that host discards both memories. Returning to the temporary workspace keeps the frame alive. This is ordinary process memory, with no guarantee of forensic deletion. No labels are required for the fixed grid or key routes.

The plain word-set learner ignores punctuation. The sequential predictor checks normalized signs, including ellipses, before it offers a shortcut. Neither can detect every change of meaning. Treat each suggestion as a guess. Check the original name, destination and actual possible effect yourself. An action in another app or on a web page may be irreversible.

## Page controls

The [page adapter](desktop/Browser/README.md) is optional. It looks at visible action labels, destinations and layout in the current top-level document. It captures reserved key events while active. The Chromium package requests temporary access to a tab on invocation. It has no standing all-sites grant, remote service or telemetry. Other scripts already running on the page may see interactions. Use only on pages you trust.

Rechecking an element cannot detect all changes in the code behind it. A web button can initiate a payment, submission or other consequential effect even if it looks harmless. The overlay is in the same document and may be imitated, altered or covered. The extension has no elevated authorization for a site's operations. It does not fill password fields or bypass browser prompts. Press Escape or invoke the extension action again to stop. The site-hosted example can be opened without an installation.

## Data on the device

- The web version requests the application and public install files from its host. It contains no analytics endpoint, model service or upload flow. Visiting a website still sends ordinary requests to its host. The downloadable HTML contains all runtime assets.
- In the regular studio, projects, messages, saved phrases, named moves and preferences can persist in browser local storage. Explicit file exclusions have a separate key. Raw pace samples and undo history stay in memory. A trial does not read or write those application storage keys. The service worker can cache public program assets.
- A browser origin can be shared by different paths under the same host. GitHub Pages project paths for the same account can therefore share browser storage. Use a separate trusted origin and browser profile for sensitive work. Storage for a local HTML file depends on the browser. [Browser origin model](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy).
- Files, backups and exported requests are unencrypted. A library backup includes all message text and saved phrases. A player includes the selected project. File proposals can reveal names and positions. A selection check reveals a pattern of answers. Hashes can link requests across sessions. Review exports before sharing.
- Spoken labels can read private phrases. The studio asks for a browser voice reported as local. Clipboard use, installed voices, downloads, file pickers and any system sync are controlled by the device. The studio does not send messages.
- Clearing preferences also clears session undo history. It leaves projects, saved phrases, moves and file exclusions intact. Export a private backup before clearing site data. Closing a trial loses the temporary work.

## What an integration must enforce

The [protocol](protocol/README.md) assumes a trusted host with a complete list of possible effects. A planner receives a bounded request and returns choices. Keep credentials, filesystem access and the approval UI outside that planner. Validate the current state and recheck every effect after approval. A learned rule, selected subset, JSON receipt or hash is never identity or consent.

The Node host is a reference for a stable private directory with hard-link support. It reads explicitly named files and writes a new ZIP and receipt. Its confirmation binds the action, destination and bytes. It cannot contain a process running with the same permissions, prevent all races in a hostile directory or recall a copied file. A receipt and ZIP can appear separately after interruption. Inspect the current state before retrying.

The browser and CLI classify files by their names. They do not remove embedded macros, malicious content or metadata. Treat untrusted HTML as executable software. Use the JSON import path for projects from other people. Data validation is bounded and implemented locally. Untrusted code must never run as a planner inside the trusted page.

## Reporting a concern

Use a minimal, synthetic example. Omit private messages, project backups, file listings and machine paths. For a sensitive issue, ask for a private reporting channel through a minimal [repository issue](https://github.com/nazeeh111/one-button/issues) without publishing reproduction details. No disclosure deadline or guaranteed response time is offered.
