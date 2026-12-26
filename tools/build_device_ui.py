"""Generate the native 480px overlay from the immutable s3.103 layout sources."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RES = ROOT / 'packages/resources'
PACKAGE = 'packages/resources/square-suite-v2.zip'
EDGE = 24
TOP = 14
TARGET = 56
RADIUS = 19
HEADING = 28


def load(name):
    return json.loads((RES / name).read_bytes())


def child(node, path):
    for name in path.split('/'):
        node = next(c for c in node['children'] if c['id'] == name)
    return node


def walk(obj):
    if isinstance(obj, dict):
        yield obj
        for v in obj.values():
            yield from walk(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from walk(v)


def size(node, **kwargs):
    node['placement'].update(kwargs)


def settings():
    # The common settings header and constants also cover the system subpages
    # (Wi-Fi password, language, device info, time zone and diagnostics).
    base = 'square-controls-center/'
    data = load(base + 'constants/480x480.json')
    settings = data['data']['settings']
    settings['layout'].update(
        cardRadius='20dp', rowHeight='58dp', smallRowHeight='56dp',
        headerHeight='56dp', headerSideWidth='64dp', headerBackSize='56dp',
        wifiRefreshColumnWidth='56dp', wifiHeaderHeight='56dp')
    settings['font'].update(title='25sp', section='19sp', body='19sp', caption='16sp', small='15sp')
    yield 'constants/480x480.json', data

    header = load(base + 'screens/header.json')
    back = child(header, 'bar/back')
    size(back, x=EDGE, y=TOP, width=TARGET, height=TARGET)
    size(back['children'][0], x=16, y=16)
    back['style']['radius'] = 28
    title = child(header, 'bar/title')
    size(title, x=94, y=21, width=354, height=43)
    title['style']['fontSize'] = HEADING
    for name in ('cancel', 'confirm'):
        b = child(header, 'lock_dialog/card/' + name)
        size(b, height=TARGET)
        b['style']['radius'] = RADIUS
        size(b['children'][0], y=13, height=31)
        b['children'][0]['style']['fontSize'] = 20
    yield 'screens/header.json', header

    home = load('square-home/control/screens/settings_home.json')
    for b in child(home, 'page/main_list')['children']:
        size(b, height=TARGET)
        b['style']['radius'] = RADIUS
    for name in ('quiet', 'lock'):
        child(home, 'page/quick_controls/' + name)['style']['radius'] = RADIUS
    yield 'screens/settings_home.json', home

    for page, action in [('bluetooth', 'remote'), ('wifi', 'start')]:
        screen = load(base + 'screens/' + page + '.json')
        card = child(screen, 'page/phone_provisioning')
        size(card, height=238)
        size(child(card, action), height=TARGET)
        child(card, action)['style']['radius'] = RADIUS
        if page == 'wifi':
            refresh = child(screen, 'page/wifi_content/available_header/available_refresh')
            # Keep the original 32 px artwork centred inside the enlarged target.
            size(refresh, width=TARGET, height=TARGET)
            refresh['layout'] = dict(type='flex', mainAlign='center', crossAlign='center')
            # Both pagers are nested inside template slots, not normal screen children.
            for pager in walk(screen):
                if pager.get('id') == 'pager':
                    size(pager, height='56dp')
                    for name in ('prev', 'next'):
                        b = child(pager, name)
                        size(b, width='80dp', height='56dp')
                        b['style'].update(radius=RADIUS, bgColor='${color.primary.soft}')
                        child(b, 'label')['style']['fontSize'] = 22
        yield 'screens/' + page + '.json', screen

    for group, page in [('square-home/control', 'display'), ('square-controls-center', 'sound')]:
        screen = load(f'{group}/screens/{page}.json')
        for node in walk(screen):
            if node.get('type') == 'dropdown':
                node['style']['radius'] = 17
                if node.get('placement', {}).get('height') == '48dp':
                    size(node, height='56dp')
        yield 'screens/' + page + '.json', screen


def files():
    base = 'square-apps-ui/files/'
    header = load(base + 'screens/header.json')
    bar = child(header, 'bar')
    bar['layout']['gridTemplateColumns'][0] = TARGET
    back = child(bar, 'back')
    size(back, width=TARGET, height=TARGET)
    back['style']['radius'] = 28
    yield 'screens/header.json', header

    browser = load(base + 'screens/browser.json')
    page = child(browser, 'page')
    size(page, y=80, height=378)
    size(child(page, 'volumes'), height=66)
    child(page, 'volumes')['style']['radius'] = 22
    size(child(page, 'list'), y=75, height=237)
    child(page, 'list')['style']['radius'] = 20
    size(child(page, 'actions'), y=322, height=TARGET)
    size(child(page, 'actions/note'), y=13)
    for name in ['volumes/internal', 'volumes/sd', 'actions/rename', 'actions/delete']:
        b = child(page, name)
        size(b, height=TARGET)
        b['style']['radius'] = RADIUS
        size(child(b, 'label'), y=12, height=30)
    yield 'screens/browser.json', browser
    entry = load(base + 'templates/file_entry.json')
    entry['node']['style']['radius'] = RADIUS
    child(entry['node'], 'body/content/detail')['style']['fontSize'] = 17
    yield 'templates/file_entry.json', entry


def store():
    base = 'square-app-store/'
    data = load(base + 'constants/480x480.json')
    cfg = data['data']['appStore']
    cfg['layout'].update(pagePadding='24dp', tabHeight='56dp', itemRadius='21dp',
                         itemHeight='110dp', actionButtonHeight='56dp', headerButtonWidth='96dp')
    cfg['font'].update(body='17sp', caption='16sp', button='20sp', tab='21sp')
    yield 'constants/480x480.json', data
    screen = load(base + 'screens/app_store.json')
    pager = child(screen, 'page/list/pager')
    size(pager, height='56dp')
    for name in ('prev', 'next'):
        size(child(pager, name), width='80dp', height='56dp')
    entry = load(base + 'templates/app_store_item.json')
    for root in (screen, entry):
        for obj in walk(root):
            if obj.get('type') == 'button' and obj.get('style', {}).get('radius') in ('14dp', '15dp'):
                obj['style']['radius'] = '19dp'
    yield 'screens/app_store.json', screen
    yield 'templates/app_store_item.json', entry


def resources():
    for app, build in [('settings', settings), ('files', files), ('app_store', store)]:
        for name, data in build():
            path = f'square-ui-v2/{app}/{name}'
            dest = f'/littlefs/apps/brookesia.general.{app}/res/{name}'
            yield path, dest, (json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n').encode()
