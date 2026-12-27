"""Check shared touch targets and the independent square UI overlay."""
import hashlib
import json
from pathlib import Path
import sys
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import build_device_ui as ui


def roots():
    for src in sorted((ROOT / 'brookesia-apps').glob('*/src')):
        yield src.parent.name, json.loads((src / 'res/screens/main.json').read_bytes())


def walk(node, x=0, y=0):
    p = node.get('placement', {})
    x += p.get('x', 0)
    y += p.get('y', 0)
    yield node, x, y
    for c in node.get('children', []):
        yield from walk(c, x, y)


class DeviceUI(unittest.TestCase):
    def test_local_touch_geometry(self):
        apps = dict(roots())
        self.assertEqual(len(apps), 14)  # includes the hidden quick controls
        for app, root in apps.items():
            for n, x, y in walk(root):
                if n['type'] not in ('button', 'dropdown'):
                    continue
                with self.subTest(app=app, view=n['id']):
                    p = n['placement']
                    self.assertGreaterEqual(min(p['width'], p['height']), ui.TARGET)
                    self.assertGreaterEqual(min(x, y), 0)
                    self.assertLessEqual(x + p['width'], 480)
                    self.assertLessEqual(y + p['height'], 460)
                    self.assertTrue(n['events'])

    def test_media_controls(self):
        apps = dict(roots())
        for app in ('audiobook', 'nursery-songs', 'radio'):
            root = apps[app]
            for n, x, y in walk(root):
                if n['type'] == 'image':
                    self.assertFalse(n['commonProps']['clickable'])
            buttons = {n['id']: (x, y, n['placement']['width'], n['placement']['height'])
                       for n, x, y in walk(root) if n['type'] == 'button' and y < 400}
            self.assertEqual(buttons['toggle'], (190, 284, 100, 100))
            self.assertEqual(buttons['previous'], (103, 296, 76, 76))
            self.assertEqual(buttons['next'], (301, 296, 76, 76))
            self.assertEqual(buttons['lock'], (400, ui.TOP, ui.TARGET, ui.TARGET))
            bar = [n for n, x, y in walk(root) if n['type'] == 'button' and y == 400
                   and n['placement']['width'] == 138]
            self.assertEqual(len(bar), 3)
        for row in range(4):
            cover = ui.child(apps['audiobook'], f'library/row{row}/cover')
            self.assertEqual(cover['imageProps']['innerAlign'], 'contain')
        for app in ('audiobook', 'nursery-songs', 'radio', 'voice-assistant'):
            root = apps[app]
            images = ROOT / 'brookesia-apps' / app / 'src/res/images'
            entries = json.loads((images / 'index.json').read_bytes())['images']
            names = {item['id'] for item in entries}
            self.assertEqual(len(names), len(entries))
            for n, x, y in walk(root):
                if n['type'] == 'image':
                    name = n['imageProps']['src'].removeprefix('${image.').removesuffix('}')
                    self.assertIn(name, names, app)
                    self.assertTrue(0 <= x < 480 and 0 <= y < 480)
            for entry in entries:
                if entry['id'].startswith('ui_'):
                    self.assertFalse(entry['preload'])
                    png = (images / entry['src']).read_bytes()
                    self.assertEqual(int.from_bytes(png[16:20], 'big'), entry['width'])
                    self.assertEqual(int.from_bytes(png[20:24], 'big'), entry['height'])

    def test_control_layouts(self):
        # These offsets are set by refresh_controls_palette at runtime.
        page = ui.child(ui.control_home(), 'page')
        sliders = ui.child(page, 'quick_controls')
        menu = ui.child(page, 'main_list')
        self.assertEqual(len(menu['children']), 6)
        for theme, quick_y, menu_y in [('jade', 80, 341), ('coast', 230, 94), ('amber', 80, 326)]:
            with self.subTest(theme=theme):
                bands = [(0, 74), (quick_y, sliders['placement']['height']),
                         (menu_y, menu['placement']['height'])]
                if theme == 'jade':
                    section = ui.child(page, 'section')['placement']
                    bands.append((section['y'], section['height']))
                bands.sort()
                for (y, height), (next_y, _) in zip(bands, bands[1:]):
                    self.assertLessEqual(y + height, next_y)
                self.assertLessEqual(sum(bands[-1]), 460)

        def inside(parent):
            p = parent['placement']
            for c in parent.get('children', []):
                pos = c['placement']
                for axis, length in [('x', 'width'), ('y', 'height')]:
                    self.assertGreaterEqual(pos[axis], 0, c['id'])
                    self.assertLessEqual(pos[axis] + pos[length], p[length], c['id'])
                inside(c)

        inside(page)
        inside(ui.child(dict(ui.settings())['screens/header.json'], 'lock_dialog/card'))
        for index, name in enumerate(('brightness', 'volume')):
            tile = ui.child(sliders, name)
            self.assertEqual(tile['placement']['x'], index * 217)
            track = ui.child(tile, 'slider')
            pos = track['placement']
            self.assertGreaterEqual(pos['height'], 32)
            extra = pos['height'] // 2 + track['partStyles']['knob']['style']['padding']
            self.assertGreaterEqual(pos['x'], extra)
            self.assertLessEqual(pos['x'] + pos['width'] + extra, tile['placement']['width'])
            self.assertEqual(track['rangeProps']['max'], 100)
            self.assertEqual(track['rangeProps']['min'], 3 if index == 0 else 0)
            self.assertEqual(track['events'], [{'type': 'released', 'action': 'settings.controls.' + name}])
            self.assertGreaterEqual(ui.child(tile, 'amount')['placement']['width'], 80)
        targets = []
        for container in (sliders, menu):
            for b in container['children']:
                if b['type'] != 'button':
                    continue
                pos = b['placement']
                x, y = pos['x'], pos['y'] + container['placement']['y']
                for x0, y0, x1, y1 in targets:
                    self.assertTrue(x + pos['width'] <= x0 or y + pos['height'] <= y0
                                    or x >= x1 or y >= y1, b['id'])
                targets.append((x, y, x + pos['width'], y + pos['height']))
        self.assertEqual(len(targets), 8)
        self.assertFalse(ui.child(sliders, 'quiet/toggle')['commonProps']['clickable'])
        self.assertEqual(ui.child(sliders, 'quiet/toggle')['bindings']['toggleProps.checked'], 'checked')
        self.assertEqual(ui.child(sliders, 'lock')['events'][0]['action'], 'settings.controls.lock')
        for n in ('bluetooth', 'wifi'):
            card = ui.child(dict(ui.settings())[f'screens/{n}.json'], 'page/phone_provisioning')
            needed = 2 * card['style']['padding'] + (len(card['children'])-1) * card['layout']['gap']
            needed += sum(ch['placement']['height'] for ch in card['children'])
            self.assertLessEqual(needed, card['placement']['height'])
            self.assertEqual(ui.child(card, 'status')['bindings']['labelProps.text'], 'text')

    def test_native_overlay(self):
        sums = json.loads((ROOT / 'packages/SHA256.json').read_bytes())
        src = ROOT / ui.PACKAGE
        self.assertEqual(hashlib.sha256(src.read_bytes()).hexdigest(), sums[ui.PACKAGE])
        with zipfile.ZipFile(src) as z:
            doc = json.loads(z.read('manifest.json'))
            self.assertIn(json.loads((ROOT / 'versions.json').read_bytes())['firmware'], doc['firmware'])
            files = list(ui.resources())
            self.assertEqual(len(files), 13)
            self.assertEqual(set(z.namelist()), {'manifest.json'} | {f[0] for f in files})
            self.assertEqual(len({target for _, target, _ in files}), len(files))
            for name, target, payload in files:
                self.assertEqual(doc['files'][name]['target'], target)
                self.assertEqual(doc['files'][name]['sha256'], hashlib.sha256(payload).hexdigest())
                self.assertEqual(z.read(name), payload)
                self.assertTrue(target.startswith('/littlefs/apps/brookesia.general.'))
                self.assertNotIn('..', target)
        for group, build in [('settings', ui.settings), ('files', ui.files), ('app_store', ui.store)]:
            for name, layout in build():
                base = 'square-controls-center' if group == 'settings' else (
                    'square-apps-ui/files' if group == 'files' else 'square-app-store')
                if group == 'settings' and name in ('screens/display.json', 'screens/settings_home.json'):
                    base = 'square-home/control'
                old = ui.load(base + '/' + name)
                for prop in ['events', 'bindings', 'action', 'options', 'id']:
                    self.assertEqual([o[prop] for o in ui.walk(old) if prop in o],
                                     [o[prop] for o in ui.walk(layout) if prop in o], (name, prop))
                for obj in ui.walk(layout):
                    if obj.get('type') in ('button', 'dropdown'):
                        height = obj.get('placement', {}).get('height')
                        if str(height).removesuffix('dp').isdigit():
                            self.assertGreaterEqual(int(str(height).removesuffix('dp')), ui.TARGET, name)


if __name__ == '__main__':
    unittest.main()
