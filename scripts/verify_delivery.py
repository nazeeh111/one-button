#!/usr/bin/env python3
"""Check an exported archive with standard Python tools. Never extract members."""
from pathlib import Path
import argparse
import hashlib
import json
import zipfile

def require(ok, why):
    if not ok:
        raise ValueError(why)

def file_digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()

def verify(bundle: Path, sidecar: Path | None = None, originals: Path | None = None):
    require(bundle.is_file() and not bundle.is_symlink(), "Expected a regular ZIP")
    require(bundle.stat().st_size < 130 * 1024**2, "Oversized file")
    receipt = None
    if sidecar:
        require(sidecar.stat().st_size <= 1024**2, "Receipt too large")
        receipt = json.loads(sidecar.read_text())
        require(receipt['format'] == 'one-button.receipt/1' and receipt['domain'] == 'copy-files.1', "Unknown receipt")
        require(receipt['bytes'] == bundle.stat().st_size, "Wrong archive size")
        require(receipt['sha256'] == file_digest(bundle), "Archive differs from receipt")
    with zipfile.ZipFile(bundle) as archive:
        names = archive.namelist()
        require(1 < len(names) <= 257 and len(names) == len(set(names)), "Invalid or duplicate members")
        require(all(i.compress_type == zipfile.ZIP_STORED for i in archive.infolist()), "Unexpected compression")
        require(archive.getinfo('CONTENTS.json').file_size <= 1024**2, "Contents list too large")
        inventory = json.loads(archive.read('CONTENTS.json'))
        require(inventory['format'] == 'one-button.contents/1', "Unknown manifest")
        files = inventory['files']
        require(names == [r['path'] for r in files]+['CONTENTS.json'], "Extra or missing members")
        if receipt:
            require(files == receipt['files'], "Receipt and inventory differ")
        for f in files:
            segments = f['path'].split('/')
            require(len(segments) == 2 and '\\' not in f['path'] and segments[0] in
                    ['Film','Images','Sound','Writing','Tables','Project','Other'], "Unexpected archive path")
            seq, sep, source = segments[1].partition(' - ')
            require(len(seq) == 3 and seq.isdigit() and sep and source and not source.startswith('.') and ':' not in source, "Unexpected filename")
            with archive.open(f["path"]) as stream:
                content_hash = hashlib.file_digest(stream, "sha256").hexdigest()
            require(archive.getinfo(f["path"]).file_size == f['size'] and content_hash == f['sha256'], "Invalid file bytes")
            if originals:
                path = originals / source
                require(path.is_file() and not path.is_symlink(), "Original is missing or is a link")
                require(content_hash == file_digest(path), "Different from original")
    return len(files)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    parser.add_argument("--receipt", type=Path)
    parser.add_argument("--originals", type=Path)
    args = parser.parse_args()
    count = verify(args.archive, args.receipt, args.originals)
    print(f"Verified {count} files. Archive SHA-256 {file_digest(args.archive)}")
