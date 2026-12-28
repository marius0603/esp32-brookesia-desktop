"""Measure a Controls round trip without sending touches or changing settings."""
import argparse
import json
import statistics
import time

from maintenance_client import SharedPowerDiagnosticClient
from verify_square_home import wait


def measure(client, runs):
    def call(service, method, **args):
        return client.call_timeout(service, method, args, 25000)['result']

    def modes(method, **args):
        return call('DeviceModes', method, **args)

    def active():
        return (call('SystemCore', 'GetActiveApp') or {}).get('app_id')

    def visible(kind):
        def match(view):
            if kind == 'home':
                return any(n['kind'] == 'home_label' and n.get('text') == '控制' for n in view)
            return any(n['width'] == 434 and n['height'] == 143 for n in view)
        wait(lambda: modes('GetWeatherLayers')['layers'], match)

    def resources():
        info = modes('GetResourceUsage')
        return [info[k] for k in ('allocation_failures', 'psram_free_bytes', 'psram_largest_free_bytes')]

    apps = {a['manifest']['id']: a['app_id'] for a in call('SystemCore', 'ListApps')}
    desktop = (None, apps['brookesia.system.super.shell'])
    control = apps['brookesia.general.settings']
    state = modes('GetState')
    assert not state['screen_locked'] and active() in desktop
    for service in ('Audiobook', 'Radio', 'VoiceAssistant', 'LocalVoice'):
        assert not call(service, 'GetState')['active'], service
    modes('Wake')
    visible('home')
    print(state['firmware_version'], 'theme', state['desktop_theme_applied'], 'initial', resources(), flush=True)
    records = []
    for _ in range(runs):
        assert active() in desktop
        start = time.monotonic()
        try:
            call('SystemCore', 'StartApp', AppId=control)
            opened = time.monotonic()
            wait(active, lambda i: i == control)
            visible('controls')
            shown = time.monotonic()
            time.sleep(1.3)
            inside = resources()
        finally:
            if active() == control:
                close = time.monotonic()
                call('SystemCore', 'RequestCloseApp', AppId=control)
            else:
                raise RuntimeError('Controls is no longer active')
        wait(active, lambda i: i in desktop)
        visible('home')
        home = time.monotonic()
        wait(lambda: modes('GetLauncherProfile'), lambda p: p['cache_bytes'] > 0)
        cache = time.monotonic()
        time.sleep(1.3)
        after = resources()
        times = [round(t*1000) for t in (opened-start, shown-start, home-close, cache-close)]
        print(times, 'inside', inside, 'after', after, flush=True)
        records.append(times)
    end = modes('GetState')
    assert end['uptime_ms'] > state['uptime_ms'] and end['reset_reason'] == state['reset_reason']
    assert end['desktop_theme_applied'] == state['desktop_theme_applied']
    labels = ['start_rpc_ms', 'panel_ms', 'home_ms', 'cache_ms']
    return dict(zip(labels, map(statistics.median, zip(*records))))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', required=True)
    parser.add_argument('--runs', type=int, default=5, choices=range(1, 21))
    args = parser.parse_args()
    with SharedPowerDiagnosticClient(args.port, timeout=25) as client:
        client.hello()
        print(json.dumps(measure(client, args.runs)))
