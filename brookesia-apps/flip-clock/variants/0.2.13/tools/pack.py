"""Reproducibly package the pre-rendered JS app in the device's debug BPK format."""
import json
from pathlib import Path
import struct
import zipfile

root = Path(__file__).resolve().parents[1]
src = root / 'src'
package = json.loads((src / 'manifest.json').read_text(encoding='utf8'))['package']
images = src / 'res/images'
index = json.loads((images / 'index.json').read_text(encoding='utf8'))['images']
assert len(index) == len({row['id'] for row in index})
assert {row['src'] for row in index} == {p.name for p in images.glob('*') if p.name != 'index.json'}
for row in index:
    data = (images / row['src']).read_bytes()
    if row['src'].endswith('.bin'):
        assert data[0] == 25
        assert struct.unpack_from('<HH', data, 4) == (row['width'], row['height'])
        if row['id'] == 'launcher_icon':
            continue
        method, length, size = struct.unpack_from('<III', data, 12)
        assert method == 1 and length == len(data) - 24 and size == row['width'] * row['height'] * (3 if data[1] == 20 else 2)
        offset, pixels = 24, 0
        while offset < len(data):
            flag = data[offset]
            count = flag & 127
            assert count
            offset += 1 + (count * 2 if flag & 128 else 2)
            pixels += count
        assert offset == len(data) and 2 * pixels == size
    else:
        assert data[1:4] == b'PNG'
        assert struct.unpack_from('>II', data, 16) == (row['width'], row['height'])

output = root / 'dist' / f"{package['id']}.debug.{package['version']}.bpk"
output.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(output, 'w') as archive:
    for file in sorted(src.rglob('*')):
        if file.is_file():
            assert file.suffix in {'.json', '.js', '.bin', '.png'}
            data = file.read_bytes()
            if file.suffix == '.js':
                # Match the deployed script bytes regardless of Git's checkout settings.
                data = data.replace(b'\r\n', b'\n').replace(b'\n', b'\r\n')
            if file.suffix == '.json':
                data = json.dumps(json.loads(data), ensure_ascii=False, separators=(',', ':')).encode()
            info = zipfile.ZipInfo(file.relative_to(src).as_posix(), (2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
with zipfile.ZipFile(output) as archive:
    assert archive.testzip() is None
print(output.name, output.stat().st_size, 'bytes,', len(index), 'images verified')
