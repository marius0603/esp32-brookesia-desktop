"""Reproducible, source-only BPKs for the square display (no runtime data)."""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

if __package__:
    from . import build_device_ui
else:
    import build_device_ui

ROOT = Path(__file__).resolve().parents[1]
SOURCES = {
    'square-home/control': ('settings', ['screens/settings_home.json']),
    'square-apps-ui/files': ('files', ['screens/browser.json', 'screens/header.json', 'templates/file_entry.json']),
    'square-app-store': ('app_store', ['constants/480x480.json', 'screens/app_store.json', 'templates/app_store_item.json']),
}


def read(path):
    return json.loads(path.read_bytes())


def package(src, versions, hashes):
    info = read(src / 'manifest.json')['package']
    ident, version = info['id'], info['version']
    assert versions[ident] == version == read(src / 'res/root.json')['version']
    dest = f'packages/apps/{ident}.debug.{version}.bpk'
    files = {}
    for path in sorted(src.rglob('*')):
        if not path.is_file() or path.suffix == '.svg':
            continue
        name = path.relative_to(src).as_posix()
        if not (name == 'manifest.json' or name.startswith(('res/', 'app/'))):
            raise ValueError(f'Unexpected package entry {name}')
        data = path.read_bytes()
        if path.suffix == '.json':
            data = (json.dumps(json.loads(data), ensure_ascii=False, separators=(',', ':')) + '\n').encode()
        elif path.suffix == '.js':
            data = data.replace(b'\r\n', b'\n')
        files[name] = data
    images = 'res/images/index.json'
    if info['visible']:
        assert images in files, ident
    entries = json.loads(files[images])['images'] if images in files else []
    for image in entries:
        if image['src'].startswith('/littlefs/themes/'):
            continue
        assert 'res/images/' + image['src'] in files, image['id']
    write_archive(dest, files, hashes)
    print(ident, version, len(files), 'files')


def original_resources():
    for group, (ident, names) in SOURCES.items():
        for name in names:
            path = f'{group}/{name}'
            target = f'/littlefs/apps/brookesia.general.{ident}/res/{name}'
            yield path, target, (ROOT / 'packages/resources' / path).read_bytes()


def native(hashes, dest, resources):
    files = {}
    manifest = {'firmware': ['0.8.3-s3.101', '0.8.3-s3.102', '0.8.3-s3.103', '0.8.3-s3.104'], 'files': {}}
    for path, target, payload in resources:
        assert path not in files
        files[path] = payload
        manifest['files'][path] = {'target': target, 'sha256': hashlib.sha256(payload).hexdigest()}
    files['manifest.json'] = (json.dumps(manifest, indent=2) + '\n').encode()
    write_archive(dest, files, hashes)
    print(dest, len(manifest['files']), 'resources')


def write_archive(dest, files, hashes):
    with zipfile.ZipFile(ROOT / dest, 'w') as archive:
        for name, data in files.items():
            entry = zipfile.ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(ROOT / dest) as archive:
        assert archive.testzip() is None
        assert {k: archive.read(k) for k in archive.namelist()} == files
    hashes[dest] = hashlib.sha256((ROOT / dest).read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folders', nargs='*', help='Optional list of brookesia-apps subdirectories')
    parser.add_argument('--native-only', action='store_true', help='Build only the current native overlay')
    args = parser.parse_args()
    folders = args.folders
    if args.native_only and folders:
        parser.error('Choose folders or --native-only')
    versions = read(ROOT / 'versions.json')['apps']
    sums = ROOT / 'packages/SHA256.json'
    hashes = read(sums)
    for src in sorted((ROOT / 'brookesia-apps').glob('*/src')):
        if args.native_only or (folders and src.parent.name not in folders):
            continue
        package(src, versions, hashes)
    if not folders:
        if not args.native_only:
            native(hashes, 'packages/resources/square-suite-v1.zip', original_resources())
        native(hashes, build_device_ui.PACKAGE, build_device_ui.resources())
    sums.write_bytes((json.dumps(hashes, indent=2, ensure_ascii=False) + '\n').encode())


if __name__ == '__main__':
    main()
