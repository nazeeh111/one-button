"""Exhaustive first-pass accounting for the five-group page menu."""
from functools import lru_cache

def cost(path,review=0):
    return [len(path),review*1600+sum(500+1600*i+650*(i>0) for i,_ in path),
            sum(500*max(0,n-2) for _,n in path)]

setup=cost([(0,1),(5,7),(0,7),(1,2)])
@lru_cache(None)
def tree(n,target):
    steps=[]
    while n>1:
        groups=min(n,5)
        a,extra=divmod(n,groups)
        size=[a+int(j<extra) for j in range(groups)]
        for i,width in enumerate(size):
            if target<width:
                steps.append((i,groups+1+bool(steps)))
                n=width
                break
            target-=width
    return steps

@lru_cache(None)
def table(n):
    paths=[tree(n,i) for i in range(n)]
    base=[cost(path)[1] for path in paths]
    later=[[cost([(path[0][0]+(path[0][0]>=slot),7),*path[1:]])[1] for path in paths] for slot in range(1,6)]
    assert all(0<=x-y<=1600 for row in later for x,y in zip(row,base))
    return base,later

def best(n,weights):
    if not weights:
        return -1,0
    # Directly integrate every possible intended command, including the
    # uniform surprise probability. The target is never read here.
    total=sum(weights.values())
    mass=[total+4*n*weights[i] for i in range(n)]
    normal,waiting=table(n)
    maximum=(0,0,0)
    for i in weights:
        for j,times in enumerate(waiting,1):
            cue=cost([(j,7)])[1]
            if cue>=normal[i]:
                continue
            saving=sum(p*(prior-(cue if row==i else shifted)-500)
                       for row,(p,prior,shifted) in enumerate(zip(mass,normal,times)))
            if saving>0:
                maximum=max(maximum,(saving,j,-i))
    return -maximum[2] if maximum[1] else -1,maximum[1]
