"""Package the optional current-tab adapter with no external dependencies."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
import json

FILES = {
    'manifest.json':'desktop/Browser/manifest.json',
    'worker.js':'desktop/Browser/worker.js',
    'one-button-page.js':'docs/one-button-page.js',
    'mark-192.png':'docs/mark-192.png',
    'LICENSE':'LICENSE',
    'README.md':'desktop/Browser/README.md',
}


def contents(source):
    data = {name:source[path] for name,path in FILES.items()}
    manifest = json.loads(data['manifest.json'])
    if (manifest['manifest_version'] != 3 or manifest['permissions'] != ['activeTab','scripting']
        or any(k in manifest for k in ['content_scripts','externally_connectable','web_accessible_resources','host_permissions'])):
        raise ValueError('Check extension scope')
    if manifest['version'] != json.loads(source['package.json'])['version']:
        raise ValueError('Version mismatch')
    for name in ['docs/results.html', 'docs/tools.html']:
        if data['one-button-page.js'].strip() not in source[name]:
            raise ValueError('The public trials and adapter must use the same code')
    return data


def create(source, out):
    data = contents(source)
    folder = out/'One-Button-Page'
    if out.is_symlink() or folder.is_symlink():
        raise ValueError('Unexpected output path')
    folder.mkdir(parents=True,exist_ok=True)
    if set(f.name for f in folder.iterdir()) - set(data):
        raise ValueError('Unexpected file in extension directory')
    zip_path = out/'One-Button-Page.zip'
    if zip_path.is_symlink():
        raise ValueError('Unexpected archive link')
    with ZipFile(zip_path,'w',compression=ZIP_DEFLATED,compresslevel=9) as bundle:
        for name, payload in sorted(data.items()):
            file = folder/name
            if file.is_symlink():
                raise ValueError('Unexpected link')
            file.write_bytes(payload)
            item=ZipInfo(name,date_time=(2026,12,29,0,0,0))
            item.create_system=3
            item.external_attr=0o100644 << 16
            bundle.writestr(item,payload,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(zip_path) as check:
        if check.testzip() or sorted(check.namelist())!=sorted(data):
            raise ValueError('Incorrect contents')
        for name, payload in data.items():
            if check.read(name)!=payload or (folder/name).read_bytes()!=payload:
                raise ValueError('Check byte mismatch')
    print('Verified',len(data),'files in the current-tab adapter.')
    return zip_path.read_bytes()


if __name__=='__main__':
    files=list(FILES.values())+['package.json','docs/results.html','docs/tools.html']
    create({file:Path(file).read_bytes() for file in files}, Path('work/native'))
