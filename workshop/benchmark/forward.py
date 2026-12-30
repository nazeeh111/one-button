"""Run the independent full forward enumeration, including every rule assignment."""
from pathlib import Path
import subprocess
import tempfile
import check

def packed(s,match='1'):
    return sum((v in match)<<i for i,v in enumerate(s))

def verify():
    with tempfile.TemporaryDirectory(prefix='one-button-forward-') as tmp:
        output=Path(tmp)/'forward'
        subprocess.run(['cc','-std=c99','-Wall','-Wextra','-Werror','-O3',str(Path(__file__).with_suffix('.c')),'-o',output],check=True)
        with subprocess.Popen([str(output)],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as child:
            def compare(args,used,expected):
                w,h,seed,pins,wrap=args
                print(w,h,int(wrap),packed(seed),packed(pins,'01'),packed(pins),sum(1<<k for k in used),file=child.stdin,flush=True)
                table=list(map(int,child.stdout.readline().split()))
                target=[0]*(1<<len(pins))
                for key,value in expected.items():target[packed(key[w:])]=value
                check.require(table==target,'forward mismatch on '+str(args))
            try:check.exact(compare)
            finally:child.stdin.close()
            check.require(child.wait()==0,'forward checker exited unexpectedly')
    print('Every input assignment enumerated and all output multiplicities matched.')

if __name__=='__main__':verify()
