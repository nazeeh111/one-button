"""Independent read-only recomputation of published counts, pairs and the switch score.
Uses no production JS or third-party modules. Run from the repository root.
"""
from collections import defaultdict, Counter
from pathlib import Path
import csv
import hashlib
import json
import math
from statistics import mean

R = Path("research/results")

def load(name):
    return json.loads((R / name).read_text())

def rows(name):
    with (R / name).open(encoding='utf8', newline='') as fh:
        return list(csv.DictReader(fh))

def ensure(flag, detail):
    if not flag:
        raise ValueError(str(detail))

def close(a,b):
    ensure(math.isclose(a,b,abs_tol=.000051), (a,b))

def audit_sessions():
    summary = load("summary.json")
    runs = rows("sessions.csv")
    by_group = defaultdict(dict)
    ensure(len(runs) == 512 == summary['completed'], "sessions")
    for r in runs:
        k = r['condition'], r['policy']
        seed = int(r['seed'])
        ensure(seed not in by_group[k], "Repeated trial")
        by_group[k][seed] = r
        history = [int(r[f'pressesAfter{t}']) for t in range(1,13)]
        ensure(all(b > a for a,b in zip(history,history[1:])), "Non-increasing trace")
        ensure(history[-1] == int(r['presses']), k)
    for (task,mode),data in by_group.items():
        expected = summary['arms'][task][mode]
        ensure(len(data)==32, (task,mode))
        for metric in ['presses','ms','repairs','instruction','partial','applied','questions']:
            close(mean(int(v[metric]) for v in data.values()),expected[metric])
        for t in range(12):
            close(mean(int(v['pressesAfter'+str(t+1)]) for v in data.values()),expected['cumulative'][t])
        if mode!='induced':
            pair = summary['paired'][task][mode+'MinusInduced']
            other = by_group[(task,'induced')]
            ensure(set(data)==set(other), "Not paired")
            diffs=[int(data[i]['presses'])-int(other[i]['presses']) for i in other]
            close(mean(diffs),pair['presses']['mean'])
            close(mean(int(data[i]['ms'])-int(other[i]['ms']) for i in other)/1000,pair['seconds']['mean'])
            ensure(sum(d>0 for d in diffs)==pair['wins'] and diffs.count(0)==pair['ties'], "Paired signs")
    ensure(len(by_group)==16, "groups")
    # Reconstruct the physical-time trace from position and menu length only.
    for mode,events in load('trace.json').items():
        ms=0
        for event in events:
            i=event['slot']
            ensure(0<=i<event['count'], "position")
            ms += 1125 if i==0 else 2250+1600*(i-1)+800
            ensure(ms==event['ms'],(ms,event))
        source=by_group[('relative',mode)][summary['studySeed']]
        ensure(ms==int(source['ms']) and len(events)+1==int(source['presses']),mode)
    return {'paired_sessions':len(runs),'effects_per_session':12,'independently_timed_traces':4}

def audit_scope():
    data=rows('scope.csv')
    summary=load('scope.json')
    for target in summary['results']:
        values=[v for v in data if int(v['size'])==target['size'] and v['family']==target['type']]
        ensure(len(values)==target['n']==96, 'scope cases')
        ensure(sum(int(v['adaptiveCorrections'])==0 for v in values)==target['exact'], 'scope matches')
        close(mean(int(v['adaptiveAnswers']) for v in values),target['adaptive'])
        close(mean(int(v['orderedAnswers']) for v in values),target['ordered'])
        close(mean(int(v['adaptiveCorrections']) for v in values),target['toggles'])
        if target['type']=='pattern':
            close(mean(math.log2(int(v['distinctMasks'])) for v in values),target['lowerBound'])
    # For each writable row there is one default state and three disagreement
    # states, two of which are complete. Four independent rows give 4^4 and 3^4.
    ensure(summary['review']['states']==4**4 and summary['review']['completed']==3**4,'approval counts')
    ensure(summary['review']['refused']==4**4-3**4,'approval refusals')
    moves=rows('transfer.csv')
    for target in load('transfer.json')['arms']:
        values=[v for v in moves if (v['changed']=='true')==target['drift'] and v['policy']==target['policy'] and int(v['project'])==target['project']]
        ensure(len(values)==192,'transfer cases')
        ensure(sum(int(v['corrections'])==0 for v in values)==target['exact'], 'transfer matches')
        close(mean(int(v['answers']) for v in values),target['answers'])
        close(mean(int(v['corrections']) for v in values),target['corrections'])
    changes=rows('revision.csv')
    info=load('revision.json')
    ensure(len(changes)==info['sessions'],'revision count')
    for col,key in [('toggles','initialToggles'),('questions','extraAnswers'),('changed','interventions'),('corrections','afterToggles')]:
        ensure(sum(int(v[col]) for v in changes)==info[key],key)
    return {'scope_cases':len(data),'transfer_rows':len(moves),'revision_cases':len(changes)}

def audit_demo():
    def doc(name):
        return json.loads(Path('demo',name).read_text())
    film=doc('when-the-sea-looked-up.onebutton.json')['project']
    card=doc('dedication.onebutton.json')['project']
    motion=doc('undertow.move.json')['word']['ops'][0]['value']
    score=doc('switch-score.json')
    trace=score['presses']
    ensure(motion==card['clips'][0]['path'],"move transfer")
    ensure(card['clips'][0]['caption']=='I made this for you.',"correct words")
    ensure(sum(c['seconds'] for c in film['clips'])==34,'film length')
    ensure(len(trace)==31 and trace[0]=={'timeMs':0,'id':'start'},'replay length')
    elapsed=0
    for row in trace[1:]:
        i=row['index']
        elapsed+=1125 if i==0 else i*1600+1450
        ensure(elapsed==row['timeMs'],'replay clock')
    ensure(elapsed==load('summary.json')['replay']['menuTimeMs'],'report replay time')
    return {'film_seconds':34,'score_pulses':31,'default_menu_time_ms':elapsed}

if __name__=='__main__':
    print(json.dumps({**audit_sessions(),**audit_scope(),**audit_demo()},indent=2))
