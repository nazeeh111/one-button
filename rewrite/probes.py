"""Independently validate test lines, distinguishability, transfer and reversals."""
from hashlib import sha256
from itertools import combinations
from pathlib import Path
import json
from audit import parse,resolve,names,delay,separators,punct,need

root=Path(__file__).parent
basis=json.loads((root/'test-lines.json').read_text())
rows=list(map(parse,basis['examples']))
need(len({*basis['examples']})==len(rows),'duplicate example')
for text,row in zip(basis['examples'],rows):
    need(0<len(text)<=256 and 0<len(row[0])<=32 and max(map(len,row[0]))<=64,'invalid line')
ids=[k+str(j) for k in 'FEWwNn' for j in range(32)]+[pre+d for d in punct for pre in '<>']
need(ids==basis['selectors'] and basis['forms']==['raw','upper','lower','initial','number'],'expected grammar')
pairs=equal=0
for style,digest in zip(basis['forms'],basis['fingerprints'],strict=True):
    vectors={q:[resolve(line,q,style) for line in rows] for q in ids}
    canonical=json.dumps(list(vectors.values()),ensure_ascii=False,separators=(',',':')).encode()
    need(sha256(canonical).hexdigest()==digest,'implementations disagree')
    always_empty=lambda q: (style=='number' and q[0] in 'Ww') or (style=='initial' and q[0] in 'Nn')
    for a,b in combinations(ids,2):
        same=vectors[a]==vectors[b]
        need(same==(always_empty(a) and always_empty(b)),(style,a,b))
        pairs+=1;equal+=int(same)
print(len(ids),'selectors,',len(rows),'test lines,',pairs,'pairs across five styles,',pairs-equal,'separated,',equal,'both always missing.')

def read(name):
    return [json.loads(s) for s in (root/name).read_text().splitlines()]
tasks,history,results=map(read,['tasks.jsonl','questions.jsonl','probes.jsonl'])
need(len(tasks)==len(results)==512 and len(history)==1536,'wrong size')

def output(values,line,joins):
    if any(v is None for v in values):return line
    return ''.join((separators[joins[j-1]] if j else '')+v for j,v in enumerate(values))

for i,(t,result) in enumerate(zip(tasks,results)):
    need(t['id']==result['id'] and t['family']==result['family'],'group')
    learned=history[i*3]['rule']['atoms'][::2]
    later=history[i*3+2]
    target=[names(parse(t['example']),s['index'])[s['selector']] for s in t['slots']]
    need(len(target)==len(learned),'arity')
    opened=expert=0
    states=[]
    for a,actual in zip(learned,target):
        states.append(a['via'])
        if len(a['via'])>1:
            opened+=1
            expert+=delay(a['via'].index(actual))
    cost=0
    for slot,line,choice in result['choices']:
        need(0<=slot<2*len(states) and slot%2==0 and 0<=line<len(rows),'bounds')
        j=slot//2
        before=states[j]
        read_field=lambda q:resolve(rows[line],q,learned[j]['form'])
        outcomes=set(map(read_field,before))
        answer=read_field(target[j])
        need(0<=choice<len(outcomes) and len(outcomes)>1,'question')
        states[j]=[q for q in before if read_field(q)==answer]
        need(0<len(states[j])<len(before),'no progress')
        cost+=delay(choice)
    need(states==[[s] for s in target],'missing or ambiguous transfer')
    need((opened,expert,cost,later['ms'],len(later['steps']))==(result['open'],result['expert'],result['ms'],result['deferred'],result['deferredChoices']),'cost')
    # Independent aggregation by columns, then by rows. Reversals deliberately
    # prefer the first remaining selector whose vector differs at least once.
    lines=t['b'].split('\r\n')
    records=list(map(parse,lines))
    correct=[];changed=[]
    for a,actual in zip(learned,target):
        values=lambda q:[resolve(r,q,a['form']) for r in records]
        truth=values(actual)
        correct.append(truth)
        changed.append(next((values(q) for q in a['via'] if values(q)!=truth),truth))
    checks=[sum(a!=b for a,b in zip(correct,changed)),0,0,0]
    after=[]
    for line,v,w in zip(lines,zip(*correct),zip(*changed)):
        checks[1]+=sum(a!=b for a,b in zip(v,w))
        checks[2]+=int(v!=w)
        after.append(output(v,line,t['joints']))
        checks[3]+=int(output(w,line,t['joints'])!=after[-1])
    need(checks==[result[k] for k in ['changed','wrong','rows','visible']],'reversal')
    need('\r\n'.join(after)==later['after'],'transfer output')

for family in ['stable','variable','punctuation','repeated','all']:
    cohort=[s for s in results if family=='all' or s['family']==family]
    total=lambda k:sum(s[k] for s in cohort)
    positive=lambda k:sum(s[k]>0 for s in cohort)
    print(family,len(cohort),'documents,',positive('open'),'open,',total('open'),'open slots.')
    print('expert ms',total('expert'),'test ms',total('ms'),'later ms',total('deferred'),
        'answers',sum(len(s['choices']) for s in cohort),'later answers',total('deferredChoices'),
        'tests cost more / equal / less',*(sum((s['ms']>s['deferred'])-(s['ms']<s['deferred'])==d for s in cohort) for d in [1,0,-1]))
    print('Reversed docs / visible docs / slots / cells / rows / visible rows',positive('changed'),positive('visible'),total('changed'),total('wrong'),total('rows'),total('visible'))
