"""Upgrade the s3.101–104 square UI. Stage changes on SD and keep verified rollback copies."""
import argparse
import hashlib
import json
from pathlib import Path
import tempfile
import time
import zipfile

from deploy_clock_widgets import tree_hash
from maintenance_client import SharedPowerDiagnosticClient

ROOT = Path(__file__).resolve().parents[2]
RUNTIME = ROOT / 'codex-quota-monitor/runtime'
NATIVE_PACKAGE = 'packages/resources/square-suite-v2.zip'
SUPPORTED = ['0.8.3-s3.101', '0.8.3-s3.102', '0.8.3-s3.103', '0.8.3-s3.104']
CHILD = 'local.childmode'
SHELL = 'brookesia.system.super.shell'


def loads(path):
    return json.loads((ROOT / path).read_bytes())


def package(ident, version):
    name = f'packages/apps/{ident}.debug.{version}.bpk'
    path = ROOT / name
    if hashlib.sha256(path.read_bytes()).hexdigest() != loads('packages/SHA256.json')[name]:
        raise ValueError(f'Bad checksum: {name}')
    with zipfile.ZipFile(path) as archive:
        files = {f: archive.read(f) for f in archive.namelist()}
    info = json.loads(files['manifest.json'])['package']
    if (info['id'], info['version']) != (ident, version):
        raise ValueError(name)
    return files


def delta(ident, old, new):
    files = package(ident, new)
    before = package(ident, old)
    changes = {}
    for key, data in files.items():
        if not key.startswith(('app/', 'res/')) and key != 'manifest.json':
            raise ValueError(key)
        if '..' in key or '\\' in key:
            raise ValueError(key)
        prior = before.get(key)
        if data == prior or (prior and key.endswith('.json') and json.loads(prior) == json.loads(data)):
            continue
        if prior and key.endswith('.js') and prior.replace(b'\r\n', b'\n') == data:
            continue
        changes[key] = data
    return changes


