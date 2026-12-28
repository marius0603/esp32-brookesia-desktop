"""Verify the installed home layouts and their foreground app surfaces over USB."""
import argparse
import json
import statistics
import time
from pathlib import Path

from maintenance_client import SharedPowerDiagnosticClient

ROOT = Path(__file__).resolve().parents[2]
THEMES = (
    ('jade', 0x101714, 0x1C2922, 3, 3, 140, 82),
    ('coast', 0x071626, 0x142E48, 4, 2, 104, 106),
    ('amber', 0x1A1411, 0x30241D, 3, 2, 140, 74),
)


def wait(read, accept, seconds=25):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        try:
            data = read()
        except RuntimeError as error:
            if str(error) != 'call_failed: GUI busy':
                raise
        else:
            if accept(data):
                return data
        time.sleep(.35)
    raise TimeoutError(f'{read.__name__} did not reach expected state')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', default='COM5')
    parser.add_argument('--finish', type=int, choices=range(3))
    parser.add_argument('--expect-saved', type=int, choices=range(3))
    parser.add_argument('--audio', action='store_true',
                        help='Also open the four audio apps without starting playback or recording')
    parser.add_argument('--require-cache', action='store_true',
                        help='Also verify every idle launcher snapshot on the standard app set')
    args = parser.parse_args()
    report = []
    with SharedPowerDiagnosticClient(args.port, timeout=30) as client:
        client.hello()

        def call(service, method, **params):
            return client.call_timeout(service, method, params, 25000).get('result', {})

        def modes(method, **params):
            return call('DeviceModes', method, **params)

        def state():
            return modes('GetState')

        def allocations():
            return modes('GetResourceUsage')['allocation_failures']

        def layers():
            return modes('GetWeatherLayers')['layers']

        def active():
            return call('SystemCore', 'GetActiveApp').get('app_id')

        def desktop():
            wait(active, lambda app: app in (None, shell))
            wait(layers, lambda items: any(item['kind'] == 'home_label' and item['text'] == '控制'
                                          for item in items))

        def select(index):
            modes('SetDesktopTheme', Index=index)
            wait(state, lambda s: s['desktop_theme_applied'] == s['desktop_theme_saved_index'] == index
                 and not s['pending_save'])
            desktop()

        def cache_size():
            # Idle cache generation is asynchronous. Media playback and low
            # memory can legitimately select LVGL's normal redraw path.
            for _ in range(6):
                time.sleep(.28)
                if modes('ProfileRefresh', Force=False)['launcher_cache_ready']:
                    return modes('GetLauncherProfile')['cache_bytes']
            return 0

        def app_test(package, base, tile):
            ident = ids[package]
            call('SystemCore', 'StartApp', AppId=ident)
            try:
                wait(active, lambda i: i == ident)
                seen = wait(layers, lambda items: any(item.get('rgb') == base and item['width'] >= 450
                            and item['height'] >= 440 for item in items), 32)
                if package == 'brookesia.general.settings':
                    def panel(items):
                        return next((v for v in items if v.get('rgb') == tile and v['width'] == 434
                                     and v['height'] == 143), None)
                    card = panel(seen) or panel(wait(layers, panel))
                    assert card['y'] == (230 if base == 0x071626 else 80), card['y']
                    print('  Control panel y', card['y'], flush=True)
                if package == 'local.weather':
                    assert any(v['width'] == 428 and v['height'] in (163, 167) for v in seen)
                print(f'  {package}  #{base:06X}', flush=True)
            finally:
                if active() == ident:
                    call('SystemCore', 'RequestCloseApp', AppId=ident)
                desktop()
            return cache_size()

        initial = wait(state, lambda s: s['desktop_theme_applied'] >= 0, 90)
        assert initial['desktop_theme_count'] == 3 and not initial['screen_locked']
        display = json.loads(call('Storage','FSReadText',
                                  Path='/littlefs/apps/brookesia.general.settings/res/screens/display.json'))
        page = next(n for n in display['children'] if n['id'] == 'page')
        card = next(n for n in page['children'] if n['id'] == 'desktop_theme_card')
        assert card['slots']['content'][1]['dropdownProps']['options'] == ['墨绿时钟','海上晨光','琥珀双卡']
        original = initial['desktop_theme_saved_index']
        if args.expect_saved is not None:
            assert args.expect_saved == original == initial['desktop_theme_applied']
        items = call('SystemCore', 'ListApps')
        ids = {app['manifest']['id']: app['app_id'] for app in items}
        shell = ids['brookesia.system.super.shell']
        assert active() in (None, shell), 'Run from the desktop'
        visible = {app['manifest']['id'] for app in items if app['manifest']['visible']}
        visible.discard('brookesia.general.settings')
        assert {'local.aquarium','local.audiobook','local.weather'} <= visible
        print(f"Booted {initial['firmware_version']} with saved theme {original}, {len(items)} apps", flush=True)
        modes('Wake')
        desktop()
        try:
            for index, (name, base, tile, cols, rows, w, h) in enumerate(THEMES):
                counts = {'before_select': allocations()}
                select(index)
                expected = len(visible) - (3 if index == 2 else 0)
                p = modes('GetLauncherProfile')
                width = (w+8)*cols-8
                size = cols*rows
                assert (p['grid_width'], p['grid_height']) == (width, (h+8)*rows-8)
                assert p['cells'] == [[k//size*width+k%cols*(w+8), k%size//cols*(h+8), w, h]
                                       for k in range(expected)], p['cells']
                assert p['scroll_x'] == 0
                nodes = wait(layers, lambda view: any(n.get('rgb') == base and n.get('height') == 40 for n in view))
                labels = [n for n in nodes if n['kind'] == 'home_label']
                assert all(n['text'] and n['font_height'] <= n['height'] for n in labels), labels
                assert all(sum(n['text'] == text for n in labels) == 1 for text in ('口袋鱼缸','听书','控制'))
                assert {'cpu','ram','volume','battery'} <= {n.get('field') for n in nodes}
                art = [n for n in nodes if n['kind'] == 'home_art' and n['height'] in (174,106)]
                assert len(art) == index and all(n['ready'] for n in art), art
                size_bytes = cache_size()
                counts['before_scroll'] = allocations()
                cached = size_bytes > 0
                if cached:
                    assert size_bytes == w*h*2*expected, size_bytes
                modes('ProfileLauncher', Cached=cached)
                sweep = wait(lambda: modes('GetLauncherProfile'), lambda r: not r['running'])
                assert sweep['cached'] == cached and not sweep['interrupted'] and len(sweep['frames']) == 24
                assert sweep['scroll_x'] == 0
                strips = sweep['direct_strips'] - p['direct_strips'] if 'direct_strips' in p else None
                refresh_us = statistics.median(frame['refresh_us'] for frame in sweep['frames'])
                counts['after_scroll'] = allocations()
                print(f'{name}: {cols}x{rows}, {expected} tiles, {len(art)} illustrations, '
                      f'24 scroll steps, cached={cached}, direct_strips={strips}', flush=True)
                returned = {}
                packages = ['brookesia.general.settings', 'brookesia.general.files',
                            'brookesia.general.app_store', 'local.weather']
                if args.audio:
                    packages += ['local.audiobook', 'local.nurserysongs', 'local.radio', 'local.voiceassistant']
                for package in packages:
                    returned[package] = app_test(package, base, tile)
                    counts[package] = allocations()
                print('  Allocation failures (cumulative):', counts, flush=True)
                print('  Cache after return:', returned, flush=True)
                expected_bytes = w*h*2*expected
                assert all(n in (0,expected_bytes) for n in returned.values())
                end = state()
                assert end['uptime_ms'] > initial['uptime_ms'] and end['reset_reason'] == initial['reset_reason']
                report.append(dict(theme=name, cells=expected, art=len(art), frames=len(sweep['frames']),
                                   median_refresh_us=refresh_us, cache_bytes=size_bytes, returned=returned,
                                   direct_strips=strips, allocation_failures=counts, uptime_ms=end['uptime_ms']))
        finally:
            if active() in (None, shell):
                select(args.finish if args.finish is not None else original)
        out = ROOT/'codex-quota-monitor/runtime/square-home-verification.json'
        out.write_text(json.dumps(report, indent=2), encoding='utf-8')
        print('Three home layouts and', sum(len(t['returned']) for t in report), 'app round trips passed.')
        if args.require_cache:
            assert all(t['cache_bytes'] and all(t['returned'].values()) for t in report), 'Cache unavailable'
            print('All scroll runs and app returns had a valid launcher cache.')


if __name__ == '__main__':
    main()
