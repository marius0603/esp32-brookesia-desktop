"""Check resource contracts shared by the shell, picker, and Controls."""
import json
import struct
import unittest
from pathlib import Path

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
RES = ROOT/'packages/resources'
HOME = RES/'square-home'


def load(name):
    return json.loads((HOME/name).read_bytes())


def child(parent, name):
    return next(node for node in parent['children'] if node['id'] == name)


def walk(node):
    yield node
    for sub in node.get('children', []):
        yield from walk(sub)


class HomeLayouts(unittest.TestCase):
    def test_picker(self):
        display = load('control/screens/display.json')
        card = child(child(display, 'page'), 'desktop_theme_card')
        choice = card['slots']['content'][1]
        options = choice['dropdownProps']['options']
        self.assertEqual(options, ['墨绿时钟','海上晨光','琥珀双卡'])
        self.assertEqual(choice['events'][0]['action'], 'settings.display.desktop_theme')
        font = TTFont(ROOT/'platform/super_s3_216/littlefs/system/fonts/desktop-theme-extra.ttf')
        self.assertTrue(all(ord(c) in font.getBestCmap() for c in ''.join(options)))

    def test_headers(self):
        content = child(load('shell/screens/app_launcher.json'), 'content')
        header = child(content, 'square_header')
        self.assertEqual(header['placement']['width'], 480)
        palettes = load('control/constants/controls-palettes.json')['data']['controls']['palettes']
        self.assertEqual(list(palettes), ['jade','coast','amber'])
        for i, (name, palette) in enumerate(palettes.items()):
            section = child(header, name)
            self.assertEqual(section['commonProps']['hidden'], i != 0)
            self.assertTrue(child(section,'weather')['commonProps']['clickable'])
            self.assertEqual(palette['bg.base'], ('#101714','#071626','#1A1411')[i])
            self.assertEqual(set(palette), set(palettes['jade']))
            self.assertLessEqual(section['placement']['height'], (136,174,193)[i])
            for node in walk(section):
                for sub in node.get('children', []):
                    box = sub['placement']
                    self.assertLessEqual(box['x'] + box['width'], node['placement']['width'])
                    self.assertLessEqual(box['y'] + box['height'], node['placement']['height'])
        actions = {n['id']:n['events'][0]['effects'][0]['action'] for n in walk(content)
                   if n['type']=='button'}
        for key in ('aquarium','audiobook','controls','weather'):
            self.assertEqual(actions[key], 'super.square.' + key)
        self.assertEqual(actions['amber_controls'], 'super.square.controls')

    def test_artwork(self):
        images = load('shell/images/square-images.json')['images']
        self.assertEqual(len(images), len({im['id'] for im in images}))
        for im in images:
            src = HOME/'shell/images'/im['src']
            if not src.exists():
                src = RES/'square-control-themes/shell/images'/im['src']
            if src.suffix == '.bin':
                data = src.read_bytes()
                magic, color, flags, w, h, stride, reserved = struct.unpack('<BB5H', data[:12])
                alpha = src.stem != 'home-coast'
                self.assertEqual((magic, color, flags, reserved), (0x19, 0x14 if alpha else 0x12, 0, 0))
                self.assertEqual((w, h, stride), (im['width'], im['height'], 2 * im['width']))
                self.assertEqual(len(data), 12 + w*h*(3 if alpha else 2))
                self.assertEqual(struct.unpack('>II', src.with_suffix('.png').read_bytes()[16:24]), (w, h))
            else:
                self.assertEqual(struct.unpack('>II',src.read_bytes()[16:24]), (im['width'], im['height']))

    def test_dynamic_fields(self):
        template = load('shell/templates/launcher_app_button.json')['node']
        bindings = {key for node in walk(template) for key in node.get('bindings',{}).values()}
        self.assertTrue({'x','y','pinned','tile_w','tile_h','icon_fill','icon_ink',
                         'icon_x','icon_y','icon_w','icon_h','label_y','label_w'} <= bindings)
        home = child(load('control/screens/settings_home.json'), 'page')
        for section in ('main_list','quick_controls'):
            self.assertEqual(child(home,section)['bindings']['placement.y'], 'home_y')
        for control in child(home,'main_list')['children']:
            self.assertEqual(control['bindings']['style.radius'],'home_radius')

    def test_suite_release(self):
        import hashlib
        import zipfile
        versions = json.loads((ROOT/'versions.json').read_bytes())
        sums = json.loads((ROOT/'packages/SHA256.json').read_bytes())
        firmware = 'packages/firmware/brookesia-' + versions['firmware'] + '-app-only.zip'
        self.assertEqual(hashlib.sha256((ROOT/firmware).read_bytes()).hexdigest(), sums[firmware])
        with zipfile.ZipFile(ROOT/firmware) as image, zipfile.ZipFile(RES/'square-suite-v1.zip') as overlay:
            doc = json.loads(image.read('manifest.json'))
            self.assertTrue(doc['features']['reclaim_decoded_images_before_app_start'])
            self.assertTrue(doc['features']['launcher_distance_snap'])
            self.assertTrue(doc['features']['launcher_tap_guard'])
            self.assertTrue(doc['features']['launcher_clipped_tile_draw'])
            self.assertEqual(doc['features']['launcher_sample_ms'], 16)
            self.assertEqual(doc['features']['launcher_release_debounce_ms'], 14)
            self.assertTrue(doc['features']['launcher_recoil_guard'])
            self.assertTrue(doc['features']['launcher_rgb565_strips'])
            self.assertTrue(doc['features']['controls_stop_tap_guard'])
            self.assertEqual(doc['features']['controls_throw_limit'], 26)
            self.assertTrue(doc['features']['controls_lazy_pages'])
            # Apps can be upgraded independently after the firmware release.
            baseline = doc['features']['square_apps']
            self.assertEqual(set(baseline), set(versions['apps']))
            for name, old in baseline.items():
                current = versions['apps'][name]
                self.assertGreaterEqual(tuple(map(int, current.split('.'))),
                                        tuple(map(int, old.split('.'))))
                package = f'packages/apps/{name}.debug.{old}.bpk'
                self.assertEqual(hashlib.sha256((ROOT/package).read_bytes()).hexdigest(), sums[package])
            suite = json.loads(overlay.read('manifest.json'))
            self.assertIn(versions['firmware'], suite['firmware'])
            for name in suite['files']:
                self.assertEqual(image.read(name), overlay.read(name))
        for src in (ROOT/'brookesia-apps').glob('*/src'):
            package = json.loads((src/'manifest.json').read_bytes())['package']
            name, version = package['id'], package['version']
            self.assertEqual(version, versions['apps'][name])
            path = f'packages/apps/{name}.debug.{version}.bpk'
            self.assertEqual(hashlib.sha256((ROOT/path).read_bytes()).hexdigest(), sums[path])
            with zipfile.ZipFile(ROOT/path) as archive:
                self.assertIsNone(archive.testzip())
                names = {p.relative_to(src).as_posix() for p in src.rglob('*') if p.is_file() and p.suffix != '.svg'}
                self.assertEqual(names, set(archive.namelist()))
                for entry in names:
                    original = (src/entry).read_bytes()
                    if entry.endswith('.json'):
                        self.assertEqual(json.loads(archive.read(entry)), json.loads(original))
                    elif entry == 'res/fonts/OFL.txt':
                        # The released font license uses CRLF. Git checkouts
                        # may use either line ending for this text file.
                        self.assertEqual(archive.read(entry).replace(b'\r\n', b'\n'),
                                         original.replace(b'\r\n', b'\n'))
                    else:
                        if entry.endswith('.js'):
                            original = original.replace(b'\r\n', b'\n')
                        self.assertEqual(archive.read(entry), original)

    def test_release(self):
        import hashlib
        import zipfile
        package = 'packages/firmware/brookesia-0.8.3-s3.100-app-only.zip'
        expected = json.loads((ROOT/'packages/SHA256.json').read_bytes())[package]
        self.assertEqual(hashlib.sha256((ROOT/package).read_bytes()).hexdigest(), expected)
        overlay = 'packages/resources/square-suite-v1.zip'
        sums = json.loads((ROOT/'packages/SHA256.json').read_bytes())
        self.assertEqual(hashlib.sha256((ROOT/overlay).read_bytes()).hexdigest(), sums[overlay])
        current = 'packages/firmware/brookesia-' + json.loads((ROOT/'versions.json').read_bytes())['firmware'] + '-app-only.zip'
        with zipfile.ZipFile(ROOT/package) as archive, zipfile.ZipFile(ROOT/overlay) as update, zipfile.ZipFile(ROOT/current) as latest:
            resources = json.loads(update.read('manifest.json'))['files']
            self.assertEqual(len(resources), 7)
            for name, info in resources.items():
                self.assertEqual(update.read(name), (RES/name).read_bytes())
                self.assertEqual(hashlib.sha256(update.read(name)).hexdigest(), info['sha256'])
                self.assertTrue(info['target'].startswith('/littlefs/apps/brookesia.general.'))
            doc = json.loads(archive.read('manifest.json'))
            self.assertEqual(doc['features']['launcher_page_sizes'], [9, 8, 6])
            self.assertNotIn('six_desktop_palettes', doc['features'])
            for name, info in doc['files'].items():
                self.assertEqual(hashlib.sha256(archive.read(name)).hexdigest(), info['sha256'])
            for file in HOME.rglob('*'):
                if file.is_file():
                    name = file.relative_to(RES).as_posix()
                    self.assertEqual(latest.read(name), file.read_bytes())
                    if name in resources:
                        self.assertEqual(update.read(name), file.read_bytes())
                    elif file.name != 'square-images.json' and file.suffix != '.bin':
                        self.assertEqual(archive.read(name), file.read_bytes())
            for screen in ['display','settings_home','app_launcher']:
                self.assertEqual(sum(name.endswith('/'+screen+'.json') for name in archive.namelist()), 1)


if __name__ == '__main__':
    unittest.main()
