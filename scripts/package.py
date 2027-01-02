"""Package a clean commit. No credentials, network calls or untracked source files."""
import argparse
import hashlib
from io import BytesIO
import json
from pathlib import Path
import re
import subprocess
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import page_adapter
import verify_mac


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def git(*args):
    return subprocess.check_output(['git', *args])


def put(path, data):
    if path.exists():
        check(path.is_file() and not path.is_symlink() and path.read_bytes() == data,
              'Different output already exists at '+str(path))
    else:
        with path.open('xb') as out:
            out.write(data)
    check(path.read_bytes() == data, 'Readback mismatch at '+str(path))


def checkout():
    check(not git('status','--porcelain','--untracked-files=normal'), 'Commit all source changes first')
    head = git('rev-parse','HEAD').decode().strip()
    allowed = {'assets','desktop','demo','docs','examples','fixtures','host','models','protocol','research','scripts','src','tests','training','workshop','rewrite','words','recut'}
    top = {'.gitignore','README.md','CREDITS.md','LICENSE','package.json','GUIDE.md','SECURITY.md',
           'CONTRIBUTING.md','VALIDATION.md','RELEASE.md'}
    with ZipFile(BytesIO(git('archive','--format=zip',head))) as archive:
        source = {}
        for info in archive.infolist():
            if info.is_dir():
                continue
            item = Path(info.filename)
            check(info.filename in top or item.parts[0] in allowed, 'Check release scope for '+info.filename)
            check(not item.is_absolute() and '..' not in item.parts and not info.filename.endswith(('.log','.pyc','.tmp')),
                  'Invalid source path')
            check(all((not s.startswith('.')) or s in ['.gitignore','.nojekyll'] for s in item.parts), 'Unexpected hidden file')
            check((info.external_attr >> 16) & 0o170000 != 0o120000, 'No linked files in release')
            source[info.filename] = archive.read(info)
    for name in ['README.md','GUIDE.md','VALIDATION.md','docs/index.html','docs/eleven.html','docs/tools.html','docs/recut.html','docs/start.html','docs/results.html','docs/desktop.html','docs/rewrite.html','docs/workshop.html','docs/ink.html','workshop/model.json','docs/one-button-page.js','desktop/Web/rings.json','models/portable.json','LICENSE']:
        check(name in source,'Missing '+name)
    return head, source


