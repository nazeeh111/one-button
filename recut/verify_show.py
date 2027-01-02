"""Check the finished screening against the two actual camera masters."""
from pathlib import Path
import argparse
import json
import re
import subprocess

import cv2
import numpy as np

cv2.setNumThreads(1)
ROOT=Path('demo/recut')


def check(value,reason):
    if not value:
        raise ValueError(reason)


def probe(path,command):
    streams=json.loads(subprocess.check_output([*command,'ffprobe','-v','error',
      '-show_entries','stream=codec_name,width,height,nb_frames,duration,r_frame_rate,color_space,color_transfer,color_primaries,channels,sample_rate',
      '-of','json',str(path)]))['streams']
    v,a=streams
    check((v['codec_name'],v['width'],v['height'],v['r_frame_rate'],v['nb_frames'])==
          ('h264',1280,720,'24/1','1656'),str(v))
    for key in ('color_space','color_primaries','color_transfer'):
        check(v[key]=='bt709',key)
    check((a['codec_name'],a['channels'],a['sample_rate'])==('aac',2,'48000'),str(a))
    check(all(abs(float(s['duration'])-69)<.001 for s in streams),'Duration mismatch')
    return streams


def view(path):
    v=cv2.VideoCapture(str(path))
    check(v.isOpened(),str(path))
    frames=[]
    while True:
        ok,im=v.read()
        if not ok:break
        # Compare the central 82 percent of each frame. The local cue
        # readout and progress line cover the lower edge of the first film.
        h,w,_=im.shape
        small=cv2.resize(im[:round(.82*h)],(96,44),interpolation=cv2.INTER_AREA)
        frames.append(cv2.cvtColor(small,cv2.COLOR_BGR2GRAY))
    v.release()
    return np.array(frames)


def study(args):
    command=['stack+','media'] if args.stack else []
    screen=args.movie
    report={'streams':probe(screen,command)}
    got=view(screen)
    check(len(got)==1656,'Unexpected frame count')
    for name,src,second in [('keep-the-kite','when-the-sea-looked-up',26),
                            ('after-the-question','a-question-takes-wing',52)]:
        original=view(Path('dist')/(src+'.mp4'))
        assembly=json.loads((ROOT/(name+'.assembly.json')).read_text())
        indices=[]
        for c in assembly['clips']:
            check(c['at']==len(indices),'Unexpected source mapping')
            indices.extend(range(c['start'],c['end']))
        n=len(indices)
        check(n==assembly['output'] and len(original)==assembly['frames'],'Length mismatch')
        if second==26:
            check(indices[13*24]==636,'The expected cue is absent')
            check(indices[-144:]==list(range(672,816)),'The ending is incomplete')
        filmed=got[24*second:24*second+n]
        err=np.sqrt(np.mean((filmed.astype(float)-original[indices].astype(float))**2,axis=(1,2)))
        report[name]={'frames':n,'mean':float(np.mean(err)),'worst':float(np.max(err)),'index':int(np.argmax(err))}
        check(float(np.max(err))<7,str(report[name]))
    cmd=[*command,'ffmpeg','-v','error','-nostdin','-xerror','-i',str(screen),'-vn','-ac','2','-ar','48000','-f','f32le','-']
    decoded=np.frombuffer(subprocess.check_output(cmd),dtype='<f4').reshape(-1,2)
    check(69*48000<=len(decoded)<69*48000+1024,'Sound length')
    peaks=np.max(np.abs(decoded),axis=0)
    check(np.all(peaks<1) and np.all(peaks>.05),'Clipped or silent audio')
    report['decoded_peak']=peaks.tolist()
    cues=(ROOT/'keep-the-kite.vtt').read_text().strip().split('\n\n')[1:]
    last=0
    for block in cues:
        left,right=block.splitlines()[0].split(' --> ')
        def stamp(s):
            m=re.fullmatch(r'00:(\d\d):(\d\d)\.000',s)
            return int(m[1])*60+int(m[2])
        check(stamp(left)==last and stamp(right)>last,'Non-contiguous cue')
        last=stamp(right)
    check(last==69,'Last cue')
    report['captions']=len(cues)
    print(json.dumps(report,indent=2))


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('movie',type=Path)
    p.add_argument('--stack',action='store_true')
    study(p.parse_args())
