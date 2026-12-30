"""Inspect a One Button app archive and validate it again after extraction on a Mac."""
from io import BytesIO
from pathlib import Path
import plistlib
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = 'One Button.app/Contents/'
SOURCES = {
    'Info.plist':'desktop/Info.plist',
    'Resources/CREDITS.md':'CREDITS.md',
    'Resources/LICENSE':'LICENSE',
    'Resources/models.json':'models/portable.json',
    'Resources/rings.json':'desktop/Web/rings.json',
    'Resources/rewrite.js':'desktop/Web/rewrite.js',
    'Resources/studio.html':'docs/index.html',
    'Resources/rewrite.html':'docs/rewrite.html',
    'Resources/workshop.html':'docs/workshop.html',
    'Resources/eleven.html':'docs/eleven.html',
}
EXECUTABLE = 'MacOS/OneButton'


def need(condition, detail):
    if not condition:
        raise ValueError(detail)


def verify(archive, version, source, native=True):
    binary = ROOT + EXECUTABLE
    with ZipFile(BytesIO(archive)) as kit:
        expected = {ROOT+name for name in [*SOURCES, EXECUTABLE, '_CodeSignature/CodeResources', 'Resources/OneButton.icns']}
        need(len(kit.infolist())==len(expected) and set(kit.namelist())==expected, 'Unexpected Mac bundle entry')
        for item in kit.infolist():
            mode = item.external_attr >> 16
            need(mode==(0o100755 if item.filename==binary else 0o100644), 'Unexpected file mode or link')
            need(item.file_size<32000000, 'Unexpected bundle size')
        need(kit.testzip() is None, 'Invalid ZIP')
        for name, original in SOURCES.items():
            need(kit.read(ROOT+name)==source[original], 'Stale resource '+name)
        info = plistlib.loads(kit.read(ROOT+'Info.plist'))
        need(info['CFBundleShortVersionString']==version and info['CFBundleIdentifier']=='io.github.nazeeh111.onebutton',
             'App has the wrong version or identity')
        need(info['CFBundleExecutable']=='OneButton' and info['LSMinimumSystemVersion']=='14.0','Missing executable or platform')
        need(kit.read(ROOT+'Resources/OneButton.icns').startswith(b'icns'), 'Invalid icon')
        # Re-open the package as a user would. No execution or privacy grants.
        if native:
            with TemporaryDirectory(prefix='one-button-readback-') as directory:
                tmp = Path(directory)
                path = tmp/'app.zip'
                path.write_bytes(archive)
                subprocess.run(['ditto','-x','-k',path,tmp/'unpacked'],check=True)
                app = tmp/'unpacked'/'One Button.app'
                exe = app/'Contents'/EXECUTABLE
                need(set(subprocess.check_output(['lipo','-archs',exe]).decode().split())=={'x86_64','arm64'},'Expected two architectures')
                subprocess.run(['codesign','--verify','--strict','--all-architectures',app],check=True)
                for entry in expected:
                    file = tmp/'unpacked'/entry
                    need(file.is_file() and not file.is_symlink() and file.read_bytes()==kit.read(entry),'Bad Mac extraction')
    print('Verified Mac archive against source'+(' and both extracted signatures.' if native else '.'))


if __name__=='__main__':
    import json
    version = json.loads(Path('package.json').read_bytes())['version']
    verify(Path(sys.argv[1]).read_bytes(),version,{s:Path(s).read_bytes() for s in SOURCES.values()},native=sys.platform=='darwin')
