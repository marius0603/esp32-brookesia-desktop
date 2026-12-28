"""Time repeatable out-and-back sweeps without changing the saved home layout."""
import argparse
import json
import math
import statistics
import time

from maintenance_client import SharedPowerDiagnosticClient


def measure(client, runs):
    def modes(method, **params):
        return client.call_timeout('DeviceModes', method, params, 15000)['result']

    state = modes('GetState')
    active = client.call('SystemCore', 'GetActiveApp', {})['result'] or {}
    if state['screen_locked'] or active.get('manifest', {}).get('id') not in (
            None, 'brookesia.system.super.shell'):
        raise RuntimeError('Unlock the device and return to the desktop first')
    modes('Wake')
    time.sleep(1)
    profile = modes('GetLauncherProfile')
    if profile['running'] or not profile['cache_bytes']:
        raise RuntimeError('Wait for a cached idle desktop before measuring')
    start = profile['scroll_x']
    start_strips = profile.get('direct_strips')
    if start not in (0, profile['grid_width']):
        raise RuntimeError('Start from the first or second page')
    frames = []
    for _ in range(runs):
        time.sleep(.65)
        draws = profile.get('tile_draws')
        modes('ProfileLauncher', Cached=True)
        deadline = time.monotonic() + 18
        while True:
            time.sleep(.28)
            profile = modes('GetLauncherProfile')
            if not profile['running']:
                break
            if time.monotonic() > deadline:
                raise TimeoutError('Desktop sweep timed out')
        if (profile['interrupted'] or not profile['cached'] or profile['scroll_x'] != start
                or len(profile['frames']) != 24):
            raise RuntimeError('Incomplete sweep or wrong return position')
        if draws is not None and profile['tile_draws'] == draws:
            raise RuntimeError('No cached tiles drawn')
        frames.extend(profile['frames'])

    def stats(name):
        us = sorted(f[name] for f in frames)
        return {'median_ms': statistics.median(us) / 1000, 'p95_ms': us[math.ceil(.95 * len(us)) - 1] / 1000}

    return {'firmware': state['firmware_version'], 'theme': state['desktop_theme_applied'],
            'steps': len(frames), 'scroll_x': start, 'cache_bytes': profile['cache_bytes'],
            'direct_strips': None if start_strips is None else profile['direct_strips'] - start_strips,
            'refresh': stats('refresh_us'), 'interval': stats('interval_us')}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', required=True)
    parser.add_argument('--runs', type=int, choices=range(1, 11), default=3)
    args = parser.parse_args()
    with SharedPowerDiagnosticClient(args.port, timeout=15) as client:
        client.hello()
        print(json.dumps(measure(client, args.runs), indent=2))


if __name__ == '__main__':
    main()
