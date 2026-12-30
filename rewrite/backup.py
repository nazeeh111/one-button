"""Check the post-study fallback simulation without the JS engine."""
from pathlib import Path
from itertools import zip_longest
from audit import parse,resolve,need,separators
import csv,json

root=Path(__file__).parent
tasks=[json.loads(s) for s in (root/'tasks.jsonl').read_text().splitlines()]
traces=[json.loads(s) for s in (root/'questions.jsonl').read_text().splitlines()]
with (root/'backup.csv').open() as f:data=list(csv.DictReader(f))
need(len(tasks)==len(data)==512 and len(traces)==3*len(data),'lengths')

def field(line,a,backup):
    style=a['form']
    if not a['via']:return separators[style]
    values={resolve(line,q,style) for q in a['via']}
    need(len(values)==1,'unresolved field')
    value=next(iter(values))
    if value is not None or not backup:return value
    group=[v for v in line[0] if v.isdigit()==(style=='number')]
    if not group:return None
    v=group[-1]
    if style=='number':return str(int(v))
    if style=='initial':return v[0].upper() if v.isascii() and v[0].isalpha() else None
    if style=='upper':return v.upper()
    if style=='lower':return v.lower()
    return v

def render(line,parts):
    return line if None in parts else ''.join(parts)

totals=[0]*6
for task,trace,score in zip_longest(tasks,traces[2::3],data):
    need(trace['trial']=='reuse' and trace['id']==task['id']==int(score['id']) and trace['family']==task['family']==score['family'],'wrong record')
    result=[]
    stats=[0]*6
    for line in task['b'].split('\r\n'):
        row=parse(line)
        parts=[[field(row,a,enabled) for a in trace['rule']['atoms']] for enabled in (False,True)]
        need(all(x is None or x==y for x,y in zip(*parts)),'clobbered a value')
        old,new=[render(line,p) for p in parts]
        result.append(old)
        missing,residual=[None in p for p in parts]
        checks=(missing,missing and not residual,residual,line!=old,line!=new,missing and line!=new)
        stats=[x+y for x,y in zip(stats,checks)]
    need('\r\n'.join(result)==trace['after'],'invalid initial document')
    need(stats==list(map(int,list(score.values())[2:])),'incorrect count')
    totals=[x+y for x,y in zip(totals,stats)]
print('Replayed 512 backup policies. Missing, restored, still missing, changed before, after and among restored:',*totals)