def create_kit(head, source, version):
    data = BytesIO()
    root = 'one-button-'+version+'/'
    body = {**source, 'One-Button.html':source['docs/index.html'], 'The-Eleventh-Shot.html':source['docs/eleven.html'], 'Computer-Practice.html':source['docs/desktop.html'], 'Rewrite.html':source['docs/rewrite.html'], 'Workshop.html':source['docs/workshop.html'], 'Name-The-Moth.html':source['docs/name.html'], 'Ink-Tide.html':source['docs/ink.html'], 'Night-Shift.html':source['docs/tools.html'], 'Recut.html':source['docs/recut.html'], 'Start-Here.html':source['docs/start.html'], 'REVISION.txt':(head+'\n').encode()}
    with ZipFile(data, 'w', compression=ZIP_DEFLATED, compresslevel=9) as package:
        for name in sorted(body):
            entry = ZipInfo(root+name, date_time=(2026,12,29,0,0,0))
            entry.create_system = 3
            entry.external_attr = ((0o100755 if name.startswith('desktop/') and name.endswith('.sh') else 0o100644) << 16)
            package.writestr(entry, body[name], compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(data) as package:
        check(package.testzip() is None and len(package.infolist()) == len(body), 'Invalid source kit')
        for name, content in body.items():
            check(package.read(root+name) == content, 'Incorrect file in kit')
    print('Verified',len(body),'entries for',head)
    return data.getvalue()


def create_offline(head, assets, source, version):
    root = 'One-Button-Offline-'+version+'/'
    content = {name:body for name,body in assets.items() if name.endswith('.html')}
    check(len(content)==10, 'Expected nine apps and a self-contained workspace')
    content.update({'LICENSE':source['LICENSE'], 'CREDITS.md':source['CREDITS.md'],
                    'REVISION.txt':(head+'\n').encode(),
                    'START.txt':('Open Start-Here.html for all nine apps in one temporary workspace.\n'
                                 'Use Switch apps to keep your place. Export your work before closing the tab.\n'
                                 'For separate libraries use One-Button.html or Workshop.html directly.\n'
                                 'Name-The-Moth.html lets you invent a name and choose an ending.\n'
                                 'Try Ink-Tide.html to take over a film. Open Rewrite.html and choose My words to write.\n'
                                 'Computer-Practice.html lets you practice without system access.\n'
                                 'Night-Shift.html lets you teach a shortcut and make a pair of prints.\n'
                                 'Recut.html lets you protect frames and teach a timing pattern.\n'
                                 'The-Eleventh-Shot.html is an interactive film. Keep the HTML files together.\n'
                                 'Press Space once to start scanning and again to select. You can wait.\n').encode()})
    data = BytesIO()
    with ZipFile(data,'w',compression=ZIP_DEFLATED,compresslevel=9) as z:
        for name, payload in sorted(content.items()):
            entry = ZipInfo(root+name,date_time=(2026,12,29,0,0,0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            z.writestr(entry,payload,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(data) as z:
        check(z.testzip() is None and len(z.namelist())==len(content),'Offline kit damaged')
        for name,payload in content.items():
            check(z.read(root+name)==payload,'Bad offline file '+name)
    print('Verified offline kit with',len(content),'entries.')
    return data.getvalue()


def spelling(source):
    def read(file, name):
        head = 'export const '+name+'='
        data = source['models/'+file+'.js'].decode('ascii')
        check(data.startswith(head),'Spelling model header')
        return json.loads(data[len(head):])
    model = read('group-model','groupModel')
    turns = read('word-turns','wordTurns')
    check(model['format']=='one-button.spelling/1' and len(model['frequencies'])==7963,'Spelling source')
    check(turns==dict(json.loads(source['models/turn-certificate.json'])['turns']),'Leading choices')
    return (json.dumps(dict(model,turns=turns),separators=(',',':'))+'\n').encode('ascii')


def main(args):
    head,source = checkout()
    version = json.loads(source['package.json'])['version']
    check(re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+',version),'Expected a numeric release')
    dest = Path('dist')
    dest.mkdir(exist_ok=True)
    assets = {
        'One-Button.html':source['docs/index.html'],
        'Workshop.html':source['docs/workshop.html'],
        'Rewrite.html':source['docs/rewrite.html'],
        'Name-The-Moth.html':source['docs/name.html'],
        'Night-Shift.html':source['docs/tools.html'],
        'Recut.html':source['docs/recut.html'],
        'Start-Here.html':source['docs/start.html'],
        'one-button-spelling-'+version+'.json':spelling(source),
        'Ink-Tide.html':source['docs/ink.html'],
        'one-button-workshop-'+version+'.json':source['workshop/model.json'],
        'ink-tide-making.vtt':source['demo/ink-tide-making.vtt'],
        'The-Eleventh-Shot.html':source['docs/eleven.html'],
        'one-button-'+version+'.zip':create_kit(head,source,version),
        'one-button-models-'+version+'.json':source['models/portable.json'],
        'switch-replay.vtt':source['demo/replay.vtt'],
        'the-wrong-light.vtt':source['demo/the-wrong-light.vtt'],
        'Computer-Practice.html':source['docs/desktop.html'],
        'one-button-rings-'+version+'.json':source['desktop/Web/rings.json'],
        'One-Button-Page-'+version+'.zip':page_adapter.create(source, Path('work/native')),
    }
    assets['One-Button-Offline-'+version+'.zip']=create_offline(head,assets,source,version)
    if args.mac:
        path = Path('work/native/One-Button-Mac.zip')
        check(path.is_file() and not path.is_symlink(),'Build the universal Mac app first')
        mac = path.read_bytes()
        verify_mac.verify(mac,version,source)
        assets['One-Button-Mac-'+version+'.zip']=mac
    if not args.kit_only:
        for name,w,h,n in [('when-the-sea-looked-up.mp4',1920,1080,816),
                           ('a-question-takes-wing.mp4',1920,1080,528),
                           ('switch-replay.mp4',1280,720,1386),
                           ('the-wrong-light.mp4',1280,720,933),
                           ('ink-tide.mp4',1280,720,1248)]:
            path = dest/name
            check(path.is_file() and not path.is_symlink(), 'Render '+name+' first')
            command = ['stack+','media'] if args.stack else []
            probe = json.loads(subprocess.check_output(command+['ffprobe','-v','error','-show_entries',
                'stream=codec_name,width,height,nb_frames,duration,r_frame_rate','-of','json',str(path)]))
            if name=='ink-tide.mp4':
                stream,audio=probe['streams']
                check(audio['codec_name']=='aac' and abs(float(audio['duration'])-52)<.001, 'Unexpected sound design track')
            else:
                stream,=probe['streams']
            check(stream['codec_name']=='h264' and stream['r_frame_rate']=='24/1' and
                  (stream['width'], stream['height'],int(stream['nb_frames']))==(w,h,n)
                  and abs(float(stream['duration'])-n/24)<.001, 'Unexpected media stream in '+name)
            subprocess.run(command+['ffmpeg','-nostdin','-xerror','-v','error','-i',str(path),'-f','null','-'],check=True)
            assets[name]=path.read_bytes()
    for name,data in assets.items():
        put(dest/name,data)
    hashes = ''.join(sha(data)+'  '+name+'\n' for name,data in sorted(assets.items()))
    put(dest/('SHA256SUMS-kit' if args.kit_only else 'SHA256SUMS'),hashes.encode('ascii'))
    print(hashes,end='')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--mac',action='store_true',help='include the verified universal app from sh desktop/build.sh --universal')
    parser.add_argument('--stack',action='store_true',help='use Stack+ as the FFmpeg and ffprobe launcher')
    parser.add_argument('--kit-only',action='store_true',help='prepare application, source and weights without any video dependency')
    main(parser.parse_args())
