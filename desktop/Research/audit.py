"""Independent Python replay for the ordered desktop menus. Standard library only.

Regenerate the requests, independently optimize the partitions, trace each
selection to a leaf and verify every column of both published files.
"""
import csv
from functools import lru_cache
from itertools import accumulate
from pathlib import Path
from random import Random

HERE = Path(__file__).resolve().parent
SIZES = 6, 12, 20, 30, 45
TASKS = "familiar", "shift", "uniform", "surprise"
METHODS = "flat", "fixed", "popular", "equal", "strict", "guided", "free"
MASK = 2**32 - 1
CONFIRM = 3050


def check(condition, message):
    if not condition:
        raise ValueError(message)


def randoms():
    x = 709031
    while True:
        x = (x + 0x6D2B79F5) & MASK
        t = ((x ^ (x >> 15)) * (x | 1)) & MASK
        t ^= (t + (t ^ (t >> 7)) * (t | 61)) & MASK
        yield (t ^ (t >> 14)) / 2**32


def requests(n, task, source):
    def choose(k):
        return int(k * next(source))

    hot = choose(n)
    counts = [0] * n
    for t in range(80):
        if task == "uniform":
            selected = choose(n)
        elif task == "surprise":
            lowest = min(counts)
            equal = [i for i, level in enumerate(counts) if level == lowest]
            selected = equal[choose(len(equal))]
        else:
            if task == "shift" and t == 40:
                hot = (hot + n // 2) % n
            selected = hot if next(source) < .80 else choose(n)
        counts[selected] += 1
        yield selected


def time(slot):
    return 1125 if slot == 0 else 1450 + 1600 * slot


def fixed(n, origin=0):
    if n == 1:
        return origin
    k = min(5, n)
    a, b = divmod(n, k)
    return tuple(fixed(a + (i < b), origin + i*a + min(i, b)) for i in range(k))


def paths(tree):
    # Represent a menu by a tuple of its groups' exclusive end indices.
    def stop(sub):
        return sub + 1 if isinstance(sub, int) else stop(sub[-1])

    records = []

    def descend(node, ms, screens, ranges):
        if isinstance(node, int):
            check(node == len(records), "skipped, reordered or duplicated leaf")
            records.append((ms, screens))
            return
        check(2 <= len(node) <= 5, "incorrect arity")
        ends = tuple(map(stop, node))
        start = len(records)
        for index, child in enumerate(node):
            descend(child, ms + time(index), screens + ((ranges, ends),),
                    ranges + ((start, ends[index]),))
            start = ends[index]

    descend(tree, 0, (), ())
    return records


class Optimize:
    """Enumerate ordered partitions through a graph of suffix subproblems.

    States are reusable across weight choices. For unconstrained optimization
    the accumulated time is irrelevant and all those states can be merged.
    """
    def __init__(self, n, caps):
        self.caps = caps
        self.nodes = [None]

        @lru_cache(None)
        def suffix(start, end, remaining, height, used):
            if start == end:
                return 0
            if remaining == 0 or end-start > remaining*5**(height-1):
                return None
            slot = 5 - remaining
            elapsed = used + time(slot) if caps else 0
            if caps and elapsed > caps[start]:
                return None
            possibilities = []
            for length in range(1, min(5**(height-1), end-start) + 1):
                stop = start+length
                if stop == end and slot == 0:
                    continue
                rest = suffix(stop, end, remaining-1, height, used)
                if rest is None:
                    continue
                branch = 0 if length == 1 else suffix(start, stop, 5, height-1, elapsed)
                if branch is not None:
                    possibilities.append((stop, branch, rest))
            if not possibilities:
                return None
            self.nodes.append((start, time(slot), possibilities))
            return len(self.nodes)-1

        self.root = suffix(0, n, 5, 2 if n <= 25 else 3, 0)
        check(self.root is not None, "no feasible menu")
        suffix.cache_clear()
        self.nodes[0] = 0, 0, ()

    def layout(self, counts):
        prefix = list(accumulate((1+8*x for x in counts), initial=0))
        costs = [0]
        choices = [None]
        for a, price, options in self.nodes[1:]:
            best = 10**18
            for edge in options:
                b, child, rest = edge
                cost = (prefix[b]-prefix[a])*price + costs[child] + costs[rest]
                # First optimum gives the smallest first group, recursively.
                if cost < best:
                    best, selected = cost, edge
            costs.append(best)
            choices.append(selected)

        def branch(i):
            children = []
            while i:
                start = self.nodes[i][0]
                _, down, i = choices[i]
                children.append(branch(down) if down else start)
            return tuple(children)

        routes = paths(branch(self.root))
        check(len(routes) == len(counts), "coverage")
        if self.caps:
            check(all(ms <= cap for (ms, _), cap in zip(routes, self.caps)), "violated cap")
        return routes


def summary(items):
    times = [v[0] for v in items]
    diffs = [actual - base for actual, _, base, _ in items]
    total = sum(times) + CONFIRM*len(items)
    screens = sum(v[3] for v in items)
    return [len(items), total, len(items)+sum(v[1] for v in items),
            sum(x < 0 for x in diffs), sum(x > 0 for x in diffs),
            sum(max(0,x) for x in diffs), max(0,max(diffs)), max(times),
            screens, total + 1000*screens]


def replay(n, goals, fixed_paths, even, solvers):
    counts = [0]*n
    history = {}
    previous = None
    logs = {method: [] for method in METHODS}
    for g in goals:
        baseline, steps = fixed_paths[g]
        ranked = sorted(range(n), key=lambda i: -counts[i])
        logs["flat"].append((time(g), 1, baseline, 0))
        logs["fixed"].append((baseline, len(steps), baseline, 0))
        logs["popular"].append((time(ranked.index(g)), 1, baseline, previous is not None and ranked != previous))
        logs["equal"].append((even[g][0], len(even[g][1]), baseline, 0))
        for name, solver in solvers.items():
            layout = solver.layout(counts)
            ms, trace = layout[g]
            old = history.get(name, layout)[g][1]
            changed = sum(i >= len(old) or screen != old[i] for i, screen in enumerate(trace))
            logs[name].append((ms, len(trace), baseline, changed))
            history[name] = layout
        counts[g] += 1
        previous = ranked
    return {method:summary(entries) for method, entries in logs.items()}


def audit():
    with (HERE/"requests.csv").open() as f:
        requests_rows = list(csv.reader(f))
    with (HERE/"performance.csv").open() as f:
        measures = list(csv.reader(f))
    check(requests_rows.pop(0)==["n","task","session","goals"], "unknown request schema")
    expected="n task session method cases ms presses faster slower total_loss max_loss max_wait changed_screens loaded_ms"
    check(measures.pop(0)==expected.split(), "unknown performance schema")
    check(len(requests_rows)==480 and len(measures)==3360, "missing or extra sessions")
    source = randoms()
    index = 0
    for n in SIZES:
        base = paths(fixed(n))
        solvers = {
            "strict": Optimize(n, [ms for ms, _ in base]),
            "guided": Optimize(n, [ms+1600 for ms, _ in base]),
            "free": Optimize(n, None),
        }
        even = solvers["guided"].layout([0]*n)
        for task in TASKS:
            for session in range(24):
                query = list(requests(n, task, source))
                label = [str(n),task,str(session)]
                check(requests_rows[index]==label+[" ".join(map(str,query))], "wrong goals "+str(label))
                metrics = replay(n, query, base, even, solvers)
                for j, name in enumerate(METHODS):
                    actual = measures[index*7+j]
                    predicted = label + [name] + list(map(str,metrics[name]))
                    check(predicted == actual, f"{predicted} vs. {actual}")
                index += 1
        print(n, "controls verified", flush=True)
    print("Reproduced all 38,400 requests and 3,360 method-by-session rows.")


def report():
    with (HERE/"performance.csv").open() as f:
        rows = list(csv.DictReader(f))
    for task in TASKS:
        groups = {m:[row for row in rows if row["task"]==task and row["method"]==m] for m in METHODS}
        print(task)
        for m, data in groups.items():
            def total(key):
                return sum(int(r[key]) for r in data)
            size = total("cases")
            print("%9s %7.1f ms %5.3f presses %4d faster %4d slower %5d ms worst %7.1f loaded" %
                  (m,total("ms")/size,total("presses")/size,total("faster"),total("slower"),
                   max(int(r["max_loss"]) for r in data),total("loaded_ms")/size))
        # Paired whole-session bootstrap, preserving the five catalog sizes.
        diffs = [int(a["ms"])-int(b["ms"]) for a,b in zip(groups["fixed"], groups["guided"])]
        screens = sum(int(r["changed_screens"]) for r in groups["guided"])
        rng = Random(77)
        estimates = []
        for _ in range(5000):
            value = sum(sum(rng.choices(diffs[start:start+24],k=24)) for start in range(0,len(diffs),24))
            estimates.append(value/(80*len(diffs)))
        estimates.sort()
        print("  Saving %.1f ms. Paired 95%% interval [%.1f, %.1f]. Break-even %.1f ms/change." %
              (sum(diffs)/9600,estimates[125],estimates[4874],sum(diffs)/screens))


if __name__ == "__main__":
    import sys
    if "--report-only" not in sys.argv:
        audit()
    report()
