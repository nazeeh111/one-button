"""Independent mechanics, path lengths, and aggregate comparisons."""
from pathlib import Path
from itertools import product
from collections import Counter
import csv

ROOT=Path(__file__).resolve().parent


def require(test,label):
    if not test:
        raise ValueError(label)


def realize(w,h,seed,pins,wrap,law):
    rows=[seed]
    contexts=[]
    for t in range(1,h):
        previous=rows[-1]
        before=rows[-2] if t>1 else '0'*w
        padded=(previous[-1] if wrap else '0')+previous+(previous[0] if wrap else '0')
        current=''
        for x in range(w):
            pin=pins[(t-1)*w+x]
            if pin!='?':
                current+=pin
                continue
            left,center,right=padded[x:x+3]
            k=int(left)+int(center)*2+int(right)*4+int(before[x])*8+16*(x in (0,w-1))+32*(t%2)
            if k not in contexts:
                contexts.append(k)
            if k not in law:
                return None,contexts
            current+=law[k]
        rows.append(current)
    return ''.join(rows),contexts


def exact(verify_forward=None):
    # Only situations reachable under some assignment need enumerating.
    # Count all completions of those reachable variables, including variables
    # unobserved for a particular rendered output. Never sample a leaf.
    problems=worlds=leaves=0
    for w,h in [(1,3),(2,3),(3,3),(2,4)]:
        for seed in map(''.join,product('01',repeat=w)):
            for wrap in [False,True]:
                blank='?'*(w*(h-1))
                for pins in [blank,'0'+blank[1:],blank[:-1]+'1','1'*(len(blank))]:
                    problems+=1
                    args=w,h,seed,pins,wrap
                    stack=[{}]
                    paths={}
                    union=set()
                    while stack:
                        partial=stack.pop()
                        grid,seen=realize(*args,partial)
                        if grid is not None:
                            require(set(seen)==set(partial) and grid not in paths,'unnecessary question')
                            paths[grid]=len(partial)
                        else:
                            q=seen[-1]
                            union.add(q)
                            stack.extend([{**partial,q:v} for v in '01'])
                    # Independent inverse enumeration over every possible
                    # output (including impossible grids). Count all assignments
                    # for each consistent inverse image symbolically. --full
                    # also enumerates each input assignment explicitly.
                    counts=Counter()
                    for cells in map(''.join,product('01',repeat=len(blank))):
                        if any(pin!='?' and pin!=value for pin,value in zip(pins,cells)):
                            continue
                        offered=seed+cells
                        assignments={}
                        ok=True
                        for y in range(1,h):
                            prev=offered[(y-1)*w:y*w]
                            last=offered[(y-2)*w:(y-1)*w] if y>1 else '0'*w
                            ext=(prev[-1] if wrap else '0')+prev+(prev[0] if wrap else '0')
                            for x in range(w):
                                if pins[(y-1)*w+x]!='?':continue
                                k=(ext[x:x+3],last[x],x in (0,w-1),y%2)
                                v=offered[y*w+x]
                                if assignments.setdefault(k,v)!=v:ok=False
                        if ok:
                            counts[offered]=2**(len(union)-len(assignments))
                    if '--full' in __import__('sys').argv or len(union)<=12:
                        inputs=Counter()
                        for bits in product('01',repeat=len(union)):
                            grid,seen=realize(*args,dict(zip(sorted(union),bits)))
                            require(grid is not None,'incomplete enumeration')
                            inputs[grid]+=1
                        require(inputs==counts,'inverse multiplicity')
                    if verify_forward:verify_forward(args,union,counts)
                    require(set(paths)==set(counts),'missing path')
                    for grid,n in paths.items():
                        require(counts[grid]==2**(len(union)-n),'wrong path mass')
                    require(sum(2**(len(union)-n) for n in paths.values())==2**len(union),'incomplete code')
                    worlds+=sum(counts.values());leaves+=len(paths)
    print('Tiny exhaustive',problems,'stages',worlds,'effective assignments',leaves,'distinct outputs')


