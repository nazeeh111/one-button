# One Button page controls

[Try the controller on a working page](https://nazeeh111.github.io/one-button/results.html?control) · [Timing study](../Research/REPORT.md) · [How to control a Mac](../README.md)

The same page controller is available as a self-hosted script and an experimental Chromium extension. It discovers visible controls at the moment you ask. It needs no application-specific list of button names or screen coordinates.

## Try it without an installation

On the linked page, look for the One Button bar. Press **Space** to start scanning. Press again on **List controls**. Choose a button such as **Change of mind** in the results explorer. Inspect the highlighted control, then select **Activate**. The chart should change. Or try **Choose by ring**.

- **Quick** starts a round for the visible markers. Press as the ring at one location closes on its center. Continue watching the same location. A correct result can take up to four presses after starting. A mistimed press can look like a different choice.
- **Wrong ring** allows one outlier in the earlier observations and starts fresh timing over the surviving choices. **Allow one slip** starts in that mode. Neither interpretation grants permission to click. Closely spaced items share a mark and may require one more list.
- Press **Page down** or **Page up** for another part of the document. **Pace and learning** adjusts the interval, ring speed and placement. **Release switch** or Escape removes the controller. A fresh invocation is needed to reconnect. If the document has its own scanning interface that may become active again.
- The reserved switch inputs are Space, F13, Return and 1. The overlay ends if a reserved key reaches an editable field or if you press the pointer outside it. Leave the Mac app disconnected while using the same key for browser control. The two controllers operate separately.

## Teach the page controller

[Try Night Shift](https://nazeeh111.github.io/one-button/tools.html) or follow the [lighting lesson](../../GUIDE.md#light-a-scene). This first-party demo also sends direct presses on the picture controls to review. On a connected third-party site, pointer input outside the controller still disconnects it.

- **My tools** keeps confirmed examples in this connection. Start from one visible name. Include and exclude names, inspect a disagreement and use **All controls** whenever the group is wrong. These lessons see words only.
- **Pace and learning → Quick choice** optionally remembers words and punctuation from up to eight approved requests. An extra choice can appear inside **List controls**. It is always a copy. Every original address remains available. The extra scheduled wait on the original path in the first pass is at most one normal interval.
- **Recent choices** shows the evidence. Erase one entry or choose **Stop and forget**. A removed entry breaks the sequence. A rejected proposal teaches nothing. Release switch or leave the page to discard the connection. In the temporary workspace, **Switch apps** keeps this app alive. To discard it, use **Open apps** there and confirm closing Night Shift.

The code does not learn field values. Action names can contain private information. No word check can establish the effect of a click. [SDK](../../protocol/CONTROL-SETS.md) · [Personal control sets](../Research/CONTROL-RESULTS.md) · [Choosing a shortcut](../Research/QUICK-RESULTS.md)

## Add it to a site you control

The [built script](../../docs/one-button-page.js) is self-contained. Host it with your site, keep the [license](../../LICENSE), and load it in response to an explicit user choice. Do not load it on every page by default. It reserves input until released. The [results explorer](../../docs/results.html) bundles exactly this code under its optional `?control` entry point. It keeps its earlier interface on the ordinary URL.

The script works in the top document. It considers enabled visible buttons, summary elements, ordinary web links and button roles. It filters out forms, text editors, nested documents, disabled or covered centers and unsupported links. Browser support for visibility checks varies. It looks at up to 4,000 potential elements, retains up to 256 accepted entries and presents up to 64 marks at once. A moving or very large page may need another pass.

Review binds to the same DOM object, label, action attributes, page location, viewport and position. The controller requests a normal click only after a fresh check. DOM identity and visible text cannot bind an arbitrary handler's behavior. The page can change other state, redirect, conceal or imitate the controls. Use a trusted site, inspect the result and avoid sensitive work. A click may submit information or change remote state. This script does not know what is safe to activate.

## Optional Chromium adapter

The browser distribution is a **developer preview**, not a Web Store install. It uses the browser's extension action to request access to a single current tab. There are no all-site grants, background site matches, network clients, persisted timing profiles or remote executable code in the adapter. Chrome controls access. Some pages cannot be scripted. It does not operate the browser's own toolbar, other tabs, native file dialogs, the login screen or the rest of the computer.

Build the unpacked folder with `node scripts/build.js` then `python3 -B scripts/page_adapter.py`. The folder is `work/native/One-Button-Page`. If you already use a developer profile for testing local extensions, inspect the files and follow the [official guide to loading unpacked extensions](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked). Activate One Button on a trusted tab with the toolbar action or a shortcut assigned to that action. Invoke it again to disconnect. Page changes may require reconnection. Installation and initial activation may require another access method.

The adapter requests exactly [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) and [scripting](https://developer.chrome.com/docs/extensions/reference/api/scripting). It uses the browser's [isolated world](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts#isolated_world). This separates JavaScript environments. Both still interact with a shared web document. A site can observe input while you are on that site. See [security limits](../../SECURITY.md).

```sh
node scripts/build.js
node --test tests/web-host.test.js
python3 -B scripts/page_adapter.py
```

The verification exercises the page script and permission declaration. A successful site test does not establish that a browser has installed the extension or that its toolbar and permission lifecycle work on a user's computer.
