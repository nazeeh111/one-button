"""Second implementation of same-model direct entry and retrospective stopping."""
from collections import defaultdict
from functools import lru_cache
from math import ceil
from statistics import mean
from groups import frequency,contexts,predict,weights,data,code,ranks,letters,delay,rows,groups,verify

literal=defaultdict(list)
for w in frequency:
    for j in range(1,len(w)+1):literal[w[:j]].append(w)

@lru_cache(None)
def exact(prefix,previous):
    def key(w):
        m=frequency[w]+45*contexts.get((previous,w),0)
        return (-m*(4 if prefix==w else 1),w)
    return sorted(literal[prefix],key=key)[:3]

@lru_cache(None)
def order(pair):
    p=weights(pair)
    def weight(s):return int(1e12*sum(p[c] for c in s)+.5)
    return [''.join(sorted(g,key=weight,reverse=True)) for g in sorted(groups,key=weight,reverse=True)]
def direct(word,previous,rank):
    paid=0
    options=[]
    for i,c in enumerate(word):
        layout=groups if not rank else order(('^^'+word[:i])[-2:])
        a,b=next((j,g.index(c)) for j,g in enumerate(layout) if c in g)
        paid+=delay(a)+delay(b)
        options.append((paid,i+1,exact(word[:i+1],previous)))
    # The comparator can always accept a fully typed word directly.
    choices=[(paid+delay(4),2*len(word)+1)]
    for cost,j,suggestions in options:
        if word in suggestions:choices.append((cost+delay(4+suggestions.index(word)),2*j+1))
    return min(choices)[::-1]

def delayed(word,previous,last,forced):
    digits=code(word)
    moves=2*len(word)+2
    options=predict(digits,previous)
    complete=0 if len(word)==24 else 4
    enter=complete+2*bool(options)+(len(options)>1)
    future=letters(ranks(word,'future'))
    best=(letters(digits)+delay(enter)+future+delay(last),moves)
    for k in range(len(digits),0,-1):
        results=predict(digits[:k],previous)
        if word not in results:continue
        place=results.index(word)
        base=4 if k<24 else 0
        path=[base+last] if place==0 else [base+2,2*(place-1)+last]
        value=letters(digits[:k])+sum(map(delay,path))
        best=min(best,(value,k+len(path)))
    residual=(len(word),letters(ranks(word,'alphabet')),letters(ranks(word,'past')),future) if forced else (0,0,0,0)
    return (*best[::-1],*residual)

def display(name,group):
    print(name,len(group))
    def values(which):return [r[which] for r in group]
    def avg(key):return round(mean(values(key)),4)
    for mode in ['live','fixed','ranked','later']:
        times=values(mode+'_ms')
        diff=[x-y for x,y in zip(values('live_ms'),times)]
        print(mode,avg(mode+'_presses'),round(mean(times)/1e3,4),'s. Live slower',sum(d>0 for d in diff),
              'fewer presses',sum(a<b for a,b in zip(values('live_presses'),values(mode+'_presses'))),
              'worst diff',max(diff)/1e3,'s')
    n=sum(values('literal'))
    print('literal count',n,'total ms and mean ms per letter')
    for mode in ['abc','past','future']:
        cost=sum(values(mode))
        print(mode,cost,round(cost/n,3))
    print('break-even charge per extra option vs ranked',
          round((sum(values('ranked_ms'))-sum(values('live_ms')))*500/sum(values('reading')),3),'ms')
    print('extra 500 ms per option, live slower vs ranked',sum(r['live_ms']+r['reading']>r['ranked_ms'] for r in group))
    print('p95 and maximum potential saving from later choices',
          *[x/1e3 for x in sorted(r['live_ms']-r['later_ms'] for r in group)[ceil(.95*len(group))-1::max(1,len(group)-ceil(.95*len(group)))]])

if __name__=='__main__':
    base=rows('groups.csv')
    stored=rows('matched.csv')
    count=0
    for name,lines in data():
        checked=[]
        for j,text in enumerate(lines):
            record=stored[count];actual=base[count];count+=1
            for r in (record,actual):
                verify(name==r['set'] and j+1==int(r['line']),'case')
            words=text.split()
            route=actual['route'].split()
            parts=[]
            for i,w in enumerate(words):
                prev=words[i-1] if i else ''
                parts.append((*direct(w,prev,False),*direct(w,prev,True),
                               *delayed(w,prev,int(i==len(words)-1),route[i].startswith('x'))))
            totals=[sum(seq)+int(i in [0,2,4]) for i,seq in enumerate(zip(*parts))]
            known={k:int(v) for k,v in record.items() if k not in ['set','line']}
            verify(totals==list(known.values()),(name,j+1,totals,known))
            checked.append(dict(known,live_ms=int(actual['ms']),live_presses=int(actual['presses']),reading=int(actual['reading'])))
        display(name,checked)
    verify(count==len(base)==len(stored)==980,'records')
    print('Recomputed all 980 same-model references and residual ranks.')
