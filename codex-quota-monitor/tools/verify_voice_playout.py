"""Run a silent XiaoZhi playout check with two deliberate delivery gaps."""
import argparse
import json
import time

from maintenance_client import SharedPowerDiagnosticClient


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', required=True)
    args = parser.parse_args()
    with SharedPowerDiagnosticClient(args.port, timeout=25) as client:
        client.hello()

        def call(name):
            return client.call_timeout('VoiceAssistant', name, {}, 20000).get('result', {})

        if call('GetState')['active']:
            raise SystemExit('Leave the assistant before running this check')
        call('TestPlayout')
        deadline = time.monotonic() + 22
        while time.monotonic() < deadline:
            time.sleep(.5)
            state = call('GetState')
            if not state['active']:
                break
        else:
            raise SystemExit('Playout check timed out')

    # Do not log message fields or the contents of any previous conversation.
    keys = ('state', 'received_packets', 'turn_played_packets', 'played_bytes',
            'prefill_ms', 'first_play_ms', 'peak_buffered_packets', 'max_packet_gap_ms',
            'max_playback_gap_ms', 'playback_refills', 'max_decode_us', 'max_write_us',
            'peak_pcm_packets', 'max_feed_gap_us', 'writer_stack_free_bytes',
            'captured_frames', 'sent_packets', 'stack_limit_hit')
    print(json.dumps({key: state[key] for key in keys}))
    if (state['state'] != 'Tested' or state['captured_frames'] or state['sent_packets']
            or state['stack_limit_hit'] or state['received_packets'] != 84
            or state['turn_played_packets'] != 84 or state['played_bytes'] != 84 * 1920):
        raise SystemExit('Incomplete silent playback or unexpected microphone activity')
    if (state['max_packet_gap_ms'] < 280 or state['playback_refills']
            or state['peak_pcm_packets'] < 6 or state['writer_stack_free_bytes'] < 1024
            or not 0 < state['max_playback_gap_ms'] < 100):
        raise SystemExit('Unexpected delivery or speaker timing')


if __name__ == '__main__':
    main()
