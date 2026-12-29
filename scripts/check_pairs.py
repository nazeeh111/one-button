"""Independent reader for One Button pair evidence. Standard library only.

With a file, this checks consistency under the file's own assumptions. A host
must fix the expected rows, their meanings, layout and starting values itself.
No transcript grants permission to apply changes.
"""
import json
from pathlib import Path
import sys


def require(value, message):
    if not value:
        raise ValueError(message)


def bit(x):
    return type(x) is int and 0 <= x <= 1


def layout(initial, single):
    active = [i for i, v in enumerate(initial) if v is not None]
    if single or len(active) < 2:
        return [[i] for i in active for _ in range(2)]
    edges = [[i, j] for i, j in zip(active, active[1:] + active[:1])]
    return edges[::2] + edges[1::2]


def consistent(initial, reports):
    """Try deleting each possible bad event. Count all remaining values per row.

    A deleted event may concern two items. The initial two visits per active
    row ensure every row still has a known value after any single deletion.
    """
    counts = [[0, 0] for _ in initial]
    for report in reports:
        for i, value in report:
            counts[i][value] += 1
    require(all(v is None or sum(counts[i]) >= 2 for i, v in enumerate(initial)),
            'Each unlocked item must appear at least twice')
    conflicts = {i for i, (a, b) in enumerate(counts) if a and b}
    common = tuple(None if v is None else int(counts[i][1] > 0) for i, v in enumerate(initial))
    if not conflicts:
        return {common}
    possible = set()
    for report in reports:
        # A single discarded event must resolve ALL conflicts, not just one.
        removed = {i: v for i, v in report if i in conflicts and counts[i][v] == 1}
        if removed.keys() == conflicts:
            candidate = list(common)
            for i, value in removed.items():
                candidate[i] = 1-value
            possible.add(tuple(candidate))
    return possible


def verify(proof, expected=None, single=None):
    require(type(proof) is dict and set(proof) == {'format','initial','single','steps','result'}
            and proof['format'] == 'one-button.pairs/1', 'Unknown or extended pair record')
    initial, individual, steps, result = (proof[k] for k in ('initial','single','steps','result'))
    require(type(individual) is bool and type(initial) is list and 1 <= len(initial) <= 1024
            and all(bit(v) or v is None for v in initial), 'Invalid initial values')
    if expected is not None:
        require(type(expected) is list and all(bit(v) or v is None for v in expected)
                and expected == initial, 'Different expected context')
    require(single is None or single is individual, 'Different review method')
    schedule = layout(initial, individual)
    require(type(result) is list and len(result) == len(initial) and
            all(bit(v) or v is None for v in result), 'Invalid proposed result')
    require(type(steps) is list and len(schedule) <= len(steps) <= len(schedule)+1, 'Wrong reply count')
    reports = []
    for j, entry in enumerate(steps):
        require(type(entry) is dict and set(entry) == {'page','values'}, 'Unexpected reply structure')
        page, values = entry['page'], entry['values']
        if j == len(schedule):
            candidates = consistent(initial, reports)
            require(len(candidates) == 2, 'Unnecessary or invalid tie question')
            a, b = candidates
            schedule.append([i for i, (x, y) in enumerate(zip(a, b)) if x != y])
        require(type(page) is list and all(type(i) is int for i in page) and page == schedule[j],
                'Wrong question or order')
        require(type(values) is list and len(values) == len(page) and all(bit(v) for v in values),
                'Wrong answer shape')
        reports.append(list(zip(page, values)))
    require(consistent(initial, reports) == {tuple(result)}, 'Wrong, inconsistent or ambiguous result')
    return result


def unique_keys(pairs):
    result = {}
    for key, val in pairs:
        require(key not in result, 'Duplicate object key')
        result[key] = val
    return result


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Use python3 -B scripts/check_pairs.py path-to-record.json')
    path = Path(sys.argv[1])
    require(path.stat().st_size <= 512*1024, 'Choose a pair record under 512 KB')
    values = verify(json.loads(path.read_text(encoding='utf-8'), object_pairs_hook=unique_keys))
    print('Consistent under the stated assumptions.', len(values), 'positions,',
          values.count(1), 'selected,', values.count(None), 'fixed. No authorization.')
