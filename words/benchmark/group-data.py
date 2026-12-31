"""Input supplier, kept outside the app and learner."""
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
import re,sys,json

root=Path(__file__).resolve().parents[2]
work=root/'work/words'
arguments=[s for s in sys.argv[1:] if not s.startswith('--')]
archive=Path(arguments[0]) if arguments else work/'gutenberg.zip'
if sha256(archive.read_bytes()).hexdigest()!='2d3c3ab548c653944310f37f536443ec85d0a0ad855fcae217a0c9efdce2d611':
    raise ValueError('Check the archive.')
with ZipFile(archive) as z:
    book='edgeworth-parents' if '--edgeworth' in sys.argv else 'melville-moby_dick'
    words=re.findall('[a-z]+',z.read('gutenberg/'+book+'.txt').decode('latin1').lower())
print(json.dumps([' '.join(words[k:k+6]) for k in range(0,1800,6)]))
