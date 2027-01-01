"""Independent online prediction and scheduling audit.

node desktop/Research/quick-score.js --trace | python3 -B desktop/Research/quick-audit.py
"""
from collections import Counter, defaultdict
from functools import lru_cache
import json
import math
from pathlib import Path
import re
from statistics import mean
import sys
import unicodedata

data=json.loads(Path(__file__).with_name("quick-results.json").read_text())
modes=["list","recent","frequency","first","suffix","change","fixed","combined","ideal"]
cases=["pair","chain","reverse","transpose","repeat","cycle","temptation","unrelated"]
assert modes == data["policies"]
def add(a,b):
    return [x+y for x,y in zip(a,b,strict=True)]
def cost(path,review=0):
    return [len(path),review*1600+sum(500+1600*i+650*(i>0) for i,_ in path),
            sum(500*max(0,n-2) for _,n in path)]

setup=cost([(0,1),(5,7),(0,7),(1,2)])
assert data["setup"]==setup
@lru_cache(None)
def tree(n,target):
    steps=[]
    while n>1:
        groups=min(n,5)
        a,extra=divmod(n,groups)
        size=[a+int(j<extra) for j in range(groups)]
        for i,width in enumerate(size):
            if target<width:
                steps.append((i,groups+1+bool(steps)))
                n=width
                break
            target-=width
    return steps

@lru_cache(None)
def table(n):
    paths=[tree(n,i) for i in range(n)]
    base=[cost(path)[1] for path in paths]
    later=[[cost([(path[0][0]+(path[0][0]>=slot),7),*path[1:]])[1] for path in paths] for slot in range(1,6)]
    assert all(0<=x-y<=1600 for row in later for x,y in zip(row,base))
    return base,later

def best(n,weights):
    if not weights:
        return -1,0
    # Directly integrate every possible intended command, including the
    # uniform surprise probability. The target is never read here.
    total=sum(weights.values())
    mass=[total+4*n*weights[i] for i in range(n)]
    normal,waiting=table(n)
    maximum=(0,0,0)
    for i in weights:
        for j,times in enumerate(waiting,1):
            cue=cost([(j,7)])[1]
            if cue>=normal[i]:
                continue
            saving=sum(p*(prior-(cue if row==i else shifted)-500)
                       for row,(p,prior,shifted) in enumerate(zip(mass,normal,times)))
            if saving>0:
                maximum=max(maximum,(saving,j,-i))
    return -maximum[2] if maximum[1] else -1,maximum[1]

@lru_cache(None)
def terms(text):
    return frozenset(re.findall(r"[^\W\d_]+|\d+",unicodedata.normalize("NFKC",text).lower()))

def forecasts(labels,h):
    words=[terms(x) for x in labels]
    assert len(words)==len(set(words))
    indexes={w:i for i,w in enumerate(words)}
    last=h[-1] if h else None
    recent=Counter([indexes[last]]) if last in indexes else Counter()
    frequency=Counter(indexes[w] for w in h if w in indexes)
    continuation=defaultdict(list)
    changes=Counter()
    for j,(a,b) in enumerate(zip(h,h[1:])):
        if last==a:
            if b in indexes:
                length=max(d for d in range(1,min(j+1,4)+1) if h[j+1-d:j+1]==h[-d:])
                continuation[length].append(indexes[b])
            continue
        source=a-b
        destination=b-a
        if a&b and source and destination and source<last and not destination&last:
            y=(last-source)|destination
            if y in indexes:
                changes[indexes[y]]+=1
    total=changes.copy()
    markov=Counter()
    for depth,ids in continuation.items():
        markov.update(ids)
        for i in ids:
            total[i]+=2**depth
    biggest=Counter(continuation[max(continuation)]) if continuation else Counter()
    same_depth=2**max(continuation) if continuation else 1
    longest=Counter({k:v*same_depth for k,v in biggest.items()})
    fixed=(min(total,key=lambda k:(-total[k],k)),1) if total else (-1,0)
    all_votes=dict(recent=recent,frequency=frequency,first=markov or recent,suffix=longest,change=changes,combined=total)
    return {**{k:best(len(labels),v) for k,v in all_votes.items()},"list":(-1,0),"fixed":fixed}

def point(n,correct,hint):
    guess,slot=hint
    original=tree(n,correct)
    group,count=original[0]
    route=original
    hit=guess==correct
    used=False
    extra=0
    if slot:
        route=[(group+(group>=slot),count+1),*route[1:]]
        extra=cost(route)[1]-cost(original)[1]
        if hit and cost([(slot,7)])[1]<cost(original)[1]:
            route=[(slot,count+1)]
            used=True
    c=cost([(0,1),(0,7),*route,(1,5)],1)
    return c,hit,used,extra

traces=iter(sys.stdin)
ledger=defaultdict(list)
for r in range(96):
    for case in cases:
        history=[]
        book={k:[] for k in modes}
        for turn in range(24):
            run,name,target,labels,receipt=json.loads(next(traces))
            assert run==r and case==name
            n=len(labels)
            assert n==[24,48,72,96][r%4]
            guesses=forecasts(labels,history[-8:])
            guesses["ideal"]=(target,1) if cost(tree(n,target))[1]>3250 else (-1,0)
            new=terms(labels[target]) not in history
            for mode in modes:
                guess=guesses[mode]
                amounts,hit,used,extra=point(n,target,guess)
                assert [*guess,*amounts]==receipt[mode], (run,name,turn,mode,guess,amounts,receipt[mode])
                book[mode].append((guess[1]>0,hit,used,new,hit and new,extra,amounts))
            history.append(terms(labels[target]))
        ledger[case].append(book)
        ledger["all"].append(book)
assert next(traces,None) is None

def compare(rows,reported):
    for actual,desired in zip([mean(x[0] for x in rows),mean(x[1] for x in rows)/1000,
                               mean(x[1]+x[2] for x in rows)/1000],reported,strict=True):
        assert abs(actual-desired)<=0.0005001,(actual,desired)
for case,sessions in ledger.items():
    for mode in modes:
        target=data[case][mode]
        session_costs=[]
        gains=[]
        delays=0
        for s in sessions:
            totals=[0,0,0] if mode in ("list","ideal") else setup
            for trial,ref in zip(s[mode],s["list"]):
                totals=add(totals,trial[-1])
                delays+=trial[-1][1]>ref[-1][1]
            gains.append(sum(t[-1][1] for t in s["list"])-totals[1])
            session_costs.append(totals)
        assert min(gains)/1000==target["worst"]["gain"]
        assert sum(g>0 for g in gains)==target["ahead"]
        assert sum(g<0 for g in gains)==target["slower"]
        assert delays==target["delayed"]
        compare(session_costs,target["session"])
        everything=[trial for s in sessions for trial in s[mode]]
        compare([t[-1] for t in everything],target["warm"])
        assert sorted(t[-1][1] for t in everything)[math.ceil(.95*len(everything))-1]/1000==target["p95"]
        for i,field in enumerate(["offered","right","used","novel","novelHits","maxExtra"]):
            operation=max if i==5 else sum
            assert operation(t[i] for t in everything)==target[field]
print("Verified all 18,432 decisions, 9 policies, 165,888 switch paths and every published timing aggregate.")
