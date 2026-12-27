"""Generate the native 480px overlay from the immutable s3.103 layout sources."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RES = ROOT / 'packages/resources'
PACKAGE = 'packages/resources/square-suite-v3.zip'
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


def control_home():
    # The firmware relocates these two groups as units. In particular coast
    # puts the menu at y=94 and the sliders at y=230, the reverse of jade.
    home = load('square-home/control/screens/settings_home.json')
    page = child(home, 'page')
    quick = child(page, 'quick_controls')
    size(quick, height=223)
    child(quick, 'mix_panel')['style'].update(radius=26, borderWidth=0)
    size(child(quick, 'divider'), x=216, y=20, width=2, height=103)
    for i, name in enumerate(('brightness', 'volume')):
        level = child(quick, name)
        size(level, x=i * 217, y=0, width=217, height=143)
        badge = child(level, 'motif')
        size(badge, x=16, y=16, width=44, height=44)
        badge['style']['radius'] = 22
        size(child(badge, 'symbol'), x=9, y=9, width=26, height=26)
        title = child(level, 'title')
        size(title, x=68, y=23, width=50, height=32)
        title['style'].update(fontSize=21, textColor='${color.text.default}')
        amount = child(level, 'amount')
        size(amount, x=118, y=17, width=83, height=42)
        amount['style'].update(fontSize=29, textColor='${color.primary.fill}')
        slider = child(level, 'slider')
        # In LVGL the thumb extends beyond both ends of a slider. Reserve its
        # radius plus padding even when the value is zero or one hundred.
        size(slider, x=29, y=82, width=159, height=34)
        slider['style'].update(radius=17, bgColor='${color.border.default}')
        parts = slider['partStyles']
        parts['indicator']['style'].update(radius=17, bgColor='${color.primary.fill}')
        parts['knob']['style'].update(radius=20, padding=2, borderWidth=3,
                                      bgColor='${color.text.default}', borderColor='${color.primary.soft}')

    for name in ('quiet', 'lock'):
        key = child(quick, name)
        size(key, y=155, height=68)
        key['style'].update(radius=22, borderWidth=0)
        size(child(key, 'icon'), x=17, y=21, width=26, height=26)
        size(child(key, 'title'), x=54, y=18, width=100, height=33)
        child(key, 'title')['style']['fontSize'] = 22
    switch = child(quick, 'quiet/toggle')
    size(switch, x=140, y=18, width=55, height=32)
    size(child(quick, 'quiet/title'), width=82)
    switch['partStyles']['knob']['style'].update(radius=16, padding=0)
    size(child(quick, 'lock/caret'), x=174, y=24, width=20, height=20)
    section = child(page, 'section')
    size(section, y=308, width=84, height=27)
    section['style'].update(fontSize=17, textColor='${color.text.muted}')
    size(child(page, 'section_rule'), x=114, y=321, width=343)

    menu = child(page, 'main_list')
    size(menu, height=119)
    for i, b in enumerate(menu['children']):
        # Preserve firmware radius, action paths and the non-clickable icon.
        size(b, x=(i % 3) * 148, y=(i // 3) * 63, width=138, height=TARGET)
        b['style'].update(radius=RADIUS, borderWidth=0)
        long = b['id'] in ('more', 'about')
        size(child(b, 'icon'), x=11 if long else 21, y=15, width=26, height=26)
        size(child(b, 'title_box'), x=43 if long else 55, y=12,
             width=87 if long else 75, height=32)
        label = child(b, 'title_box/title')
        size(label, x=0, y=1, width=87 if long else 75, height=30)
        label['style']['fontSize'] = 19 if long else 21
    return home


def control_header(base):
    header = load(base + 'screens/header.json')
    back = child(header, 'bar/back')
    size(back, x=EDGE, y=TOP, width=TARGET, height=TARGET)
    size(child(back, 'icon'), x=15, y=15, width=26, height=26)
    back['style'].update(radius=28, borderWidth=0)
    title = child(header, 'bar/title')
    size(title, x=84, y=21, width=312, height=43)
    title['style'].update(fontSize=HEADING, textAlign='center')

    card = child(header, 'lock_dialog/card')
    size(card, x=42, y=106, width=396, height=268)
    card['style'].update(radius=28)
    size(child(card, 'emblem'), x=24, y=24, width=48, height=48)
    child(card, 'emblem')['style']['radius'] = 24
    size(child(card, 'emblem/icon'), x=11, y=11, width=26, height=26)
    size(child(card, 'title'), x=86, y=31, width=280, height=38)
    child(card, 'title')['style']['fontSize'] = 26
    help_text = child(card, 'help')
    size(help_text, x=24, y=91, width=348, height=78)
    help_text['style'].update(fontSize=20, textColor='${color.text.default}')
    help_text['labelProps']['text'] = '锁定后屏幕将熄灭。\n连续按两次音量＋可解锁。'
    for i, name in enumerate(('cancel', 'confirm')):
        key = child(card, name)
        size(key, x=24 + i * 180, y=184, width=168, height=60)
        key['style'].update(radius=20, borderWidth=0)
        text = child(key, 'label')
        size(text, x=0, y=14, width=168, height=32)
        text['style']['fontSize'] = 21
        if name == 'confirm':
            key['style']['bgColor'] = '${color.warning.fill}'
            key['stateStyles']['pressed']['bgColor'] = '${color.text.muted}'
            text['style']['textColor'] = '${color.warning.on}'
    return header


def settings():
    # The common settings header and constants also cover the system subpages
    # (Wi-Fi password, language, device info, time zone and diagnostics).
    base = 'square-controls-center/'
    data = load(base + 'constants/480x480.json')
    settings = data['data']['settings']
    settings['layout'].update(
        cardRadius='22dp', rowHeight='60dp', smallRowHeight='56dp',
        switchWidth='56dp', switchHeight='32dp', sliderHeight='30dp',
        headerHeight='56dp', headerSideWidth='64dp', headerBackSize='56dp',
        wifiRefreshColumnWidth='56dp', wifiHeaderHeight='56dp')
    settings['font'].update(title='25sp', section='19sp', body='19sp', caption='16sp', small='15sp')
    yield 'constants/480x480.json', data

    yield 'screens/header.json', control_header(base)
    yield 'screens/settings_home.json', control_home()

    for page, action in [('bluetooth', 'remote'), ('wifi', 'start')]:
        screen = load(base + 'screens/' + page + '.json')
        card = child(screen, 'page/phone_provisioning')
        size(card, height=254)
        card['style'].update(padding=18, radius=24, bgColor='${color.surface.base}')
        card['layout']['gap'] = 10
        size(child(card, 'title'), height=34)
        child(card, 'title')['style'].update(fontSize=23, textColor='${color.primary.fill}')
        size(child(card, 'status'), height=100)
        child(card, 'status')['style'].update(fontSize=20, textColor='${color.text.default}')
        button = child(card, action)
        size(button, height=60)
        button['style'].update(radius=20, bgColor='${color.primary.fill}')
        button['stateStyles'] = {'pressed': {'bgColor': '${color.text.muted}'}}
        child(button, 'label')['style'].update(fontSize=21, textColor='${color.primary.on}')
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
                node['style'].update(radius=18, bgColor='${color.primary.soft}',
                                     textColor='${color.primary.fill}')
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
            path = f'square-ui-v3/{app}/{name}'
            dest = f'/littlefs/apps/brookesia.general.{app}/res/{name}'
            yield path, dest, (json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n').encode()
