"""Recompute clean routes, single-answer fault counts, and pair timings in Python.

The Node study replays every injected route through the production logic. Here
we use a closed-form calculation for faults in pairs. Whole replies can be
wrong even when only one of the reported positions differs. No human data.
"""
from collections import Counter
import csv
import json
from pathlib import Path
from check_pairs import layout, require, verify

root = Path('research/results')


def read(name):
    with (root / (name+'.csv')).open(newline='') as stream:
        return list(csv.DictReader(stream))


def midpoint(j, step=1600, extra=650):
    return step*j + step//2 + (extra if j else extra//2)


def check_fields(row, **expected):
    for key, value in expected.items():
        require(row[key] == str(value), f"Case {row['id']} {key} {row[key]} != {value}")


def group_cost(initial, goal, method):
    """Process truthful reports under the predeclared screen order."""
    n = len(initial)
    w, wanted = (1 if method == 'one' else 3), (1 if method == 'once' else 2)
    values = list(initial)
    left = [wanted]*n
    forks = delay = seen = answers = 0
    while sum(left):
        pending = [i for i, x in enumerate(left) if x]
        if method == 'fixed':
            ids = [i for i in pending if i//3 == pending[0]//3]
        else:
            ids = sorted(sorted(pending, key=lambda i: -left[i])[:w])
        mistakes = [i for i in ids if values[i] != goal[i]]
        if method == 'pooled':
            forks += len(ids) - len(mistakes) + bool(mistakes)
        if mistakes:
            i = mistakes[0]
            values[i] = goal[i]
            left[i] -= 1
            delay += midpoint(ids.index(i)+1)
        else:
            for i in ids:
                left[i] -= 1
            delay += midpoint(0)
        answers += 1
        seen += len(ids)
    h = sum(a != b for a, b in zip(initial, goal))
    floor = h + max(wanted - int(h == n), (wanted*n - h + w - 1)//w)
    require(answers >= floor and (method == 'fixed' or answers == floor), 'Wrong bound')
    return dict(n=n, diff=h, min=floor, answers=answers, seen=seen, ms=delay, forks=forks,
                exact=1, errors=0, unfinished=0, withReading=delay+1000*seen)


def check_groups():
    records = read('proofread')
    require(len(records) == 1344*4, 'Wrong number of grouped records')
    methods = ['one','fixed','pooled','once']
    for j, row in enumerate(records):
        method = methods[j % 4]
        check_fields(row, id=j//4, method=method, **group_cost(row['initial'], row['goal'], method))
    for group in json.loads((root/'proofread.json').read_text())['groups']:
        key = group['group']
        rows = [r for r in records if r['method'] == group['method'] and
                (key == 'all' or r['group'] == key or key == 'outside' and r['inside'] == '0')]
        require(len(rows) == group['count'] > 0, 'Wrong subgroup count')
        for field in ('answers','min','seen','ms','withReading','forks','exact','errors','unfinished','forkAnswers'):
            require(sum(int(r[field]) for r in rows) == group[field], f'Wrong grouped total for {field}')
        require(max(int(r['worst']) for r in rows) == group['worst'], 'Wrong worst path')
    print('Grouped reports, clean choices, counts, lower bounds and scan times checked for', len(records), 'rows.')
    return records


def pair_cost(initial, goal):
    a = [int(v) for v in initial]
    b = [int(v) for v in goal]
    n = len(a)
    answers = layout(a, False)
    ranks, visits = [], [[] for _ in a]
    for j, positions in enumerate(answers):
        code = 0
        for k, i in enumerate(positions):
            if not visits[i] and a[i] != b[i]:
                code += 1 << k
            visits[i].append((j, k))
        ranks.append(code)
    require(all(len(r) == 2 for r in visits), 'Bad exposure count')
    delay = sum(map(midpoint, ranks))
    length = len(ranks)
    faults = ties = affected_ms = 0
    for j, positions in enumerate(answers):
        for flip in range(1, 2**len(positions)):
            # A false report alters only its own cost, the prediction when
            # an affected item next appears, and a possible final tie.
            delta = midpoint(ranks[j] ^ flip) - midpoint(ranks[j])
            future = Counter()
            wrong = []
            for bit, i in enumerate(positions):
                if not flip & (1 << bit):
                    continue
                wrong.append(i)
                nxt, row = visits[i][-1]
                if nxt > j:
                    future[nxt] += 1 << row
            for t, change in future.items():
                delta += midpoint(ranks[t] ^ change) - midpoint(ranks[t])
            if len(wrong) == 1 or n == 2:
                # One dissent leaves two explanations. Two dissents on
                # different partner edges identify the single bad reply.
                rank = sum(1 << k for k, i in enumerate(sorted(wrong)) if visits[i][-1][0] == j)
                delta += midpoint(rank)
                ties += 1
            faults += 1
            affected_ms += delay + delta
    h = sum(x != y for x, y in zip(a, b))
    single = (2*n-h)*midpoint(0) + h*midpoint(1)
    grouped = group_cost(initial, goal, 'pooled')
    return dict(n=n, diff=h, answers=length, seen=2*n, ms=delay, miss=delay+(6 if n == 1 else 8)*1600+650,
                single=2*n, oneMs=single, oneMiss=single+6*1600+650, grouped=grouped['answers'],
                groupMs=grouped['ms'], groupSeen=grouped['seen'], groupMiss=grouped['ms']+(min(n,3)+5)*1600+650,
                forks=faults, failed=0, ties=ties, worst=length+1, slipAnswers=length*faults+ties,
                slipMs=affected_ms, **{'rank'+str(k): ranks.count(k) for k in range(4)})


def check_pairs(grouped):
    rows = read('pairs')
    summary = json.loads((root/'pairs.json').read_text())
    require(len(rows) == 1944 and summary['seed'] == 728351, 'Wrong sample')
    for j, row in enumerate(rows):
        if j < 1344:
            prior = grouped[4*j+2]
            for key in ('group','initial','goal','inside'):
                require(row[key] == prior[key], 'Development case differs')
        else:
            require(row['group'] == 'held' and len(row['goal']) == (j-1344)//10+1, 'Held-out case differs')
        check_fields(row, id=j, **pair_cost(row['initial'], row['goal']))
    for group in summary['groups']:
        name = group['group']
        part = [r for r in rows if name == 'all' or name == r['group']
                or name == 'outside' and r['inside'] == '0' or name == 'development' and r['group'] != 'held']
        require(len(part) == group['count'] > 0, 'Missing cases')
        require(name != 'outside' or len(part) == 253, 'Missing challenge cases')
        for field in ('n','diff','answers','ms','seen','miss','single','oneMs','oneMiss','grouped','groupMs','groupSeen',
                      'groupMiss','forks','failed','ties','slipAnswers','slipMs'):
            require(sum(int(r[field]) for r in part) == group[field], f'Wrong pair sum {field}')
        require(max(int(r['worst']) for r in part) == group['longest'], 'Wrong longest path')
        require(group['pairedQuestions'] == sum(int(r['answers']) for r in part if int(r['n']) > 1), 'Wrong pair count')
        for ref, ms, miss, seen, votes in [('vsSingle','oneMs','oneMiss','seen','single'),
                                            ('vsGrouped','groupMs','groupMiss','groupSeen','grouped')]:
            for key, x, y, penalty in [('answers','answers',votes,False), ('ms','ms',ms,False),
                                       ('firstMiss','miss',miss,False), ('pairsMiss','miss',ms,False),
                                       ('extraPerItem','ms',ms,True)]:
                diffs = [int(r[x])-int(r[y])+int(penalty)*1000*(int(r['seen'])-int(r[seen])) for r in part]
                require(group[ref][key] == {'better':sum(v < 0 for v in diffs), 'equal':diffs.count(0),
                    'worse':sum(v > 0 for v in diffs), 'largestLoss':max(diffs), 'sumDelta':sum(diffs)}, 'Wrong comparison '+key)
            overhead = (group[ms]-group['ms'])/sum(int(r['answers']) for r in part if int(r['n']) > 1)
            require(abs(overhead-group[ref]['overheadPerPair']) < 1e-9, 'Wrong break-even value')
    require(len(summary['profiles']) == 36, 'Missing scan profile')
    for p in summary['profiles']:
        rates = [midpoint(j,p['step'],p['extra']) for j in range(4)]
        pair = [sum(rates[j]*int(r['rank'+str(j)]) for j in range(4)) for r in rows]
        one = [int(r['single'])*rates[0]+int(r['diff'])*(rates[1]-rates[0]) for r in rows]
        diff = [x-y for x,y in zip(pair,one)]
        require(p['cost'] == rates and p['cases'] == len(rows) and p['pairs'] == sum(pair)
                and p['one'] == sum(one) and p['equal'] == diff.count(0) and p['slower'] == 0
                and p['maxLoss'] == max(diff) <= 0, 'Timing profile mismatch')
    print('Pair routes and closed-form fault costs checked for', len(rows), 'cases and',
          sum(int(r['forks']) for r in rows), 'wrong replies. All 36 pace profiles checked.')


def check_reader():
    for n in range(1, 7):
        a = [i % 2 for i in range(n)]
        for single in [True,False]:
            edges = layout(a,single)
            for j, pos in enumerate(edges):
                for flip in range(1, 2**len(pos)):
                    steps = [{'page':page, 'values':[a[i] for i in page]} for page in edges]
                    wrong = []
                    for bit, i in enumerate(pos):
                        if (1 << bit) & flip:
                            steps[j]['values'][bit] ^= 1
                            wrong.append(i)
                    if len(wrong) == 1 or n == 2:
                        steps.append({'page':sorted(wrong),'values':[a[i] for i in sorted(wrong)]})
                    record = dict(format='one-button.pairs/1', initial=[1-x for x in a], single=single, steps=steps, result=a)
                    require(verify(record,record['initial'],single) == a, 'Independent reader failed')
    for bad in [dict(record, result=[1-x for x in a]),dict(record,approve=True),dict(record,single=1),
                dict(record,steps=steps[:-1]),dict(record,initial=[None]*n)]:
        try:
            verify(bad)
        except ValueError:
            continue
        raise ValueError('Invalid example accepted')
    print('Reader faults and invalid example checks passed.')


if __name__ == '__main__':
    check_reader()
    check_pairs(check_groups())
