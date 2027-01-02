"""Independent decoded picture and sound comparison. Requires NumPy and FFmpeg.

For each output frame compare a small luminance image to its requested
source image, including both sides of every join. For sound compare mono
48 kHz waveforms at the source sample offset implied by each interval.
Lossy codecs can change values. This is a check, not a bit-exact proof.
"""
import argparse
import json
import math
import subprocess
from fractions import Fraction
from pathlib import Path

import numpy as np


def decode(command, source, sound=False):
    args = [*command, 'ffmpeg', '-v', 'error', '-nostdin', '-protocol_whitelist', 'file',
            '-f', 'mov', '-i', str(source.resolve())]
    if sound:
        flags = ['-map', '0:a:0', '-ac', '1', '-ar', '48000', '-f', 'f32le', '-']
    else:
        flags = ['-map', '0:v:0', '-vf', 'scale=96:54:flags=area', '-fps_mode', 'passthrough',
                 '-pix_fmt', 'gray', '-f', 'rawvideo', '-']
    data = subprocess.check_output([*args, *flags])
    if sound:
        return np.frombuffer(data, dtype='<f4')
    return np.frombuffer(data, dtype=np.uint8).reshape((-1, 54, 96))


def check(args):
    a = json.loads(args.assembly.read_text())
    command = ['stack+', 'media'] if args.stack else []
    source = decode(command, args.source)
    cut = decode(command, args.output)
    assert len(source) == a['frames'] and len(cut) == a['output']
    expect = []
    for c in a['clips']:
        assert len(expect) == c['at']
        expect.extend(range(c['start'], c['end']))
    assert len(expect) == len(cut)
    delta = source[expect].astype(float) - cut.astype(float)
    rmse = np.sqrt(np.mean(delta ** 2, axis=(1, 2)))
    result = dict(assembly=args.assembly.name, source=args.source.name, frames=len(expect),
                  intervals=len(a['clips']), mean_frame_rmse=float(np.mean(rmse)),
                  worst_frame_rmse=float(np.max(rmse)), worst_frame=int(np.argmax(rmse)))
    assert result['worst_frame_rmse'] < 4, result
    if a['audio']:
        before = decode(command, args.source, True)
        after = decode(command, args.output, True)
        unit = 48000 / Fraction(a['rate'])

        def sample(frame):
            return math.floor(frame * unit + Fraction(1, 2))

        want = []
        scores = []
        for c in a['clips']:
            left, start = sample(c['start']), sample(c['at'])
            n = sample(c['at'] + c['end'] - c['start']) - start
            x = before[left:left+n].astype(float)
            y = after[start:start+n].astype(float)
            assert len(x) == n and len(y) == n
            want.extend(x)
            if np.linalg.norm(x) > .05:
                scores.append(float(np.corrcoef(x, y)[0, 1]))
        result['samples'] = len(want)
        result['correlation'] = float(np.corrcoef(want, after[:len(want)])[0, 1])
        result['audible_intervals'] = len(scores)
        result['lowest_correlation'] = min(scores) if scores else None
        assert result['correlation'] >= .97 and (not scores or min(scores) > .9), result
    if args.otio:
        import opentimelineio as otio
        tl = otio.adapters.read_from_file(str(args.otio))
        assert len(tl.tracks) == 1 + a['audio'] and tl.duration().value == a['output']
        for tr in tl.tracks:
            assert len(tr) == len(a['clips'])
            for clip, c in zip(tr, a['clips']):
                r = clip.source_range
                assert r.start_time.value == c['start']
                assert r.duration.value == c['end']-c['start']
                assert abs(r.duration.rate-float(Fraction(a['rate']))) < 1e-10
                assert clip.range_in_parent().start_time.value == c['at']
                assert clip.media_reference.target_url == 'source.mp4'
        result['otio_tracks'] = len(tl.tracks)
    return result


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('assembly', type=Path)
    p.add_argument('source', type=Path)
    p.add_argument('output', type=Path)
    p.add_argument('--otio', type=Path)
    p.add_argument('--stack', action='store_true')
    print(json.dumps(check(p.parse_args()), indent=2))
