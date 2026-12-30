# Working on One Button

Start with a task someone wants to complete. Write down what the person must control, what an incorrect prediction would do and how a single press can recover. Use invented or consented examples. Never commit another person's messages, timing logs or project files.

## Change the application

- Edit source under `src`, `workshop`, `desktop` and `protocol`. Run `npm run build` to regenerate the tracked distribution. Keep the runtime self-contained. A normal build or check needs no download.
- Keep every studio operation reachable through scanning, including cancellation and correction. A held key, silence or focus loss must never perform an edit. Verify the smallest usable screen you can test.
- Keep proposals, hard protections and authorized writes distinct. Add a negative test for stale state and unintended changes. Include interruption and recovery checks when writing files.
- Run `npm test`, `npm run check:workshop`, `npm run check:research` and `npm run audit`. Follow [validation instructions](VALIDATION.md) for the optional DOM, browser and media checks. If a menu changes, inspect differences in the actual trace before updating a table.
- Provide a short switch route, the expected visible result, the tested device or simulator and any remaining limitations. Call out changed storage formats and verify that old data can be opened without writing first.

## Change a research claim

State the hypothesis and stopping rule before evaluating it. Use the same task generator across methods. Record teaching, navigation, corrections and time separately where applicable. Include the failures. Preserve original data and give a direct reproduction command. A simulation cannot establish what a person can independently accomplish.

Any future participant work needs its own accessible, voluntary co-design process. Let people define meaningful tasks, reject automation, withdraw, choose how to communicate and control what is shared. This release contains only simulated switch sessions.
