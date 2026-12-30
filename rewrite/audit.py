"""Independent parser, finite-state minimax oracle and synthetic trace verifier."""
from collections import OrderedDict
from functools import lru_cache
from itertools import permutations
from pathlib import Path
from statistics import mean
import re,json,csv,math

ROOT=Path(__file__).parent
separators={'comma':', ','space':' ','under':'_','slash':' / ','hyphen':'-','colon':': ','bar':' | ','arrow':' → '}
punct=',.;:/|_-#()[]{}=+~\\—–'
token=re.compile(r'[0-9]+|[^0-9 \t'+re.escape(punct)+r']+')
def need(value,detail):
    if not value:raise ValueError(detail)

def parse(line):
    spans=list(token.finditer(line))
    marks=[]
    for i in range(len(spans)+1):
        left=spans[i-1].end() if i else 0
        right=spans[i].start() if i<len(spans) else len(line)
        sep=line[left:right].replace(' ','').replace('\t','')
        marks.append(sep if len(sep)==1 and sep in punct else '')
    word=[m.group() for m in spans]
    return word,marks

def names(example,i):
    cols,marks=example
    kind='N' if cols[i].isdigit() else 'W'
    positions=[k for k,v in enumerate(cols) if v.isdigit()==cols[i].isdigit()]
    choices=['F'+str(i),'E'+str(len(cols)-i-1),kind+str(positions.index(i)),kind.lower()+str(positions[::-1].index(i))]
    for j,prefix in [(i,'>'),(i+1,'<')]:
        if marks[j] and marks.count(marks[j])==1:choices.append(prefix+marks[j])
    return tuple(choices)

def resolve(scene,rule,style):
    fields,marks=scene
    axis=rule[0]
    if axis in '<>':
        if marks.count(rule[1])!=1:return None
        j=marks.index(rule[1])-(axis=='<')
        if not (0<=j<len(fields)):return None
        value=fields[j]
    else:
        seq=fields if axis in 'FE' else [v for v in fields if v.isdigit()==(axis.upper()=='N')]
        if axis in 'Ewn':seq=seq[::-1]
        if int(rule[1:])>=len(seq):return None
        value=seq[int(rule[1:])]
    if style=='number':return (value.lstrip('0') or '0') if value.isdigit() else None
    if style=='raw':return value
    if style=='initial':return value[:1].upper() if value.isascii() and value[0].isalpha() else None
    return value.translate(str.maketrans('abcdefghijklmnopqrstuvwxyz','ABCDEFGHIJKLMNOPQRSTUVWXYZ') if style=='upper'
        else str.maketrans('ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz'))

def delay(i):return 1125 if i==0 else 1450+1600*i
total=0
ambiguous=0
orders=0
def examine(rows,pool,answer,form,slot):
    """Try every legal output question and every possible ordering."""
    global total,ambiguous
    total+=1
    observed={k:tuple(resolve(line,k,form) for line in rows) for k in pool}
    legal_indices=tuple(range(len(rows)))
    @lru_cache(None)
    def solve(ids):
        global orders
        identical=set()
        best_cost=math.inf
        depth=math.inf
        query=None
        for i in legal_indices:
            groups=OrderedDict()
            for k in ids:groups.setdefault(observed[k][i],[]).append(k)
            if len(groups)==1:continue
            blocks=tuple(tuple(v) for v in groups.values())
            if blocks in identical:continue
            identical.add(blocks)
            later=[solve(b) for b in blocks]
            depth=min(depth,1+max(s[1] for s in later))
            where=tuple(v[0] for v in later)
            worst=math.inf
            for choice in permutations(range(len(where))):
                orders+=1
                cost=max(delay(j)+where[k] for j,k in enumerate(choice))
                worst=min(worst,cost)
            if best_cost>worst:
                best_cost=worst
                # Separate check of the actual canonical tie order used
                # by the engine. The cost above came from all permutations.
                idx=sorted(range(len(where)),key=lambda k:-where[k])
                need(max(delay(j)+where[k] for j,k in enumerate(idx))==worst,'assignment')
                query=(i,[blocks[v] for v in idx])
        return (best_cost,depth,query) if query else (0,0,None)
    ms,q,query=solve(pool)
    ambiguous+=bool(query)
    replay=[]
    active=pool
    while query:
        i,options=query
        hit=next(j for j,subset in enumerate(options) if answer in subset)
        replay.append([i,slot,hit,len(options)])
        active=options[hit]
        _,_,query=solve(active)
    need(all(observed[k]==observed[answer] for k in active),'remaining output')
    cells=0;units=0
    for i in legal_indices:
        possible=list(dict.fromkeys(observed[key][i] for key in pool))
        if len(possible)>1:
            cells+=1
            units+=delay(possible.index(observed[answer][i]))
    return ms,q,replay,active,cells,units,observed