def native_files():
    files = {}
    path = ROOT / NATIVE_PACKAGE
    if hashlib.sha256(path.read_bytes()).hexdigest() != loads('packages/SHA256.json')[NATIVE_PACKAGE]:
        raise ValueError(f'Bad checksum: {path.name}')
    with zipfile.ZipFile(path) as archive:
        manifest = json.loads(archive.read('manifest.json'))
        assert manifest['firmware'] == SUPPORTED
        for name, entry in manifest['files'].items():
            data = archive.read(name)
            digest = hashlib.sha256(data).hexdigest()
            assert digest == entry['sha256'], name
            target = entry['target']
            folder, app, rel = name.split('/', 2)
            assert folder == 'square-ui-v2' and app in {'settings', 'files', 'app_store'}
            assert rel.endswith('.json') and '..' not in rel and '\\' not in rel and not rel.startswith('/')
            assert target == f'/littlefs/apps/brookesia.general.{app}/res/{rel}'
            assert target not in files
            files[target] = data
    return files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', default='COM5')
    parser.add_argument('--only', nargs='+', help='Package IDs to install, or native for the built-in screens')
    parser.add_argument('--repair', action='store_true', help='Reapply changed UI resources on the same release')
    args = parser.parse_args()
    if not __debug__:
        raise RuntimeError('Verification requires Python assertions')
    versions = loads('versions.json')['apps']
    targets = set(args.only or list(versions) + ['native'])
    assert targets <= set(versions) | {'native'}
    stamp = str(time.time_ns())
    base = '/sdcard/resource-backups/suite-' + stamp
    report = {'backup': base, 'staged': {}, 'published': [], 'verified': False}
    RUNTIME.mkdir(exist_ok=True)
    journal = RUNTIME / f'suite-{stamp}.json'

    def log():
        journal.write_text(json.dumps(report, indent=2), encoding='utf-8')

    with tempfile.TemporaryDirectory() as tmp, SharedPowerDiagnosticClient(args.port, timeout=40) as client:
        client.hello()

        def call(service, fn, **params):
            return client.call_timeout(service, fn, params, 60000).get('result', {})

        def fs(fn, **params):
            return call('Storage', 'FS' + fn, **params)

        def exists(p):
            return fs('Stat', Path=p)['exists']

        def inspect(p):
            return call('SdResources', 'InspectTree', Path=p)

        def copy(a, b, overwrite=False):
            fs('CopyTree', From=a, To=b, Overwrite=overwrite)

        def rename(a, b):
            fs('Rename', From=a, To=b)

        def check_idle():
            active = call('SystemCore', 'GetActiveApp').get('manifest', {}).get('id')
            if active not in (SHELL, None):
                raise RuntimeError('Return to the desktop before publishing: ' + active)

        def stage_files(tag, data, ready):
            # Verify target bytes, including new images, after copying from USB storage.
            verify = base + '/check-' + tag
            fs('Mkdir', Path=verify)
            checked = {}
            for k, (name, payload) in enumerate(data.items()):
                seq = str(k)
                path = Path(tmp) / 'payload.bin'
                path.write_bytes(payload)
                file = f'suite-{stamp}.bin'
                source = '/sdcard/themes/' + file
                r = client.transfer('put', path, 'sd-themes/' + file, False)
                assert r['ok'] and r['sha256'] == hashlib.sha256(payload).hexdigest(), name
                dest = ready + '/' + name
                copy(source, dest, True)
                fs('Remove', Path=source)
                copy(dest, verify + '/' + seq)
                checked[seq] = payload
            assert inspect(verify)['sha256'] == tree_hash(checked), tag

        state = call('DeviceModes', 'GetState')
        assert state['firmware_version'] in SUPPORTED and not state['screen_locked']
        assert all(not call(s, 'GetState')['active'] for s in ('Audiobook', 'VoiceAssistant', 'Radio', 'LocalVoice'))
        report['theme'] = state['desktop_theme_saved_index']
        apps = {a['manifest']['id']: a for a in call('SystemCore', 'ListApps')}
        flash = native_files() if 'native' in targets else {}
        changes = {}
        for ident in sorted(targets - {'native'}):
            current = apps[ident]['manifest']['version']
            if current == versions[ident]:
                if not args.repair:
                    continue
                major, minor = current.rsplit('.', 1)
                current = major + '.' + str(int(minor) - 1)
            diff = delta(ident, current, versions[ident])
            if ident == CHILD:
                flash.update({f'/littlefs/apps/{CHILD}/{name}': payload for name, payload in diff.items()})
            else:
                changes[ident] = diff
        assert call('Storage', 'GetFileSystemCapacity', MountPoint='/littlefs')['free_bytes'] > sum(map(len, flash.values())) + 65536
        assert call('Storage', 'GetFileSystemCapacity', MountPoint='/sdcard')['free_bytes'] > 24000000
        assert all(exists(p) for p in flash)
        active = call('SystemCore', 'GetActiveApp')
        if active.get('manifest', {}).get('id') == 'local.aquarium':
            report['stock'] = call('DeviceModes', 'AquariumProfile')['stock']
            call('SystemCore', 'StopApp', AppId=active['app_id'])
        check_idle()
        for ident in targets - {'native'}:
            if apps[ident]['state'] in ('Running', 'Paused') and ident != 'local.aquarium':
                call('SystemCore', 'StopApp', AppId=apps[ident]['app_id'])
        print('Backup directory:', base, flush=True)
        fs('Mkdir', Path=base)
        log()
        for i, (ident, files) in enumerate(changes.items()):
            prefix = base + '/' + str(i)
            root = '/sdcard/apps/' + ident
            ready, backup = prefix + '-ready', prefix + '-old'
            original = inspect(root)
            copy(root, ready)
            assert inspect(ready) == original, ident
            stage_files(str(i), files, ready)
            for name in ('data', 'cache', 'files'):
                if exists(root + '/' + name):
                    assert inspect(root + '/' + name) == inspect(ready + '/' + name)
            report['staged'][ident] = dict(root=root, ready=ready, backup=backup,
                                           old=original, new=inspect(ready))
            log()
            print('Staged', ident, len(files), 'files', flush=True)
        old = base + '/flash-original'
        staged = base + '/flash-ready'
        if flash:
            fs('Mkdir', Path=old)
            fs('Mkdir', Path=staged)
            report['flash_paths'] = list(flash)
            for i, target in enumerate(flash):
                copy(target, old + '/' + str(i))
            report['flash_backup'] = inspect(old)
            stage_files('flash', {str(i): data for i, data in enumerate(flash.values())}, staged)
            log()
        check_idle()
        changed, written = [], []
        try:
            for ident, info in report['staged'].items():
                assert inspect(info['root']) == info['old'], ident
                rename(info['root'], info['backup'])
                changed.append(info)
                rename(info['ready'], info['root'])
                assert inspect(info['root']) == info['new'], ident
                report['published'].append(ident)
                log()
                print('Verified', ident, flush=True)
            if flash:
                verify = base + '/flash-readback'
                fs('Mkdir', Path=verify)
                for i, target in enumerate(flash):
                    written.append((i, target))
                    copy(staged + '/' + str(i), target, True)
                    copy(target, verify + '/' + str(i))
                assert inspect(verify) == inspect(staged)
                print('Verified', len(flash), 'LittleFS files', flush=True)
            assert call('DeviceModes', 'GetState')['desktop_theme_saved_index'] == report['theme']
            report['verified'] = True
            log()
        except BaseException:
            for i, target in reversed(written):
                copy(old + '/' + str(i), target, True)
            for info in reversed(changed):
                if exists(info['root']):
                    rename(info['root'], info['ready'])
                rename(info['backup'], info['root'])
                assert inspect(info['root']) == info['old']
            report['rolled_back'] = True
            log()
            raise
        print('Restart to load the verified resources.', flush=True)


if __name__ == '__main__':
    main()
