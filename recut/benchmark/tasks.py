"""Independent public requests and private intentions, using only Python."""
from fractions import Fraction
from itertools import accumulate
from random import Random
import json

SEED = 12026073
N_REPAIR = 160
N_TIMING = 144


def positive(a, b):
    return int(Fraction(a, b) + Fraction(1, 2))


def scale(weights, n, blocks):
    # Integrate a piecewise-linear cumulative emphasis map over each
    # destination shot. Use rational arithmetic, independent of the JS SDK.
    m = len(weights)
    p = [0] + list(accumulate(weights))

    def value(i):
        j, remainder = divmod(i * m, n)
        return p[j] * n + (weights[j] * remainder if j < m else 0)

    d = []
    for left, right, budget in blocks:
        q = [positive(budget * (value(k) - value(left)), value(right) - value(left))
             for k in range(left, right+1)]
        d += [b-a for a, b in zip(q, q[1:])]
    return d


def uniform(rng, spans, target):
    # Independent sampler over positive bounded compositions. A one-to-one
    # representation is a strictly increasing list of internal boundaries.
    for _ in range(5000):
        t = [0] + sorted(rng.sample(range(1, target), len(spans)-1)) + [target]
        d = [b-a for a, b in zip(t, t[1:])]
        if all(x <= m for x, m in zip(d, spans)):
            return d
    raise RuntimeError('Check the sampler settings.')


def dialogue_tasks():
    rng = Random(SEED)
    for case in range(N_TIMING):
        n = 4 + case % 8
        m = rng.choice([l for l in range(3, 10) if l != n])
        spans = [rng.randrange(132, 245) for _ in range(n)]
        lesson = [rng.randint(3, 14) for _ in range(m)]
        unrelated = [rng.randint(3, 14) for _ in range(rng.randint(3, 9))]
        while True:
            target = n * rng.randint(29, 62) + rng.randrange(n)
            nominal = scale(lesson, n, [(0, n, target)])
            if all(6 < k <= b-6 for k, b in zip(nominal, spans)):
                break
        rules = []
        blocks = [(0, n, target)]
        if (case // 8) % 3 == 0:
            k = rng.randint(2, n-2)
            cue = sum(nominal[:k])
            rules.append(dict(kind='cut', i=k-1, at=cue))
            blocks = [(0, k, cue), (k, n, target-cue)]
        public = dict(spans=spans, target=target, rules=rules)

        def perturb(size):
            left, right, _ = rng.choice(blocks)
            choices = [(a, b) for a in range(left, right) for b in range(left, right)
                       if a != b and nominal[a] > size and spans[b] - nominal[b] >= size]
            if not choices:
                return perturb(size-1)
            i, j = rng.choice(choices)
            d = nominal.copy()
            d[i] -= size
            d[j] += size
            return d

        def alternative(b):
            d = scale(b, n, blocks)
            # Saturate locally and give the debt to other material in the
            # same interval. Never consult the editor for private timings.
            for l, r, budget in blocks:
                d[l:r] = [min(m, max(1, k)) for m, k in zip(spans[l:r], d[l:r])]
                while sum(d[l:r]) != budget:
                    sign = 1 if sum(d[l:r]) < budget else -1
                    j = rng.choice([j for j in range(l, r) if 1 <= d[j]+sign <= spans[j]])
                    d[j] += sign
            return d

        wild = []
        for l, r, budget in blocks:
            wild.extend(uniform(rng, spans[l:r], budget))
        private = dict(transfer=nominal, revision=perturb(rng.randint(3, 16)),
                       reversed=alternative(lesson[::-1]), arbitrary=wild,
                       single=perturb(1), unrelated=alternative(unrelated))
        for family, secret in private.items():
            yield dict(task='timing', case=case, family=family, spec=public, lesson=lesson, secret=secret)


def repair_tasks(seed=SEED+1, count=N_REPAIR):
    rng = Random(seed)
    for case in range(count):
        n = rng.randint(4, 12)
        m = [rng.randint(36, 224) for _ in range(n)]
        lengths = [rng.randint(10, b) for b in m]
        starts = [0] + list(accumulate(lengths))
        lefts = [rng.randint(0, b-d) for b, d in zip(m, lengths)]
        old = [{'from': f, 'to': f+d, 'at': t} for f, d, t in zip(lefts, lengths, starts)]
        target = sum(lengths)
        i = rng.randrange(n//2)
        requested = rng.choice([k for k in range(1, m[i]+1) if k != lengths[i]])
        span = dict(kind='span', i=i, lo=requested, hi=requested)
        j = rng.randint(1, n-2)
        cue = dict(kind='pin', i=j, frame=rng.randrange(m[j]), at=rng.randrange(target))
        hold = dict(kind='hold', i=n-1, to=old[-1]['to'])
        hold['from'] = old[-1]['from']
        changed = rng.choice([t for t in range(1, sum(m)+1) if t != target])
        for family, rules, total in [('length', [span], target), ('cue', [cue], target),
                                     ('budget', [], changed), ('ending', [cue, hold], target)]:
            yield dict(task='repair', case=case, family=family,
                       spec=dict(spans=m, target=total, rules=rules), old=old)


def tasks():
    yield from repair_tasks()
    yield from dialogue_tasks()


if __name__ == '__main__':
    for task in tasks():
        print(json.dumps(task, separators=(',', ':')))
