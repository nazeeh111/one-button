"""Independent exhaustive menu check and decision-length / budget audit."""
from collections import defaultdict
from itertools import permutations
from functools import lru_cache
import csv
import json
import subprocess
from check import ROOT,realize,require

def optimal():
    # Construct prefix codes independently. Start with one empty leaf,
    # then consider every splittable leaf in every configuration.
    @lru_cache(None)
    def codes(depth):
        open_set={('',)}
        output=set()
        for _ in range(4):
            opened=set()
            for words in open_set:
                for v in words:
                    if len(v)<depth:
                        opened.add(tuple(sorted((set(words)-{v})|{v+'0',v+'1'})))
            output.update(opened)
            open_set=opened
        return output
    total=members=0
    for line in subprocess.check_output(['node',ROOT/'optimal.js'],text=True).splitlines():
        rec=json.loads(line)
        total+=1
        depth=rec['depth']
        stage=rec['clock']['step']
        def cost(i):return (stage+650)/2 if i==0 else (i+.5)*stage+650
        policy=rec['policy']
        credit=0 if policy=='separate' else rec['credit']
        pen=policy=='attention'
        @lru_cache(None)
        def ref(word):
            seconds=0
            mass=1
            for j,c in enumerate(word):
                node=rec['trie'][word[:j]]
                seconds+=cost(int(node['value']!=c))
                prob=.01+.98*node['prob']
                mass*=prob if c=='1' else 1-prob
            return mass,seconds
        def evaluate(seq):
            rate=(900+400*(len(seq)-2)) if pen else 0
            expected=0
            for j,token in enumerate(seq):
                p,ms=ref(token)
                if cost(j)>credit+ms:return float('inf')
                rate+=p*cost(j)
                expected+=p*len(token)
            return rate/expected
        optimum=float('inf')
        for code in codes(depth):
            for ordered in permutations(code):
                members+=1
                optimum=min(optimum,evaluate(ordered))
        words=[l['bits'] for l in rec['result']['leaves']]
        require(tuple(sorted(words)) in codes(depth),'bad prefix code')
        require(abs(evaluate(words)-optimum)<1e-6,'suboptimal menu')
        for row in rec['result']['leaves']:
            p,c=ref(row['bits'])
            require(abs(row['mass']-p)<1e-10 and row['reference']==c,'wrong reference')
    print('Checked',total,'optima over',members,'ordered alternatives')

def read(name):
    with (ROOT/(name+'.csv')).open() as f:return list(csv.DictReader(f))
weights=json.loads((ROOT.parent/'model.json').read_text())

def predicted(d,k):
    # Probability calculation independent of the JavaScript expression.
    score=mass=0
    for mask,w in zip(weights['masks'],weights['weights']):
        blocks={}
        for i,v in d.items():
            m=i&mask
            if blocks.setdefault(m,v)!=v:break
        else:
            weight=w/(2**len(blocks))
            score+=float(blocks.get(k&mask,.5))*weight
            mass+=weight
    require(mass>0,'prior')
    if abs(score/mass-.5)<1e-10:return str(k>>1&1)
    return str(int(score>mass*.5))

def audit():
    source=read('cases')
    held=read('holdout')
    table=read('dialogues')
    require(len(source)==1728 and len(held)==384 and len(table)==14784,'records')
    aggs=defaultdict(list)
    offset=0
    previous={}
    for item in held+source:
        new='truth' in item
        name=item['family']
        part='fresh' if new else item['part']
        label=name if new else 'drift-'+part if name=='changed' else part
        truth=item['truth'] if new else item['private']
        w,h=(int(item['width']),int(item['height'])) if new else (int(item['w']),int(item['h']))
        args=w,h,item['seed'],'?'*((h-1)*w) if new else item['pins'],bool(int(item['wrap']))
        goal,_=realize(*args,dict(enumerate(truth)))
        require(item['goal']==goal,'private target')
        seen=previous.copy() if part=='carry' else {}
        base=[]
        while True:
            output,active=realize(*args,seen)
            if output is not None:break
            q=active[-1]
            if new:
                good=predicted(seen,q)==truth[q]
                if name=='oppose':require(not good,'adversarial run')
                if name=='agree':require(good,'aligned run')
                base.append(1125 if good else 3050)
            else:
                j=len(base)*3
                require(int(item['answers'][j:j+2],16)==q and item['answers'][j+2]==truth[q],'trace correspondence')
                base.append(0)
            seen[q]=truth[q]
        if part=='first':previous=seen
        if not new:require(item['output']==output,'retained result')
        wrong=sum(a!=b for a,b in zip(goal,output))
        if wrong:require(label=='drift-carry','unexpected output error')
        for policy in ['single','pairs','probability','contrary','separate','reserve','attention']:
            entry=table[offset];offset+=1
            require((entry['family'],entry['part'],entry['policy'],entry['id'])==(name,part,policy,item.get('id',item.get('pair'))),'misaligned row')
            log=entry['log']
            n=spent=inspected=extra=0
            require(len(log)%3==0,'trace fragment')
            for j in range(0,len(log),3):
                count,pos,bits=map(int,log[j:j+3])
                require(2<=count<=5 and 0<=pos<count and 1<=bits<=4,'invalid menu')
                ms=1125 if pos==0 else pos*1600+1450
                if policy=='single':
                    require(count==2 and bits==1,'single length')
                    if new:require(ms==base[n],'fresh single timing')
                    else:base[n]=ms
                if policy in ['contrary','separate']:require(ms<=sum(base[n:n+bits]),'individual budget')
                n+=bits
                spent+=ms;inspected+=pos+1;extra+=count-2
                if policy not in ['pairs','probability']:require(spent<=sum(base[:n]),'negative credit')
            expected=[len(base),len(log)//3,spent,sum(base),extra,len(log)//3*2+extra,inspected,wrong]
            fields=['questions','presses','ms','reference_ms','extra','offers','inspected','wrong']
            require(n==len(base) and expected==[int(entry[k]) for k in fields],'metrics')
            if not new:require(sum(base)==int(item['ranked_ms']),'published comparison')
            sample={k:int(entry[k]) for k in fields+['oracle_ms']}
            aggs[label,policy].append(sample)
            if new:aggs['holdout',policy].append(sample)
    header='stratum,policy,n,exact,questions,presses,ms,baseline,extra,inspected,oracle_ms,break_even_ms,slower,slower_250,slower_500,slower_1000,advantage_1000'
    text=[header]
    for (label,policy),rows in aggs.items():
        def total(k):return sum(v[k] for v in rows)
        def mean(k):return round(total(k)/len(rows),3)
        def worse(charge):return sum(r['ms']+r['extra']*charge>r['reference_ms'] for r in rows)
        diff=total('reference_ms')-total('ms')
        threshold=round(diff/total('extra'),3) if total('extra') else ''
        result=[label,policy,len(rows),sum(r['wrong']==0 for r in rows),
            *map(mean,['questions','presses','ms','reference_ms','extra','inspected','oracle_ms']),threshold,
            *map(worse,[0,250,500,1000]),round((diff+1000*(total('questions')-total('presses')))/len(rows),3)]
        text.append(','.join(map(str,result)))
        if label in ('holdout','cold','carry') or policy=='attention':print(text[-1])
    rendered='\n'.join(text)+'\n'
    path=ROOT/'summary.csv'
    if '--write' in __import__('sys').argv:
        with path.open('x') as f:f.write(rendered)
    else:require(path.read_text()==rendered,'stale summary')
    print('Replayed',len(table),'paths including',len(held),'fresh projects with independent binary ordering.')

if __name__=='__main__':
    optimal()
    audit()
