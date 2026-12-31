"""Recompute all action gains. Verify the optimality witness without running a stopping algorithm."""
from collections import defaultdict,Counter
from statistics import mean
from zipfile import ZipFile
import sys,json,re
from groups import predict,frequency,delay,verify,code,letters,rows,data,ranks,ROOT,abc,draws
from matched import direct
cert=json.loads((ROOT/'models/turn-certificate.json').read_text())
plan=json.loads((ROOT/'models/word-turns.js').read_text().split('=',1)[1])
free=dict(cert['greedy'])
def actions(bits):
    n=min(3,len(predict(bits,'')))
    return (list('0123') if len(bits)<24 else [])+(['nextWord','endWord'] if n else [])+(['others'] if n>1 else [])+['exact']
def witness():
    observed=defaultdict(Counter)
    for w,f in frequency.items():
        digits=code(w)
        for j in range(1,len(w)+1):
            p=digits[:j]
            options=predict(p,'')
            if w in options:
                if options.index(w)==0:
                    observed[p]['nextWord']+=3*f
                    observed[p]['endWord']+=f
                else:observed[p]['others']+=4*f
                break
            elif j==len(w):observed[p]['exact']+=4*f
            else:observed[p][digits[j]]+=4*f
    verify(len(observed)==cert['menus'],'menus')
    verify((cert['step'],cert['extra'])==(1600,650),'pace')
    verify(plan==dict(cert['turns']) and len(plan)==len(cert['turns']),'same product')
    def cost(p,front=None):
        ordered=actions(p)
        if front:ordered.insert(0,ordered.pop(ordered.index(front)))
        return sum(delay(i)*observed[p][s] for i,s in enumerate(ordered))
    def gain(p,command):
        verify(command in actions(p) and command not in '0123','eligible shortcut')
        return cost(p)-cost(p,command)
    # A price at a terminal prefix pays for every prefix on its path.
    # At most one of these can be in any feasible solution.
    budget=Counter()
    for path,mass in cert['prices']:
        verify(path in observed and type(mass)==int and mass>0,'path prices')
        for j in range(len(path)+1):budget[path[:j]]+=mass
    earned=0
    for prefix,action in plan.items():
        verify(prefix in observed and all(prefix[:i] not in plan for i in range(len(prefix))),'two offers on a path')
        earned+=gain(prefix,action)
    unlimited=0
    for p in observed:
        local=max([0]+[gain(p,c) for c in actions(p) if c not in '0123'])
        verify(budget[p]>=local,('uncovered gain',p))
        verify(local==(gain(p,free[p]) if p in free else 0),('unlimited solution',p))
        unlimited+=local
    verify(earned==budget['']==cert['benefit'] and unlimited==cert['unlimited'],'wrong bound')
    verify(set(free)<=set(observed),'unknown shortcut')
    print('Optimality certificate',len(plan),'nonoverlapping choices;',len(observed),
          'menus covered. Achieved = upper bound =',earned,'weighted ms. No limit',unlimited)

def change(prefix,id_,model):
    menu=actions(prefix)
    if prefix not in model:return 0,0,0
    command=model[prefix]
    k=menu.index(command);j=menu.index(id_)
    if k<=0:return 0,0,0
    promoted=0 if j==k else j+int(j<k)
    return delay(promoted)-delay(j),1,int(promoted==0)

def score(w,prev,end,route,invented=False):
    digits=code(w)
    forced=route.startswith('x')
    n=len(w) if forced else int(route[:-1])
    clock=delay(int(digits[0]))
    moves=n
    trace=[]
    for j in range(1,n):
        p=digits[:j]
        verify(invented or w not in predict(p,prev),'passed first match')
        clock+=delay(int(digits[j]))
        trace.append((p,digits[j]))
    prefix=digits[:n]
    suggestions=predict(prefix,prev)
    menu=actions(prefix)
    if forced:
        verify(invented or w not in suggestions,'missed visible word')
        verify(route[1:]==ranks(w,'future'),'residual spelling rank')
        moves+=len(w)+2
        clock+=delay(menu.index('exact'))+letters(route[1:])+delay(end)
        trace.append((prefix,'exact'))
    else:
        k='abc'.index(route[-1])
        verify(suggestions[k]==w,'offered word')
        if k==0:
            choice='endWord' if end else 'nextWord'
            moves+=1
        else:
            choice='others'
            moves+=2
            clock+=delay(2*(k-1)+end)
        clock+=delay(menu.index(choice))
        trace.append((prefix,choice))
    loss,offers,hits=map(sum,zip(*(change(p,a,plan) for p,a in trace)))
    more,frequent,_=map(sum,zip(*(change(p,a,free) for p,a in trace)))
    verify(offers<=1 and loss<=1925,'bounded clock')
    return [moves,clock+loss,clock,clock+more,offers,hits,frequent,loss,more]
