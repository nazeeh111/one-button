"""Verify first returns by literal string search and recalculate the menu clocks."""
from collections import Counter
import json
import csv
from audit_rhythm import results, require, verify_row, future_set, columns, solve


def read(name):
    with (results / (name+'.csv')).open(newline='') as f:
        return list(csv.DictReader(f))


def audit_tree(example):
    futures = future_set(example)
    next_start = [(example+f).find(example, 1)+1 for f in futures]
    require(min(next_start) >= 2 and len(set(next_start)) == len(futures), 'Invalid period characterisation')
    bits = columns(futures)
    n = len(bits)
    counts = Counter(points=0, windows=0, returns=0, depth=0, exact=0, maxReturns=0, maxOther=0, answers=0)

    def partition(group, width_limit):
        # Exhaustively sweep lengths in increasing order. Cache no predicted
        # first occurrence or distance. When tied use the earliest start.
        best, score, width = 0, 0, 0
        for w in range(1, width_limit+1):
            all_mixed = True
            for start in range(n-w+1):
                accented = silent = 0
                for v in bits[start:start+w]:
                    accented |= v
                    silent |= ~v
                if (accented & group) != group or (silent & group) != group:
                    all_mixed = False
                for x in [accented,silent]:
                    mask = x & group
                    balance = min(mask.bit_count(), (group ^ mask).bit_count())
                    if balance > score:
                        best,score,width = mask,balance,w
                if score == group.bit_count()//2:
                    return best,width
            if all_mixed:
                break
        return best,width

    def visit(group, repeats=0, others=0):
        size = group.bit_count()
        if size == 1:
            counts['depth'] = max(counts['depth'], repeats+others)
            counts['maxReturns'] = max(counts['maxReturns'], repeats)
            counts['maxOther'] = max(counts['maxOther'], others)
            counts['exact'] += 1
            return
        cap = 1 << ((size-1).bit_length()-1)
        ok = lambda mask: size-cap <= mask.bit_count() <= cap
        split,w = partition(group,1)
        if not ok(split):
            split,w = partition(group,n)
        if ok(split):
            counts['points' if w == 1 else 'windows'] += size
            others += 1
        else:
            starts = sorted((t,i) for i,t in enumerate(next_start) if group & (1 << i))
            split = sum(1 << i for t,i in starts[:size//2])
            counts['returns'] += size
            repeats += 1
        require(ok(split), 'Mistaken partition')
        counts['answers'] += size
        visit(split, repeats, others)
        visit(group ^ split, repeats, others)

    visit((1 << len(futures))-1)
    require(counts['exact'] <= (n+1)//2 and counts['depth'] == (len(futures)-1).bit_length() <= 5, 'Depth mismatch')
    return counts


def answers():
    windows = read('windows')
    rows = read('return')
    require(len(rows) == 12654 and len(windows) == 10878, 'Check experimental inputs')
    expected = Counter(''.join(str(i%2 ^ bit ^ int(i==j)) for i in range(n))
                       for n in range(14,61,2) for j in range(n) for bit in [0,1])
    require(Counter(r['example'] for r in rows[len(windows):])==expected, 'Challenge set changed')
    for j, row in enumerate(rows):
        example = row['example']
        count = audit_tree(example)
        if j < len(windows):
            baseline = windows[j]
            require(example == baseline['example'] and row['kind'] == baseline['kind'], 'Different prior case')
            old = int(baseline['rangeDepth'])
        else:
            old = solve(future_set(example),windows=True)[1]
        verify_row(row, n=len(example), targets=count['exact'], bound=count['depth'], windowDepth=old, **count)
    for summary in json.loads((results/'return.json').read_text()):
        subset = [r for r in rows if r['kind']==summary['kind']]
        require(len(subset)==summary['strips']>0, 'Wrong number of examples')
        for key in ['targets','exact','answers','points','windows','returns']:
            require(sum(int(r[key]) for r in subset)==summary[key], 'Wrong total '+key)
        for key in ['windowDepth','depth','maxReturns','maxOther']:
            require(max(int(r[key]) for r in subset)==summary[key], 'Wrong maximum '+key)
        require(sum(int(r['returns'])>0 for r in subset)==summary['needed'], 'Count of returns')
        require(sum(int(r['windowDepth'])>int(r['bound']) for r in subset)==summary['above'], 'Number at depth bound')
    print('Checked',len(rows),'lesson trees and',sum(int(r['exact']) for r in rows),'leaves by searching for the next full copy.')


def routes():
    data = json.loads((results/'rhythm-routes.json').read_text())
    seen = set()
    require(len(data['lessons']) == 2 and len(data['results']) == 24, 'Unexpected route count')
    for item in data['lessons']+data['results']:
        unit = item['unit']
        trace = item['trace']
        require(unit in ['01010','0101001'] and item['presses']==len(trace), 'Unknown example')
        now = 0
        start = None
        for step in trace:
            if step['id']=='wake':
                require(step['ms']==0 and now==0, 'Unexpected wake cost')
                continue
            k = step['k']
            now += 1125 if k == 0 else 1600*k+1450
            if start is None:
                start = step['ms']-now
            require(now==step['ms']-start, 'A scan interval differs')
        require(now == item['ms'], 'Wrong total duration')
        if 'n' in item:
            key = (unit,item['method'],item['n'])
            require(key not in seen and trace[0]['id']=='wake' and trace[-1]['id']=='commit', 'Missing route boundary')
            seen.add(key)
            require(item['goal']==(unit*10)[:item['n']], 'Wrong target positions')
        else:
            require(item['learned']['rhythm']==unit and trace[0]['id']=='teach-rhythm'
                    and trace[2]['id']=='save-rhythm', 'Wrong taught rule')
    require(seen == {(u,m,n) for u in ('01010','0101001') for m in ('manual','pairs','repeat','recheck')
                     for n in (12,24,48)}, 'Missing paired routes')
    print('Checked every reported scan window, two lessons and 24 editing routes.')


if __name__=='__main__':
    routes()
    answers()
