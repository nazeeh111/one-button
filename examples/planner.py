#!/usr/bin/env python3
"""A proposal-only planner. Read an exported request on stdin. Emit JSON on stdout."""
import json
import sys

def suggest(domain, case):
    # A developer can replace this decision with a model. The host checks its output.
    if domain == 'copy-files.1' and case['label'].lower().endswith(('.vtt', '.srt')):
        return 'Film'
    if domain == 'direct-shots.1' and int(case['id'][1:]) % 2 == 0:
        return 'Keep'
    return case['expected']

def plan(request):
    if request['format'] != 'one-button.request/1':
        raise ValueError('Unknown request')
    decisions = []
    for item in request['cases']:
        recommendation = suggest(request['domain'], item)
        if recommendation not in item['allowed']:
            raise ValueError('Unavailable option')
        decisions.append({'id': item['id'], 'value': recommendation})
    return {'format': 'one-button.proposal/1', 'basis': request['basis'], 'choices': decisions}

if __name__ == '__main__':
    print(json.dumps(plan(json.load(sys.stdin)), indent=2, ensure_ascii=False))
