from collections import defaultdict,Counter
from check import require,realize,ROOT
import csv


def records(name):
    with (ROOT/(name+'.csv')).open() as f:
        return list(csv.DictReader(f))


def audit():
    records1,records2=records('revisions'),records('rejection')
    require(len(records1)==len(records2)==864,'length')
    for row,b in zip(records1,records2):
        answers=row['answers']
        seen={}
        for i in range(0,len(answers),3):
            k=int(answers[i:i+2],16)
            before=row['inherited'][k]
            if before!='?':
                seen[k]=str(int(before)^int(answers[i+2]))
        w,h=int(row['w2']),int(row['h2'])
        args=w,h,row['seed2'],'?'*(w*(h-1)),bool(int(row['wrap2']))
        table={i:str(int(row['private'][i])^int(row['change'][i])) for i in range(64)}
        goal,needed=realize(*args,table)
        require(all(table[k]==v for k,v in seen.items()),'unauthored inference')
        keep=len(set(needed)&seen.keys())
        n=len(needed)-keep
        completed=seen|{k:table[k] for k in needed if k not in seen}
        require(realize(*args,completed)[0]==goal,'reconstruction')
        expected=[row['family'],row['id'],row['probes'],len(seen),keep,n,int(row['probes'])+n,row['cold'],row['restart'],1]
        require(list(map(str,expected))==list(b.values()),'counts')
    for family in ['retest','inside','outside']:
        a=[row for row in records2 if row['family']==family]
        def mean(var):return round(sum(int(c[var]) for c in a)/len(a),3)
        print(family,'exact',len(a),'retained',mean('retained'),'useful',mean('valuable'),
              'followups',mean('followups'),'total',mean('total'),'reset',mean('reset'),
              'failed then restart',mean('blind_restart'),'cheaper to reset',sum(int(c['total'])>int(c['reset']) for c in a))
    examples=records('literal')
    require(len(examples)==384,'literal set')
    for item in examples:
        w,h=int(item['width']),int(item['height'])
        g=item['grid']
        wrap=bool(int(item['wrap']))
        states=defaultdict(Counter)
        for t in range(1,h):
            row=g[(t-1)*w:t*w]
            padded=(row[-1] if wrap else '0')+row+(row[0] if wrap else '0')
            for x in range(w):
                local=padded[x:x+3]
                context=(local,g[(t-2)*w+x] if t>=2 else '0',x==0 or x==w-1,t%2)
                states[context][g[t*w+x]]+=1
        lower=sum(min(values['1'],values['0']) for values in states.values())
        require(lower==int(item['exceptions'])==sum(c!='?' for c in item['pins']),'minority count')
        rendered,_=realize(w,h,g[:w],item['pins'],wrap,dict(enumerate(item['law'])))
        require(rendered==g,'literal replay')
    print('384 arbitrary grids. Total exceptions',sum(int(r['exceptions']) for r in examples),
          'of',sum(len(r['pins']) for r in examples),'non-seed cells.')


if __name__=='__main__':audit()
