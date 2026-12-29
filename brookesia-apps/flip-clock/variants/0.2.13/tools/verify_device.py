"""On-device clock checks. Temporarily change desktop theme/face and restore both."""
import argparse
import datetime
import json
from pathlib import Path
import sys
import time

root = Path(__file__).resolve().parents[5]
sys.path.insert(0, str(root / 'codex-quota-monitor'))
from quota_monitor.brookesia import StableUsbClient

args = argparse.ArgumentParser()
args.add_argument('--port', required=True)
port = args.parse_args().port
themes = ['jade', 'coast', 'amber']
with StableUsbClient(port, timeout=30) as c:
    c.hello()
    def call(service, method, **kw):
        return c.call(service, method, kw)['result']

    def modes(method='GetState', **kw):
        return call('DeviceModes', method, **kw)

    def app():
        return next(a for a in call('SystemCore', 'ListApps') if a['manifest']['id']=='local.flipclock')

    def read(name):
        return call('Storage','FSReadText',Path='/littlefs/clock-'+name+'.json')

    def stop():
        if app()['state']=='Running':
            call('SystemCore','StopApp',AppId=app_id)

    def switch(index):
        if modes()['desktop_theme_applied']!=index:
            modes('SetDesktopTheme',Index=index)
        for _ in range(50):
            s=modes()
            if s['desktop_theme_applied']==s['desktop_theme_index']==index and not s['pending_save']:
                return
            time.sleep(.25)
        raise RuntimeError('theme did not settle')

    def launch(pref):
        call('Storage','FSWriteText',Path='/littlefs/clock-face.json',Data=pref)
        modes('Wake')
        call('SystemCore','StartApp',AppId=app_id)

    assert app()['manifest']['version']=='0.2.13'
    app_id=app()['app_id']
    original=modes()['desktop_theme_applied']
    assert original in range(3)
    saved=read('face')
    start_failures=modes('GetResourceUsage')['allocation_failures']
    print('Initial allocation failures:', start_failures,flush=True)
    total=0
    try:
        for index in [(original+1)%3,(original+2)%3,original]:
            stop()
            switch(index)
            for face in [1,2,0]:
                stop()
                launch(json.dumps({'face':face}))
                time.sleep(3 if face==2 else 1)
                a=app()
                assert a['state']=='Running' and not a['last_error'],a['last_error']
                assert call('SystemCore','GetActiveApp')['app_id']==app_id
                record=json.loads(read('state'))
                usage=modes('GetResourceUsage')
                print(themes[index],face,record.get('backdrop'),record.get('digits'),
                      'free',usage['psram_free_bytes'],'largest',usage['psram_largest_free_bytes'],
                      'failures',usage['allocation_failures'],'cat',record.get('cat_updates'),
                      record.get('cat_error',''),flush=True)
                assert record['theme']==themes[index] and record['face']==face
                assert record['backdrop'].startswith(themes[index]+'_'+['big','dial','clock'][face]+'_')
                assert record['ui_version']=='0.2.13' and not record['paused']
                stamp=record['time'] if face==1 else record['digit_sample_ms']
                assert abs(modes()['clock_unix']-stamp/1000)<18
                local=datetime.datetime.fromtimestamp(stamp/1000,datetime.timezone(datetime.timedelta(hours=8)))
                assert record['digits']==local.strftime('%H%M%S' if face==2 else '%H%M')
                assert usage['allocation_failures']==start_failures
                if face==2:
                    assert not record['cat_error'] and record['cat_updates']>=8
                if face==1:
                    h,m,s=record['handSample']
                    assert 0<=h<360 and 0<=m<360 and 0<=s<360 and abs(h%360-(local.hour%12*30+local.minute/2+local.second/120))<.1
                assert modes('ProfileRefresh',Force=True)['forced_refresh_us']>0
                total+=1
    finally:
        if total!=9 or json.loads(saved)['face']!=0:
            stop()
            switch(original)
            launch(saved)
        elif saved!=read('face'):
            call('Storage','FSWriteText',Path='/littlefs/clock-face.json',Data=saved)
        assert modes()['desktop_theme_applied']==original and read('face')==saved
    print('Verified',total,'combinations, restored theme and last face')
