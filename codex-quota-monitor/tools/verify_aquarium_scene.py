"""Measure real aquarium refreshes, optionally checking non-persistent interactions."""
import argparse
import json
from pathlib import Path
import statistics
import time

from maintenance_client import SharedPowerDiagnosticClient


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', default='COM5')
    parser.add_argument('--seconds', default=45, type=int)
    parser.add_argument('--exercise', action='store_true')
    args = parser.parse_args()
    if args.seconds < 10:
        parser.error('Measure at least ten seconds')
    with SharedPowerDiagnosticClient(args.port, timeout=15) as client:
        client.hello()

        def call(service, method, **params):
            return client.call_timeout(service, method, params, 20000)['result']

        def mode(method, **params):
            return call('DeviceModes', method, **params)

        def sample():
            profile = mode('AquariumProfile')
            assert profile['active']
            return profile, mode('ProfileRefresh', Force=False)

        boot = mode('GetState')
        active = call('SystemCore', 'GetActiveApp')['manifest']
        assert active['id'] == 'local.aquarium' and not boot['screen_asleep']
        first, panel = sample()
        initial = time.monotonic()
        frames = []
        while time.monotonic() - initial < args.seconds:
            time.sleep(.28)
            frames.append(sample())
        seconds = time.monotonic() - initial
        last, end = frames[-1]
        painted = last['frames'] - first['frames']
        assert painted > 0 and last['stock'] == first['stock']
        summary = dict(
            firmware=boot['firmware_version'], app=active['version'], stock=first['stock'],
            creatures=first['creatures'], seconds=round(seconds, 2), samples=len(frames),
            native_fps=round(painted/seconds, 2),
            panel_hz=round((end['refresh_count'] - panel['refresh_count'])/seconds, 2),
            mean_painted=round((last['pixels'] - first['pixels'])/painted),
            mean_sent=round((end['row_cache_output_pixels'] - panel['row_cache_output_pixels'])/painted),
            mean_paint_us=round(statistics.mean(p['last_paint_us'] for p, _ in frames)),
            mean_refresh_us=round(statistics.mean(r['last_refresh_us'] for _, r in frames)),
            tip_ranges=[[min(tips), max(tips)] for tips in zip(*(p['grass_tip_offsets'] for p, _ in frames))],
            sky=last.get('sky'), night=last.get('night'), swim_phases=last.get('swim_phases'),
        )
        for field in ('direct_rows', 'reef_frames', 'turns', 'evasions', 'grass_moves', 'bubble_moves'):
            if field in first:
                summary[field] = last[field] - first[field]
        print(json.dumps(summary, ensure_ascii=False), flush=True)
        if args.exercise:
            assert summary['direct_rows'] > 0 and summary['swim_phases'] == 6
            assert summary['grass_moves'] > 0 and summary['bubble_moves'] > 0
            try:
                # These RPCs update only the canvas, never the saved fish or city.
                for stock, sky, night in [(217, 1, False), (158, 2, False), (117, 3, True), (155, 4, False)]:
                    mode('AquariumStock', Stock=stock)
                    mode('AquariumLight', Night=night)
                    mode('AquariumSky', Sky=sky)
                    time.sleep(.8)
                    current, _ = sample()
                    assert (current['stock'], current['sky'], current['night']) == (stock, sky, night)
                    assert current['frames'] > last['frames']
                    last = current
                for _ in range(2):
                    assert mode('AquariumTap', X=435, Y=25) == ''
                assert mode('AquariumProfile')['scatter_count'] == last['scatter_count'] + 1
            finally:
                mode('AquariumStock', Stock=first['stock'])
                mode('AquariumLight', Night=first['night'])
                mode('AquariumSky', Sky=first['sky'])
            summary['exercised'] = True
        final = mode('GetState')
        assert final['uptime_ms'] > boot['uptime_ms'] and final['reset_reason'] == boot['reset_reason']
        assert sample()[0]['stock'] == first['stock']
        summary['allocation_failures'] = mode('GetResourceUsage')['allocation_failures']
        summary['no_reset'] = True
        output = Path(__file__).resolve().parents[1] / 'runtime/aquarium-scene-verification.json'
        output.parent.mkdir(exist_ok=True)
        output.write_text(json.dumps(summary, indent=2), encoding='utf-8')
        print('Verified, original stock restored. Allocation failures:', summary['allocation_failures'])


if __name__ == '__main__':
    main()
