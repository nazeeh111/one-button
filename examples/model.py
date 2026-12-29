"""Minimal Python inference for One Button. No network or third-party packages."""
import json
import math
from pathlib import Path
import re
import sys


def load(path=None):
    data = json.loads(Path(path or Path(__file__).resolve().parents[1] / 'models/portable.json').read_text(encoding='utf8'))
    if data.get('format') != 'one-button.models/1':
        raise ValueError('Unknown model version')
    net, vocab = data['director'], data['vocabulary']
    width = sum(len(k['values']) for k in vocab)
    if not (len(net['encode']) == (width+len(data['intentions'])+1)*net['hidden']
            and len(net['decode']) == (net['hidden']+1)*width):
        raise ValueError('Incorrect matrix dimensions')
    return data


def predict(model, clip, intention='Continue'):
    """Return ordered pairs of field values and probabilities for each attribute."""
    net = model['director']
    n = net['hidden']
    active, width = [], 0
    for field in model['vocabulary']:
        name, values = field['name'], field['values']
        active.append(width+values.index(clip[name]))
        width += len(values)
    modes = model['intentions']
    active.extend([width+modes.index(intention), width+len(modes)])
    state = [math.tanh(sum(net['encode'][i*n+j] for i in active)) for j in range(n)] + [1.0]
    logits = [sum(x*net['decode'][i*width+j] for i,x in enumerate(state)) for j in range(width)]
    at, out = 0, {}
    for field in model['vocabulary']:
        values = field['values']
        block = logits[at:at+len(values)]
        peak = max(block)
        terms = [math.exp(x-peak) for x in block]
        total = sum(terms)
        out[field['name']] = list(zip(values, [x/total for x in terms]))
        at += len(values)
    return out


def complete(model, text, limit=3):
    lower = text.lower()
    prefix = re.search("[a-z']*$", lower).group()
    history = re.findall("[a-z']+", lower[:len(lower)-len(prefix)])
    scores = {}
    for n in range(min(2,len(history)), -1, -1):
        key = ' '.join(history[len(history)-n:])
        for word,count in model['completion']['words'].get(key, {}).items():
            if word.startswith(prefix) and len(word) > len(prefix):
                scores[word] = scores.get(word, 0)+count*6**n
    results = []
    for word in sorted(scores, key=lambda k:(-scores[k],len(k)))[:limit]:
        suffix = word[len(prefix):]
        if not lower or re.search(r'[.!?]\s+$', lower) or (suffix == 'i' and not prefix):
            suffix = suffix[0].upper()+suffix[1:]
        results.append({'label':text[len(text)-len(prefix):]+suffix, 'append':suffix+' '})
    return results


def letters(model, text, alphabet='abcdefghijklmnopqrstuvwxyz'):
    lower = text.lower()
    score = dict.fromkeys(alphabet, .1)
    for n in range(min(4,len(lower))+1):
        row = model['completion']['counts'].get(lower[len(lower)-n:], {})
        for c in alphabet:
            score[c] += row.get(c, 0)*9**n
    return sorted(alphabet, key=lambda c:-score[c])


if __name__ == '__main__':
    model = load(sys.argv[1] if len(sys.argv)>1 else None)
    request = json.load(sys.stdin)
    if 'clip' in request:
        print(json.dumps(predict(model, request['clip'], request.get('intention','Continue'))))
    else:
        print(json.dumps({'guesses':complete(model,request['text']), 'letters':letters(model,request['text'])}))