def cost(bits):
    return sum(1125 if b=='0' else 3050 for b in bits)


def check():
    with (ROOT/'cases.csv').open() as f:rows=list(csv.DictReader(f))
    with (ROOT/'changes.csv').open() as f:changes=list(csv.DictReader(f))
    require(len(rows)==1728 and len(changes)==96,'records')
    families=['neighbors','features','contrary','arbitrary','pins','changed']
    previous={}
    for index,row in enumerate(rows):
        def value(k):return int(row[k])
        fam=row['family']
        require((fam,value('pair'),row['part'])==(families[index//288],(index//3)%96,['first','cold','carry'][index%3]),'order')
        w,h=value('w'),value('h')
        args=w,h,row['seed'],row['pins'],bool(value('wrap'))
        goal,seen=realize(*args,dict(enumerate(row['private'])))
        require(goal==row['goal'],'oracle')
        learned=previous.copy() if row['part']=='carry' else {}
        bits=''
        path=row['answers']
        for i in range(0,len(path),3):
            grid,needed=realize(*args,learned)
            q=int(path[i:i+2],16)
            choice=path[i+2]
            require(grid is None and q==needed[-1] and q not in learned and choice==row['private'][q],'private reply')
            learned[q]=choice
            bits+=choice
        if row['part']=='first':previous=learned
        grid,seen_trace=realize(*args,learned)
        require(grid==row['output'] and len(bits)==value('questions'),'replay')
        if fam!='changed' or row['part']!='carry':
            require(goal==grid,'unexpected failure')
        def dist(k):return sum(a!=b for a,b in zip(goal,row[k]))
        require(len(row['forecast'])==w*h and dist('forecast')==value('auto_errors') and dist('output')==value('errors'),'score')
        free=''.join(goal[i+w] for i,b in enumerate(row['pins']) if b=='?')
        require(len(free)==value('editable') and value('pin_decisions')+len(free)==w*(h-1),'scope')
        require(value('literal_ms')==cost(free) and value('fixed_ms')==cost(bits) and value('full_ms')==cost(row['private']),'clock')
        require(value('toggle_presses')==2*min(free.count('0'),free.count('1')),'toggle')
        require(value('ranked_ms')==1125*len(bits)+1925*value('second') and value('loaded_ms')==value('ranked_ms')+len(bits)*1000,'ranking')
        if fam=='changed' and row['part']=='carry':
            summary=changes[value('pair')]
            inherited=[k for k in seen if k in previous]
            require(int(summary['old_errors'])==dist('output') and int(summary['review_errors'])==0,'change')
            require(int(summary['carry_checks'])==len(inherited) and int(summary['changed_entries'])==sum(previous[k]!=row['private'][k] for k in inherited),'revision')
            require(int(summary['review_questions'])==len(seen)==int(summary['reset_questions']),'review cost')
    print('Verified',len(rows),'renderings and',len(changes),'revisions')
    for fam in families:
        print(fam)
        for part in ['first','cold','carry']:
            frame=[r for r in rows if r['family']==fam and r['part']==part]
            def vals(field):return [int(row[field]) for row in frame]
            def avg(k):return round(sum(vals(k))/len(frame),2)
            def wins(left,right):return sum(a<b for a,b in zip(vals(left),vals(right)))
            q=sorted(vals('questions'))
            print(part,'exact',vals('errors').count(0),'auto',vals('auto_errors').count(0),'questions',avg('questions'),'95%',q[91],
                'literal',avg('editable'),'toggles',avg('toggle_presses'),'machine errors',avg('auto_errors'),
                'pins',avg('pin_decisions'),'timing',avg('fixed_ms'),avg('ranked_ms'),'won/lost',wins('ranked_ms','fixed_ms'),wins('fixed_ms','ranked_ms'))
    return rows


if __name__=='__main__':
    exact()
    check()
