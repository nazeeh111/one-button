"""Independent verification and aggregation of Recut trials. No npm packages."""
from collections import Counter, defaultdict
from itertools import combinations, permutations
from math import comb, floor, log2, ceil
from pathlib import Path
from statistics import mean, median
import argparse
import gzip
import json
import subprocess
import sys

from tasks import tasks

HERE = Path(__file__).resolve().parent
DECISIONS = ['personal', 'uniform', 'binary', 'priced', 'plain']
SCANS = [name+str(k) for name in ['even', 'hint'] for k in range(2, 7)]
METHODS = ['saved', 'pace', 'close', 'reset']


def d(c):
    return c['to']-c['from']


def common(a, b):
    return (a['from'], a['to']) == (b['from'], b['to'])


def verify_cut(spec, cut):
    t = 0
    assert len(cut) == len(spec['spans'])
    for c, m in zip(cut, spec['spans']):
        assert set(c) == {'from', 'to', 'at'} and all(type(x) is int for x in c.values())
        assert 0 <= c['from'] < c['to'] <= m and c['at'] == t
        t += d(c)
    assert t == spec['target']
    for r in spec['rules']:
        c = cut[r['i']]
        if r['kind'] == 'span':
            assert r['lo'] <= d(c) <= r['hi']
        elif r['kind'] == 'pin':
            assert c['from'] <= r['frame'] < c['to']
            assert c['at'] + r['frame'] - c['from'] == r['at']
        else:
            assert r['kind'] == 'hold' and common(c, r)


def system(spec, old, floors=None, preserve=()):
    # A different formulation using directed difference constraints.
    # Edge u -> v of weight m means boundary[v]-boundary[u] <= m.
    n = len(old)
    spans = spec['spans']
    lo = list(floors) if floors else [1]*n
    hi = list(spans)
    edges = [(0, n, spec['target']), (n, 0, -spec['target'])]
    pinned = {}
    for r in spec['rules']:
        i = r['i']
        if r['kind'] == 'span':
            lo[i] = max(lo[i], r['lo'])
            hi[i] = min(hi[i], r['hi'])
        elif r['kind'] == 'pin':
            f, t = r['frame'], r['at']
            edges += [(0, i, t), (i, 0, f-t), (i+1, 0, -t-1), (0, i+1, spans[i]+t-f)]
            pinned[i] = t-f
        elif r['kind'] == 'hold':
            lo[i] = max(lo[i], d(r))
            hi[i] = min(hi[i], d(r))
            if i in preserve and not common(old[i], r):
                return None
        else:
            raise ValueError('Unknown task')
    for i in preserve:
        value = d(old[i])
        if not lo[i] <= value <= hi[i]:
            return None
        lo[i] = hi[i] = value
        if i in pinned:
            a = pinned[i]+old[i]['from']
            edges += [(0, i, a), (i, 0, -a)]
    for i in range(n):
        edges += [(i, i+1, hi[i]), (i+1, i, -lo[i])]
    return edges


def distances(spec, old, floors=None):
    n = len(old)+1
    a = [[1000000000]*n for _ in range(n)]
    for i in range(n):
        a[i][i] = 0
    for i, j, x in system(spec, old, floors):
        a[i][j] = min(a[i][j], x)
    for k in range(n):
        for i in range(n):
            ki = a[i][k]
            for j in range(n):
                if ki+a[k][j] < a[i][j]:
                    a[i][j] = ki+a[k][j]
        if any(a[j][j] < 0 for j in range(n)):
            return None
    return a


def subset_allowed(spec, old, floors, preserve):
    edges = system(spec, old, floors, preserve)
    if edges is None:
        return False
    # Independent negative-cycle test. A fixed source range may be played
    # at a new output time unless the cue also fixes its translation.
    n = len(old)+1
    dist = [0]*n
    for _ in range(n):
        changed = False
        for i, j, k in edges:
            if dist[i]+k < dist[j]:
                dist[j] = dist[i]+k
                changed = True
        if not changed:
            return True
    return False


def certify_minimum(spec, old, floors, changed):
    # If one more range could stay, some subset of this exact size would
    # survive, including the case where even more could stay.
    for group in combinations(range(len(old)), len(old)-changed+1):
        assert not subset_allowed(spec, old, floors, group), (spec, group)


