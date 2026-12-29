"""Check portable Python inference against the editor's JS operations."""
import json
import math
from pathlib import Path
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'examples'))
from model import load, predict, complete, letters

vectors = json.loads(subprocess.check_output(['node','scripts/models.js','--vectors']))
model = load()
errors = []
for sample in vectors['scores']:
    result = predict(model, sample['clip'], sample['mode'])
    got = [p for values in result.values() for _,p in values]
    want = sample['probs']
    if len(got) != len(want) or any(not math.isfinite(p) for p in got):
        raise ValueError('Wrong output shape or non-finite score')
    errors.extend(abs(x-y) for x,y in zip(got,want))
if max(errors) > 1e-12:
    raise ValueError(max(errors))
for sample in vectors['words']:
    if complete(model,sample['s']) != sample['guesses'] or letters(model,sample['s']) != sample['letters']:
        raise ValueError('Completion mismatch for '+sample['s'])
print(len(errors), 'probabilities, maximum absolute difference', max(errors))
print(len(vectors['words']), 'complete letter rankings and suggestion lists match')