def run(task):
    example=parse(task['example'])
    initial=[names(example,s['index']) for s in task['slots']]
    hidden=[options[s['selector']] for options,s in zip(initial,task['slots'])]
    for trial in ['first','fresh','reuse']:
        score=next(scores)
        trace=next(traces)
        need((task['family'],str(task['id']),trial)==(score['family'],score['id'],score['trial']),'order')
        need((task['family'],task['id'],trial)==(trace['family'],trace['id'],trace['trial']),'trace')
        text=task['a' if trial=='first' else 'b']
        lines=text.splitlines()
        rows=list(map(parse,lines))
        pools=old if trial=='reuse' else initial
        fields=[]
        blind=[]
        learned=[]
        trail=[]
        ms=depth=cells=units=expert=expert_ms=0
        opened=set()
        for j,(s,pool,answer) in enumerate(zip(task['slots'],pools,hidden)):
            cost,q,path,left,c,n,observed=examine(rows,pool,answer,s['form'],2*j)
            ms+=cost;depth+=q;cells+=c;units+=n
            expert+=int(len(pool)>1)
            if len(pool)>1:expert_ms+=delay(pool.index(answer))
            fields.append(observed[answer]);blind.append(observed[pool[0]])
            for i in range(len(lines)):
                if len({v[i] for v in observed.values()})>1:opened.add(i)
            learned.append(left)
            trail.extend(path)
        if trial=='first':old=learned
        need(trail==trace['steps'],'mismatched production choices')
        expected=[]
        for j,pool in enumerate(learned):
            if j:expected.append({'form':task['joints'][j-1],'via':[]})
            expected.append({'form':task['slots'][j]['form'],'via':list(pool)})
        need(expected==trace['rule']['atoms'] and trace['rule']['format']=='one-button.rewrite/1','retained alternatives')
        broken=changed=wrong=0
        correct=[]
        def combine(parts,line):
            if None in parts:return line
            return ''.join(((separators[task['joints'][j-1]] if j else '')+v) for j,v in enumerate(parts))
        for i,(truth,guess) in enumerate(zip(zip(*fields),zip(*blind))):
            line=combine(truth,lines[i]);correct.append(line)
            wrong+=int(combine(guess,lines[i])!=line)
            broken+=int(None in truth);changed+=int(lines[i]!=line)
        result=('\n' if trial=='first' else '\r\n').join(correct)
        need(result==trace['after'],'wrong assembled text')
        bad=sum(x!=y for a,b in zip(fields,blind) for x,y in zip(a,b))
        times=sum(delay(step[2]) for step in trail)
        metrics=dict(time_max_ms=ms,depth_max_presses=depth,time_presses=len(trail),time_ms=times,
          time_extra=sum(step[3]-2 for step in trail),protected=broken,changed=changed,blind_exact=int(wrong==0),
          blind_fields=bad,blind_wrong_lines=wrong,cells=cells,cells_ms=units,expert=expert,expert_ms=expert_ms,
          programs=math.prod(map(len,pools)),remaining=math.prod(map(len,learned)),open=len(opened))
        for label,want in metrics.items():need(int(score[label])==want,(label,want,score[label]))
        need(ms==trace['maxMs'] and times==trace['ms'],'cost claim')
        for alt in ('first','balanced','depth','time'):
            need(int(score[alt+'_max_ms'])>=ms and int(score[alt+'_max_presses'])>=depth,'worse optimum')

def summarize():
    for trial in ['first','fresh','reuse']:
        for fam in ['stable','variable','punctuation','repeated','total']:
            g=[r for r in data if r['trial']==trial and (fam=='total' or r['family']==fam)]
            val=lambda k: [int(v[k]) for v in g]
            avg=lambda k: round(mean(val(k)),3)
            n=len(g)
            print(trial,fam,n,'blind output/vector exact',sum(val('blind_exact')),val('blind_fields').count(0),
                'zero questions',val('time_presses').count(0),'applied lines',sum(val('changed')),'held',sum(val('protected')),'largest set',max(val('programs')))
            print('costs',*(avg(k) for k in ['cells','cells_ms','expert','expert_ms','first_presses','first_ms','balanced_presses','balanced_ms','depth_presses','depth_ms','time_presses','time_ms']))
            if fam=='total':
                print('mean seconds including 500ms per extra alternative and separately 1s per choice')
                for m in ['first','balanced','depth','time']:
                    print(m,round((avg(m+'_ms')+500*avg(m+'_extra'))/1000,3),round(avg(m+'_ms')/1000+avg(m+'_presses'),3),
                        'worst-case mean',avg(m+'_max_ms'),'slower than first',sum(a>b for a,b in zip(val(m+'_ms'),val('first_ms'))))

if __name__=='__main__':
    with (ROOT/'scores.csv').open() as f:data=list(csv.DictReader(f))
    scores=iter(data)
    tasks=list(map(json.loads,(ROOT/'tasks.jsonl').read_text().splitlines()))
    traces=map(json.loads,(ROOT/'questions.jsonl').read_text().splitlines())
    need(len(tasks)==512 and len(data)==1536,'counts')
    for task in tasks:run(task)
    need(next(scores,None) is None and next(traces,None) is None,'extra results')
    need(total>=2000,'too few field problems')
    print('Independently verified',total,'field problems including',ambiguous,'ambiguous fields and',orders,'ordered candidate questions.')
    summarize()