def metrics(cut, old):
    diffs = [abs(d(a)-d(b)) for a, b in zip(cut, old)]
    return dict(changes=sum(not common(a, b) for a, b in zip(cut, old)),
                moved=sum(a['at'] != b['at'] for a, b in zip(cut, old)),
                length=sum(diffs), largest=max(diffs),
                shortest=min(map(d, cut)), flashes=sum(d(c)==1 for c in cut))


def repair(a, b):
    spec, old = a['spec'], a['old']
    graph = distances(spec, old)
    if graph is None:
        assert 'conflict' in b and not any(k in b for k in METHODS)
        return None
    assert 'conflict' not in b
    out = {}
    for k in METHODS:
        verify_cut(spec, b[k])
        out[k] = metrics(b[k], old)
    assert out['saved']['changes'] <= min(v['changes'] for v in out.values())
    assert out['close']['length'] == min(v['length'] for v in out.values())
    certify_minimum(spec, old, None, out['saved']['changes'])
    caps = [min(24, d(c), graph[i][i+1]) for i, c in enumerate(old)]
    for level in range(max(caps), 0, -1):
        floors = [min(x, level) for x in caps]
        if distances(spec, old, floors) is not None:
            break
    assert all(d(c) >= m for c, m in zip(b['pace'], floors))
    certify_minimum(spec, old, floors, out['pace']['changes'])
    if out['pace']['flashes']:
        # Check whether requiring at least two everywhere conflicts with
        # the original request itself, independently of all policy choices.
        assert distances(spec, old, [2]*len(old)) is None
    return out


def combinations_count(caps, total):
    # Inclusion-exclusion on private, positive lengths. This verifier has
    # no knowledge of the SDK's suffix-table recurrence.
    count = 0
    n = len(caps)
    for k in range(n+1):
        for bad in combinations(caps, k):
            free = total - sum(bad) - 1
            if free >= n-1:
                count += (-1)**k * comb(free, n-1)
    return count


def public_ranges(spec, secret):
    starts = [0]
    for x in secret:
        starts.append(starts[-1]+x)
    n = len(secret)
    assert n == len(spec['spans']) and starts[-1] == spec['target']
    limits = [(f['i']+1, f['at']) for f in spec['rules']] + [(n, spec['target'])]
    assert all(f['kind']=='cut' for f in spec['rules'])
    ranges, total, begin = [], 1, 0
    for end, cue in limits:
        assert starts[end] == cue
        total *= combinations_count(spec['spans'][begin:end], cue-starts[begin])
        for i in range(begin, end):
            left = cue-starts[i]
            lo = max(1, left-sum(spec['spans'][i+1:end]))
            hi = min(spec['spans'][i], left-(end-1-i))
            assert lo <= secret[i] <= hi
            ranges.append((lo, hi))
        begin = end
    return ranges, total


def trace(method, stream, ranges, secret, idea):
    path, visits, index = [], 0, 0
    for i, (low, high) in enumerate(ranges):
        if low < high:
            visits += 1
        while low < high:
            action = stream[index]
            if method in ('personal', 'uniform', 'binary'):
                shot, midpoint, first, answer = action
                assert shot == i and low <= midpoint < high and first in (0, 1)
                assert answer == int(secret[i]>midpoint)
                if method == 'binary':
                    assert midpoint == (low+high)//2 and first == 0
                bins = [(low, midpoint), (midpoint+1, high)]
                path.append(int(first != answer))
            elif method in ('priced', 'plain'):
                shot, bins, answer = action
                assert shot == i and len(bins) in (2, 3)
                ordered = sorted(bins)
                assert ordered[0][0] == low and ordered[-1][1] == high
                assert all(x <= y for x, y in ordered)
                assert all(a[1]+1 == b[0] for a, b in zip(ordered, ordered[1:]))
                path.append(answer)
            else:
                k = min(high-low+1, int(method[-1]))
                points = [low+ceil(j*(high-low+1)/k) for j in range(k+1)]
                bins = [(x, y-1) for x, y in zip(points, points[1:])]
                if method.startswith('hint'):
                    bins.sort(key=lambda r: max(0, r[0]-idea[i], idea[i]-r[1]))
                answer = int(action)
                path.append(answer)
            assert 0 <= answer < len(bins)
            low, high = bins[answer]
            assert low <= secret[i] <= high
            index += 1
        assert low == high == secret[i]
    assert index == len(stream)
    return path, visits


