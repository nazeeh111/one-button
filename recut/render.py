"""Conform a Recut assembly against an explicit, local, constant-rate source.

No network, commands, paths, media names or filters from the edit file. A
second pass checks every output presentation timestamp before publication.
"""
import argparse
import contextlib
import json
import shutil
import subprocess
import tempfile
from fractions import Fraction
from pathlib import Path

RATES = ('24', '25', '30', '48', '50', '60', '24000/1001', '30000/1001', '60000/1001')
SAMPLE_RATE = 48000


def check(condition, reason):
    if not condition:
        raise ValueError(reason)


def validate(data):
    check(type(data) is dict and set(data) == {'format', 'frames', 'rate', 'output', 'audio', 'clips'}
          and data['format'] == 'OneButton/assembly-1', 'Choose a One Button assembly.')
    n = data['frames']
    check(type(n) is int and 1 <= n <= 108000 and type(data['output']) is int
          and 1 <= data['output'] <= n and type(data['audio']) is bool and data['rate'] in RATES,
          'Check the frame count and rate.')
    check(type(data['clips']) is list and 1 <= len(data['clips']) <= 96, 'Check the clip list.')
    total = last = 0
    for c in data['clips']:
        check(type(c) is dict and set(c) == {'start', 'end', 'at'} and all(type(x) is int for x in c.values()),
              'Expected integer frame numbers.')
        check(last <= c['start'] < c['end'] <= n and c['at'] == total, 'Check clip order and timing.')
        last = c['end']
        total += last - c['start']
    check(total == data['output'], 'Incorrect total length.')
    return Fraction(data['rate'])


def rounded(value):
    return int(value + Fraction(1, 2))


def media(path, data, command, output=False):
    rate = Fraction(data['rate'])
    count = data['output'] if output else data['frames']
    flags = [*command, 'ffprobe', '-v', 'error', '-protocol_whitelist', 'file', '-f', 'mov']
    summary = subprocess.check_output([*flags, '-show_streams', '-of', 'json', str(path)])
    tracks = json.loads(summary)['streams']
    video = [s for s in tracks if s.get('codec_type') == 'video']
    sound = [s for s in tracks if s.get('codec_type') == 'audio']
    check(len(video) == 1, 'Use a flattened movie with one video track.')
    if data['audio']:
        check(len(sound) == 1 and sound[0].get('channels') in (1, 2)
              and Fraction(sound[0].get('start_time', '0')) == 0, 'Use one mono or stereo track starting at zero.')
        if output:
            check(abs(Fraction(sound[0]['duration']) - count / rate) < Fraction(1, 500),
                  'Output sound duration mismatch.')
    elif output:
        check(not sound, 'Unexpected output audio.')
    v = video[0]
    check(Fraction(v['avg_frame_rate']) == rate, 'Source and assembly rates differ. Use a constant-rate master.')
    unit = Fraction(v['time_base'])
    raw = subprocess.check_output([*flags, '-select_streams', 'v:0', '-show_entries',
                                   'frame=best_effort_timestamp', '-of', 'csv=p=0', str(path)])
    pts = [int(row.split(b',')[0]) for row in raw.splitlines() if row.split(b',')[0].strip()]
    check(len(pts) == count, 'The actual decoded frame count does not match the assembly.')
    check(all(abs(t * unit - i / rate) <= unit / 2 for i, t in enumerate(pts)),
          'Variable frame rate, nonzero start, or missing frame.')
    return sound[0]['channels'] if data['audio'] else 0


