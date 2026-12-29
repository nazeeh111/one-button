# Trust, local data and disclosure

This release is a creative application and research preview. It is unsuitable as the sole means of communication, an emergency system or an unattended controller for consequential actions. A user can miss a prompt or choose an unintended action. Maintain an accessible alternative.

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
