"""Repeat a muted audiobook / Controls / weather / clock round trip on the board."""
import argparse
import json
from pathlib import Path
import time

from maintenance_client import SharedPowerDiagnosticClient
from verify_square_home import wait

BOOK = 'local.audiobook'
CLOCK = 'local.flipclock'
HOME = (None, 'brookesia.system.super.shell')
OTHER = ('brookesia.general.settings', 'local.weather', CLOCK)
BACKGROUND = '/littlefs/audiobook-background.json'
FACE = '/littlefs/clock-face.json'
FILES = (BACKGROUND, FACE, '/littlefs/audiobook-bookmark.json',
         '/littlefs/audiobook-play-mode.json', '/sdcard/apps/local.audiobook/data/player.json',
         '/sdcard/apps/local.audiobook/data/play-mode.json')


def verify(client, rounds):
    def call(service, fn, **params):
        return client.call_timeout(service, fn, params, 30000).get('result', {})

    def running():
        return call('SystemCore', 'GetActiveApp').get('manifest', {}).get('id')

    def book():
        return call('Audiobook', 'GetState')

    def failures():
        return call('DeviceModes', 'GetResourceUsage')['allocation_failures']

    def read(path):
        if call('Storage', 'FSStat', Path=path)['exists']:
            return call('Storage', 'FSReadText', Path=path)
        return None

    def write(path, data):
        if read(path) == data:
            return
        if data is None:
            call('Storage', 'FSRemove', Path=path)
        else:
            call('Storage', 'FSWriteText', Path=path, Data=data)

    def start(app):
        call('DeviceModes', 'Wake')
        call('SystemCore', 'StartApp', AppId=apps[app])
        wait(running, lambda n: n == app)
        time.sleep(1.6)

    def close(app):
        if running() == app:
            call('SystemCore', 'RequestCloseApp', AppId=apps[app])
            wait(running, lambda n: n in HOME)
            time.sleep(.65)

    apps = {a['manifest']['id']: a['app_id'] for a in call('SystemCore', 'ListApps')}
    original = book()
    assert running() in HOME and not call('DeviceModes', 'GetState')['screen_locked']
    assert not original['active'] and not original['sleep_active']
    assert not any(call(s, 'GetState')['active'] for s in ('Radio', 'VoiceAssistant', 'LocalVoice'))
    track = next(t for t in call('Audiobook', 'List')['tracks']
                 if t['path'].endswith('/08-xiaoma-guohe.mp3'))
    volume = call('AudioPlayback', 'GetVolume')
    files = {path: read(path) for path in FILES}
    recovery = Path(__file__).resolve().parents[1] / 'runtime' / f'switch-{time.time_ns()}.json'
    recovery.parent.mkdir(exist_ok=True)
    recovery.write_text(json.dumps(dict(files=files, volume=volume, speed=original['speed'],
                                       mode=original['play_mode'])), encoding='utf8')
    base = failures()
    try:
        call('AudioPlayback', 'SetVolume', Volume=0)
        write(BACKGROUND, '{"enabled":true}')
        write(FACE, '{"face":2}')
        start(BOOK)
        assert call('AudioPlayback', 'GetVolume') == 0
        if original['speed'] != 1:
            call('Audiobook', 'SetSpeed', Speed=1)
        call('Audiobook', 'Play', Path=track['path'], Position=0)
        wait(book, lambda s: s['state'] == 'Playing' and s['bytes_written'] > 32000)
        for cycle in range(rounds):
            for name in OTHER:
                previous = book()
                start(name)
                if name == CLOCK:
                    clock = json.loads(read('/littlefs/clock-state.json'))
                    assert clock['face'] == 2 and not clock['cat_error'] and clock['cat_updates'] > 0
                state = book()
                assert state['state'] == 'Playing' and state['bytes_written'] > previous['bytes_written']
                assert not state['pcm_starvations'] and failures() == base
                close(name)
                start(BOOK)
                state = book()
                assert state['path'] == track['path'] and state['state'] == 'Playing'
                assert state['position'] > previous['position'] and not state['pcm_starvations']
                assert failures() == base
                print('round', cycle + 1, name, 'position', state['position'], flush=True)
    finally:
        try:
            active = running()
            if active in OTHER or active == BOOK:
                close(active)
        finally:
            call('Audiobook', 'Stop')
            if book()['speed'] != original['speed']:
                call('Audiobook', 'SetSpeed', Speed=original['speed'])
            if book()['play_mode'] != original['play_mode']:
                call('Audiobook', 'SetPlayMode', Mode=original['play_mode'])
            call('AudioPlayback', 'SetVolume', Volume=volume)
            for path, data in files.items():
                write(path, data)
            assert all(read(path) == data for path, data in files.items())
            assert call('AudioPlayback', 'GetVolume') == volume and not book()['active']
            print('Playback stopped, settings restored', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', required=True)
    parser.add_argument('--rounds', type=int, choices=[1, 2], default=2)
    args = parser.parse_args()
    if not __debug__:
        raise RuntimeError('Assertions required for device checks')
    with SharedPowerDiagnosticClient(args.port, timeout=30) as connection:
        connection.hello()
        verify(connection, args.rounds)
