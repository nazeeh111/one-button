"""Verify each trace charge, including the extra reading budget."""
from pathlib import Path
from statistics import mean
import csv
ROOT=Path(__file__).resolve().parent

def rows(name):
    with (ROOT/(name+'.csv')).open() as f:
        return list(csv.DictReader(f))

def check(flag,detail):
    if not flag:raise ValueError(detail)

def slot(i):return 1125 if i==0 else 1450+1600*i

def trace(text):
    check(len(text)%3==0,'triple')
    for j in range(0,len(text),3):
        size,pos,answers=map(int,text[j:j+3])
        check(2<=size<=5 and pos<size and 1<=answers<=4,'menu')
        yield slot(pos),size-2,answers

def verify(row,ref,charge,field='trace'):
    ms=total=n=0
    for wait,amount,used in trace(row[field]):
        ms+=wait;total+=amount;n+=used
        check(n<=len(ref),'overreach')
        baseline=sum(ref[:n])
        check(ms<=baseline and ms+charge*total<=baseline+1600,'cumulative budgets')
    check(n==len(ref),'missing decisions')
    return ms,total,n

def controller():
    records=rows('controller')
    check(len(records)==1920,'controller size')
    keys=[]
    slip_penalties=[]
    for i in range(0,len(records),5):
        block=records[i:i+5]
        keys.append((block[0]['family'],int(block[0]['id'])))
        ref=[w for w,_,_ in trace(block[0]['trace'])]
        for r,pair in zip(block,[(0,0),(250,0),(500,0),(1000,0),(500,1)]):
            charge,slip=pair
            check((r['family'],int(r['id']))==keys[-1] and (int(r['charge']),int(r['slip']))==pair,'identity')
            ms,total,n=verify(r,ref,charge)
            edges=len(r['trace'])//3
            check([n,edges,ms,total,sum(ref),ms+charge*total,ms+charge*total-sum(ref)]==
                [int(r[f]) for f in ('questions','answer_edges','answer_ms','extra','budget_ms','with_reading_ms','overrun_ms')],'accounting')
            # The real routes contain wake and entry to the lesson, then review.
            # Changing the reading setting is two extra selections. Do not
            # compare one answer-time-only arm to another's total entry time.
            if not slip:
                check(int(r['edges'])==edges+(6 if charge in (250,1000) else 4),'extra presses')
                if charge in (0,500):
                    check(int(r['total_ms'])==ms+1125+slot(int(charge!=0))+1425,'entry and approval')
            else:
                prior=block[2]
                check(r['slipped']=='1' and r['trace']==prior['trace'],'correction failed')
                check(int(r['edges'])>int(prior['edges']),'hidden repair')
                slip_penalties.append(int(r['total_ms'])-int(prior['total_ms']))
    check(len(set(keys))==384,'duplicates')
    print('Checked 1,920 controller traces. 384 corrections added between',min(slip_penalties),'and',
        max(slip_penalties),'ms, mean',round(mean(slip_penalties),3))

def words():
    records=rows('wording')
    check(len(records)==1536,'word count')
    seen=set()
    for r in records:
        n=int(r['n'])
        hidden=r['private']
        key=(r['family'],n,int(r['id']))
        check(key not in seen and len(hidden)==n and set(hidden)<=set('01'),'target')
        seen.add(key)
        yes,no=2,1
        ref=[]
        for c in hidden:
            ref.append(slot(int((yes>=no)!=(c=='1'))))
            yes+=int(c=='1');no+=int(c=='0')
        ms,extra,done=verify(r,ref,500)
        corrections=min(hidden.count('1'),hidden.count('0'))
        check([sum(ref),ms,len(r['trace'])//3,extra,ms+extra*500,corrections+1,int(corrections==0),1]==
            [int(r[f]) for f in ('single_ms','group_ms','presses','extra','paid_ms','oracle_presses','whole_shortcut','exact')],'word choices')
    print('Checked',len(seen),'wording traces against independent adaptive ordering.')

if __name__=='__main__':
    controller()
    words()