def price(path):
    passed = sum(path)
    later = sum(x>0 for x in path)
    def cost(motor, step, extra):
        return len(path)*motor+step*passed+extra*later
    return dict(answers=len(path), passed=passed, later=later,
                ms=cost(400, 1600, 650), slow=cost(800, 3000, 650),
                fast=cost(300, 800, 650), effort=cost(1200, 1600, 650))


def timing(a, b):
    spec, secret = a['spec'], a['secret']
    ranges, total = public_ranges(spec, secret)
    assert total == int(b['total'])
    out = {}
    for method in DECISIONS+SCANS:
        path, visits = trace(method, b[method], ranges, secret, b['idea'])
        if method in ('uniform', 'personal'):
            assert len(path) < log2(total) + int(method=='personal') + 2*visits
        out[method] = price(path)
    assert b['hit'] == (b['idea']==secret)
    for choice in ['priced', 'personal', 'hint4']:
        path = trace(choice, b[choice], ranges, secret, b['idea'])[0]
        out['offer_'+choice] = price([0] if b['hit'] else [1]+path)
    return out


def avg(x):
    return round(mean(x), 4)


def summary(values):
    return {m:{k:avg([v[m][k] for v in values]) for k in values[0][m]} for m in values[0]}


def compare(values, left, right, key):
    diffs = sorted(a[left][key]-a[right][key] for a in values)
    return dict(better=sum(d<0 for d in diffs), equal=diffs.count(0), worse=sum(d>0 for d in diffs),
                worst=diffs[-1], best=diffs[0], mean=avg(diffs), median=median(diffs))


def describe_repair(rows):
    good = [v for v in rows if v is not None]
    return dict(tasks=len(rows), feasible=len(good), rejected=len(rows)-len(good), means=summary(good),
                any_flash={m:sum(v[m]['flashes']>0 for v in good) for m in METHODS},
                differences={m:compare(good, m, 'close', 'changes') for m in ['saved','pace']},
                peak={m:compare(good, m, 'close', 'largest') for m in ['saved','pace']})


def describe_timing(rows):
    return dict(tasks=len(rows),means=summary(rows),
                distributions={m:[min(w),median(w),max(w)] for m in rows[0] for w in [[a[m]['ms'] for a in rows]]},
                versus={m:compare(rows,'priced',m,'ms') for m in ['personal','uniform','hint4','even3','plain']},
                effort={m:compare(rows,'priced',m,'effort') for m in ['personal','uniform','hint4','even3','plain']})


def audit(requests, results):
    cases, timings = defaultdict(list), defaultdict(list)
    for task, line in zip(requests, results, strict=True):
        b = json.loads(line)
        k, f = task['task'], task['family']
        assert all(task[name]==b[name] for name in ['task','family','case'])
        try:
            if k=='repair':
                v, group = repair(task,b), cases
            else:
                v, group = timing(task,b), timings
        except Exception:
            print('Check', k, f, task['case'], file=sys.stderr)
            raise
        group[f].append(v)
        group['all'].append(v)
    return {'repair':{f:describe_repair(v) for f,v in cases.items()},
            'timing':{f:describe_timing(v) for f,v in timings.items()}}


def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('results',type=Path,nargs='?')
    p.add_argument('--write',action='store_true')
    p.add_argument('--rerun',action='store_true')
    args = p.parse_args()
    data = list(tasks())
    record = HERE/'paths.ndjson.gz'
    if args.rerun:
        raw = subprocess.check_output(['node',str(HERE/'trials.js')],
              input=''.join(json.dumps(t)+'\n' for t in data).encode())
    elif args.results:
        raw = args.results.read_bytes()
    else:
        raw = gzip.decompress(record.read_bytes())
    result = audit(data,raw.splitlines())
    content = json.dumps(result,indent=2,sort_keys=True)+'\n'
    if args.write:
        for target, payload in [(record,gzip.compress(raw,mtime=0)),(HERE/'metrics.json',content.encode())]:
            if target.exists():
                assert target.read_bytes()==payload, 'Use a new path for different benchmark data'
            else:
                target.write_bytes(payload)
    elif not args.results:
        assert gzip.decompress(record.read_bytes())==raw, 'Decision trace changed.'
        assert (HERE/'metrics.json').read_text()==content, 'Metrics changed.'
    print('Repair',result['repair']['all'])
    for name, stats in result['timing'].items():
        print(name, {m:round(v['ms']/1000,2) for m,v in stats['means'].items()})


if __name__=='__main__':
    run()
