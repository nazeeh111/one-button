"""Rebuild the group spelling model. Reads an explicitly supplied local corpus, never a message shelf."""
import argparse,hashlib,itertools,json,re
from collections import Counter,defaultdict
from pathlib import Path
from string import ascii_lowercase
from zipfile import ZipFile

PIN='2d3c3ab548c653944310f37f536443ec85d0a0ad855fcae217a0c9efdce2d611'
SOURCES=['austen-emma','austen-persuasion','austen-sense','bryant-stories',
         'burgess-busterbrown','carroll-alice','chesterton-ball','chesterton-brown','chesterton-thursday']
def words(text):return re.findall('[a-z]+',text.lower(),flags=re.ASCII)
def slot(i):return 1125 if i==0 else 1450+1600*i

def search(freq):
    # Explicit objective for layout selection only. Charge one first-pass
    # scan for each group. Consider only exact-length dictionary matches.
    # Charge a separate list for ranks two and three. Other misses pay an
    # estimated second pass of one letter selection per position.
    layouts=[]
    for sizes in itertools.product(range(4,9),repeat=4):
        if sum(sizes)!=26:continue
        start=0
        groups=[]
        for size in sizes:
            groups.append(ascii_lowercase[start:start+size])
            start+=size
        table={ord(c):str(k) for k,letters in enumerate(groups) for c in letters}
        loss=0
        seen=Counter()
        for w,f in freq:
            code=w.translate(table)
            loss+=f*sum(slot(int(k)) for k in code)
            rank=seen[code]
            if rank:loss+=f*(slot(6)+slot(rank-1) if rank<3 else slot(7)+len(w)*4600)
            seen[code]+=1
        layouts.append([loss,groups])
    return sorted(layouts)

def train(archive):
    if hashlib.sha256(archive.read_bytes()).hexdigest()!=PIN:raise ValueError('Use the pinned NLTK corpus.')
    unigrams=Counter()
    pairs=Counter()
    columns=defaultdict(Counter)
    def observe(ws,weight=1):
        prev=None
        for w in ws:
            if len(w)>24:
                prev=None
                continue
            unigrams[w]+=weight
            if prev:pairs[prev,w]+=weight
            prev=w
    with ZipFile(archive) as z:
        for title in SOURCES:
            text=z.read('gutenberg/'+title+'.txt').decode('latin1')
            for fragment in re.split('[.!?;\\n]{2,}|[.!?;]',text):
                observe(words(fragment))
    # Count each original line separately. No test text or messages.
    source=Path('training/phrases.js').read_text()
    phrases=re.findall(r"'([^'\n]+)'",source.split('export const utterances=[')[1])
    if len(phrases)!=83:raise ValueError('Check the original vocabulary.')
    for line in phrases:observe(words(line),40)
    # Character estimation sees rare training words too.
    for w,f in unigrams.items():
        for a,b,c in zip('^^'+w,'^'+w,w+'$'):
            for key in ('',b,a+b):columns[key][c]+=f
    # The bounded list is a prior. It never constrains the exact route.
    freq=sorted(((w,n) for w,n in unigrams.items() if n>=4 and (len(w)>1 or w in ('i','a'))),
                key=lambda pair:(-pair[1],pair[0]))[:12000]
    keys=dict(freq)
    transitions=sorted(((a,b,f) for (a,b),f in pairs.items() if f>=5 and a in keys and b in keys),
                       key=lambda t:(-t[2],t[0],t[1]))[:5500]
    layouts=search(freq)
    dense={k:[row[c] for c in ascii_lowercase+'$'] for k,row in sorted(columns.items())}
    model={'format':'one-button.spelling/1','groups':layouts[0][1],'frequencies':freq,
           'transitions':transitions,'characters':dense}
    log={'format':1,'source_sha256':PIN,'sources':SOURCES,'original_message_weight':40,
         'training_mass':sum(unigrams.values()),'distinct':len(unigrams),
         'dictionary':len(freq),'pairs':len(transitions),'contexts':len(dense),
         'layout_mass':sum(keys.values()),'layouts':layouts}
    return model,log
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive',type=Path,nargs='?',default=Path('work/words/gutenberg.zip'))
    parser.add_argument('--write',action='store_true',help='create absent outputs, never overwrite')
    args=parser.parse_args()
    model,log=train(args.archive)
    compact=json.dumps(model,separators=(',',':'))
    outputs={'models/group-model.js':'export const groupModel='+compact+'\n',
             'models/group-training.json':json.dumps(log,indent=2)+'\n'}
    for path,data in outputs.items():
        if args.write:
            with Path(path).open('x',encoding='ascii') as f:f.write(data)
        if Path(path).read_bytes()!=data.encode('ascii'):raise ValueError('Changed '+path)
    print('Verified group spelling weights and',len(log['layouts']),'layouts.')
    print({k:v for k,v in log.items() if k not in ['sources','layouts','source_sha256']})
    print('First three candidates:',log['layouts'][:3])
