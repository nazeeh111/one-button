"""Reference interpreter with rational arithmetic and exhaustive filtering."""
from collections import Counter, defaultdict
from fractions import Fraction
from pathlib import Path
import json
import statistics


def position(role, values):
    mode, n = role[:2]
    if mode == 'phase':
        return n*len(values)//role[2]
    if n > len(values):
        return None
    if mode == 'start':
        return n-1
    if mode == 'end':
        return len(values)-n
    assert mode in ('short','long')
    order = sorted(range(len(values)),key=values.__getitem__,reverse=mode=='long')
    return order[n-1]


def run(world, command):
    v, ceiling = world['values'],world['limits']
    i,j = (position(k,v) for k in command[:2])
    if i is None or j is None or i==j or not v[i] or not v[j]:
        return None
    basis,a,b = command[2]
    base={'giver':v[i], 'receiver':v[j], 'total':sum(v), 'space':ceiling[j]-v[j], 'units':1,
          'clock':Fraction(*world['rate']) if world['rate'] else 0}
    amount=int(Fraction(a,b)*base[basis]+Fraction(1,2))
    if 0<amount<v[i] and amount+v[j]<=ceiling[j]:
        return (i,j,amount)
    return None


def questions(answers, truth):
    options=sorted(set(answers)-{None})
    path=[]
    while len(options)>1:
        def key(k):
            v=Counter(a[k] for a in options).values()
            return (max(v),sum(n*n for n in v),len(v),k)
        k=min(range(3),key=key)
        labels=sorted(set(a[k] for a in options))
        path.append([['i','j','amount'][k],labels.index(truth[k]),len(labels)])
        options=[a for a in options if a[k]==truth[k]]
    assert options==[truth] and len(path)<=3
    return path


def check(ledger):
    programs=ledger['programs']
    assert len(programs)==150==len(ledger['archive'])
    assert len(set(map(str,programs)))==len(programs)
    for move in programs:
        i,j,a=run(ledger['initial'],move)
        v=ledger['initial']['values'].copy()
        v[i]-=a
        v[j]+=a
        assert v==ledger['goal']
    learning=[[run(s,p) for p in programs] for s in ledger['teach']]
    probe=[[run(s,p) for p in programs] for s in ledger['probe']]
    policies=defaultdict(Counter)
    histogram=Counter()
    status=Counter()
    initial=list(range(len(programs)))
    sizes=[]
    for h,author in enumerate(ledger['archive']):
        active=initial.copy()
        for example,b in zip(learning,author['history'],strict=True):
            truth=example[h]
            if truth is None:
                assert b is None
                status['no_edit_train']+=1
                continue
            path=questions([example[j] for j in active],truth)
            histogram[len(path)]+=1
            assert tuple(b['move'])==truth and path==b['questions']
            active=[j for j in active if example[j]==truth]
            assert h in active and len(active)==b['left']
        assert active==author['left']
        sizes.append(len(active))
        for world,answers,flag in zip(ledger['probe'],probe,author['held'],strict=True):
            truth=answers[h]
            status['blocked' if truth is None else 'available']+=1
            def vote(pool):
                available=Counter(answers[j] for j in pool if answers[j] is not None)
                return available.most_common(1)[0][0] if available else None
            def agree(pool):
                found={answers[j] for j in pool}
                return found.pop() if len(found)==1 else None
            assert flag==('blocked' if truth is None else 'agree' if agree(active) else 'ask')
            guesses=dict(literal=run(world,[['start',5],['start',1],['units',24,1]]),
                         initial_vote=vote(initial),after_vote=vote(active),
                         initial_agreement=agree(initial),agreement=agree(active))
            for policy,v in guesses.items():
                key=('withheld' if v is None else 'incorrect_offer') if truth is None else (
                    'asked' if v is None else 'correct' if v==truth else 'wrong')
                policies[policy][key]+=1
    exceptions=0
    for s,change in zip(ledger['free'],ledger['novel'],strict=True):
        i,j,a=change
        assert i!=j and 0<a<s['values'][i] and a+s['values'][j]<=s['limits'][j]
        assert all(run(s,p)!=tuple(change) for p in programs)
        assert run(s,[['start',i+1],['start',j+1],['units',a,1]])==tuple(change)
        exceptions+=1
    assert not policies['agreement']['wrong'] and not policies['agreement']['incorrect_offer']
    return dict(test=status,questions=histogram,policies=policies,exceptions=exceptions,
                survivors={'minimum':min(sizes),'median':statistics.median(sizes),'maximum':max(sizes),
                           'singleton':sizes.count(1)})


if __name__=='__main__':
    score=check(json.loads(Path(__file__).with_name('exchanges.json').read_text()))
    print(json.dumps(score,indent=2,sort_keys=True))
