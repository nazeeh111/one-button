"""Animate the released Recut edits and the recorded one-switch decisions.

The score is expressed in frames. The two screenings play at their original
rate. Only the explanation condenses a much longer synthetic input trace.
"""
import argparse
from functools import lru_cache
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

cv2.setNumThreads(1)
W,H,FPS=1280,720,24
ROOT=Path('demo/recut')
FOLDER=Path('work/cut')
FONT=Path('assets/InterVariable.woff2')
A,B='keep-the-kite','after-the-question'
GOLD='#ffbf79'
PAPER='#fbf6eb'
DUST='#bbc0cb'
BLUE='#8cdbda'
NIGHT='#0e121a'
SLATE='#212935'
START=26
BRIDGE=START+20
NEXT=BRIDGE+6
CLOSE=NEXT+12
END=CLOSE+5
CHAPTERS=[(0,4),(4,8),(8,16),(16,21),(21,26),(26,36),(36,46),(46,52),(52,64),(64,69)]


def read(name):
    return json.loads((ROOT/name).read_text())


def lengths(clips):
    return [c['end']-c['start'] for c in clips]


SEA=read(A+'.assembly.json')
WING=read(B+'.assembly.json')
TRACE=read('switches.json')
BOARD=read('choice-frames.json')
BEFORE=TRACE['intent']
AFTER=lengths(SEA['clips'])
ALT=AFTER.copy()
ALT[2]-=24
ALT[4]+=24
PULSE=read('kite.rhythm.json')['beats']
LATER=lengths(WING['clips'])
assert len(TRACE['presses'])==120 and TRACE['presses'][54]['choice']=='spare'
assert AFTER==[96,32,64,24,72,48,144] and AFTER==[v*8 for v in PULSE]
assert [j+1 for j,(u,v) in enumerate(zip(BEFORE,AFTER)) if u!=v]==[1,5]
assert SEA['clips'][5]['at']+636-SEA['clips'][5]['start']==13*24
assert sum(LATER)==288 and len(LATER)==5


@lru_cache(maxsize=48)
def font(size,weight):
    f=ImageFont.truetype(str(FONT),size)
    f.set_variation_by_axes([min(32,max(14,size)),weight])
    return f


def text(draw,xy,s,size=32,color=PAPER,weight=540,anchor='la'):
    f=font(size,weight)
    x,y=xy
    box=draw.textbbox(xy,s,font=f,anchor=anchor)
    if box[0]<0 or box[2]>W or box[3]>H:
        raise ValueError((s,box))
    draw.text((x,y),s,font=f,fill=color,anchor=anchor)


def ease(x):
    x=min(1,max(0,x))
    return x*x*(3-2*x)


def clip(v,lo=0,hi=1):
    return max(lo,min(hi,v))


def rgb(bgr):
    return Image.fromarray(cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB))


class Source:
    def __init__(self,path):
        self.video=cv2.VideoCapture(str(path))
        if not self.video.isOpened():
            raise ValueError('Render '+str(path)+' first.')
        self.next=0

    def frame(self,i):
        if self.next!=i:
            self.video.set(cv2.CAP_PROP_POS_FRAMES,i)
        ok,bgr=self.video.read()
        if not ok:
            raise ValueError('Missing frame '+str(i))
        self.next=i+1
        return rgb(cv2.resize(bgr,(W,H),interpolation=cv2.INTER_AREA))

    def close(self):
        self.video.release()


