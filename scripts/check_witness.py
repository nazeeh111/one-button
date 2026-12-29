"""Verify exported selection checks and independently audit the published simulation.

With a file, verify internal consistency only. A real host must independently
supply its own alternatives and desired error budget. Never use an answer check
to execute a change or establish the identity of a person.
"""
import collections
import csv
import itertools
import json
from pathlib import Path
import sys


def require(test, message):
    if not test:
        raise ValueError(message)


def compatible(masks, answers, allowance):
    return [m for m in masks if sum((m[i] == '1') != flag for i, flag in answers) <= allowance]


def verify(proof, alternatives=None, allowance=None):
    require(set(proof) == {'format', 'alternatives', 'answers', 'allowance', 'selected'}
            and proof['format'] == 'one-button.witness/1', 'Unexpected file structure')
    masks, budget, answers = proof['alternatives'], proof['allowance'], proof['answers']
    require(type(masks) is list and 1 <= len(masks) <= 24
            and all(type(x) is str and 1 <= len(x) <= 256 and not set(x) - set('01') for x in masks)
            and len(set(masks)) == len(masks) and len(set(map(len, masks))) == 1, 'Invalid alternatives')
    require(type(budget) is int and budget in [0, 1], 'Invalid error allowance')
    require(type(answers) is list and len(answers) <= 48 and all(
        type(x) is list and len(x) == 2 and type(x[0]) is int and 0 <= x[0] < len(masks[0])
        and type(x[1]) is bool for x in answers), 'Invalid answers')
    require(alternatives is None or masks == alternatives, 'Different expected effects')
    require(allowance is None or allowance == budget, 'Different error allowance')
    require(compatible(masks, answers, budget) == [proof['selected']], 'Ambiguous or incorrect selection')
    return proof['selected']


def shortest(masks, target, allowance):
    # Brute force over sorted multisets, no branching heuristic or memoization.
    for n in range((len(target)-1)*(allowance+1)+1):
        for positions in itertools.combinations_with_replacement(range(len(target)), n):
            if all(sum(target[i] != m[i] for i in positions) > allowance for m in masks if m != target):
                return n
    raise ValueError('Failed to distinguish a mask')


def replay(masks, policy, goal, route, flip=None):
    path = route['path']
    observed = [(abs(x)-1, x > 0) for x in path]
    require(all(0 <= i < len(goal) for i, f in observed), 'Invalid index')
    wrong = [j for j, (i, f) in enumerate(observed) if (goal[i] == '1') != f]
    require(wrong == ([] if flip is None else [flip]), 'Incorrect error injection')
    if policy == 'twice':
        combined = []
        j = 0
        while j < len(path):
            ask = 2 if path[j] == path[j+1] else 3
            group = path[j:j+ask]
            require(len(group) == ask and len(set(map(abs, group))) == 1, 'Invalid repetition')
            combined.append((abs(group[0])-1, sum(group) > 0))
            j += ask
        observed = combined
    left = compatible(masks, observed, int(policy in ['slip', 'unaided']))
    require(len(left) <= 1 and (left or [None])[0] == route['final'], 'Bad transcript verdict')
    return int(route['final'] == goal)


