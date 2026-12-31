"""Independent timing and private message replay. No AppKit, browser, JS or user text."""
from pathlib import Path
from collections import defaultdict
from itertools import groupby
import json,re,sys

ROOT=Path(__file__).parent
def need(ok,msg):
    if not ok:raise ValueError(msg)

def ticks(position,review):
    step=2200 if review else 1600
    return (step+650)//2 if not position else 650+(position*2+1)*step//2

alphabet=['abcdef','ghijkl','mnopqr','stuvwx','yz.,?!']
def numeric_spelling(text):
    # Position of Done changes after the first character. Symbols are behind
    # More, Symbols, range, symbol group, and finally the character.
    out=[]
    for j,c in enumerate(text):
        if c==' ':out.append(5)
        elif c in '()':out+=[8 if j else 6,1,0,3,3+(c==')')]
        else:
            pos=next(i for i,x in enumerate(alphabet) if c in x)
            out+=[pos,alphabet[pos].index(c)]
    out.append(7)
    return len(out),sum(ticks(i,False) for i in out)

def tokens(s):
    return re.split('([a-z]+)',s)
def until(cursor,token):
    seq=[]
    for step in cursor:
        if step[0]==token:return seq
        seq.append(step[0])
    raise ValueError('missing '+token)
def spell(keys):
    result=''
    stream=iter(keys)
    for name in stream:
        if name=='space':result+=' ';continue
        if name=='more':
            need([next(stream) for _ in range(3)]==['symbols','set0','set3'],'punctuation')
            result+='@+&()#'[int(next(stream)[4:])]
        else:
            need(name.startswith('letters'),'character menu')
            result+=alphabet[int(name[7:])][int(next(stream)[4:])]
    return result

def read_events(out,saved):
    steps=out['steps'];i=0
    def see():return steps[i][0]
    def get():
        nonlocal i
        first=see();i+=1;return first
    def expect(want):
        actual=get()
        need(actual==want,(actual,want,out['target']))
    if see()=='wake':expect('wake')
    expect('words')
    if see()=='new':
        expect('new')
        j=i
        while see()!='done':get()
        text=spell([s[0] for s in steps[j:i]])
        expect('done')
        need(numeric_spelling(text)[0]==i-j,'spelling length')
        need(numeric_spelling(text)[1]==steps[i-1][4]-steps[j-1][4],'spelling clock')
        row=tokens(text)
        owner=None
    else:
        expect('saved');expect('saved0');owner=saved[0]
        if see()=='examples':
            expect('examples');expect('example1');row=owner[1].copy()
        else:row=owner[0].copy()
        expect('use')
    while see()=='change':
        expect('change')
        k=int(get()[2:])
        key=get()
        if key=='spell':
            seq=[]
            while see()!='done':seq.append(get())
            expect('done')
            value=spell(seq)
        elif key=='borrow':
            candidates=list(dict.fromkeys(v for v in row[1::2] if v!=row[k]))
            value=candidates[int(get()[4:])]
        elif key=='value0':
            value=next(r[k] for r in owner if r[k]!=row[k])
        else:raise ValueError('unexpected edit '+key)
        slots=[j for j in range(1,len(row),2) if j!=k and row[j]==row[k]]
        bits=[all(example[k]==example[j] for example in owner) for j in slots]
        if slots:
            key=get()
            if key=='only':bits=[False]*len(slots)
            elif key=='all':bits=[True]*len(slots)
            elif key=='choose':
                for j in range(0,len(bits),2):
                    index=int(get()[4:])
                    for p in range(j,min(j+2,len(bits))):bits[p]^=bool(index & (1<<(p-j)))
            else:need(key=='suggested','unexpected group '+key)
            for j,b in zip(slots,bits):
                if b:row[j]=value
        row[k]=value
    if see()=='remember':
        expect('remember');expect('confirm')
        if owner is None:saved.insert(0,[row.copy()])
        else:owner.append(row.copy())
    need(sum(map(len,saved))==out['examples'],'sample count')
    need(''.join(row)==out['target'],'produced a different message')
    need(i==out['finish'],'unexpected end of editing')
    expect('use');expect('read')
    for _ in range((len(out['target'])-1)//26):expect('next')
    expect('back');expect('confirm');expect('confirm')
    need(i==len(steps),'incomplete review')

def cost(row,prior):
    steps=row['steps']
    need(len(steps)==row['presses'],'count')
    clock=prior;loaded=0
    for name,i,n,review,at in steps:
        if name=='wake':
            need(n==0 and at==0 and prior==0,'wake')
            continue
        need(0<=i<n<=11,'visible choices')
        clock+=ticks(i,review);loaded+=500*max(n-2,0)
        need(clock==at,(row['policy'],name,clock,at))
    need(clock-prior==row['ms'] and loaded==row['loaded'],'times')
    return clock

def oracle(actual,base,contrast):
    i=actual['index']
    moves=2+(i==0)
    time=2250
    if i==6:
        m,t=numeric_spelling(actual['target'])
        moves+=m;time+=t
    elif i in [2,4,5]:
        to=set(v for a,v in zip(tokens(base),tokens(actual['target'])) if a!=v)
        for v in to:
            m,t=(1,1125) if v in tokens(contrast) else numeric_spelling(v)
            moves+=m+2;time+=t+2250
    for name,index,n,review,at in actual['steps'][actual['finish']:]:
        moves+=1;time+=ticks(index,review)
    return moves,time

if __name__=='__main__':
    scripts=[line.split(' | ')[1:] for line in (ROOT/'MESSAGES.md').read_text().splitlines() if line.startswith(('| Direction |','| Conversation |','| Code |'))]
    goals=[[s.removesuffix(' |') for s in script] for script in scripts]
    file='current.jsonl' if '--groups' in sys.argv else 'updated.jsonl' if '--repairs' in sys.argv else 'messages.jsonl'
    rows=[json.loads(s) for s in (ROOT/file).read_text().splitlines()]
    need(len(goals)==3 and len(rows)==105,'scripts')
    data=defaultdict(list)
    for row in rows:data[row['name'],row['policy']].append(row)
    results=defaultdict(list)
    for family,targets in zip(['direction','conversation','code'],goals):
        for policy in ['spell','recall','one','together','configured']:
            examples=[];clock=0
            group=data[family,policy]
            need(len(group)==7,'number of messages')
            for i,r in enumerate(group):
                need(r['target']==targets[i] and r['index']==i and r['prior']==clock,'declared intention')
                if policy=='configured':
                    expected=oracle(data[family,'spell'][i],targets[0],targets[1])
                    need((r['presses'],r['ms'])==expected,'configured comparison')
                    clock+=r['ms']
                else:
                    read_events(r,examples);clock=cost(r,clock)
            results[policy].extend(group)
        for other in ['spell','recall','one','configured']:
            for metric in ['presses','ms']:
                a=b=0
                series=[]
                for x,y in zip(data[family,'together'],data[family,other]):
                    a+=x[metric];b+=y[metric];series.append(a-b)
                win=next((j+1 for j in range(7) if max(series[j:])<0),None)
                print(family,'strict crossover vs',other,metric,win)
    for policy,group in results.items():
        print(policy,'moves',sum(r['presses'] for r in group),'ms',sum(r['ms'] for r in group),
              'loaded ms',sum(r['ms']+r['loaded'] for r in group) if policy!='configured' else 'modeled')
    print('Verified 84 switch-driven messages and 21 modeled configured cases including exact private text.')
