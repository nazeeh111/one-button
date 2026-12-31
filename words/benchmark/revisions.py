"""An independent timing calculation and reverse lookup of the final owner of each position."""
import csv,json,statistics
from collections import Counter
from itertools import zip_longest
from masks import ROOT,cases,draws,price,route_to,verify

def reverse(s):return s.translate(str.maketrans('01','10'))
def clocks(r,n,p,t):
    mixed='0' in p
    size=6+2*mixed
    oldsize=size-mixed
    wrong=int(t==p)
    verify(r['wrong']==('only' if wrong else 'suggested'),'injected error')
    # Scope, then repair, or undo, change, select a word, spell, Done.
    # Letters of quor in the permanent five-group alphabet.
    entry=[(1,6),(2,7),(4,7),(3,9),(2,7),(2,9),(2,7),(2,9),(5,7),(7,9)]
    spellagain=[(wrong,oldsize),(4,7),(0,7)]+route_to(n+1,0)+entry
    mistake=[(wrong,size)]
    repair=mistake+[(0,8)]
    direct=[p,'0'*n]+(['1'*n] if mixed else [])
    flips=[i for i,(a,b) in enumerate(zip(p,t)) if a!=b]
    if t in direct:
        first=[(direct.index(t),size)]
        route=['suggested','only','all'][direct.index(t)]
    elif len(flips)==1:
        j=flips[0]
        first=[(len(direct)+1,size)]+route_to(n,j)
        route='one '+('set'+str(6*(j//6))+' ' if n>6 else '')+'flip'+str(j)
    else:
        first=[(len(direct),size)];route='choose'
        for j in range(0,n,2):
            index=int(j in flips)+2*int(j+1 in flips)
            first.append((index,(4 if j+1<n else 2)+1+(j>0)))
            route+=' pair'+str(index)
    verify(r['first']==route,'wrong original policy')
    change=mixed and reverse(p)==t
    verify(r['better']==('opposite' if change else route),'reversal rule')
    enhanced=[(5,size)] if change else first
    individual=[(int(b),3+(j>0)) for j,b in enumerate(t)]
    for key,steps in [('mistake',mistake),('repair',repair),('spellagain',spellagain),
                      ('original',first),('enhanced',enhanced),('individual',individual)]:
        actual=tuple(int(r[key+'_'+field]) for field in ['presses','ms','reading'])
        verify(actual==price(steps),(key,actual,price(steps),p,t))

def scopes():
    with (ROOT/'repairs.csv').open() as f:
        rows=list(csv.DictReader(f))
    expected=(case for case in cases() if not case[0].startswith('exhaustive'))
    for r,case in zip_longest(rows,expected):
        verify(r and case,'missing simulated correction')
        verify((r['regime'],int(r['m']),int(r['id']),r['proposal'],r['target'])==case,'trial')
        clocks(r,case[1],case[3],case[4])
    verify(len(rows)==3072,'wrong number of trials')
    changed=[r for r in rows if r['first']!=r['better']]
    for name,group in [('all',rows),('reversal shortcut',changed)]:
        print(name,len(group),'mean presses, mean s, loaded s, worst s')
        for policy in ['mistake','repair','spellagain','original','enhanced','individual']:
            def column(key):return [int(r[policy+'_'+key]) for r in group]
            ms=column('ms')
            avg=statistics.mean
            print(policy,round(avg(column('presses')),4),round(avg(ms)/1000,4),
                  round((avg(ms)+avg(column('reading')))/1000,4),max(ms)/1000)
        for other in ['individual','original']:
            for loaded in [False,True]:
                def duration(r,k):return int(r[k+'_ms'])+loaded*int(r[k+'_reading'])
                print('enhanced slower vs',other,'loaded',loaded,sum(duration(r,'enhanced')>duration(r,other) for r in group))

def histories():
    u=draws(111207)
    def below(n):return int(next(u)*n)
    def bits(n):return ''.join(str(below(2)) for _ in range(n-1))
    rows=(ROOT/'overlap.jsonl').read_text().splitlines()
    verify(len(rows)==1024,'history count')
    counts=Counter()
    for i,line in enumerate(rows):
        n=3+below(10)
        a=bits(n)
        last={}
        edits=[]
        def first(j,mask):
            if j%2:return 'sky' if ('1'+mask)[j//2]=='1' else 'sea'
            return ' ' if 0<j<2*n else ''
        for _ in range(1+below(5)):
            gap=below(5)==0
            pos=2*(1+below(n)) if gap else 2*below(n)+1
            options=[', ','. ',' ','! '] if gap else ['sea','sky','oak','rain','Ω']
            current=last.get(pos,first(pos,a))
            valid=[v for v in options if v!=current]
            value=valid[below(len(valid))]
            if pos in last:counts['multiple edits at a position']+=1
            if gap:counts['punctuation assignments']+=1
            if value=='sea':counts['restore original word']+=1
            last[pos]=value
            edits.append([pos,value])
        b=bits(n) if i%5 else reverse(a)
        def sentence(mask):
            return ''.join(last.get(j,first(j,mask)) for j in range(2*n+1))
        before,after=sentence(a),sentence(b)
        kept=sorted(j for j in last if 'sky' in {first(j,a),first(j,b)})
        protected=[j for j in last if first(j,a)!=first(j,b)]
        verify(json.loads(line)==[n,a,edits,b,before,after,kept,before!=after],('mismatch',i))
        counts['distinct positions with later priority']+=len(kept)
        counts['histories with later priority']+=bool(kept)
        counts['reassigned positions that would have changed']+=len(protected)
        counts['histories with masked differences']+=bool(protected)
        counts['visible revisions']+=before!=after
        counts['same choice']+=a==b
        counts['different but fully superseded']+=before==after and a!=b
        counts['complete reversals']+=reverse(a)==b
    for key,v in sorted(counts.items()):print(key,v)
    print('Verified 1024 histories by looking up the latest assignment per position.')
if __name__=='__main__':
    scopes()
    histories()
