"""Check switch traces without loading the learner or its menu code.

node desktop/Research/control-score.js --trace | python3 -B desktop/Research/control-audit.py
"""
import json
from itertools import combinations
from pathlib import Path
from statistics import mean
import sys

report = json.loads(Path(__file__).with_name("control-results.json").read_text())
cases = ["subjects", "layout", "distractors", "synonyms", "exception", "reversal"]
policies = ["list", "exact", "word", "shortest", "two", "first", "balanced", "ideal"]
lessons = dict(exact="seed", word="seed", shortest="balanced", two="two", first="first", balanced="balanced")
turns = {k: [] for k in policies}
inputs = {k: [] for k in ["seed", "two", "first", "balanced"]}
lines = iter(sys.stdin)

def price(steps, review):
    # No interval after the selection needs to be purchased.
    presses = len(steps)
    elapsed = sum(500 + row * 1600 + 650 * bool(row) for row, _ in steps) + 1600 * review
    extra = sum(max(0, n - 2) * 500 for _, n in steps)
    return [presses, elapsed, elapsed + extra]

def read_words(label):
    # Every generated label consists of single alphabetic words with spaces.
    assert all(t.isascii() and t.isalpha() for t in label.split())
    return set(label.lower().split())

def match(rule, words):
    return all((w in words) == needed for w, needed in rule)

def explanations(positive, negative):
    required = sorted(set.intersection(*positive))
    forbidden = sorted(set().union(*negative) - set.union(*positive))
    assert required
    choices = [(w, True) for w in required] + [(w, False) for w in forbidden]
    found = []
    for n in range(1, len(choices) + 1):
        for rule in combinations(choices, n):
            if not rule[0][1] or any(s.issubset(rule) for s in found):
                continue
            if not any(match(rule, label) for label in negative):
                found.append(set(rule))
    assert found
    return found

def state(words, rules):
    answers = {match(rule, words) for rule in rules}
    return 1 if len(answers) == 2 else 0 if True in answers else 2

def count(states, wanted):
    out = [0]*8
    for i, s in enumerate(states):
        out[2*s+(i not in wanted)] += 1
    return out

