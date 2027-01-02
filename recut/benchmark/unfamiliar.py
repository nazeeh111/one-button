"""A separate stress set. Commit the generator before measuring it."""
from pathlib import Path
from random import Random
import argparse
import gzip
import json
import subprocess
import sys

from audit import timing, describe_timing
from tasks import scale

HERE = Path(__file__).resolve().parent
SEED = 858632
N = 72


def generate():
    rng = Random(SEED)
    for case in range(N):
        n = 12+case%6
        m = rng.randrange(3,10)
        lesson = [rng.choice([2,3,4,6,7,11,17,23]) for _ in range(m)]
        spans = [rng.randint(108,510) for _ in range(n)]
        p = rng.randint(3,n//2)
        q = rng.randint(p+3,n-3)
        blocks = [(l,r,rng.randint(33,89)*(r-l)+rng.randrange(7)) for l,r in [(0,p),(p,q),(q,n)]]
        target = sum(b for _,_,b in blocks)
        rules = [dict(kind='cut',i=p-1,at=blocks[0][2]),
                 dict(kind='cut',i=q-1,at=target-blocks[-1][2])]
        spec = dict(spans=spans,target=target,rules=rules)

        def clipped(a):
            v = a.copy()
            for left,right,budget in blocks:
                for j in range(left,right):
                    v[j] = min(spans[j],max(1,v[j]))
                # Redistribute overflow in source order, independently
                # of the JavaScript projection and its error criterion.
                pending = budget-sum(v[left:right])
                while pending:
                    step = 1 if pending > 0 else -1
                    for j in range(left,right):
                        if pending and 1 <= v[j]+step <= spans[j]:
                            v[j] += step
                            pending -= step
            return v

        rotate = rng.randrange(1,m)
        phase = scale(lesson[rotate:]+lesson[:rotate],n,blocks)
        shifted = clipped(phase)
        nominal = scale(lesson,n,blocks)
        drift = clipped([d+rng.choice([-7,-2,0,1,4]) for d in nominal])
        # Deliberate near-stills and staccato inserts.
        abrupt = [1]*n
        for left,right,budget in blocks:
            remaining = budget-(right-left)
            for j in rng.sample(range(left,right),right-left):
                k = min(remaining,spans[j]-1)
                abrupt[j] += k
                remaining -= k
            assert remaining == 0
        loose = clipped(scale([rng.randint(1,30) for _ in range(n)],n,blocks))
        for family,values in dict(rotation=shifted,drift=drift,abrupt=abrupt,unrelated=loose).items():
            yield dict(task='timing',case=case,family=family,spec=spec,lesson=lesson,secret=values)


def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--tasks',action='store_true')
    p.add_argument('--rerun',action='store_true')
    p.add_argument('--write',type=Path)
    args = p.parse_args()
    inputs = list(generate())
    requests = ''.join(json.dumps(t)+'\n' for t in inputs)
    if args.tasks:
        sys.stdout.write(requests)
        return
    record = HERE/'unfamiliar.ndjson.gz'
    if args.rerun:
        raw = subprocess.check_output(['node',str(HERE/'trials.js')],input=requests.encode())
    elif args.write:
        raw = args.write.read_bytes()
    else:
        raw = gzip.decompress(record.read_bytes())
    groups = {'all':[]}
    for a,row in zip(inputs,raw.splitlines(),strict=True):
        b = json.loads(row)
        assert (a['family'],a['case']) == (b['family'],b['case'])
        score = timing(a,b)
        groups['all'].append(score)
        groups.setdefault(a['family'],[]).append(score)
    content = json.dumps({f:describe_timing(v) for f,v in groups.items()},indent=2,sort_keys=True)+'\n'
    if args.write:
        for path,body in [(record,gzip.compress(raw,mtime=0)),(HERE/'unfamiliar.json',content.encode())]:
            if path.exists():
                assert path.read_bytes()==body
            else:
                path.write_bytes(body)
    else:
        assert raw == gzip.decompress(record.read_bytes())
        assert content == (HERE/'unfamiliar.json').read_text()
    for name,values in groups.items():
        summary = describe_timing(values)
        print(name,len(values),{m:round(summary['means'][m]['ms']/1000,2)
              for m in ['binary','uniform','personal','plain','priced','even3','hint3','hint4','hint6']})


if __name__=='__main__':
    run()
