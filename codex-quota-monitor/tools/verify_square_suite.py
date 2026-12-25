"""Launch each visible square app once, starting and ending at the desktop."""
import argparse
import json
import time

from deploy_square_suite import SHELL, loads
from maintenance_client import SharedPowerDiagnosticClient
from verify_square_home import wait


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', required=True)
    args = parser.parse_args()
    if not __debug__:
        raise RuntimeError('Verification requires assertions')
    versions = loads('versions.json')['apps']
    names = {name for name in versions if name != 'local.quickcontrols'}
    names.update('brookesia.general.' + name for name in ('settings', 'files', 'app_store'))
    with SharedPowerDiagnosticClient(args.port, timeout=30) as client:
        client.hello()

        def call(service, fn, **params):
            return client.call_timeout(service, fn, params, 25000).get('result', {})

        def state():
            return call('DeviceModes', 'GetState')

        def active():
            return call('SystemCore', 'GetActiveApp')

        def idle(app):
            return app.get('manifest', {}).get('id') in (None, SHELL)

        def failures():
            return call('DeviceModes', 'GetResourceUsage')['allocation_failures']

        initial = wait(state, lambda s: s['desktop_theme_applied'] >= 0, 90)
        assert idle(active()) and not initial['screen_locked'], 'Run from the unlocked desktop'
        assert all(not call(s, 'GetState')['active'] for s in ('Audiobook', 'VoiceAssistant', 'Radio', 'LocalVoice'))
        def registry():
            return {a['manifest']['id']: a for a in call('SystemCore', 'ListApps')}

        apps = wait(registry, lambda items: names <= items.keys() and items[SHELL]['state'] == 'Running', 45)
        for name in names:
            assert apps[name]['manifest']['visible'], name
            if name in versions:
                assert apps[name]['manifest']['version'] == versions[name], name
        call('DeviceModes', 'Wake')
        before = failures()
        for name in sorted(names):
            app_id = apps[name]['app_id']

            def running(app):
                return app.get('app_id') == app_id and app.get('state') == 'Running'

            print('Opening', name, apps[name]['manifest']['version'], flush=True)
            call('SystemCore', 'StartApp', AppId=app_id)
            try:
                wait(active, running)
                time.sleep(2.5)
                current = active()
                assert running(current) and not current.get('last_error'), name
                usage = call('DeviceModes', 'GetResourceUsage')
                print('  free', usage['ram_free_bytes'], 'largest', usage['psram_largest_free_bytes'],
                      'failed allocations', usage['allocation_failures'] - before, flush=True)
                if name == 'local.gravitymaze':
                    def game():
                        return json.loads(call('Storage', 'FSReadText',
                                               Path='/sdcard/apps/local.gravitymaze/data/state.json'))
                    level = wait(game, lambda r: r['mode'] == 'ready' and r['version'] == versions[name])
                    assert not level['error'] and level['cache_bytes'] == 594752
                    print('  ready, level', level['level'], flush=True)
                if name == 'local.aquarium':
                    a = call('DeviceModes', 'AquariumProfile')
                    time.sleep(1)
                    b = call('DeviceModes', 'AquariumProfile')
                    assert a['stock'] == b['stock'] and b['frames'] > a['frames']
                    print('  stock', b['stock'], 'frame delta', b['frames'] - a['frames'], flush=True)
            finally:
                if active().get('app_id') == app_id:
                    call('SystemCore', 'RequestCloseApp', AppId=app_id)
                wait(active, idle)
                time.sleep(.65)
        final = state()
        assert final['uptime_ms'] > initial['uptime_ms'] and final['reset_reason'] == initial['reset_reason']
        assert final['desktop_theme_applied'] == initial['desktop_theme_applied']
        assert failures() == before
        print(len(names), 'round trips, no reset or new allocation failures, theme', final['desktop_theme_applied'])


if __name__ == '__main__':
    main()