def six(index, n):
    route = []
    while n > 6:
        width = 6
        while 6*width < n:
            width *= 6
        row = index // width
        route.append([row, (n+width-1)//width+1])
        index -= row*width
        n = min(n-row*width, width)
    return route + [[index, n+1]]

def five(index, n):
    result = []
    while n > 1:
        length = min(5, n)
        width, extra = divmod(n, length)
        for row in range(length):
            size = width + (row < extra)
            if index < size:
                result.append([row, length+1+bool(result)])
                n = size
                break
            index -= size
    return result

def verify_train(s, info, policy):
    names = list(map(read_words, s["train"]))
    steps = [[0, 1], [1, 7], [0, 3]] + six(s["seed"], len(names)) + [[1, 3]]
    assert info["chosen"][0] == s["seed"]
    pos, neg = [names[s["seed"]]], []
    used = [s["seed"]]
    while True:
        rules = explanations(pos, neg)
        status = [state(x, rules) for x in names]
        confirmed = status.count(0)
        choices = [i for i, a in enumerate(status) if a == 1]
        if policy == "seed" or (len(used) >= 2 and (policy == "two" or not choices or len(used) == 12)):
            break
        start = confirmed if confirmed <= 3 else 1
        if len(used) == 1:
            # Initially Teach from the list follows Ask and Unsettled.
            which = s["negative"]
            steps += [[start+2, start+7]] + six(which, len(names))
            assert status[which] == 1
        else:
            steps += [[start, start+8]]
            def rank(i):
                n = names[i]
                both = [explanations(pos+[n], neg), explanations(pos, neg+[n])]
                qs = [sum(state(x, rs) == 1 for x in names) for rs in both]
                return max(qs), sum(qs), i
            which = choices[0] if policy == "first" else min(choices, key=rank)
        answer = which in s["positive"]
        (pos if answer else neg).append(names[which])
        steps.append([1 if answer else 2, 7 if len(used)==1 else 8])
        used.append(which)
    assert used == info["chosen"]
    assert steps == info["steps"], (steps, info["steps"])
    assert price(steps, False) == info["cost"]
    assert count(status, s["positive"]) == info["membership"]
    inputs[policy].append(info)
    return rules

def check_screen(s, info, learned, row):
    labels, targets, wanted = row["labels"], row["targets"], row["wanted"]
    words = list(map(read_words, labels))
    assert len(set(labels)) == len(labels) == s["size"]
    assert len(targets) == 12 and sorted(targets) == sorted(wanted * (12 // len(wanted)))
    assert set(policies) == set(row["paths"])
    for policy in policies:
        branch = row["paths"][policy]
        rules = learned.get(lessons.get(policy))
        if policy == "list":
            states = []
        elif policy == "exact":
            states = [0 if t.lower()==s["train"][s["seed"]].lower() else 2 for t in labels]
        elif policy == "word":
            states = [0 if s["verb"].lower() in value else 2 for value in words]
        elif policy == "ideal":
            states = [0 if i in wanted else 2 for i in range(len(labels))]
        else:
            if policy == "shortest":
                rules = rules[:1]
            states = [state(value, rules) for value in words]
        subset = [i for i, a in enumerate(states) if a == 0]
        assert subset == branch["accepted"]
        cells = count(states, wanted)
        assert (cells if states else None) == branch["membership"]
        base = info[lessons[policy]]["cost"] if policy in lessons else [0]*3
        assert base == row["training"].get(policy, [0]*3)
        receipts = []
        for i in targets:
            steps = [[0, 1], [int(bool(states)), 7]]
            if not states:
                steps += five(i, len(labels))
            else:
                m = len(subset)
                visible = m if m <= 3 else 1
                uncertain = 1 in states
                teach = len(info[lessons.get(policy, "seed")]["chosen"]) < 12
                size = visible + 4 + teach + uncertain*(1+teach)
                if i in subset:
                    j = subset.index(i)
                    steps += [[j, size]] if m <= 3 else [[0, size]] + six(j, m)
                else:
                    steps += [[size-3, size]] + six(i, len(labels))
            steps.append([1, 5])
            cost = price(steps, True)
            assert {"cost":cost, "steps":steps} == branch["trials"][str(i)]
            receipts.append(cost)
        misses = sum(i not in subset for i in targets) if states else 0
        turns[policy].append((row["change"], base, cells, receipts, misses))

def close(actual, expected):
    for a, e in zip(actual, expected, strict=True):
        assert abs(a-e) <= 0.0005001, (a,e)

def averages(rows):
    return [mean(col)/d for col,d in zip(zip(*rows), (1,1000,1000))]

for run in range(128):
    event = json.loads(next(lines))
    source, info = event["source"], event["info"]
    assert source["run"] == run
    learned = {k:verify_train(source, v, k) for k,v in info.items()}
    for change in cases:
        page = json.loads(next(lines))
        assert (page["run"], page["change"]) == (run, change)
        check_screen(source, info, learned, page)
assert next(lines, None) is None
for k, seq in inputs.items():
    data = report["teaching"][k]
    close([mean(len(x["chosen"]) for x in seq)], [data["examples"]])
    close(averages([x["cost"] for x in seq]), data["cost"])
    assert list(map(sum, zip(*(x["membership"] for x in seq)))) == data["counts"]
for key in ["all"] + cases:
    for policy, seq in turns.items():
        total, warm, cells = [], [], []
        hist = [0]*13
        ahead = missing = 0
        for (change, base, count_row, trial, misses), baseline in zip(seq, turns["list"]):
            if key != "all" and key != change:
                continue
            cells.append(count_row)
            missing += misses
            warm.extend(trial)
            total.append([x+sum(column) for x,column in zip(base,zip(*trial))])
            delta, first = base[1], 0
            for j, (t, old) in enumerate(zip(trial, baseline[3]), 1):
                delta += t[1]-old[1]
                if delta <= 0 and first == 0:
                    first = j
            ahead += delta < 0
            hist[first] += 1
        row = report[key][policy]
        assert (hist,ahead,missing) == (row["histogram"],row["ahead"],row["fallback"])
        assert list(map(sum,zip(*cells))) == row["counts"]
        close(averages(total), row["total"])
        close(averages(warm), row["warm"])
        assert sorted(x[1] for x in warm)[(95*len(warm)-1)//100]/1000 == row["p95"]
print("Independently checked 512 lessons, 768 screens, 8 policies, 73,728 paths and all cost summaries.")
