"""Recalculate costs from public numeric records. No private messages are read.
Optional arguments are the public 500-phrase task and the separate book text.
"""
import argparse
from collections import defaultdict
import csv
import hashlib
import json
from pathlib import Path
import re
from statistics import median

root = Path('research/results')
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--standard')
parser.add_argument('--prose')
args = parser.parse_args()


def check(value, why):
    if not value:
        raise ValueError(why)


def sha(lines):
    return hashlib.sha256(('\n'.join(lines)+'\n').encode('utf8')).hexdigest()


def dataset(spec):
    sources = {'uncommon': Path('research/SPELLING.md').read_text().split('\x60\x60\x60text\n')[1].split('\n\x60\x60\x60')[0].splitlines()}
    if args.standard:
        text = Path(args.standard).read_text(encoding='utf-8-sig')
        sources['standard'] = [line.strip().lower() for line in text.strip().splitlines()]
        check(sha(sources['standard']) == spec['pin'], 'Wrong 500-phrase file')
    if args.prose and 'prosePin' in spec:
        tokens = re.findall('[a-z]+', Path(args.prose).read_text(encoding='utf-8-sig').lower())
        start = next(i for i in range(len(tokens)) if tokens[i:i+7] == 'when on board h m s beagle'.split())
        sources['prose'] = [' '.join(tokens[start+j:start+j+6]) for j in range(0,960,6)]
        check(sha(sources['prose']) == spec['prosePin'], 'Wrong book sample')
    return sources


def audit(name):
    spec = json.loads((root/(name+'.json')).read_text())
    lines = dataset(spec)
    tables = defaultdict(dict)
    with (root/(name+'.csv')).open(newline='') as handle:
        for row in csv.DictReader(handle):
            index = int(row.pop('line'))
            key = row.pop('set'), int(row.pop('error')), row.pop('policy')
            check(index not in tables[key], 'Repeated task')
            tables[key][index] = {k:float(v) for k,v in row.items()}
    primary = name == 'spelling'
    expected = {'original','rows','limited','ranked'} | ({'always'} if primary else {'order','joint'})
    sets = {'standard':500, 'uncommon':20}
    if not primary:
        sets['prose'] = 160
    check(set(tables) == {(s,c,p) for s in sets for c in [0,1] for p in expected}, 'Incomplete cases')
    step,extra = spec['step'],spec['extra']
    def timing(i):
        return (step+extra)/2 if i==0 else step*(i+.5)+extra
    costs = {' ':timing(0)}
    for i,ch in enumerate('abcdefghijklmnopqrstuvwxyz'):
        costs[ch] = timing(1+i//6)+timing(i%6)
    check(len(spec['results']) == len(tables), 'Missing summary')
    for outcome in spec['results']:
        s, error, policy = key = outcome['set'],outcome['error'],outcome['policy']
        entries = tables[key]
        check(set(entries)==set(range(1,sets[s]+1)) and outcome['n']==sets[s], 'Wrong set')
        for index,row in entries.items():
            actual = row['lettersMs']+row['repairTime']
            check(row['exact']==1 and row['ms']>actual and bool(row['repair'])==bool(error), 'Task failed')
            fixed = tables[s,error,'rows'][index]
            check(row['baseMs']==fixed['lettersMs']==fixed['baseMs'] and row['length']==fixed['length'], 'Reference changed')
            if policy in ['limited','order','joint']:
                check(row['peakOver']<=2*step and row['lettersMs']<=1.1*row['baseMs']+2*step+.001,'Delay limit')
            if policy!='original':
                # A deliberately wrong character can itself be an offered
                # singleton. The acceptance columns include such insertions.
                wanted = fixed['presses']-2*row['covered']+row['accepted']
                check(row['presses']==wanted, 'Shortcut contribution')
                if error:
                    clean = tables[s,0,policy][index]
                    check(row['presses']==clean['presses']+row['repair'] and
                          row['ms']==clean['ms']+row['repairTime'], 'State after correction')
                    check(row['accepted']-clean['accepted']==3-row['repair'], 'Shortcut repair')
                    check(row['covered']-clean['covered']==3-row['repair'], 'One wrong letter')
            if s in lines:
                text = lines[s][index-1]
                check(len(text)==row['length'] and sum(costs[c] for c in text)==row['baseMs'], 'Plain key timing')
                check(fixed['presses']==2+sum(1 if c==' ' else 2 for c in text)+fixed['repair'], 'Ordinary presses')
        for k in ['exact','length','presses','ms','lettersMs','offers','accepted','covered','repair','repairTime']:
            check(outcome[k]==sum(v[k] for v in entries.values()), 'Totals for '+k)
        check(outcome['largestExcess']==max(r['peakOver'] for r in entries.values()), 'Worst excess')
        check(outcome['recognition']==[outcome['ms']+delay*outcome['offers'] for delay in [500,1000,2000]], 'Notice time')
        if not primary:
            dynamic = outcome['presses']-outcome['n'] if policy in ['order','ranked','joint'] else 0
            check(outcome['orderSensitivity']==[outcome['ms']+delay*dynamic for delay in [500,1000,2000]], 'Order cost')
    focus = 'limited' if primary else 'joint'
    for pair in spec['comparisons']:
        s,e,p = pair['set'],pair['error'],pair['against']
        differences = [r['ms']-tables[s,e,p][i]['ms'] for i,r in tables[s,e,focus].items()]
        actual = sum(d>0 for d in differences),differences.count(0),median(differences),max(differences),min(differences)
        check(actual==tuple(pair[x] for x in ['slower','tied','median','worst','best']), 'Paired results')
    print(name,sum(map(len,tables.values())),'per-task records checked.',len(lines),'input sets independently timed.')
    return tables


first = audit('spelling')
second = audit('order')
shared = set(first).intersection(second)
check(len(shared)==16 and all(first[k]==second[k] for k in shared),'Overlapping data changed')
print('Common records matched on',sum(len(first[k]) for k in shared),'tasks. Do not count them twice.')
for corpus in ['standard','prose','uncommon']:
    for error in [0,1]:
        records = second[corpus,error,'joint']
        before = second[corpus,error,'original']
        original_time = sum(r['ms'] for r in before.values())
        original_presses = sum(r['presses'] for r in before.values())
        time = sum(r['ms'] for r in records.values())
        presses = sum(r['presses'] for r in records.values())
        overhead = (original_time-time)/(presses-len(records))
        print(corpus,'mistakes',error,'press saving %.2f%%, scan time saving %.2f%%, break-even %.1f ms per decision' % (
            (1-presses/original_presses)*100,(1-time/original_time)*100,overhead))
