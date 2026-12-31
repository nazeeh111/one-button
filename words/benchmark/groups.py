"""Reproduce spelling alternatives independently, down to the charged position of each letter."""
from pathlib import Path
from itertools import product,zip_longest
from collections import defaultdict,Counter
from functools import lru_cache
from hashlib import sha256
from string import ascii_lowercase
from zipfile import ZipFile
from statistics import mean,median
from math import ceil,prod
import csv,json,re,sys
from masks import draws,verify,delay
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).parent
model=json.loads((ROOT/'models/group-model.js').read_text().split('=',1)[1])
abc=ascii_lowercase+'$'
groups=model['groups']
verify(''.join(groups)==ascii_lowercase and len(groups)==4,'letter groups')
group={c:str(i) for i,g in enumerate(groups) for c in g}
def code(w):return ''.join(group[c] for c in w)
frequency=dict(model['frequencies'])
contexts={(a,b):n for a,b,n in model['transitions']}
matches=defaultdict(list)
for word in frequency:
    digits=code(word)
    for end in range(1,len(digits)+1):matches[digits[:end]].append(word)

@lru_cache(50000)
def predict(digits,prev):
    return sorted(matches[digits],key=lambda w:(-(frequency[w]+45*contexts.get((prev,w),0))*
                  (4 if len(digits)==len(w) else 1),w))[:3]

@lru_cache(None)
def weights(history):
    prior=[1/27]*27
    for key,mass in [('',27),(history[-1],24),(history,9)]:
        counts=model['characters'].get(key,[0]*27)
        den=mass+sum(counts)
        prior=[(a*mass+b)/den for a,b in zip(prior,counts)]
    return dict(zip(abc,prior))

def all_letters(suffix):
    return product(*(groups[int(i)] for i in suffix))

def evidence(state,suffix):
    # Forward filter over last-two-letter states. The JS code recurses
    # backwards from the end. Keep the full sum, not the best continuation.
    frontier={state:1.}
    for digit in suffix:
        after=defaultdict(float)
        for prev,p in frontier.items():
            row=weights(prev)
            for x in groups[int(digit)]:after[prev[-1]+x]+=row[x]*p
        frontier=after
    return sum(v*weights(k)['$'] for k,v in frontier.items())

@lru_cache(200000)
def scores(state,digits,method):
    chars=groups[int(digits[0])]
    if method=='alphabet':return chars
    p=weights(state)
    values={c:p[c]*(evidence(state[-1]+c,digits[1:]) if method=='future' else 1) for c in chars}
    den=sum(values.values())
    return ''.join(sorted(chars,key=lambda c:-int(values[c]/den*1e12+.5)))

def ranks(word,method):
    key=code(word)
    return ''.join(str(scores(('^^'+word[:i])[-2:],key[i:],method).index(c)) for i,c in enumerate(word))

def exhaustive():
    for n in range(1,4):
        for digits in product('0123',repeat=n):
            for state in ['^^','qu','zz','th']:
                direct=0
                for sequence in all_letters(digits):
                    s=state+''.join(sequence)+'$'
                    direct+=prod(weights(s[i-2:i])[s[i]] for i in range(2,len(s)))
                verify(abs(evidence(state,digits)-direct)<1e-13,'exhaustive evidence')
    print('336 complete suffix and context checks passed.')
def rows(name):
    with (HERE/name).open() as f:return list(csv.DictReader(f))
