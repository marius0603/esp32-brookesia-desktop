"""Silently exercise the stock story library on a USB board and restore the release."""
import argparse
import hashlib
import json
import tempfile
import time
from pathlib import Path

from deploy_clock_widgets import tree_hash
from deploy_square_suite import SHELL, loads, package
from maintenance_client import SharedPowerDiagnosticClient
from verify_square_home import wait

APP = 'local.audiobook'
PROBE = """
let qaIndex=0;
const qa={images:[],pages:0};
globalThis.brookesia_app.on_timer=function(){
 if(qaIndex<0)return true;
 try{
  if(qaIndex<tracks.length){
   const track=tracks[qaIndex++],name=title(track);
   text('chapter',name);setCover(track);
   if(!cache.cover||cache.cover!==storyCovers[name]||qa.images.includes(cache.cover))throw Error('cover '+qaIndex);
   qa.images.push(cache.cover);
   return true;
  }
  if(!qa.pages)qa.cover=call(gui,'GetViewFrame',{Path:'/main/player/cover'});
  if(qa.pages<Math.ceil(tracks.length/4)){
   shelf(true,qa.pages++);
   return true;
  }
  qa.row=call(gui,'GetViewFrame',{Path:'/main/library/row0'});
  shelf(false,0);
 }catch(e){qa.error=String(e);}
 call(storage,'FSWriteText',{Path:__REPORT__,Data:JSON.stringify(qa)});
 qaIndex=-1;
 return true;
};
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', required=True)
    args = parser.parse_args()
    if not __debug__:
        raise RuntimeError('Verification requires assertions')
    versions = loads('versions.json')
    version = versions['apps'][APP]
    count = versions['audiobook_library']['stories']
    release = package(APP, version)['app/main.js']
    root = '/sdcard/apps/' + APP
    target = root + '/app/main.js'
    stamp = 'story-qa-' + str(time.time_ns())
    backup = '/sdcard/resource-backups/' + stamp
    report_path = backup + '/result.json'
    ending = '\n})();\n'
    script = release.decode()
    assert script.endswith(ending)
    probe = script[:-len(ending)].replace('IntervalMs:1000', 'IntervalMs:320')
    probe += PROBE.replace('__REPORT__', json.dumps(report_path)) + ending
    with tempfile.TemporaryDirectory() as tmp, SharedPowerDiagnosticClient(args.port, timeout=30) as client:
        client.hello()

        def call(s, fn, **params):
            return client.call_timeout(s, fn, params, 25000).get('result', {})

        def copy(src, dest, overwrite=False):
            call('Storage', 'FSCopyTree', From=src, To=dest, Overwrite=overwrite)

        def check_copy(tag):
            folder = backup + '/' + tag
            copy(target, folder + '/main.js')
            assert call('SdResources', 'InspectTree', Path=folder)['sha256'] == tree_hash({'main.js': release})

        def active():
            return call('SystemCore', 'GetActiveApp')

        def desktop(app):
            return app.get('manifest', {}).get('id') in (None, SHELL)

        def start():
            call('SystemCore', 'StartApp', AppId=app_id)
            view = wait(active, lambda a: a.get('app_id') == app_id and a['state'] == 'Running')
            assert not view.get('last_error')

        apps = {a['manifest']['id']: a for a in call('SystemCore', 'ListApps')}
        app_id = apps[APP]['app_id']
        assert apps[APP]['manifest']['version'] == version
        initial = call('DeviceModes', 'GetState')
        assert desktop(active()) and not initial['screen_locked']
        assert not call('Audiobook', 'GetState')['active']
        assert len(call('Audiobook', 'List')['tracks']) == count
        call('DeviceModes', 'Wake')
        if apps[APP]['state'] in ('Paused', 'Running'):
            call('SystemCore', 'StopApp', AppId=app_id)
        check_copy('original')
        path = Path(tmp) / 'probe.js'
        path.write_bytes(probe.encode())
        remote = stamp + '.bin'
        result = client.transfer('put', path, 'sd-themes/' + remote, False)
        assert result['ok'] and result['sha256'] == hashlib.sha256(path.read_bytes()).hexdigest()
        source = '/sdcard/themes/' + remote
        print('Original verified at', backup, flush=True)
        try:
            copy(source, target, True)
            start()
            wait(lambda: call('Storage', 'FSStat', Path=report_path), lambda r: r['exists'], 55)
            r = json.loads(call('Storage', 'FSReadText', Path=report_path))
            assert not r.get('error'), r
            assert len(r['images']) == count and set(r['images']) == {f'story_{i+1:02}' for i in range(count)}, r
            assert r['pages'] == (count + 3) // 4
            assert (r['cover']['width'], r['cover']['height']) == (204, 136), r
            assert (r['row']['width'], r['row']['height']) == (432, 66), r
            print(count, 'unique covers,', r['pages'], 'library pages,', r['cover'], r['row'], flush=True)
        finally:
            try:
                if active().get('app_id') == app_id:
                    call('SystemCore', 'RequestCloseApp', AppId=app_id)
                    wait(active, desktop)
                call('SystemCore', 'StopApp', AppId=app_id)
            finally:
                copy(backup + '/original/main.js', target, True)
                check_copy('restored')
                print('Release script restored and verified.', flush=True)
                call('Storage', 'FSRemove', Path=source)
        start()
        time.sleep(2)
        assert active().get('app_id') == app_id and not call('Audiobook', 'GetState')['active']
        final = call('DeviceModes', 'GetState')
        assert final['uptime_ms'] > initial['uptime_ms'] and final['reset_reason'] == initial['reset_reason']
        print('Reopened stock player, no playback or reset.')


if __name__ == '__main__':
    main()
