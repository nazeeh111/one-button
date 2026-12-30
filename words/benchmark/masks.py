"""Independent regeneration of the private masks, route costs and correction fees."""
from pathlib import Path
import csv,math,statistics
from collections import defaultdict
from itertools import permutations,zip_longest
from functools import lru_cache
from operator import itemgetter

ROOT=Path(__file__).parent
def verify(test,why):
    if not test:raise ValueError(why)

def draws(seed):
    mask=2**32-1
    while True:
        seed=(seed+0x6d2b79f5)&mask
        x=((seed^(seed>>15))*(1|seed))&mask
        x=(x^(x+((x^(x>>7))*(61|x))))&mask
        yield (x^(x>>14))/2**32

def cases():
    for n in range(1,11):
        for k,p in enumerate(['1'*n,'0'*n,('10'*n)[:n],('1'*((n+1)//2)).ljust(n,'0')]):
            for i in range(2**n):yield 'exhaustive'+str(k),n,i,p,f'{i:0{n}b}'
    u=draws(8741206)
    for n in [3,7,15,31]:
        for name in ['exact','exception','sparse','fair','reverse','alone']:
            for i in range(128):
                bits='1'+''.join('1' if next(u)<.65 else '0' for _ in range(n-1))
                target=bits
                if name=='alone':target='0'*n
                if name=='reverse':target=bits.translate(str.maketrans('01','10'))
                if name=='fair':target=''.join('1' if next(u)<.5 else '0' for _ in bits)
                if name=='exception':target=f'{int(bits,2)^(1<<(n-1-int(next(u)*n))):0{n}b}'
                if name=='sparse':target=''.join(str(int(b)^(next(u)<.1)) for b in bits)
                yield name,n,i,bits,target

def delay(k):
    return 1125 if k==0 else 1450+1600*k
def price(terms):
    verify(all(0<=k<length for k,length in terms),'slot out of range')
    return len(terms),sum(delay(k) for k,_ in terms),500*sum(max(length-2,0) for _,length in terms)
def route_to(n,j):
    if n<=6:return [(j,n+1)]
    span=6
    while n>span*6:span*=6
    i=j//span
    return [(i,math.ceil(n/span)+1)]+route_to(min(n-i*span,span),j%span)

@lru_cache(None)
def full_trees(depth,n):
    if n==1:return [('',)]
    if depth<=0:return []
    result=[]
    for k in range(1,n):
        for left in full_trees(depth-1,k):
            for right in full_trees(depth-1,n-k):
                result.append(tuple('0'+b for b in left)+tuple('1'+b for b in right))
    return result

# Compare the production prefix policy with an independent finite movement
# game. Try every allowed slot permutation, then the deterministic tie rule.
@lru_cache(None)
def menu(bits,credit):
    depth=len(bits)
    def mass(s):
        a=1.
        for x,pred in zip(s,bits):
            p=.01+.98*((.9-.01)/.98 if pred=='1' else (.1-.01)/.98)
            a*=p if x=='1' else 1-p
        return a
    def reference(s):
        return sum(delay(x!=pred) for x,pred in zip(s,bits))
    def ratio(seq):
        return sum(mass(s)*delay(i) for i,s in enumerate(seq))/sum(len(s)*mass(s) for s in seq)
    best=[bits[0],str(1-int(bits[0]))]
    score=ratio(best)
    for size in range(2,6):
        for tree in full_trees(depth,size):
            # Skip any tree with no legal placement.
            budget=[reference(s)+credit for s in tree]
            if any(delay(i)>w for i,w in enumerate(sorted(budget))):continue
            probabilities=list(map(mass,tree))
            duration=[delay(i) for i in range(size)]
            weighted=sum(p*len(s) for p,s in zip(probabilities,tree))
            lowest=math.inf
            tied=None
            winner=None
            for perm in permutations(range(size)):
                if any(budget[x]<duration[i] for i,x in enumerate(perm)):continue
                objective=sum(probabilities[x]*duration[i] for i,x in enumerate(perm))/weighted
                rank=tuple((probabilities[i],-i) for i in reversed(perm))
                if objective<lowest-1e-7 or abs(objective-lowest)<1e-7 and rank<tied:
                    lowest=objective;winner=perm;tied=rank
            if lowest<score-1e-7:
                best=[tree[i] for i in winner]
                score=lowest
    return [(b,credit+reference(b)-delay(i)) for i,b in enumerate(best)]

def adaptive(p,t):
    clock=[];balance=0
    while t:
        offered=menu(p[:4],balance)
        matches=[(i,b,c) for i,(b,c) in enumerate(offered) if t.startswith(b)]
        verify(len(matches)==1,'ambiguous code')
        i,chosen,balance=matches[0]
        verify(balance>=0,'exhausted credit')
        clock.append((i,len(offered)))
        t=t[len(chosen):];p=p[len(chosen):]
    return clock

def replay(row,n,p,t):
    # The first occurrence is always changed. Each follower either agrees
    # with the first position on both example lines or diverges on line two.
    alternate=['red']+['blue' if c=='0' else 'red' for c in p]
    proposal=''.join(str(int(v==alternate[0])) for v in alternate[1:])
    verify(proposal==p,'learned class')
    flips=[i for i in range(n) if p[i]!=t[i]]
    singles=[(int(p[i]!=t[i]),2) for i in range(n)]
    pairs=[]
    for i in range(0,n,2):
        differ=[int(a!=b) for a,b in zip(p[i:i+2],t[i:i+2])]
        pairs.append((sum(v<<j for j,v in enumerate(differ)),2**len(differ)))
    allbits='1'*n;clear='0'*n
    quick=[(int(t==clear),2 if n==1 else 3)] if t in (allbits,clear) else [(2,3)]+pairs
    direct={}
    for name,bits in [('suggested',p),('only',clear),('all',allbits)]:
        direct.setdefault(bits,(name,len(direct)))
    size=len(direct)+(n>=2)+(n>=3)+2
    routes=[]
    if t in direct:
        action,idx=direct[t]
        routes.append((action,price([(idx,size)])))
    if n>=3 and len(flips)==1:
        moves=route_to(n,flips[0])
        ids=['one']+['set'+str(flips[0]//6*6)]*(n>6)+['flip'+str(flips[0])]
        routes.append((' '.join(ids),price([(len(direct)+1,size)]+moves)))
    if n>=2:
        ids=['choose']+['pair'+str(k) for k,_ in pairs]
        routes.append((' '.join(ids),price([(len(direct),size)]+[(k,x+1+(i>0)) for i,(k,x) in enumerate(pairs)])))
    first=routes[0]
    quick_time=min(routes,key=lambda x:(x[1][1],x[1][0]))
    fewest=min(routes,key=lambda x:x[1][:2])
    verify(first[0]==row['route'] and quick_time[0]==row['best_route'],'routing')
    verify(int(row['direct_correct'])==(p==t) and int(row['misses'])==len(flips),'mistakes')
    # First incorrect direct response, undo, re-open words, select the
    # anchor, and reselect the red variant. Repetition itself is already
    # in the production cost. Include the displayed navigation rows.
    correction=[(int(p==t),size),(4,7),(0,7)]+route_to(n+1,0)+[(0,6)]
    checks={'binary':price(singles),'pairs':price(pairs),'quick':price(quick),
        'configured':(1,1125,0),'actual':first[1],'fast':quick_time[1],'fewest':fewest[1],
        'prefix':price(adaptive(p,t)),'correction':price(correction)}
    for name,values in checks.items():
        data=tuple(int(row[name+'_'+k]) for k in ['presses','ms','reading'])
        verify(data==values,(row['regime'],n,p,t,name,data,values))
    verify(fewest[1][0]<=1+math.ceil(n/2),'manual route missing')

def summary(group,items):
    def series(key):return [int(r[key]) for r in items]
    def avg(key):return round(statistics.mean(series(key)),3)
    print(group,len(items),'blind misses',len(items)-sum(series('direct_correct')))
    for method in ['binary','pairs','prefix','quick','configured','actual','fast','fewest','correction']:
        ms=series(method+'_ms')
        slower=sum(a>b for a,b in zip(series('actual_ms'),ms))
        loaded=[a+b for a,b in zip(ms,series(method+'_reading'))]
        print(method,avg(method+'_presses'),round(statistics.mean(ms)/1000,3),
              round(statistics.mean(loaded)/1000,3),sorted(ms)[math.ceil(.95*len(items))-1],max(ms),slower)

if __name__=='__main__':
    by=defaultdict(list)
    with (ROOT/'masks.csv').open() as f:
        for case,row in zip_longest(cases(),csv.DictReader(f)):
            verify(case and row,'length')
            name,n,i,p,t=case
            verify((row['regime'],int(row['m']),int(row['id']),row['proposal'],row['target'])==case,'mismatched inputs')
            replay(row,n,p,t)
            by['exhaustive' if name.startswith('exhaustive') else name].append(row)
    verify(len(by['exhaustive'])==8184 and sum(map(len,by.values()))==11256,'counts')
    print('Verified all 11256 masks with an independent solver.',menu.cache_info())
    print('Policy, mean presses, mean seconds, mean with reading, p95 ms, max ms, production slower')
    for group,items in by.items():summary(group,items)
    nonexhaustive=[v for k,items in by.items() if k!='exhaustive' for v in items]
    summary('structured',nonexhaustive)