def ints(r,names):return tuple(int(r[k]) for k in names.split())
def ms(i,review=False):return (1425 if i==0 else 1750+2200*i) if review else delay(i)
def letters(s):return sum(delay(int(c)) for c in s)
def data():
    paths=[Path(p) for p in sys.argv[1:] if not p.startswith('--')]
    def source(i,path):return paths[i] if len(paths)>i else ROOT/path
    def check(data,pin):
        assert sha256(('\n'.join(data)+'\n').encode()).hexdigest()==pin
        return data
    standard=[s.strip().lower() for s in source(0,'work/phrases2.txt').read_text(encoding='utf-8-sig').strip().splitlines()]
    yield 'standard',check(standard,'4a0fdb068f4e6f3db0c713c51aa7a0dd15c50bc530bf628a95c630341fba7650')
    english=' '.join(re.findall('[a-z]+',source(1,'work/unseen.txt').read_text().lower()))
    tokens=english[english.index('when on board h m s beagle'):].split()
    prose=[' '.join(tokens[k:k+6]) for k in range(0,960,6)]
    yield 'prose',check(prose,'8bb14db9e6492924c49796a44ea08387b6ea5ce16cf995330ab023861d3b2c19')
    yield 'uncommon',(ROOT/'research/SPELLING.md').read_text().split('\x60\x60\x60text\n')[1].split('\n\x60\x60\x60')[0].splitlines()
    archive=source(2,'work/words/gutenberg.zip')
    verify(sha256(archive.read_bytes()).hexdigest()=='2d3c3ab548c653944310f37f536443ec85d0a0ad855fcae217a0c9efdce2d611','archive')
    with ZipFile(archive) as z:
        lines=re.findall(b'[a-z]+',z.read('gutenberg/melville-moby_dick.txt').lower())[:1800]
    yield 'melville',[b' '.join(lines[j:j+6]).decode('ascii') for j in range(0,1800,6)]

def replay(target):
    tokens=target.split()
    selections=[]
    again=[]
    trace=[]
    def choose(i,n,offer=0):
        verify(i<n<=11,'selection')
        selections.append((i,n,offer))
    for k,w in enumerate(tokens):
        end=int(k==len(tokens)-1)
        digits=code(w)
        prev=tokens[k-1] if k else ''
        options=[]
        width=7 if k else 5
        for j,c in enumerate(digits,1):
            choose(int(c),width,int(bool(options)))
            options=predict(digits[:j],prev)
            groups_left=0 if j==24 else 4
            width=groups_left+4+2*bool(options)+(len(options)>1)
            if w in options:
                rank=options.index(w)
                trace.append(str(j)+'abc'[rank])
                if rank==0:choose(groups_left+end,width,1)
                else:
                    choose(groups_left+2,width,1)
                    choose(2*(rank-1)+end,2*(len(options)-1)+1)
                break
        else:
            choose(width-4,width,int(bool(options)))
            order=ranks(w,'future')
            trace.append('x'+order)
            for index,num in zip(order,digits):choose(int(index),len(groups[int(num)])+3)
            choose(end,5)
            again.extend(map(int,digits))
    count=1+len(selections)
    clock=sum(delay(i) for i,_,_ in selections)
    reading=sum(500*(n-2) for _,n,_ in selections)
    return (' '.join(trace),count,clock,reading,sum(x for _,_,x in selections),count+len(again),clock+sum(map(delay,again)))

def stats(a):return round(mean(a),3)
def seconds(a):return stats([x/1000 for x in a])
def summarize(name,records):
    print(name,len(records),'word selection by rank or exact spelling',Counter('x' if w[0]=='x' else w[-1] for r in records for w in r['route'].split()))
    def col(k):return [int(r[k]) for r in records]
    own=col('ms')
    print('mode mean-moves s p95-s max-s slower-than-mode worst-loss-s')
    for k in ['','rows_','order_','joint_','ranked_','restart_']:
        clock=col(k+'ms')
        diff=[a-b for a,b in zip(own,clock)]
        print(k or 'groups',stats(col(k+'presses')),seconds(clock),sorted(clock)[ceil(len(own)*.95)-1]/1e3,max(clock)/1e3,
              sum(d>0 for d in diff),max(diff)/1e3)
    print('mean loaded-s',seconds([v+r for v,r in zip(own,col('reading'))]),'with-0.5s-per-offer',
          seconds([v+500*n for v,n in zip(own,col('offers'))]))