def assemble_audio(args, path, clips, rate, channels):
    # Stream the audio once. Keep only the chosen samples on disk. Round at
    # cumulative OUTPUT boundaries so fractional rates cannot drift by one
    # sample per splice. At the source use the nearest starting sample.
    def at(frame):
        return rounded(frame * SAMPLE_RATE / rate)

    width = channels * 2
    with subprocess.Popen([*args, '-map', '0:a:0', '-af', 'aresample=48000:async=1:first_pts=0',
                           '-ac', str(channels), '-ar', str(SAMPLE_RATE), '-f', 's16le', '-'],
                          stdout=subprocess.PIPE) as process, path.open('wb') as output:
        offset = 0
        try:
            def advance(limit, keep):
                nonlocal offset
                while offset < limit * width:
                    part = process.stdout.read(min(65536, limit * width - offset))
                    if not part:
                        check(limit * width - offset <= width, 'Audio ends before the chosen material.')
                        part = bytes(limit * width - offset)
                    offset += len(part)
                    if keep:
                        output.write(part)

            for c in clips:
                left = at(c['start'])
                size = at(c['at'] + c['end'] - c['start']) - at(c['at'])
                # Adjacent clips are merged before this call.
                check(offset <= left * width, 'Overlapping audio selections.')
                advance(left, False)
                advance(left + size, True)
            while process.stdout.read(65536):
                pass
            check(process.wait() == 0, 'Audio decoding failed.')
        finally:
            if process.poll() is None:
                process.terminate()


def conform(src, dst, data, command=()):
    rate = validate(data)
    check(src.is_file() and src.suffix.lower() in ('.mov', '.mp4', '.m4v'), 'Choose a local MOV or MP4.')
    check(dst.suffix.lower() == '.mp4' and not dst.exists() and not dst.is_symlink(),
          'Choose a new .mp4 name. Existing files are never replaced.')
    print('Checking source timing', flush=True)
    channels = media(src, data, command)
    args = [*command, 'ffmpeg', '-v', 'error', '-xerror', '-nostdin', '-y',
            '-protocol_whitelist', 'file', '-f', 'mov', '-i', str(src)]
    runs = []
    for clip in data['clips']:
        if runs and runs[-1]['end'] == clip['start']:
            runs[-1]['end'] = clip['end']
        else:
            runs.append(dict(clip))
    with contextlib.ExitStack() as cleanup:
        def scratch(suffix):
            f = cleanup.enter_context(tempfile.NamedTemporaryFile(dir=dst.parent, prefix='.one-button-', suffix=suffix))
            return Path(f.name)

        audio = scratch('.raw')
        movie = scratch('.mp4')
        if channels:
            assemble_audio(args, audio, runs, rate, channels)
            args += ['-f', 's16le', '-ar', str(SAMPLE_RATE), '-ac', str(channels), '-i', str(audio)]
        select = '+'.join(f"between(n,{r['start']},{r['end']-1})" for r in runs)
        vf = f"select='{select}',settb=expr={rate.denominator}/{rate.numerator},setpts=N"
        args += ['-map', '0:v:0', '-vf', vf, '-c:v', 'libx264', '-crf', '16', '-preset', 'fast',
                 '-pix_fmt', 'yuv420p', '-r', data['rate'], '-fps_mode', 'cfr']
        if channels:
            args += ['-map', '1:a:0', '-c:a', 'aac', '-b:a', '192k']
        args += ['-map_metadata', '-1', '-map_chapters', '-1', '-movflags', '+faststart', str(movie)]
        print('Rendering', data['output'], 'frames at', data['rate'], 'fps', flush=True)
        subprocess.run(args, check=True)
        media(movie, data, command, True)
        # Final publication uses exclusive creation, including after a race.
        with movie.open('rb') as source, dst.open('xb') as output:
            shutil.copyfileobj(source, output)
        check(dst.stat().st_size == movie.stat().st_size, 'Incomplete copy.')
    print('Verified', dst)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('assembly', type=Path)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--stack', action='store_true', help='Use stack+ media instead of PATH.')
    args = parser.parse_args()
    try:
        check(args.assembly.is_file() and args.assembly.stat().st_size < 100000, 'Choose a small assembly file.')
        data = json.loads(args.assembly.read_text(encoding='utf8'))
        conform(args.source.resolve(), args.output.absolute(), data, ['stack+', 'media'] if args.stack else [])
    except (KeyError, OSError, ValueError, subprocess.SubprocessError) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
