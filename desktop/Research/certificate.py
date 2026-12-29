"""Exact verification of time schedules and all four-axis linear codes.

The designer uses disjoint triples. This verifier instead intersects every
constraint on the possible slope. All endpoints and inverses are rational.
"""
from fractions import Fraction as F
from itertools import combinations, product
from collections import Counter
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def require(value, why):
    if not value:
        raise ValueError(why)


def compatible(difference, positions, error):
    # Is |difference_i - a - i b| <= error for all the chosen i?
    # With slope b fixed, the intercept intervals must share a point.
    lo, hi = None, None
    for i, j in combinations(positions, 2):
        residual = difference[j]-difference[i]
        lower = F(residual-2*error, j-i)
        upper = F(residual+2*error, j-i)
        lo = max(lo,lower) if lo is not None else lower
        hi = min(hi,upper) if hi is not None else upper
        if lo > hi:
            return False
    return True


def certify():
    record = json.loads((ROOT/"Web/rings.json").read_bytes())
    require({k:v for k,v in record.items() if k!="codes"} ==
            dict(version=1,spacing=440,tolerance=160,lead=1200,tail=2400),"unexpected timing")
    word = record["codes"]
    require(len(word)==64, "count")
    for i, row in enumerate(word):
        require(len(row)==8 and all(type(x) is int and 0<=x<8 for x in row),"bad slots")
        p, q = i%8, i//8
        require(row[:4]==[p,7-p,q,7-q], "unexpected prefix")
    checks = Counter()
    for n,k,slips in [(8,3,0),(64,4,0),(64,8,1)]:
        for i,j in combinations(range(n),2):
            delta=[(u-v)*440 for u,v in zip(word[i],word[j])]
            for keep in combinations(range(k),k-2*slips):
                require(not compatible(delta,keep,320),f"collision {i} vs {j} on {keep}")
                checks[(n,k)]+=1
        print(n,"symbols,",k,"passes,",slips,"outlier: verified",checks[n,k],"separations")
    # A near miss just outside the envelope really can alias. The first
    # three slots for choices 0 and 1 have separating contrast 1320 ms.
    # At 165 ms per tap, the two possible offsets can coincide exactly.
    d=[(a-b)*440 for a,b in zip(word[0],word[1])]
    require(compatible(d,(0,1,2),330),"expected edge case")
    print("Three-pass collision at ±165 ms for symbols 0 and 1, outside the ±160 ms assumption.")


def inverse(rows):
    # Eliminate one coordinate at a time, keeping exact fractions.
    table=[[F(v) for v in row]+[F(i==j) for j in range(4)] for i,row in enumerate(rows)]
    for i in range(4):
        j=next((r for r in range(i,4) if table[r][i]),None)
        if j is None:
            return None
        table[i],table[j]=table[j],table[i]
        table[i]=[x/table[i][i] for x in table[i]]
        for j in range(4):
            if i!=j:
                table[j]=[x-table[j][i]*y for x,y in zip(table[j],table[i])]
    return [line[4:] for line in table]


def directional():
    axes=dict(R=(1,0),L=(-1,0),D=(0,1),U=(0,-1))
    values={}
    for name in map("".join,product(axes, repeat=4)):
        matrix = [[*axes[key],1,i] for i,key in enumerate(name)]
        transform=inverse(matrix)
        if transform is None:
            continue
        bound=max(sum(abs(t) for t in axis) for axis in transform[:2])
        values[name]=bound
        if name=="RLDU":
            require(transform[0]==[F(3,8),F(-5,8),F(1,8),F(1,8)],"x coefficients")
            require(transform[1]==[F(-1,8),F(-1,8),F(5,8),F(-3,8)],"y coefficients")
    minimum=min(values.values())
    best=[k for k,v in values.items() if v==minimum]
    print(len(values),"of 256 sequences have full rank. Worst-axis minimum",minimum)
    print(len(best),"minimizers:",", ".join(best))
    print("RLDU factor",values["RLDU"],"RDLU factor",values["RDLU"])



def fresh():
    tests=0
    for n in range(2,65):
        short=n<=10
        if short:
            # Two independent implementations. Build these schedules from
            # the centered second difference, with signed integer times.
            shifts=[(2*i-n+1)*330 for i in range(n)]
            words=[(max(t,0),max(-t,0),max(t,0)) for t in shifts]
        else:
            a=next(x for x in range(1,9) if x*x>=n)
            b=(n+a-1)//a
            words=[]
            for i in range(n):
                y,x=divmod(i,a)
                words.append(tuple(440*z for z in (x,a-1-x,y,b-1-y)))
        for word in words:
            require(min(word)>=0 and max(word)<=3080,'contact out of range')
        for left,right in combinations(words,2):
            delta=[a-b for a,b in zip(left,right)]
            require(not compatible(delta,range(len(delta)),320),'fresh times collide')
            tests+=1
    require(tests==43680 and 10*8*160>4*3080,'three-pass bound')
    print('Fresh schedules verified on all',tests,'pairs across sizes 2 to 64.')

if __name__=="__main__":
    directional()
    certify()
    fresh()