def phrases():
    results=rows('groups.csv')
    prior={}
    with (ROOT/'research/results/order.csv').open() as f:
        for r in csv.DictReader(f):
            if r['error']=='0':prior[r['set'],r['line'],r['policy']]=ints(r,'presses ms')
    checked=0
    for name,targets in data():
        subset=[r for r in results if r['set']==name]
        verify(len(subset)==len(targets),'length')
        for i,(t,r) in enumerate(zip(targets,subset)):
            verify(int(r['line'])==i+1 and int(r['length'])==len(t),'case')
            compare=replay(t)
            recorded=(r['route'],*ints(r,'presses ms reading offers restart_presses restart_ms'))
            verify(compare==recorded,(name,i+1,compare,recorded))
            for mode in ('rows','order','joint','ranked'):
                if name!='melville':
                    verify(prior[name,r['line'],mode]==ints(r,mode+'_presses '+mode+'_ms'),'prior keyboard')
            checked+=1
        summarize(name,subset)
    verify(checked==len(results)==980,'checked')
def names():
    u=draws(614207)
    values=defaultdict(list)
    cases=rows('names.csv')
    verify(len(cases)==256,'generated names')
    for i,row in enumerate(cases):
        w=''.join(abc[int(next(u)*26)] for _ in range(4+int(next(u)*8)))
        verify(w==row['word'] and int(row['id'])==i,'generated spelling')
        digits=code(w)
        for method in ['alphabet','past','future']:
            result=ranks(w,method)
            verify(row[method]==result,(method,w,row[method],result))
            values[method].append(letters(result))
        options=predict(digits,'')
        start=letters(digits)
        # Exact letters at the original menu, then End at position 1.
        exact=delay(4+2*bool(options)+(len(options)>1))+delay(1)
        direct=start+values['alphabet'][-1]
        price=start+exact+values['future'][-1]
        verify(ints(row,'future_presses future_ms')==(3+2*len(w),price),'cold price')
        values['cold'].append(price)
        values['restart'].append(price+start)
        values['direct'].append(direct)
        values['direct with Done'].append(direct+delay(1))
        values['fresh presses'].append(3+2*len(w))
        for issue in ['wrong','skip','extra']:
            j=0 if issue=='wrong' else len(w)//2
            alt=str((int(digits[j])+1)%4)
            error={'wrong':alt+digits[1:],'skip':digits[:j]+digits[j+1:],'extra':digits[:j]+alt+digits[j:]}[issue]
            proposals=predict(error,'')
            route=[5+2*bool(proposals)+(len(proposals)>1)]
            if len(error)>6:route.append(j//6)
            route.append(j%6)
            if issue=='skip':route.append(4)
            route.append(5 if issue=='extra' else int(digits[j]))
            cost=sum(delay(s) for s in route)
            verify(ints(row,issue+'_moves '+issue+'_ms')==(len(route),cost),(issue,i,cost))
            values[issue].append(cost)
            values[issue+' net'].append(cost+letters(error)-start)
        verify(ints(row,'teach_moves teach_ms')==(2,delay(3)+ms(2,True)),'teaching')
        opt=delay(4)+delay(1)+ms(1,True)
        verify(ints(row,'opt_moves opt_ms reuse_moves reuse_ms')==(3,opt,6,opt+delay(int(digits[0]))+delay(5)),'reuse')
        values['teach'].append(int(row['teach_ms']))
        values['opt'].append(opt)
        values['reuse'].append(int(row['reuse_ms']))
    for label,sample in values.items():print(label,stats(sample) if 'presses' in label else seconds(sample))
    for other in ('past','alphabet'):
        print('future slower than',other,sum(a>b for a,b in zip(values['future'],values[other])))
    print('verified 256 exact random spellings, 768 changed, omitted or extra groups and 256 transfers')
if __name__=='__main__':
    exhaustive()
    if '--names' not in sys.argv:phrases()
    if '--phrases' not in sys.argv:names()