@lru_cache(maxsize=2)
def exemplars(name):
    # Use the camera masters to represent the *actual* approved source
    # frames. The little contact sheets use center frames from the cuts.
    p=Path('dist')/('when-the-sea-looked-up.mp4' if name==A else 'a-question-takes-wing.mp4')
    cuts=(SEA if name==A else WING)['clips']
    reader=Source(p)
    try:
        return [reader.frame((c['start']+c['end'])//2) for c in cuts]
    finally:
        reader.close()


def icon(g,x,y,r,accent=GOLD):
    g.ellipse((x-r,y-r,x+r,y+r),outline=PAPER,width=max(2,r//7))
    g.arc((x-r,y-r,x+r,y+r),208,258,fill=accent,width=max(3,r//6))
    g.polygon([(x-r*.24,y-r*.46),(x+r*.48,y),(x-r*.24,y+r*.46)],fill=PAPER)


def mast(g,line='ONE BUTTON   /   RECUT',right='SIMULATED SWITCH   ·   CONDENSED'):
    icon(g,87,68,21)
    text(g,(124,68),line,21,PAPER,650,'lm')
    text(g,(1210,68),right,19,DUST,590,'rm')


def pulse(g,time,at,x,y,word):
    u=clip((time-at)*3)
    r=17+int(7*(1-ease(u))) if time>=at else 17
    g.ellipse((x-r,y-r,x+r,y+r),outline=GOLD,width=3)
    g.ellipse((x-8,y-8,x+8,y+8),fill=GOLD if time>=at else NIGHT)
    text(g,(x+35,y),word,27,PAPER,570,'lm')


def block(pic,source,rect,center=(.5,.5),radius=12):
    x,y,w,h=rect
    clip=ImageOps.fit(source,(int(w),int(h)),method=Image.Resampling.LANCZOS,centering=center)
    mask=Image.new('L',clip.size,0)
    ImageDraw.Draw(mask).rounded_rectangle((0,0,w-1,h-1),radius,fill=255)
    pic.paste(clip,(x,y),mask)


@lru_cache(maxsize=1)
def exact_kite():
    reader=Source(Path('dist')/'when-the-sea-looked-up.mp4')
    try:
        return reader.frame(636)
    finally:
        reader.close()


@lru_cache(maxsize=1)
def opener_base():
    im=Image.new('RGB',(W,H),NIGHT)
    block(im,exact_kite(),(515,0,765,H),(.558,.5),radius=0)
    g=ImageDraw.Draw(im)
    icon(g,82,70,24)
    text(g,(123,70),'One Button',30,PAPER,640,'lm')
    text(g,(67,174),'Keep',103,PAPER,640)
    text(g,(65,296),'the kite.',103,GOLD,640)
    text(g,(68,446),'Right at 13 seconds.',32,PAPER,500)
    text(g,(68,629),'A SIMULATED SWITCH EDIT',20,DUST,610)
    return im


def opening(t):
    im=opener_base().copy()
    g=ImageDraw.Draw(im)
    y=550
    for i in range(21):
        x=70+i*18
        g.line((x,y,x,y+(20 if i%5==0 else 9)),fill=DUST,width=2)
    end=70+13*18
    x=round(70+(end-70)*ease((t-.23)/2.3))
    g.line((70,y,x,y),fill=GOLD,width=4)
    g.polygon([(x-7,y-14),(x+7,y-14),(x,y)],fill=GOLD)
    g.line((x,y-9,x,y+25),fill=GOLD,width=3)
    if t>2.6:
        g.ellipse((end-7,y+32,end+7,y+46),fill=GOLD)
    return im


@lru_cache(maxsize=8)
def tile_row(name,n,w,h):
    return tuple(ImageOps.fit(pic,(w,h),method=Image.Resampling.LANCZOS) for pic in exemplars(name)[:n])


def strip(im,g,items,y,h,focus=None):
    n=len(items)
    cell=1148//n
    row=tile_row(A if n==7 else B,n,cell-8,h)
    for j,(pic,num) in enumerate(zip(row,items)):
        x=66+cell*j
        im.paste(pic,(x,y))
        if j==focus:
            g.rectangle((x-3,y-3,x+cell-6,y+h+2),outline=GOLD,width=4)
        text(g,(x+(cell-8)//2,y+h+30),str(num)+' f',22,
             GOLD if j==focus else PAPER,560,'mm')


def chart(g,items,y,color=BLUE,label=None,selected=None):
    d=0
    if label:text(g,(68,y+14),label,22,DUST,570,'lm')
    left=232 if label else 66
    w=(1212-left)/sum(items)
    for j,value in enumerate(items):
        x=round(left+d*w)
        end=round(left+(d+value)*w)
        g.rounded_rectangle((x,y,end-5,y+28),3,fill=GOLD if selected==j else color)
        d+=value


def challenge(t):
    im=Image.new('RGB',(W,H),NIGHT)
    g=ImageDraw.Draw(im)
    mast(g)
    text(g,(66,135),'34 seconds.',77,PAPER,630)
    text(g,(543,135),'Make it 20.',77,GOLD,630)
    text(g,(68,246),'Keep the last six seconds intact.',37,DUST,500)
    strip(im,g,[144,96,96,120,120,96,144],346,137,6)
    src=[144,96,96,120,120,96,144]
    suggested=[85,56,56,71,44,24,144]
    u=ease((t-1.8)/.64)
    chart(g,[round(a+(b-a)*u) for a,b in zip(src,suggested)],568,color='#485566',selected=6)
    pulse(g,t,1.8,85,653,'Try the 20-second cut')
    text(g,(1210,653),'24 frames per second',24,DUST,490,'rm')
    return im


@lru_cache(maxsize=8)
def decision_base(kind):
    im=Image.new('RGB',(W,H),NIGHT)
    g=ImageDraw.Draw(im)
    mast(g,right='SIMULATED INPUT   ·   DETAIL VIEW')
    if kind==1:
        top='Give the opening one more second.'
        sub='The proposed edit takes it from the jellyfish.'
        focus=2
        pic=exemplars(A)[2]
        cell='PROPOSAL'
        caption='Moon jelly'
    else:
        top='Keep the jellyfish, too.'
        sub='Only the opening and the fifth shot change.'
        focus=4
        pic=exemplars(A)[4]
        cell='APPROVED'
        caption='Whale in orbit'
    text(g,(63,117),top,59,PAPER,620)
    text(g,(65,202),sub,31,DUST,480)
    block(im,pic,(66,284,513,294),radius=8)
    text(g,(68,609),caption,29,PAPER,580)
    text(g,(635,288),'SHOT',18,DUST,600)
    text(g,(984,288),'FIRST CUT',18,DUST,600,'ra')
    text(g,(1210,288),cell,18,GOLD,600,'ra')
    for idx,(i,name) in enumerate([(0,'Opening'),(2,'Jellyfish'),(4,'Orbit')]):
        y=359+idx*80
        g.line((633,y-35,1210,y-35),fill='#364251',width=2)
        text(g,(635,y),name,27,GOLD if i==focus else PAPER,575,'lm')
        text(g,(984,y),str(BEFORE[i])+' f',27,DUST,530,'rm')
    return im


# Press indices into the published trace, with long waits condensed.
PICKS=[0,1,2,7,9,10]
LANE=[0,1.55,3.05,4.20,5.25,6.50,8]

def choose(t):
    im=Image.new('RGB',(W,H),NIGHT)
    g=ImageDraw.Draw(im)
    j=next(k for k in range(len(PICKS)) if LANE[k+1]>t)
    board=BOARD[PICKS[j]]
    row=board['shown']
    idx=next(i for i,r in enumerate(row) if r['id']==board['choice'])
    u=(t-LANE[j])/(LANE[j+1]-LANE[j])
    mast(g,right='SIMULATED SWITCH   ·   EXCERPTS')
    text(g,(63,116),'Choose a different rhythm.',64,PAPER,630)
    text(g,(66,204),'Aim for 72 frames in the opening shot.',34,DUST,475)
    block(im,exemplars(A)[0],(66,285,555,312),radius=9)
    text(g,(65,635),'A press selects the highlighted range.',25,DUST,510)
    slot=min(idx,int((idx+1)*min(1,u/.76)))
    for k,choice in enumerate(row):
        y=285+k*78
        hit=k==slot
        fill=(GOLD if u>.72 else PAPER) if hit else SLATE
        g.rounded_rectangle((673,y,1212,y+68),radius=7,fill=fill)
        text(g,(699,y+34),choice['title'],28,NIGHT if hit else PAPER,580,'lm')
        if hit:g.ellipse((1155,y+24,1175,y+44),fill=NIGHT)
    desc=['Too short','Go back one answer','Try the wider range','Narrow the choice','Almost there','72 frames'][j]
    pulse(g,u,.72,694,652,desc)
    return im


def decision(t,kind):
    im=decision_base(kind).copy()
    g=ImageDraw.Draw(im)
    a,b= (BEFORE,ALT) if kind==1 else (ALT,AFTER)
    alpha=ease((t-.5)/.65)
    v=[round(x+(y-x)*alpha) for x,y in zip(a,b)]
    for idx,i in enumerate([0,2,4]):
        y=359+idx*80
        text(g,(1210,y),str(v[i])+' f',31,GOLD if v[i]!=BEFORE[i] else PAPER,620,'rm')
    pulse(g,t,.55,655,630,'Set opening to 96 frames' if kind==1 else 'Keep old frames too')
    return im


@lru_cache(maxsize=1)
def bridge_base():
    im=Image.new('RGB',(W,H),NIGHT)
    g=ImageDraw.Draw(im)
    mast(g)
    text(g,(63,111),'Teach the rhythm.',66,PAPER,630)
    text(g,(66,205),'Fit the same proportions to a new film with five shots.',31,DUST,485)
    strip(im,g,PULSE,284,79)
    strip(im,g,LATER,470,89)
    return im


def bridge(t):
    im=bridge_base().copy()
    g=ImageDraw.Draw(im)
    # The first strip is a ratio. Replace the frame suffix in the label row.
    g.rectangle((55,364,1225,407),fill=NIGHT)
    for j,v in enumerate(PULSE):
        text(g,(66+164*j+78,393),str(v),24,GOLD,585,'mm')
    chart(g,PULSE,423,color=GOLD)
    if t<2.2:
        g.rectangle((55,463,1225,637),fill=NIGHT)
        pulse(g,t,1,84,540,'Keep rhythm')
    else:
        chart(g,LATER,619,color=BLUE)
    return im


def ending(t):
    im=Image.new('RGB',(W,H),NIGHT)
    g=ImageDraw.Draw(im)
    icon(g,640,173,54)
    text(g,(640,307),'One Button',87,PAPER,650,'mm')
    text(g,(640,413),'Try your own cut.',43,GOLD,540,'mm')
    text(g,(640,516),'nazeeh111.github.io/one-button/recut.html',28,PAPER,560,'mm')
    text(g,(640,632),'Open source   /   Simulated switch performance',21,DUST,520,'mm')
    return im


def movie_frame(im,local,name):
    if name==A:
        g=ImageDraw.Draw(im)
        left,right=56,W-56
        y=681
        x=left+round((right-left)*local/480)
        cue=left+round((right-left)*13/20)
        g.line((left,y,right,y),fill='#767984',width=3)
        g.line((left,y,x,y),fill=GOLD,width=4)
        g.polygon([(cue,y-10),(cue+7,y),(cue,y+10),(cue-7,y)],fill=GOLD)
        g.ellipse((x-6,y-6,x+6,y+6),fill=PAPER)
        if 288<=local<336:
            g.rounded_rectangle((cue-57,y-68,cue+57,y-22),radius=6,fill=NIGHT)
            text(g,(cue,y-46),'13 s',26,GOLD,640,'mm')
    return im


def sequence(start,end):
    reader=None
    try:
        for frame in range(start,end):
            t=frame/FPS
            if t<4:im=opening(t)
            elif t<8:im=challenge(t-4)
            elif t<16:im=choose(t-8)
            elif t<21:im=decision(t-16,1)
            elif t<START:im=decision(t-21,2)
            elif t<BRIDGE or NEXT<=t<CLOSE:
                name,offset=(A,START) if t<BRIDGE else (B,NEXT)
                if reader is None:reader=Source(FOLDER/(name+'.mp4'))
                local=frame-offset*FPS
                im=movie_frame(reader.frame(local),local,name)
                if frame+1 in (BRIDGE*FPS,CLOSE*FPS):
                    reader.close();reader=None
            elif t<NEXT:im=bridge(t-BRIDGE)
            else:im=ending(t-CLOSE)
            yield im
    finally:
        if reader:reader.close()


def study(path):
    path.mkdir(parents=True,exist_ok=True)
    for i,im in enumerate([opening(3),challenge(3),decision(3,1),decision(3,2),bridge(3),ending(3),choose(2.93),choose(7.8)]):
        dest=path/f'option{i}.jpg'
        with dest.open('xb') as f:im.save(f,format='JPEG',quality=94)
        print(dest,flush=True)


def foley():
    # Original procedural ambience and switch mechanism. Noise responses
    # only. No musical score, recordings or voices.
    from scipy import signal
    sr=48000
    n=END*sr
    t=np.arange(n,dtype=np.float64)/sr
    rng=np.random.default_rng(2890)
    sides=[]
    def noise(low,high,size=n):
        band=signal.butter(3,(low,high),btype='band',fs=sr,output='sos')
        z=signal.sosfilt(band,rng.standard_normal(size))
        return z/np.std(z)
    def soft(start,end,width):
        return np.minimum(np.clip((t-start)/width,0,1),np.clip((end-t)/width,0,1))
    common=noise(65,220)
    air=noise(270,2480)
    sea=soft(START-1.2,BRIDGE+1.0,1.7)
    wing=soft(NEXT-1.1,CLOSE+.8,1.5)
    clouds=soft(0,END,.6)
    wave=np.zeros_like(t)
    # Individual swells rise with the major changes of scale.
    for a,z in [(0,4.5),(6.7,9.8),(12.4,16.3),(20.5,23.7),(25,30),(29,33),(32,36.6),
                (36,39.8),(39.5,44.5),(43.8,47),(49.1,53.2),(54.2,57.4),(60.4,64.8),(65.2,68.6)]:
        v=np.clip((t-a)/(z-a),0,1)
        wave+=np.sin(math.pi*v)**2
    triggers=[2.55,5.8,16.55,21.55,47]
    triggers.extend(8+a+(b-a)*.72 for a,b in zip(LANE,LANE[1:]))
    click=np.zeros_like(t)
    for at in triggers:
        for delay,vol,decay in [(0,.145,.009),(.057,.052,.013)]:
            k=round((at+delay)*sr)
            ns=int(sr*.083)
            distance=np.linspace(0,.083,ns)
            source=noise(215,3900,ns)
            click[k:k+ns]+=source*vol*np.exp(-distance/decay)*np.clip(distance/.0007,0,1)
    for side in range(2):
        rush=noise(135,880)
        surf=noise(780,6120)
        leaves=noise(1180,7600)
        env=.7+.3*np.sin(1.51*t+.4*side)
        z=common*(.022+.026*sea+.007*wing)+air*(.004+.006*wave)
        z+=rush*(.008+.017*wave+.009*sea)
        z+=surf*(.001+.011*sea*wave)+leaves*(.001+.009*wing*env)
        sides.append(clouds*(z+click))
    sound=np.stack(sides,axis=-1)
    sound*=.71/np.abs(sound).max()
    return sr,sound.astype(np.float32)


def captions():
    cues=[
        (0,4,'[Soft wind] Keep the kite at exactly 13 seconds.\nA simulated one-switch edit.'),
        (4,8,'Cut 34 seconds to 20. Keep the final six seconds.'),
        (8,11,'[Switch clicks] The target is 72 frames.\nA wrong answer. Go back.'),
        (11,16,'Narrow the ranges to 72 frames, or three seconds.\nSelections are condensed.'),
        (16,21,'Change the opening to four seconds.\nThe proposal takes 24 frames from the jellyfish.'),
        (21,26,'Keep the jellyfish intact. Trim the whale in orbit instead.\nOnly shots one and five change.'),
        (26,30,'[Surf builds] A whale flies past the keeper.'),
        (30,34,'A sailboat in the rain. A jellyfish rises.'),
        (34,38,'The whale rises from the sea into orbit.'),
        (38,40,'The kite hits its mark, 13 seconds into the cut.'),
        (40,46,'The last six seconds play in full.\nThe whale returns to the light.'),
        (46,52,'[Click] Learn seven relative shot lengths.\nTransfer the rhythm to a different five-shot film.'),
        (52,55,'[Soft breeze] Where do questions go?'),
        (55,58,'The question mark swims, then sprouts wings.'),
        (58,60,'A moth meets a whale at the lighthouse.'),
        (60,64,'I keep mine open.'),
        (64,69,'One Button. Try your own cut.\nnazeeh111.github.io/one-button/recut.html')]
    def stamp(s):
        return f'00:{s//60:02d}:{s%60:02d}.000'
    return 'WEBVTT\n\n'+''.join(f'{stamp(a)} --> {stamp(b)}\n{line}\n\n' for a,b,line in cues)


def media(command,args,stack):
    return [*(['stack+','media'] if stack else []),command,*args]


def verify(path,count,stack,audio=False):
    flags=['-v','error','-show_entries','stream=codec_name,width,height,nb_frames,duration,r_frame_rate','-of','json',str(path)]
    result=json.loads(subprocess.check_output(media('ffprobe',flags,stack)))['streams']
    assert len(result)==1+int(audio),result
    stream=result[0]
    assert (stream['codec_name'],stream['width'],stream['height'],stream['r_frame_rate'])==('h264',W,H,'24/1')
    assert int(stream['nb_frames'])==count and abs(float(stream['duration'])-count/FPS)<.0001
    if audio:assert result[1]['codec_name']=='aac' and abs(float(result[1]['duration'])-count/FPS)<.002
    subprocess.run(media('ffmpeg',['-v','error','-nostdin','-xerror','-i',str(path),'-f','null','-'],stack),check=True)


def signature():
    h=hashlib.sha256()
    for file in [Path(__file__),FONT,ROOT/'switches.json',ROOT/'choice-frames.json',ROOT/'kite.rhythm.json',
                 ROOT/(A+'.assembly.json'),ROOT/(B+'.assembly.json'),FOLDER/(A+'.mp4'),FOLDER/(B+'.mp4'),
                 Path('dist/when-the-sea-looked-up.mp4'),Path('dist/a-question-takes-wing.mp4')]:
        h.update(file.read_bytes())
    return h.hexdigest()


def render(stack,selected=None):
    import os
    from scipy.io.wavfile import write
    stamp=signature()
    base=FOLDER/('screen-'+stamp[:14])
    base.mkdir(parents=True,exist_ok=True)
    print('Scene signature',stamp,flush=True)
    chunks=[]
    for a,b in CHAPTERS:
        if selected is not None and a!=selected:continue
        n=(b-a)*FPS
        dest=base/f'shot{a}.mp4'
        chunks.append("file '"+dest.name+"'\n")
        if dest.exists():
            verify(dest,n,stack)
            print('Verified prior section',a,flush=True)
            continue
        part=base/f'writing{a}-{os.getpid()}.mp4'
        args=['-nostdin','-n','-v','error','-xerror','-f','rawvideo','-pixel_format','rgb24','-video_size','1280x720',
              '-framerate',str(FPS),'-i','pipe:0','-an','-vf','scale=out_color_matrix=bt709:out_range=tv',
              '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-pix_fmt','yuv420p',
              '-c:v','libx264','-preset','veryfast','-crf','16','-threads','4','-g','48',str(part)]
        print('Rendering section',a,b,flush=True)
        with subprocess.Popen(media('ffmpeg',args,stack),stdin=subprocess.PIPE) as out:
            for pic in sequence(a*FPS,b*FPS):
                out.stdin.write(pic.tobytes())
            out.stdin.close()
            if out.wait()!=0:raise ValueError('Render failed')
        verify(part,n,stack)
        if dest.exists():raise FileExistsError(dest)
        part.rename(dest)
        print('Decoded',dest,n,'frames',flush=True)
    if selected is not None:
        if not chunks:raise ValueError('Choose a chapter boundary.')
        return
    index=base/'sequence.txt'
    if index.exists():assert index.read_text()==''.join(chunks)
    else:index.write_text(''.join(chunks))
    audio=base/'wind.wav'
    if not audio.exists():
        sr,samples=foley()
        sound=base/f'writing{os.getpid()}.wav'
        write(sound,sr,samples)
        sound.rename(audio)
    print('Mix and join',flush=True)
    final=base/'keep-the-kite.mp4'
    if not final.exists():
        temp=base/f'mix-{os.getpid()}.mp4'
        flags=['-n','-nostdin','-v','error','-xerror','-f','concat','-safe','1','-i',str(index),
               '-i',str(audio),'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k',
               '-map_metadata','-1','-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0',
               '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-movflags','+faststart',str(temp)]
        subprocess.run(media('ffmpeg',flags,stack),check=True)
        verify(temp,END*FPS,stack,True)
        if final.exists():raise FileExistsError(final)
        temp.rename(final)
    else:verify(final,END*FPS,stack,True)
    print('Verified final',final,END*FPS,'frames',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--study',type=Path)
    parser.add_argument('--stack',action='store_true')
    parser.add_argument('--render',action='store_true')
    parser.add_argument('--section',type=int)
    args=parser.parse_args()
    vtt=ROOT/'keep-the-kite.vtt'
    if vtt.exists():assert vtt.read_text().rstrip()==captions().rstrip()
    else:
        with vtt.open('x') as out:out.write(captions().rstrip()+'\n')
    if args.study:study(args.study)
    if args.render:render(args.stack,args.section)
