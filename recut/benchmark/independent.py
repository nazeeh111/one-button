"""A fresh repair set with a distinct source draw for every request."""
from pathlib import Path
import argparse
import gzip
import json
import subprocess
from tasks import repair_tasks
from audit import audit

HERE=Path(__file__).resolve().parent
SEED=373110661
N=640


def generate():
    for j,t in enumerate(repair_tasks(SEED,N)):
        if j%4==t['case']%4:
            yield t


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--write',action='store_true')
    p.add_argument('--rerun',action='store_true')
    args=p.parse_args()
    cases=list(generate())
    assert len(cases)==len({tuple(t['spec']['spans']) for t in cases})==N
    archive=HERE/'independent.ndjson.gz'
    if args.rerun or args.write:
        body=''.join(json.dumps(t)+'\n' for t in cases)
        raw=subprocess.check_output(['node',str(HERE/'trials.js')],input=body.encode())
    else:
        raw=gzip.decompress(archive.read_bytes())
    report=audit(cases,raw.splitlines())['repair']
    results=(json.dumps(report,indent=2,sort_keys=True)+'\n').encode()
    path=HERE/'independent.json'
    if args.write:
        for target,data in ((path,results),(archive,gzip.compress(raw,mtime=0))):
            if target.exists():
                assert target.read_bytes()==data
            else:
                with target.open('xb') as f:
                    f.write(data)
    assert gzip.decompress(archive.read_bytes())==raw and path.read_bytes()==results
    print(json.dumps(report['all'],indent=2))


if __name__=='__main__':
    main()
