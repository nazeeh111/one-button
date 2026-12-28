# Planner interchange

The code in [planner.py](planner.py) reads one request from standard input and returns one proposal on standard output. It has no model dependencies. It illustrates where a model could choose an offered value.

**File desk.** The [file request](request.json) comes from the six [sample files](../fixtures/desk/) with the token `draft` excluded and duplicate skipping enabled. It lists only three open items. The [answer](proposal.json) suggests moving the subtitle file to Film. The [preview](preview.json) contains the *local* decision accepting that suggestion and includes the private exclusions for inspection. Only the fixtures are public. A real preview should stay on the user's device.

**Timeline.** The [timeline request](timeline.request.json) uses the unmodified starter film, the [Swell move](../demo/swell.move.json), every shot and no locks. The same planner suggests omitting even positions in [its response](timeline.proposal.json). To reproduce, open a fresh starter, import Swell in My moves, then select Swell → Across the project → Every shot → Agent proposals. Open the response. Each difference is yours to resolve.

```sh
python3 -B examples/planner.py < examples/request.json
python3 -B examples/planner.py < examples/timeline.request.json
node --test tests/interop.test.js
```

Read the [host contract and limits](../protocol/README.md) before connecting any automated planner.
