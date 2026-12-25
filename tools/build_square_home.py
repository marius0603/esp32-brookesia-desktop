"""Rebuild s3.100's three 480x480 layouts from the released square base resources."""
import json
from pathlib import Path

RES = Path(__file__).resolve().parents[1] / 'packages/resources'
OUT = RES / 'square-home'
JADE, COAST, AMBER = ('jade', 'coast', 'amber')
COLORS = {
    JADE: ['#101714','#1C2922','#304538','#24372A','#223429','#B3C2B9','#D3F38C','#F3F6E8'],
    COAST: ['#071626','#142E48','#275171','#1E4561','#193B56','#C1D9EE','#A2E3FF','#F5FBFF'],
    AMBER: ['#1A1411','#30241D','#583B2C','#573923','#473022','#D6BDA8','#FFBC77','#FFF5E3'],
}


def load(path):
    return json.loads((RES/path).read_bytes())


def save(path, data):
    file = OUT/path
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_bytes((json.dumps(data, ensure_ascii=False, indent=2)+'\n').encode())


def child(parent, name):
    return next(x for x in parent['children'] if x['id'] == name)


def node(kind, name, xywh, **props):
    return dict(type=kind, id=name, placement=dict(mode='absolute', **dict(zip(('x','y','width','height'),xywh))),
                commonProps=dict(clickable=kind=='button', scrollable=False), **props)


def switch(node, hidden=True):
    node['commonProps']['hidden'] = hidden
    node.setdefault('bindings', {})['commonProps.hidden'] = 'hidden'
    return node


def label(name, pos, size, color, text='', align='center', font=None):
    style = dict(fontSize=size, textColor=color, textAlign=align)
    if font:
        style['font'] = '${font.'+font+'}'
    result = node('label',name,pos,style=style,labelProps={'text':text})
    if not text:
        result['bindings'] = {'labelProps.text':'text'}
    return result


def image(name, pos, src, ink=None):
    view = node('image',name,pos,imageProps=dict(src='${image.'+src+'}',innerAlign='contain'))
    if ink:
        view['style'] = dict(imageRecolor=ink,imageRecolorOpacity=255)
    return view


def button(name, pos, bg, children, radius=17, action=None):
    return node('button',name,pos,style=dict(bgColor=bg,radius=radius,padding=0,borderWidth=0),
                children=children, events=[{'type':'clicked','effects':[{
                    'type':'emitAction','action':'super.square.'+(action or name),'requireValidPress':True}]}])


