"""Rebuild candidate sets from finite futures and search windows directly."""
from collections import Counter
import csv
from functools import lru_cache
import json
from pathlib import Path

results = Path('research/results')


def require(ok, detail):
    if not ok:
        raise ValueError(detail)


def verify_row(actual, **wanted):
    for key, value in wanted.items():
        require(actual[key] == str(value), (key, actual[key], value, actual['example']))


def future_set(example):
    # We do not compute primitive units. Identify two programs iff their
    # immediate n-symbol continuations are equal.
    n = len(example)
    futures = []
    for k in range(1,n+1):
        sample = (example[:k]*(2*n))[:2*n]
        if sample.startswith(example) and sample[n:] not in futures:
            futures.append(sample[n:])
    return tuple(futures)


def columns(futures):
    # One bit per possible future, independent of the JS distance histogram.
    return [sum(1 << i for i, bit in enumerate(col) if bit == '1') for col in zip(*futures)]


def solve(futures, windows=False, first=False):
    """Compare all possible windows in order of length, start and event."""
    n = len(futures[0])
    allcols = columns(futures)

    def visit(group):
        size = group.bit_count()
        if size == 1:
            return 0, 0, 0, 0
        # Mask each column to this subset. Extend each window on its right.
        ones, zeros = [0]*n, [0]*n
        balance, split, width = 0, 0, 0
        for w in range(1, n+1 if windows else 2):
            for i in range(n-w+1):
                bitset = allcols[i+w-1]
                ones[i] |= group & bitset
                zeros[i] |= group & ~bitset
                for mask in (ones[i], zeros[i]):
                    score = min(mask.bit_count(), size-mask.bit_count())
                    if score > balance:
                        balance, split, width = score, mask, w
                if (first and balance) or balance == size//2:
                    break
            if (first and balance) or balance == size//2:
                break
        require(0 < split < group, 'No informative question')
        a,b,c,d = visit(split)
        k,l,m,h = visit(group ^ split)
        return size+a+k, 1+max(b,l), width*size+c+m, max(width,d,h)
    return visit((1 << len(futures))-1)


def optimal(futures):
    cols = columns(futures)
    @lru_cache(None)
    def cost(group):
        if group.bit_count() < 2:
            return 0
        return 1+min(max(cost(col & group),cost(~col & group)) for col in cols
                     if (col & group) and (~col & group))
    return cost((1 << len(futures))-1)


def main():
    with (results/'windows.csv').open() as f:
        rows = list(csv.DictReader(f))
    with (results/'continuation.csv').open() as f:
        point = list(csv.DictReader(f))
    require(len(point) == 9918 and len(rows) == 10878, 'Missing conditions')
    require({r['example'] for r in point if r['kind']=='small'} ==
            {bin(i)[2:].zfill(n) for n in range(2,13) for i in range(1,2**n-1)}, 'Small examples changed')
    require({r['example'] for r in point if r['kind']=='stress'} ==
            {'0'*j+'1'+'0'*(n-j-1) for n in range(13,61) for j in range(n)}, 'Sparse examples changed')
    sums = {}
    for index, r in enumerate(rows):
        kind, example = r['kind'], r['example']
        n = len(example)
        futures = future_set(example)
        size = len(futures)
        require(size >= 1 and set(example) == {'0','1'} and example in futures, 'Invalid example')
        steps,depth,_,_ = solve(futures)
        a,b,c,d = solve(futures,windows=True)
        floor = (size-1).bit_length()
        verify_row(r,n=n,targets=size,one=steps,range=a,seen=c,oneDepth=depth,rangeDepth=b,widest=d,floor=floor)
        if index < len(point):
            early,h,_,_ = solve(futures,first=True)
            check = point[index]
            verify_row(check,kind=kind,example=example,n=n,targets=size,short=1,whole=1,
                       earlyExact=size,exact=size,early=early,balanced=steps,longEarly=h,
                       longBalanced=depth,best=optimal(futures) if kind=='small' else '')
            if kind == 'stress':
                require(b == floor and depth == size-1, 'Single-accent depth changed')
        else:
            require(kind == 'new' and n == 13+(index-len(point))//20, 'New example length')
        s = sums.setdefault(kind,Counter())
        s.update(strips=1,targets=size,point=steps,window=a,seen=c,extra=c-a,
                 above=int(b>floor),more=int(a>steps))
        for key, value in [('pointMax',depth),('windowMax',b),('widest',d)]:
            s[key] = max(s[key],value)
    report = json.loads((results/'windows.json').read_text())
    for g in report['groups']:
        s = sums[g['kind']]
        require(all(s[k] == g[k] for k in s),'Reported sums changed')
        require(abs((s['point']-s['window'])/s['extra']-g['breakEven']) < 1e-9,'Cost threshold changed')
    for g in json.loads((results/'continuation.json').read_text()):
        these = [p for p in point if p['kind'] == g['kind']]
        require(g['strips']==len(these) and g['ambiguous']==sum(int(p['targets'])>1 for p in these),'Size mismatch')
        for k in ['targets','short','whole','earlyExact','exact','early','balanced']:
            require(sum(int(p[k]) for p in these)==g[k], 'Point total mismatch')
        for k in ['targets','longEarly','longBalanced']:
            require(g['max'+k]==max(int(p[k]) for p in these),'Maximum mismatch')
        if g['kind']=='small':
            require(g['suboptimal']==sum(int(p['longBalanced'])>int(p['best']) for p in these),'Suboptimal depth')
    print('Verified',len(rows),'strips and',sum(s['targets'] for s in sums.values()),
          'compatible continuations. Checked all small minima and all window statistics.')


if __name__ == '__main__':
    main()