def compare(name,lines,records,previous,prior):
    verify(len(lines)==len(records),'case count')
    for i,(t,r) in enumerate(zip(lines,records)):
        verify(int(r['line'])==i+1,'index')
        words=t.split(' ')
        seq=r['route'].split(' ')
        if name=='invented':
            verify(words[0]==seq[0],'invented')
            seq=['x'+seq[1]]
        verify(len(seq)==len(words),'words')
        costs=[score(w,words[j-1] if j else '',int(j==len(words)-1),seq[j],name=='invented') for j,w in enumerate(words)]
        totals=[sum(xs) if k<7 else max(xs) for k,xs in enumerate(zip(*costs))]
        totals[0]+=1
        recorded=[int(r[key]) for key in 'presses ms fixed_ms greedy_ms offers hits greedy_offers max_loss max_greedy_loss'.split()]
        verify(totals==recorded,(name,i,totals,recorded))
        if name=='invented':continue
        if name=='edgeworth':
            costs=[direct(w,words[j-1] if j else '',True) for j,w in enumerate(words)]
            m,p=map(sum,zip(*costs));m+=1
        else:
            x=previous[name,i+1]
            verify(x['route']==r['route'] and int(x['ms'])==totals[2] and int(x['presses'])==totals[0],'fixed')
            x=prior[name,i+1]
            m,p=int(x['ranked_presses']),int(x['ranked_ms'])
        verify(int(r['matched_ms'])==p and int(r['matched_presses'])==m,'matched')
    def series(k):return [int(r[k]) for r in records]
    clock=series('ms')
    offers=series('offers')
    print(name,len(records),'mean presses',round(mean(series('presses')),3),'seconds',round(mean(clock)/1e3,3),
        'promoted',sum(offers),'accepted',sum(series('hits')),'unlimited offers',sum(series('greedy_offers')))
    for label in ['fixed_ms','greedy_ms']+([] if name=='invented' else ['matched_ms']):
        difference=[a-b for a,b in zip(clock,series(label))]
        print('vs',label,round(mean(series(label))/1e3,3),'slower',sum(n>0 for n in difference),
              'ties',difference.count(0),'worst',max(difference)/1e3,'s',
              'break-even ms per promotion',round(-sum(difference)/max(1,sum(offers)),1))
    print('Max extra ms for a single word',max(series('max_loss')),max(series('max_greedy_loss')),
          'with 500ms per promotion',round((mean(clock)+500*mean(offers))/1e3,3),'s')
if __name__=='__main__':
    witness()
    if '--certificate' in sys.argv:sys.exit()
    corpus=dict(data())
    args=[p for p in sys.argv[1:] if not p.startswith('--')]
    with ZipFile(args[2] if len(args)>=3 else ROOT/'work/words/gutenberg.zip') as z:
        blocks=re.findall(b'[a-z]+',z.read('gutenberg/edgeworth-parents.txt').lower())[:1800]
    corpus['edgeworth']=[b' '.join(blocks[i:i+6]).decode() for i in range(0,1800,6)]
    u=draws(814207)
    corpus['invented']=[''.join(abc[int(26*next(u))] for _ in range(4+int(8*next(u)))) for _ in range(256)]
    primary=rows('turns.csv')
    before={(r['set'],int(r['line'])):r for r in rows('groups.csv')}
    matched={(r['set'],int(r['line'])):r for r in rows('matched.csv')}
    for name,lines in corpus.items():compare(name,lines,[r for r in primary if r['set']==name],before,matched)
    verify(len(primary)==1536,'count')
    print('Verified 1280 phrase trajectories and 256 independent exact routes.')
