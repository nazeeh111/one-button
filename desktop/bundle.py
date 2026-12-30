"""Sign a fresh application, verify an extraction and retain only the application and ZIP.

Some file providers add FinderInfo to local .app directories. Stage the signature
in the OS build scratch directory and generate a ZIP with an explicit file list.
No removal of OS trust metadata, no certificate, no registration or installation.
"""
from pathlib import Path
import plistlib
import sys
import shutil
import subprocess
import tempfile
import zipfile

root = Path(__file__).resolve().parent.parent
out = root / 'work/native'
practice = sys.argv[1:] == ['--practice']
ident = 'io.github.nazeeh111.onebutton' + ('.practice' if practice else '')
source = out / 'One Button.app'
local = out / 'One Button Practice.app' if practice else source
resources = ('OneButton.icns', 'models.json', 'rings.json', 'rewrite.js', 'eleven.html', 'studio.html', 'workshop.html', 'rewrite.html', 'CREDITS.md', 'LICENSE')
binary = 'Contents/MacOS/OneButton'
signature = 'Contents/_CodeSignature/CodeResources'
files = ['Contents/Info.plist', binary] + ['Contents/Resources/'+n for n in resources]


def run(*args):
    subprocess.run(args, check=True)


def copy(source, target, name):
    item = source / name
    if item.is_symlink() or not item.is_file():
        raise ValueError('Expected regular file '+name)
    path = target / name
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.is_symlink():
        raise ValueError('Unexpected link in output')
    shutil.copyfile(item, path)
    path.chmod(0o755 if name == binary else 0o644)


def verify(path):
    run('codesign', '--verify', '--strict', '--verbose=2', path)
    actual = {p.relative_to(path).as_posix() for p in path.rglob('*') if not p.is_dir()}
    if actual != set(files + [signature]):
        raise ValueError('Unexpected bundle '+repr(actual))


def main():
    with tempfile.TemporaryDirectory(prefix='one-button-build-') as temp:
        scratch = Path(temp)
        app = scratch / local.name
        for name in files:
            copy(source, app, name)
        if practice:
            info = app / 'Contents/Info.plist'
            data = plistlib.loads(info.read_bytes())
            data.update(CFBundleIdentifier=ident, CFBundleName='One Button Practice',
                        CFBundleDisplayName='One Button Practice')
            info.write_bytes(plistlib.dumps(data))
        run('codesign', '--force', '--sign', '-', '--timestamp=none', '--identifier',
            ident, app)
        verify(app)
        archive = scratch / ('Practice.zip' if practice else 'One-Button-Mac.zip')
        with zipfile.ZipFile(archive, 'w') as bundle:
            for name in sorted(files + [signature]):
                info = zipfile.ZipInfo(app.name + '/' + name, date_time=(2026,12,29,0,0,0))
                info.create_system = 3
                info.external_attr = ((0o100755 if name == binary else 0o100644) << 16)
                bundle.writestr(info, (app/name).read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        expanded = scratch / 'readback'
        run('ditto','-x','-k',archive,expanded)
        verify(expanded / app.name)
        for name in files + [signature]:
            if (expanded/app.name/name).read_bytes() != (app/name).read_bytes():
                raise ValueError('Extracted file changed '+name)
        for name in (files + [signature] if practice else [binary, signature]):
            copy(app, local, name)
        result = out / archive.name
        if result.is_symlink():
            raise ValueError('Unexpected archive link')
        shutil.copyfile(archive, result)
        if archive.read_bytes() != result.read_bytes():
            raise ValueError('Archive changed')
        print('Verified archive', result)
        run('codesign','--verify',local)


if __name__ == '__main__':
    main()