def control(name, pos, fill, ink):
    w,h = pos[2:]
    x = (w-91)//2
    return button(name,pos,fill,[
        image('icon',(x,(h-28)//2,28,28),'square.controls',ink),
        label('title',(x+35,(h-32)//2,56,32),23,ink,'控制',font='desktop_theme'),
    ],min(24,h//3),action='controls')


def weather(pos,fill,ink,accent):
    return button('weather',pos,fill,[
        image('sun',(6,12,30,30),'square.local.weather',accent),
        label('city',(37,11,54,34),23,ink,font='desktop_theme'),
        label('temperature',(91,8,76,39),28,ink,font='default')
    ])


def header(name, height, children):
    return switch(node('container',name,(0,0,480,height),style={'padding':0},children=children),name!=JADE)


def launcher():
    doc = load('square-apps-ui/shell/screens/app_launcher.json')
    content = child(doc,'content')
    head = child(content,'square_header')
    head['placement'].update(x=0,y=0,width=480,height=193)
    bg,_,_,fill,_,muted,key,ink = COLORS[JADE]
    jade = header(JADE,136,[
        label('time',(24,0,256,100),80,ink,align='left',font='default'),
        label('date',(31,96,238,33),20,muted,align='left'),
        weather((286,8,172,54),fill,ink,key),
        control('controls',(286,69,172,54),key,bg),
    ])
    bg,_,_,fill,_,muted,key,ink = COLORS[COAST]
    # A transparent hit area over the landscape leaves the sun and the boat unobscured.
    region = node('container','weather',(16,58,242,108),style={'padding':0},children=[
        label('temperature',(0,0,158,103),73,ink,font='default'),
        label('city',(160,14,74,40),27,ink,font='desktop_theme'),
        label('condition',(160,58,74,35),20,muted,font='desktop_theme')
    ],events=[{'type':'clicked','action':'super.square.weather'}])
    region['commonProps']['clickable'] = True
    coast = header(COAST,174,[
        image('dawn',(0,0,480,174),'square.home.coast'),
        label('time',(26,9,119,51),37,ink,align='left',font='default'),
        label('date',(149,21,172,33),18,ink,align='left'),
        region,control('controls',(337,9,118,52),'#0D2744',ink),
    ])
    bg,_,_,fill,control_fill,muted,key,ink = COLORS[AMBER]
    cards = []
    for app,x,title,src in [('aquarium',22,'口袋鱼缸','ocean'),('audiobook',244,'听书','book')]:
        cards.append(switch(button(app,(x,77,214,106),bg,[
            image('art',(0,0,214,106),'square.home.'+src),
            label('caption',(14,65,112,34),23,ink,title,'left','desktop_theme')
        ]),False))
    amber = header(AMBER,193,[
        label('time',(22,4,155,69),53,key,align='left',font='default'),
        label('date',(176,24,106,38),15,muted),
        weather((286,10,172,54),bg,ink,key), *cards
    ])
    head['children'] = [jade,coast,amber]
    content['children'].append(switch(control('amber_controls',(244,360,214,59),control_fill,key)))
    stage = child(content,'grid_stage')
    stage['bindings'].update({'placement.y':'grid_y','placement.height':'grid_height'})
    pages = child(content,'pages')
    pages['bindings'].update({'placement.y':'page_y','placement.width':'page_w'})
    pages['placement'].update(width=480,height=29)
    save('shell/screens/app_launcher.json',doc)

    template = load('square-control-themes/shell/templates/launcher_app_button.json')
    tile = template['node']
    tile['bindings'].update({'placement.width':'tile_w','placement.height':'tile_h','commonProps.hidden':'pinned'})
    tile['style'].update(borderWidth=0,radius=17)
    icon = child(tile,'icon_box')
    icon['bindings'] = {'placement.x':'icon_x','placement.y':'icon_y','placement.width':'icon_w',
                        'placement.height':'icon_h','style.bgColor':'icon_fill'}
    icon['style'].update(radius=19,bgColor='#1C2922',borderWidth=0)
    glyph = child(icon,'icon_image')
    glyph['bindings']['style.imageRecolor']='icon_ink'
    glyph['style']=dict(imageRecolor='#D3F38C',imageRecolorOpacity=255)
    title = child(tile,'title_box')
    title['placement'].update(height=27)
    title['bindings'].update({'placement.y':'label_y','placement.width':'label_w'})
    child(title,'app_name')['style'].update(fontSize=17)
    save('shell/templates/launcher_app_button.json',template)
    index = load('square-control-themes/shell/images/square-images.json')
    for src,id_,w,h in [('ocean','home.ocean',214,106),('book','home.book',214,106),
                        ('coast','home.coast',480,174),('fish','local.aquarium',43,43)]:
        ext = '.png' if src == 'fish' else '.bin'
        index['images'].append(dict(id='square.'+id_,src='home-'+src+ext,width=w,height=h,preload=src=='fish'))
    save('shell/images/square-images.json',index)


def controls():
    path = 'square-controls-center/'
    palettes = load(path+'constants/controls-palettes.json')
    base = palettes['data']['controls']['palettes']['moss']
    entries = {}
    for name,(bg,tile,edge,soft,raised,muted,accent,ink) in COLORS.items():
        mapping = dict(zip(['#101714','#1B271F','#304036','#273721','#151F18','#A7B2A9',
                            '#D5F588','#F3F6ED','#1C2610'],[bg,tile,edge,soft,raised,muted,accent,ink,bg]))
        entries[name] = {k:mapping.get(v,v) for k,v in base.items()}
    palettes['data']['controls']['palettes'] = entries
    save('control/constants/controls-palettes.json',palettes)
    display = load(path+'screens/display.json')
    choice = child(child(display,'page'),'desktop_theme_card')['slots']['content'][1]
    assert choice['id']=='choice'
    choice['dropdownProps']['options']=['墨绿时钟','海上晨光','琥珀双卡']
    save('control/screens/display.json',display)
    controls = load(path+'screens/settings_home.json')
    page = child(controls,'page')
    for name in ['quick_controls','main_list']:
        child(page,name)['bindings']={'placement.y':'home_y'}
    for name in ['section','section_rule']:
        child(page,name)['bindings']={'commonProps.hidden':'home_hidden'}
    for name in ['quiet','lock']:
        child(child(page,'quick_controls'),name)['bindings']={'style.bgColor':'home_fill'}
    # The 480px panel has no scrolling here. Preserve independent hit boxes
    # for the sliders and the six settings shortcuts on all three layouts.
    quick = child(page,'quick_controls')
    for key in ('brightness','volume'):
        row = child(quick,key)
        child(row,'title')['style']['fontSize'] = 21
        child(row,'amount')['style']['fontSize'] = 23
        child(row,'slider')['placement'].update(x=101,width=229)
    for name in ('quiet','lock'):
        label = child(child(quick,name),'title')
        label['style']['fontSize'] = 21
        label['placement'].update(y=17,height=33)
    for entry in child(page,'main_list')['children']:
        label = child(child(entry,'title_box'),'title')
        label['style']['fontSize'] = 20
        child(entry,'icon')['placement'].update(x=10,y=15,width=25,height=25)
        entry['bindings']={'style.radius':'home_radius'}
    save('control/screens/settings_home.json',controls)


if __name__ == '__main__':
    launcher()
    controls()
