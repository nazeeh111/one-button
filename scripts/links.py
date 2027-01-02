"""Verify paths and local Markdown link fragments without contacting external sites."""
from pathlib import Path
import re
import subprocess
from urllib.parse import urlparse,unquote


def anchors(path):
    result = set()
    for line in path.read_text(encoding='utf8').splitlines():
        if re.match(r'^#{1,6} ',line):
            text = re.sub(r'^#+\s*','',line).strip().lower()
            result.add(re.sub(r'[^\w -]', '', text).replace(' ','-'))
    return result


root = Path.cwd()
if (root/'.git').exists():
    files = list(filter(bool,subprocess.check_output(['git','ls-files','-z','*.md']).decode().split('\0')))
else:
    folders = ['.', 'desktop','desktop/Browser','desktop/Research','examples','models','protocol','research','recut','workshop','rewrite','words','words/benchmark','fixtures/desk']
    files = [str(path) for folder in folders for path in Path(folder).glob('*.md')]
issues,links = [],0
for file in files:
    path = Path(file)
    body = re.sub(r'^\x60\x60\x60.*?^\x60\x60\x60\s*$','',path.read_text(encoding='utf8'),flags=re.M|re.S)
    for value in re.findall(r'\]\(([^)\n]+)\)',body):
        url = urlparse(value.split(' ')[0])
        if url.scheme in ['https','http','mailto']:
            continue
        target = (path.parent / unquote(url.path)).resolve() if url.path else path.resolve()
        links += 1
        if not target.is_relative_to(root) or not target.exists():
            issues.append((file,value,'path'))
        elif url.fragment and target.suffix == '.md' and unquote(url.fragment) not in anchors(target):
            issues.append((file,value,'heading'))
if issues:
    raise SystemExit(issues)
print('Verified',links,'local links across',len(files),'Markdown files')
