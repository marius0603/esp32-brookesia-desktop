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

    def test_release(self):
        import hashlib
        import zipfile
        package = 'packages/firmware/brookesia-0.8.3-s3.100-app-only.zip'
        expected = json.loads((ROOT/'packages/SHA256.json').read_bytes())[package]
        self.assertEqual(hashlib.sha256((ROOT/package).read_bytes()).hexdigest(), expected)
        with zipfile.ZipFile(ROOT/package) as archive:
            doc = json.loads(archive.read('manifest.json'))
            self.assertEqual(doc['features']['launcher_page_sizes'], [9, 8, 6])
            self.assertNotIn('six_desktop_palettes', doc['features'])
            for name, info in doc['files'].items():
                self.assertEqual(hashlib.sha256(archive.read(name)).hexdigest(), info['sha256'])
            for file in HOME.rglob('*'):
                if file.is_file():
                    self.assertEqual(archive.read(file.relative_to(RES).as_posix()), file.read_bytes())
            for screen in ['display','settings_home','app_launcher']:
                self.assertEqual(sum(name.endswith('/'+screen+'.json') for name in archive.namelist()), 1)


if __name__ == '__main__':
    unittest.main()