def audit():
    folder = Path('research/results')
    data = [json.loads(s) for s in (folder/'checks.jsonl').read_text().splitlines()]
    summary = json.loads((folder/'checks.json').read_text())
    require(len(data) == summary['films'] == 288, 'Wrong run count')
    counts = collections.Counter()
    with (folder/'checks.csv').open() as fp:
        lines = list(csv.DictReader(fp))
    table = {(int(r['trial']), r['arm'], r['policy']):r for r in lines}
    require(len(lines) == len(table) == 288*12, 'Bad table')
    for i, r in enumerate(data):
        width, masks = r['width'], r['masks']
        require(i == r['trial'] and width == (6, 12, 24)[i//96], 'Trial numbering changed')
        require(len(masks) == len(set(masks)) and all(len(m) == width for m in masks), 'Mask widths')
        require(r['stable'] in masks and r['changed'] in masks, 'Missing test target')
        require(set(r['paths']) == {'stable','changed','arbitrary'}, 'Missing study arm')
        for arm, methods in r['paths'].items():
            goal = r[arm]
            names = {'quick','slip'} if arm == 'arbitrary' else {'quick','fresh','slip','twice','unaided'}
            require(set(methods) == names, 'Missing study policy')
            for name, route in methods.items():
                exact = replay(masks, name, goal, route)
                n = len(route['path'])
                branches = route['branches']
                protected = arm != 'arbitrary' and name in ['slip','twice','unaided']
                require(len(branches) == (n if protected else 0), 'Missing error positions')
                errors = 0
                for j, branch in enumerate(branches):
                    require(branch['path'][:j] == route['path'][:j] and branch['path'][j] == -route['path'][j],
                            'Wrong fork of original transcript')
                    errors += 1 - replay(masks, name, goal, branch, j)
                sizes = [len(b['path']) for b in branches]
                row = table[i, arm, name]
                numeric = dict(width=width, questions=n, exact=exact, branches=len(branches), errors=errors,
                               checks=sum(sizes), worst=max([n]+sizes))
                require(all(int(row[k]) == v for k,v in numeric.items()), 'Table disagrees with paths')
                require(row['inside'] == str(goal in masks).lower() and
                        row['same'] == str(r['stable'] == r['changed']).lower(), 'Wrong subset flags')
                if name == 'slip':
                    counts['slip flipped paths'] += len(branches)
                    counts['slip flipped misses'] += errors
                    counts['slip ordinary exact' if arm != 'arbitrary' else 'arbitrary exact'] += exact
                    if arm == 'arbitrary' and goal not in masks:
                        counts['outside'] += 1
                        counts['outside with apparent answer'] += int(route['final'] is not None)
                if width == 6 and arm == 'stable' and name in ['quick','slip']:
                    require(n == shortest(masks, goal, int(name == 'slip')), 'Longer than a minimum certificate')
                    counts['brute force matches'] += 1
        stable = r['paths']['stable']
        savings = 2*len(stable['quick']['path']) - len(stable['slip']['path'])
        counts['saved over two quick checks'] += savings
        counts['strict savings'] += int(savings > 0)
    for a in summary['arms']:
        rows = [r for r in lines if (not a['width'] or int(r['width']) == a['width'])
                and r['arm'] == a['arm'] and r['policy'] == a['policy']]
        sub = a.get('subset')
        if sub:
            key = 'inside' if sub in ['inside','outside'] else 'same'
            flag = sub in ['inside','same']
            rows = [r for r in rows if (r[key] == 'true') == flag]
        require(len(rows) == a['sessions'], 'Wrong sample count')
        for stat, field in [('exact','exact'),('answers','questions'),('flips','branches'),
                            ('errors','errors'),('answersWithFlip','checks')]:
            require(a[stat] == sum(int(r[field]) for r in rows), 'Wrong total')
        require(abs(a['mean']-a['answers']/len(rows)) <= .00005001, 'Mean cost')
        require(a['maximum'] == max(int(r['questions']) for r in rows)
                and a['longest'] == max(int(r['worst']) for r in rows), 'Wrong maximum')
    print('Checked', len(data), 'films,', len(lines), 'rows,', sum(int(r['branches']) for r in lines), 'flipped paths')
    print(json.dumps(counts, sort_keys=True, indent=2))


if __name__ == '__main__':
    if len(sys.argv) == 2:
        path = Path(sys.argv[1])
        require(path.stat().st_size <= 65536, 'Unexpected file size')
        chosen = verify(json.loads(path.read_text()))
        print('Consistent within the supplied alternatives. Selected positions start at 1.')
        print([i+1 for i, bit in enumerate(chosen) if bit == '1'])
    else:
        audit()
