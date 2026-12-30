"""Independent answer-path, cost and outcome audit of the revision experiment."""
from pathlib import Path
from itertools import combinations
import csv
from check import realize, require
ROOT=Path(__file__).resolve().parent


def all_changes():
    unique={}
    for a,b in combinations(range(6),2):
        for m in range(16):
            record=''.join(str((m>>(((i>>a)&1)+2*((i>>b)&1)))&1) for i in range(64))
            unique[record]=True
    return set(unique)


def check_again():
    rules=all_changes()
    require(len(rules)==164,'family size')
    with (ROOT/'revisions.csv').open() as f:
        cases=list(csv.DictReader(f))
    require(len(cases)==864,'cases')
    for row in cases:
        def num(k):return int(row[k])
        policy=row['change']
        require((policy in rules)==(row['family']!='outside'),'membership')
        active=rules
        code=row['answers']
        for j in range(0,len(code),3):
            key=int(code[j:j+2],16)
            require(policy[key]==code[j+2],'private reply')
            expected=min(range(64),key=lambda k:abs(sum(1 if rule[k]=='1' else -1 for rule in active)))
            require(key==expected,'split')
            active={rule for rule in active if rule[key]==policy[key]}
        require(active=={row['fitted']},'fit')
        w,h=num('w2'),num('h2')
        args=w,h,row['seed2'],'?'*((h-1)*w),bool(num('wrap2'))
        prior={i:int(b) for i,b in enumerate(row['inherited']) if b!='?'}
        goal={i:int(v)^int(policy[i]) for i,v in enumerate(row['private'])}
        def follow(learned):
            n=0
            while True:
                table={k:str(v) for k,v in learned.items()}
                grid,used=realize(*args,table)
                if grid is not None:return grid,n
                q=used[-1]
                learned[q]=goal[q]
                n+=1
        true,base=follow({})
        blind,blindq=follow(prior.copy())
        changed,n=follow({k:v^int(row['fitted'][k]) for k,v in prior.items()})
        require(base==num('cold') and blindq==num('old_asks') and (blind==true)==num('old_ok'),'baseline')
        require(n==num('more') and (true==changed)==num('exact'),'transfer')
        require(len(code)==num('probes')*3 and num('probes')+n==num('total'),'cost')
        require(num('restart')==num('total')+(0 if true==changed else base),'restart')
    for family in ('retest','inside','outside'):
        group=[r for r in cases if r['family']==family]
        def values(k):return [int(r[k]) for r in group]
        def mean(k):return round(sum(values(k))/len(group),3)
        print(family,len(group), 'blind',sum(values('old_ok')),'revised',sum(values('exact')),
              'cold',mean('cold'),'probes',mean('probes'),'more',mean('more'),'total',mean('total'),
              'restart',mean('restart'),'probe ms',mean('probe_ms'),'direct ms',mean('direct_ms'),
              'fewer/equal/more',*[sum((x>y)-(x<y)==i for x,y in zip(values('total'),values('cold'))) for i in (-1,0,1)])
    print('Verified all 864 revised projects.')


if __name__=='__main__':
    check_again()
