"""Independently enumerate analogies and replay every alias. Uses no app code."""
import sys
import json
from pathlib import Path
from functools import lru_cache
from collections import Counter,defaultdict
from itertools import permutations
from unicodedata import normalize,category
import re
from catalogs import menus
from quick_reference import best,tree,cost

guarded="--original" not in sys.argv
file="catalog-guarded.json" if guarded else "catalog-results.json"
published=json.loads(Path(__file__).with_name(file).read_text())
books=menus(Path(sys.argv[1]))
traces=iter(sys.stdin)

def substitutions(labels):
    output=defaultdict(list)
    first={}
    for row,s in enumerate(labels):
        first.setdefault(s,row)
    split={i:s.split(" ") for s,i in first.items()}
    # Compare every pair before looking for a second occurrence. The JS
    # generator instead groups individual splits by their unchanged parts.
    for i,j in permutations(first.values(),2):
        a,b=split[i],split[j]
        for n in range(1,min(len(a),len(b))):
            if a[:n]==b[:n]:
                output[("suffix",tuple(a[n:]),tuple(b[n:]))].append((tuple(a[:n]),i,j))
            if a[-n:]==b[-n:]:
                output[("prefix",tuple(a[:-n]),tuple(b[:-n]))].append((tuple(a[-n:]),i,j))
    return output
changes={k:substitutions(v) for k,v in books.items()}
def analogies(left,right):
    A,B=changes[left],changes[right]
    collected=set()
    for k in A.keys()&B.keys():
        for x,a,b in A[k]:
            for y,c,d in B[k]:
                if x==y:
                    continue
                seen={books[left][a],books[left][b],books[right][c],books[right][d]}
                if len(seen)==4:
                    collected.add((a,b,c,d))
    return sorted(collected)

@lru_cache(None)
def parse(text):
    s=normalize("NFKC",text).lower()
    signs=""
    chunks=[]
    prev=""
    for ch in s:
        kind=category(ch)[0]
        flag="l" if kind in ("L","M") else "n" if kind=="N" else ""
        if flag:
            if flag!=prev:
                chunks.append("")
            chunks[-1]+=ch
        elif ch!="·" and not ch.isspace():
            signs+=ch
        prev=flag
    tokens=frozenset(chunks)
    if not tokens or len(tokens)>12 or max(len(text),len(" ".join(tokens)))>160:
        return frozenset(),None
    if len(signs)>24 or any(category(s)[0]!="P" and category(s)!="Sm" for s in signs):
        return tokens,None
    return tokens,signs

def forecast(names,seen,protect):
    n=len(names)
    if n<=5:
        return [-1,0]
    history=[]
    for item in seen:
        words,marks=parse(item)
        history.append((words,marks if protect else "") if words and (not protect or marks is not None) else None)
    if not history[-1]:
        return [-1,0]
    last,mark=history[-1]
    votes=Counter()
    for j in range(len(history)-1):
        if not history[j] or not history[j+1]:
            continue
        a,first=history[j]
        b,lastmark=history[j+1]
        if first!=mark:
            continue
        if a==last:
            k=1
            while k<=j and history[j-k] and history[j-k]==history[-k-1]:
                k+=1
            weight=2**k
            goal=b
        else:
            remove=a-b
            add=b-a
            if not (a&b and remove and add and remove<last and add.isdisjoint(last)):
                continue
            weight=1
            goal=(last-remove)|add
        matches=[i for i,s in enumerate(names) if parse(s)[0]==goal]
        if len(matches)==1 and (not protect or parse(names[matches[0]])[1]==lastmark):
            votes[matches[0]]+=weight
    return list(best(n,votes))

def empty():
    return dict(n=0,offered=0,hit=0,novel=0,novelOffers=0,novelHits=0,originalWords=0,wrong=0,
                faster=0,slower=0,ordinaryMS=0,chosenMS=0,firstWrong=None,firstNone=None)
def record(counts,forecast,names,history,indices,goal,missing):
    guess,slot=forecast
    answer=indices[3]%180
    offered=guess>=0
    success=offered and not missing and guess==answer
    new=all(parse(x)[0]!=goal for x in history)
    counts["n"]+=1
    counts["offered"]+=offered
    counts["hit"]+=success
    counts["novel"]+=new
    counts["novelOffers"]+=new and offered
    counts["novelHits"]+=new and success
    counts["originalWords"]+=offered and parse(names[guess])[0]==goal
    if offered and not success:
        counts["wrong"]+=1
        if counts["firstWrong"] is None:
            counts["firstWrong"]=[*indices,indices[3]-answer+guess]
    if not offered and counts["firstNone"] is None:
        counts["firstNone"]=list(indices)
    if missing:
        return
    path=tree(len(names),answer)
    ms=cost(path)[1]
    group=path[0][0]
    if success:
        new_ms=cost([(slot,7)])[1]
    elif offered and group>=slot:
        new_ms=cost([(group+1,7),*path[1:]])[1]
    else:
        new_ms=ms
    counts["ordinaryMS"]+=ms
    counts["chosenMS"]+=new_ms
    counts["slower"]+=new_ms>ms
    counts["faster"]+=new_ms<ms

total=0
for left,A in books.items():
    for right,B in books.items():
        group=left+"-"+right
        ids=analogies(left,right)
        normal,inserted,unavailable=empty(),empty(),empty()
        test=dict(eligible=0,changedOffered=0,any=0)
        for positions in ids:
            a,b,c,d=positions
            p=d%180
            options=B[d-p:d-p+180]
            before=[A[a],A[b],B[c]]
            wanted=parse(B[d])[0]
            involved=set().union(*(parse(w)[0] for w in before+[B[d]]))
            noise=next(w for w in A if parse(w)[0] and parse(w)[0].isdisjoint(involved))
            add=[A[a],A[b],noise,B[c]]
            absent=list(options)
            absent[p]=B[c]
            proposals=[]
            for dest,hist,tab,removed in [(normal,before,options,False),(inserted,add,options,False),(unavailable,before,absent,True)]:
                forecasted=forecast(tab,hist,guarded)
                record(dest,forecasted,tab,hist,positions,wanted,removed)
                proposals.append(forecasted)
            line=json.loads(next(traces))
            assert line==[group,list(positions),*proposals],(line,group,positions,proposals)
            if guarded and forecast(options,before,False)[0]>=0:
                different=list(options)
                changed=re.sub(r"(?:\.\.\.|…)$","",B[d])
                different[p]=changed if changed!=B[d] else B[d]+"…"
                guess,_=forecast(different,before,True)
                test["eligible"]+=1
                test["changedOffered"]+=guess==p
                test["any"]+=guess>=0
        total+=len(ids)
        row=dict(catalog=len(B),covered=len({v[3] for v in ids}),normal=normal,inserted=inserted,unavailable=unavailable)
        if guarded:
            row["punctuation"]=test
        assert row==published[group],(group,row,published[group])
assert next(traces,None) is None
print("Verified",total,"analogies in nine source-to-destination settings,",3*total,"paths, guarded =",guarded)
