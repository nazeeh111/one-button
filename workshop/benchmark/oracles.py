"""Verify family posteriors by evaluating every candidate in parallel as bit sets."""
import csv
from collections import Counter
from itertools import combinations
from statistics import mean
from check import ROOT,realize,require

def rows(name):
    with (ROOT/(name+'.csv')).open() as f:
        return list(csv.DictReader(f))

def choices(triples):
    # One bit per family member. Within each triple enumerate the 256
    # assignments as columns. Both triple ordering and word order may
    # differ from the JavaScript solver without changing probabilities.
    truth=[sum(((n>>(7-i))&1)<<n for n in range(256)) for i in range(8)]
    bits=[]
    for state in range(64):
        out=0
        for triplet in triples:
            key=sum(((state>>axis)&1)<<j for j,axis in enumerate(triplet))
            out=(out<<256)|truth[key]
        bits.append(out)
    return bits,256*len(triples)
ordinary=choices([(0,1,2)])
all_features=choices(list(combinations(range(6),3)))
contrary=([int(not (j&2)) for j in range(64)],1)
expand=[bytes(48+((j>>k)&1) for k in range(8)) for j in range(256)]

def fanout(s,table,n):
    w,h,seed,pins,wrap=s
    universe=(1<<n)-1
    grid=[[universe if b=='1' else 0 for b in seed]]
    for y in range(1,h):
        p=grid[y-1]
        full=[p[-1] if wrap else 0]+p+[p[0] if wrap else 0]
        last=grid[y-2] if y>1 else [0]*w
        line=[]
        for x in range(w):
            pin=pins[(y-1)*w+x]
            if pin!='?':
                line.append(universe if pin=='1' else 0)
                continue
            start=32*(y%2)+16*(x in [0,w-1])
            words=table[start:start+16]
            for flag in [*full[x:x+3],last[x]]:
                words=[(a&~flag)|(b&flag) for a,b in zip(words[::2],words[1::2])]
            line.append(words[0])
        grid.append(line)
    return [v for line in grid for v in line]

def marginal(votes,valid):
    return ''.join(str(int((vote&valid).bit_count()*2>valid.bit_count())) for vote in votes)

def histogram(votes,valid,n):
    data=[b''.join(expand[q] for q in value.to_bytes((n+7)//8,'little'))[:n] for value in votes]
    if valid.bit_count()==n:return Counter(map(bytes,zip(*data)))
    eligible=b''.join(expand[q] for q in valid.to_bytes((n+7)//8,'little'))[:n]
    return Counter(bytes(v) for v,ok in zip(zip(*data),eligible) if ok==49)

def min_depth(s,initial):
    queue=[initial]
    for level in range(10):
        nxt=[]
        for v in queue:
            complete,seen=realize(*s,v)
            if complete is not None:return level
            nxt.extend({**v,seen[-1]:bit} for bit in '01')
        queue=nxt
    return 10

def masks(evidence):
    distinct=[]
    for size in range(7):
        for triple in combinations(range(6),size):
            mask=sum(2**j for j in triple)
            values={}
            if all(values.setdefault(k&mask,b)==b for k,b in evidence):
                distinct.append(mask)
        if distinct:return sorted(distinct)
    return []

def actual(s,row):
    law=dict(enumerate(row['private']))
    goal,used=realize(*s,law)
    require(goal==row['goal'],'goal')
    return {k:law[k] for k in used}

def scene(r):
    return int(r['w']),int(r['h']),r['seed'],r['pins'],bool(int(r['wrap']))

def audit():
    source,results,plans=rows('cases'),rows('oracles'),rows('facts')
    require(len(source)==len(results)==1728 and len(plans)==576,'case count')
    for index,(r,z) in enumerate(zip(source,results)):
        family,part=r['family'],r['part']
        require((z['family'],z['id'],z['part'])==(family,r['pair'],part),'index')
        s=scene(r)
        facts=actual(s,r)
        if part=='first':
            old=facts
            spec=plans[index//3]
            inferred=masks(facts.items())
            answer=masks(list(enumerate(r['private'])))
            require(len(answer)==1,'true mask')
            true=answer[0]
            unseen=2**true.bit_count()-len({i&true for i in facts})
            b=source[index+1]
            more=actual(scene(b),b)
            combined=list(facts.items())+list(more.items())
            def fits(mask):
                values={}
                return all(values.setdefault(i&mask,v)==v for i,v in combined)
            expected=[family,r['pair'],len(facts),inferred[0],len(inferred),true,int(true in inferred),unseen,int(fits(inferred[0])),int(any(map(fits,inferred)))]
            require(list(map(str,expected))==list(spec.values()),'minimal representations')
        earlier=old if part=='carry' else {}
        if family=='arbitrary':
            require(min_depth(s,earlier)==int(z['depth_bound']),'depth bound')
            require(r['questions']==z['family_questions']==z['open_questions'],'uniform teacher')
            continue
        table,n=all_features if family=='features' else contrary if family=='contrary' else ordinary
        valid=(1<<n)-1
        def retain(k,v):return table[k] if v=='1' else ~table[k]
        for k,v in earlier.items():valid&=retain(k,v)
        if family=='changed' and part=='carry':
            table=[v^((1<<n)-1) if j&2 else v for j,v in enumerate(table)]
        require(valid>0,'empty family')
        votes=fanout(s,table,n)
        guess=marginal(votes,valid)
        hist=histogram(votes,valid,n)
        top=max(hist.values())
        pick=min(k for k,v in hist.items() if v==top)
        survivors=valid
        asked=0
        for k,v in facts.items():
            kept=survivors&retain(k,v)
            asked+=int(kept!=survivors)
            require(kept>0,'discarded the truth')
            survivors=kept
        require(survivors.bit_count()==hist[r['goal'].encode()],'posterior fiber')
        different=sum(a!=b for a,b in zip(r['goal'],guess))
        values=[valid.bit_count(),len(hist),top,int(pick==r['goal'].encode()),different,asked,len(facts.keys()-earlier.keys())]
        require(list(map(str,values))==list(z.values())[3:10],'posterior outcomes')
        if (index+1)%288==0:print('Checked',family)
    for fam in ['neighbors','features','contrary','arbitrary','pins','changed']:
        for part in ['first','cold','carry']:
            g=[r for r in results if r['family']==fam and r['part']==part]
            def avg(k):return round(mean(int(v[k]) for v in g),3)
            summary=[fam,part,'open',avg('open_questions'),'privileged',avg('family_questions')]
            if fam=='arbitrary':
                summary+=['exact probability upper bound',round(mean(2**(-int(r['depth_bound'])) for r in g),6)]
            else:
                summary+=['posterior mode',sum(int(r['mode_exact']) for r in g),'expected probability',round(mean(int(r['mode_mass'])/int(r['prior_count']) for r in g),5),'oracle corrections',avg('cell_oracle_wrong')]
            print(*summary)
        u=[v for v in plans if v['family']==fam]
        print('facts',fam,'ties',sum(int(r['fit_count'])>1 for r in u),'true among simplest',sum(int(r['exact_member']) for r in u),
            'prospective fit',sum(int(r['first_possible']) for r in u),'any',sum(int(r['any_possible']) for r in u),
            'complete',round(mean(int(r['declared_remaining']) for r in u),3))
    print('Verified every family posterior or bound and the 576 feature choices.')

if __name__=='__main__':audit()
