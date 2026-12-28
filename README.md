# One Button

**Direct a film with a single switch. Teach the studio a movement. Use it to say something.**

[Open the studio](https://nazeeh111.github.io/one-button/) · [Play the short](https://nazeeh111.github.io/one-button/film.html) · [Click-switch mode](https://nazeeh111.github.io/one-button/?switch=click)

[![An enormous whale flies in front of the moon. A tiny keeper in a red scarf stands in the lighthouse beam. Open the editable film.](demo/still.jpg)](https://nazeeh111.github.io/one-button/)

One Button is a local, open-source animation editor and message board. Start with *When the Sea Looked Up*, an editable 34-second film, or make your own. One repeated key or click is enough inside the studio. No account, cloud model, typing, speech input or pointer target is required.

This is a research preview. Input experiments use software simulation. No switch users have tested it as part of this project. Keep your existing communication tools available.

## Try the first cut

1. Press **Space** once to start scanning. Press it again when the white outline reaches **Explore ideas**. A missed choice comes around again. Nothing is accepted by waiting.
2. Choose **Reimagine this shot**. Pick an image, watch the preview, then keep it or go back. **Direct shot** lets you change one detail precisely. **Protect details** keeps selected properties fixed.
3. Choose **Play film**. One press returns to the editor. **More** opens projects, messages, export and switch settings.

A switch mapped to Enter, 1 or F13 also works. For a mouse-click switch, start with the [click-switch link](https://nazeeh111.github.io/one-button/?switch=click). A person using a mouse or touch screen can choose directly. Tab and Escape provide keyboard access outside scanning.

## Give the machine a new word

Choose **My moves → Draw a path**. Move the dot, repeat a point to linger, then choose **Try this path → Use this path**. Open **My moves → Learn my changes**. Name the move using a suggestion or the scanning alphabet. Open a different shot and try it there.

A move can be more than a saved setting. Going from Small to Large could mean setting Large, going up two steps or reversing the size scale. The studio tries to find another starting point that separates the possibilities. Your answer chooses the rule. You can combine moves, reject a proposal and undo an edit along with its preference update.

[![The director places a path over the sky. The caption identifies this as a simulated switch replay.](demo/path.jpg)](https://nazeeh111.github.io/one-button/?demo)

**Watch demo** replays a scripted example with simulated presses and edited timing. The editable [move](demo/undertow.move.json), [message](demo/dedication.onebutton.json) and [switch score](demo/switch-score.json) accompany it. In Messages, moves control the presentation. They cannot rewrite text.

## Keep a copy

Download [the studio HTML](https://raw.githubusercontent.com/nazeeh111/one-button/main/docs/index.html) with Save As and open the saved file in a current browser. All runtime code, art, font and model weights are inside. The same file is in `docs/index.html` in a source download.

- Projects save to this browser when storage is available. Private browsing, file origins and storage policies can affect persistence. Other people sharing the browser may see your work.
- Export each project and any moves you want to keep. The player HTML is self-contained. The video export uses browser encoding support. The GLB contains a motion rig for the selected shot, with a replaceable paper glider. It does not contain the illustrated scene.
- File selection and download prompts depend on your operating system. Speech uses a browser voice reported as local when available. No message is sent automatically.

## Reproduce

Use Node 22 or later. The editor, model training and core tests need no package installation.

```sh
node scripts/build.js
node --test tests/*.test.js
node training/train.js --check
node scripts/serve.js
```

Open [the local server](http://127.0.0.1:4186/). To render a silent MP4 with the same drawing functions, install the optional development dependency with `npm install`, put FFmpeg with libx264 on the path and run `node scripts/film.js`. Pass a project JSON file to render your own film. Use `--replay` for the simulated demonstration.

The [director network](models/director.js) learned from [synthetic pairs](training/director.js). The [completion model](models/completion.js) learned from [83 original phrases](training/phrases.js). [Evaluation output](models/evaluation.json) includes the model's weak performance on the original short. A prediction is an offer. The learned [programs](src/language.js) are explicit and editable through the studio.

## License

[MIT](LICENSE) covers the original code, model weights, training examples, artwork and demonstration files in this repository, except as noted in [Credits](CREDITS.md).
