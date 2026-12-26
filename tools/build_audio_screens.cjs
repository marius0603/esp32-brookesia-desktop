// Generate the four 480x480 audio screens and their small, local UI assets.
// Run with Node and sharp. Existing cover illustrations come from build_player_art.cjs.
'use strict';
const fs = require('node:fs'), path = require('node:path'), sharp = require('sharp');
const ink='#F3F6ED', muted='#A7B2A9', base='#101714', tile='#1B271F', dark='#081C2C';
const mint='#86E5D1', honey='#FFCE7B', sky='#A7C2FF', iris='#C4B5FF';
const font='${font.zh_CN}', titleFont='${font.audiobook_title}';
const place=(x,y,width,height)=>({mode:'absolute',x,y,width,height});
const fill=(bgColor,radius=0)=>({padding:0,borderWidth:0,radius,...(bgColor?{bgOpacity:255,bgColor}:{bgOpacity:0})});
const passive={scrollable:false,clickable:false};
function bind(node,bindings){
  node.bindings={...node.bindings,...bindings};
  return node;
}
function toggle(node,hidden=true){
  node.commonProps={...node.commonProps,hidden};
  return bind(node,{'commonProps.hidden':'hidden'});
}
function box(id,x,y,w,h,children=[],bg=null,r=0){
  return {type:'container',id,commonProps:passive,placement:place(x,y,w,h),style:fill(bg,r),children};
}
function label(id,text,x,y,w,h,size,color=ink,align='center',face=font){
  return {type:'label',id,placement:place(x,y,w,h),style:{font:face,fontSize:size,textColor:color,textAlign:align},labelProps:{text}};
}
function image(id,src,x,y,w,h=w){
  return {type:'image',id,commonProps:passive,style:fill(null),placement:place(x,y,w,h),
    imageProps:{src:'${image.'+src+'}',innerAlign:'contain'}};
}
function button(id,action,x,y,w,h,children,bg=tile,r=19){
  return {type:'button',id,placement:place(x,y,w,h),style:fill(bg,r),events:[{type:'clicked',action}],children};
}
function key(id,action,text,x,y,w,h,color=ink,bg=tile,size=24){
  return button(id,action,x,y,w,h,[label('label',text,3,Math.floor((h-size-10)/2),w-6,size+10,size,color)],bg);
}
function bottom(id,action,x,icon,text){
  return button(id,action,x,400,138,58,[image('icon',icon,18,16,26),label('label',text,49,12,83,34,22)]);
}
function screen(children){
  return {type:'viewScreen',id:'main',commonProps:{scrollable:false},style:{bgColor:base,padding:0,borderWidth:0},
    bindings:{'style.bgColor':'audioThemebgColor'},children};
}
function top(title,action){
  return [button('back',action,24,14,56,56,[image('arrow','ui_back',14,14,28)],tile,28),
    label('heading',title,90,22,300,42,29)];
}
function overlay(id,children){
  // A full-size opaque layer also catches touches between its buttons.
  const node=box(id,0,0,480,480,children,base);
  node.commonProps={scrollable:false,clickable:true};
  return toggle(node);
}
function header(title,lock){
  return [
    button('returnHome','returnHome',20,14,146,56,[image('logo','ui_brand',4,14,28),
      label('appName',title,42,8,104,40,28,ink,'left')],null),
    image('speaker','ui_volume',299,29,26),label('volume','--%',327,25,66,34,21),
    button('lock',lock,400,14,56,56,[image('icon','ui_lock',15,15,26)],tile,28)
  ];
}
function transport(accent,y){
  return ['previous','toggle','next'].map((id,i)=>{
    const d=i===1?100:76, c=[141,240,339][i];
    const b=button(id,id,c-d/2,y-d/2,d,d,[image('symbol','player_'+(i===1?'play':id),d/2-18,d/2-18,36)],i===1?accent:tile,d/2);
    return i===1?bind(b,{'style.bgColor':'accent'}):b;
  });
}
function timeline(accent){
  const progress=box('track',83,168,266,7,[
    bind(box('fill',0,0,1,7,[],accent,4),{'placement.width':'width','style.bgColor':'accent'})
  ],'#30475C',4);
  return [label('progress','00:00',0,156,79,32,20,ink,'left'),
    progress,label('duration','--:--',353,156,79,32,20,ink,'right')];
}
function heading(name,src,tag,color){
  return [image('cover',src,0,0,204,136),
    bind(label(tag,'',222,0,210,29,20,color,'left',titleFont),{'style.textColor':'accent'}),
    bind(label(name,'',222,32,210,48,32,ink,'left',titleFont),{'style.fontSize':'size'})];
}
function secondary(id,action,text,icon){
  return button(id,action,217,80,139,56,[image('icon',icon,5,15,26),label('label',text,41,12,95,32,21,muted,'left')],null);
}
function dots(action){
  return button('more',action,376,80,56,56,[image('icon','ui_more',14,14,28)],null);
}
function listPage(book){
  const row=(i)=>toggle(bind(button('row'+i,(book?'story':'row')+i,24,86+75*i,432,66,[
    ...(book?[image('cover','cover_book',9,7,78,52)]:[image('note','ui_brand',18,20,26)]),
    label('label','',book?101:59,16,book?321:363,36,23,ink,'left',titleFont)
  ]),{'style.bgColor':book?'rowColor':'bg'}));
  return overlay(book?'library':'songs',[
    ...top(book?'书架':'选歌',book?'shelfClose':'back'),label('page','',352,25,102,34,21,muted,'right'),
    ...[0,1,2,3].map(row),
    key('prev',book?'shelfPrev':'listPrev','上一页',24,400,210,58),
    key('next',book?'shelfNext':'listNext','下一页',246,400,210,58)
  ]);
}
function bookScreen(){
  const choice={type:'dropdown',id:'choice',placement:place(114,184,252,62),
    style:{font,fontSize:24,bgColor:tile,textColor:ink,radius:16,padding:12,borderWidth:0},
    dropdownProps:{options:['关闭','15分钟','30分钟','45分钟'],selectedIndex:0},
    bindings:{'dropdownProps.selectedIndex':'selected'},events:[{type:'valueChanged',action:'sleepChoice'}]};
  return screen([
    box('header',0,0,480,72,header('听书','lockScreen')),
    box('player',24,81,432,188,[...heading('chapter','cover_book','status',mint),
      secondary('mark','mark','书签','ui_mark'),dots('more'),...timeline(mint)]),
    box('transport',0,279,480,110,transport(mint,55)),
    box('tools',0,400,480,58,[bottom('shelf','shelf',24,'ui_list','书架'),
      bottom('mode','playMode',171,'mode_sequence','顺序'),
      bottom('sleep','timer',318,'ui_moon','定时')].map(b=>{b.placement.y=0;return b;})),
    listPage(true),
    overlay('more',[...top('播放设置','moreBack'),
      label('rate','播放速度',28,112,400,38,24,muted,'left'),
      key('speed','speed','1x',24,160,432,76,mint,tile,30),
      key('voice','offlineSpeak','语音控制',24,266,432,76),
      label('feedback','',24,368,432,72,21,muted)]),
    overlay('sleep',[...top('睡眠定时','timerBack'),image('moon','ui_moon',216,105,48),choice,
      label('sleepStatus','',24,277,432,58,39,mint)])
  ]);
}
function timerScreen(accent,isSong){
  return overlay('timer',[...top('睡眠定时','timerBack'),image('moon','ui_moon',214,90,52),
    label('note',isSong?'最后两分钟渐弱':'持续收听，不自动停止',30,152,420,36,22,muted),
    ...['关闭','15 分钟','30 分钟','45 分钟'].map((s,i)=>bind(
      key('choice'+i,'choice'+i,s,24+i%2*222,211+Math.floor(i/2)*83,210,72),{'style.bgColor':'bg'})),
    key('confirm','timerConfirm','确定',24,394,432,64,dark,accent)]);
}
function songScreen(){
  function zone(id,y){
    return button(id,id,24,y,432,123,[image('art','cover_'+id,12,9,156,104),
      label('label','',178,43,246,40,23,ink,'left',titleFont)]);
  }
  const shade=toggle(box('shade',0,0,480,480,[],'#120D25'));
  shade.style.bgOpacity=52;
  return screen([
    box('header',0,0,480,72,header('儿歌','lock')),
    toggle(box('player',0,73,480,389,[
      toggle(box('night',12,0,456,321,[],'#211C39',26)),
      box('detail',24,8,432,188,[...heading('title','cover_nursery','count',honey),
        secondary('collections','collections','专区','ui_list'),dots('credits'),...timeline(honey)]),
      ...transport(honey,261),bottom('songs','songs',24,'ui_list','选歌'),
      bottom('mode','mode',171,'mode_sequence','顺序'),bottom('sleepButton','sleep',318,'ui_moon','定时')
    ].map(n=>{if(n.placement.y===400)n.placement.y-=73;return n;})),false),
    shade,
    overlay('collections',[...top('音乐专区','zonesBack'),zone('nursery',95),zone('lullaby',235),
      key('sources','sources','音乐来源',120,395,240,58,muted)]),
    listPage(false),timerScreen(honey,true),
    overlay('credits',[...top('音乐来源','creditsBack'),
      ...['摇篮曲：Alexander Blu','orangefreesounds.com','CC BY / BY-NC 4.0','已作单声道和响度处理','原儿歌：悟空教育公开音频'].map(
        (s,i)=>label('line'+i,s,18,116+i*58,444,42,23,i===0||i===4?honey:ink))])
  ]);
}
function radioScreen(){
  const collections=['儿童','音乐','资讯','收藏'];
  return screen([
    toggle(box('player',0,0,480,480,[
      ...header('电台','lockScreen'),
      box('detail',24,81,432,136,[...heading('title','cover_radio','meta',sky),
        label('connection','',222,92,152,34,21,muted,'left'),dots('favorites')]),
      label('status','',24,235,152,34,21,sky,'left'),image('wave','ui_wave0',176,236,280,32),
      ...transport(sky,334),bottom('stations','stations',24,'ui_list','频道'),
      bottom('favorite','favorite',171,'ui_star','收藏'),bottom('timer','timer',318,'ui_moon','定时')
    ]),false),
    overlay('stations',[...top('选频道','back'),
      ...collections.map((s,i)=>bind(key('cat'+i,'cat'+i,s,24+i*110,81,102,56,ink,tile,22),{'style.bgColor':'bg'})),
      ...[0,1,2].map(i=>toggle(bind(button('row'+i,'row'+i,24,147+i*83,432,76,[
        label('symbol','',10,16,56,46,31,sky),label('name','',74,6,348,34,24,ink,'left'),
        label('sub','',74,40,348,30,18,muted,'left')]),{'style.bgColor':'bg'}))),
      key('footer','listNext','',24,402,432,56,muted,tile,21)]),
    timerScreen(sky,false)
  ]);
}
function assistantScreen(){
  return screen([
    box('header',24,14,432,56,[
      label('title','小马助手',0,8,145,42,29,ink,'left'),
      image('speaker','ui_volume',175,15,26),label('volume','--%',203,12,70,34,21),
      box('state',284,5,148,46,[
        bind(box('dot',13,18,10,10,[],mint,5),{'style.bgColor':'color'}),
        label('status','连接中',26,8,116,32,20)],tile,23)
    ]),
    box('conversation',24,70,432,292,[
      image('orb','ui_orb_ready',142,0,148),
      ...[0,1,2,3,4].map(i=>bind(box('bar'+i,189+i*12,68,6,12,[],'#FFFFFF',3),
        {'placement.y':'y','placement.height':'h'})),
      toggle(label('welcome','你好，我是小马。',0,180,432,52,32),false),
      toggle(label('user','',0,146,432,55,20,mint,'left')),
      toggle(box('divider',0,202,432,1,[],'#304036')),
      toggle(label('answer','',0,207,432,85,22,ink,'left'))
    ]),
    toggle(box('meter',60,367,360,6,[bind(box('fill',0,0,1,6,[],mint,3),{'placement.width':'width'})],tile,3)),
    box('controls',24,389,432,70,[
      button('backend','backend',0,0,166,70,[label('label','电脑模式',3,19,129,34,22),
        image('swap','ui_swap',124,23,24)]),
      button('talk','talk',178,0,254,70,[image('icon','ui_mic',34,19,32),
        label('label','说话',74,14,155,44,28,dark)],mint,26)
    ])
  ]);
}
const paths={
  book:'M2 5Q7 3 12 6Q17 3 22 5V20Q17 18 12 21Q7 18 2 20ZM12 6V21',
  nursery:'M8 17V5L21 2V15M8 9L21 6M8 17A3 3 0 1 1 2 17A3 3 0 1 1 8 17M21 15A3 3 0 1 1 15 15A3 3 0 1 1 21 15',
  radio:'M3 8L19 2M4 8H20Q22 8 22 10V19Q22 21 20 21H4Q2 21 2 19V10Q2 8 4 8M6 12H18M6 17H10M17 16V17',
  back:'M15 5L8 12L15 19',volume:'M3 9H7L12 5V19L7 15H3ZM15 9Q18 12 15 15M18 5Q25 12 18 19',
  lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10',
  more:'M4 12h.2M12 12h.2M20 12h.2',mark:'M6 3H18V21L12 17L6 21Z',
  list:'M3 6H4M8 6H21M3 12H4M8 12H21M3 18H4M8 18H21',
  moon:'M20 15A9 9 0 0 1 9 3A9.4 9.4 0 1 0 20 15Z',
  star:'M12 2L15.3 8.6L22 9.6L17 14.5L18.3 21.5L12 18L5.7 21.5L7 14.5L2 9.6L8.7 8.6Z',
  sequence:'M3 6H21M3 12H17M3 18H13M18 15L21 18L18 21',
  repeat_one:'M5 10V8Q5 5 8 5H19L16 2M19 14V16Q19 19 16 19H5L8 22M10 10L12.5 8.5V15',
  random:'M3 6H6C10 6 14 18 18 18H21L18 15M3 18H6Q7 18 9 15M15 8Q16 6 18 6H21L18 3',
  swap:'M3 8H20L16 4M21 16H4L8 20',
  mic:'M9 6A3 3 0 0 1 15 6V12A3 3 0 0 1 9 12ZM5 11Q5 18 12 18Q19 18 19 11M12 18V22',
  send:'M3 3L22 12L3 21L6 12ZM6 12H15'
};
function icon(name,color,filled=false){
  return '<path transform="scale(2)" d="'+paths[name]+'" stroke="'+color+'" stroke-width="'+(name==='more'?3.4:1.75)+
    '" stroke-linecap="round" stroke-linejoin="round" fill="'+(filled?color:'none')+'"/>';
}
function orb(a,b){
  return '<defs><radialGradient id="halo"><stop offset=".52" stop-color="'+a+'" stop-opacity=".5"/><stop offset="1" stop-color="'+b+'" stop-opacity="0"/></radialGradient>'+
    '<linearGradient id="glass" x2=".8" y2="1"><stop stop-color="'+a+'"/><stop offset=".57" stop-color="'+b+'"/><stop offset="1" stop-color="'+a+'"/></linearGradient>'+
    '<clipPath id="disc"><circle cx="74" cy="74" r="52"/></clipPath></defs>'+
    '<circle cx="74" cy="74" r="74" fill="url(#halo)"/><circle cx="74" cy="74" r="61" fill="none" stroke="'+a+'" stroke-opacity=".38"/>'+
    '<circle cx="74" cy="74" r="52" fill="url(#glass)" stroke="'+a+'"/>'+
    '<g clip-path="url(#disc)"><path d="M12 63Q44 21 88 47T155 34V118Q91 86 55 113T12 98" fill="'+b+'" fill-opacity=".72"/>'+
    '<path d="M8 70Q44 127 90 104T142 78V154H0Z" fill="'+a+'" fill-opacity=".43"/>'+
    '<path d="M23 91Q45 125 87 111T127 74M40 43Q66 16 96 34" stroke="white" stroke-opacity=".62" stroke-width="2" fill="none"/></g>';
}
async function build(folder,screen,brand,color){
  const res=path.resolve(__dirname,'../brookesia-apps',folder,'src/res');
  const index=path.join(res,'images/index.json');
  const set=JSON.parse(fs.readFileSync(index,'utf8'));
  set.images=set.images.filter(i=>!i.id.startsWith('ui_')&&!i.id.startsWith('mode_'));
  async function save(id,body,w=48,h=w,filename=id+'.png'){
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+body+'</svg>';
    await sharp(Buffer.from(svg)).ensureAlpha().png().toFile(path.join(res,'images',filename));
    set.images.push({id,src:filename,width:w,height:h,preload:false});
  }
  await save('ui_volume',icon('volume',ink));
  if(!brand){
    for(const [name,a,b] of [['ready','#92F2EB','#285EC7'],['listen','#A0FFE2','#098078'],
      ['think','#E5BEFF','#6E43CB'],['speak','#FFE6A5','#BC571C']]){
      await save('ui_orb_'+name,orb(a,b),148);
    }
    for(const id of ['mic','send','swap'])await save('ui_'+id,icon(id,id==='swap'?mint:dark));
  } else {
    await save('ui_brand',icon(brand,color));
    for(const id of ['back','lock','more','list','moon'])
      await save('ui_'+id,icon(id,['back','lock','more'].includes(id)?ink:color));
    if(brand==='book')await save('ui_mark',icon('mark',mint));
    if(brand==='radio'){
      await save('ui_star',icon('star',sky));
      await save('ui_star_on',icon('star',honey,true));
      for(let f=0;f<=8;f++){
        let bars='';
        for(let i=0;i<35;i++){
          const a=Math.sin(i*1.6+f*Math.PI/4)*Math.cos(i*.37-f*Math.PI/4);
          const h=f?4+2*Math.round(12*Math.abs(a)):4;
          bars+='<rect x="'+(2+8*i)+'" y="'+(16-h/2)+'" width="4" height="'+h+'" rx="2" fill="'+sky+'"/>';
        }
        await save('ui_wave'+f,bars,280,32);
      }
    } else for(const mode of ['sequence','random','repeat_one']){
      await save('mode_'+mode,icon(mode,color),48,48,'mode-'+mode+'.png');
    }
  }
  fs.writeFileSync(index,JSON.stringify(set,null,2)+'\n');
  fs.writeFileSync(path.join(res,'screens/main.json'),JSON.stringify(screen,null,2)+'\n');
}
(async()=>{
  await build('audiobook',bookScreen(),'book',mint);
  await build('nursery-songs',songScreen(),'nursery',honey);
  await build('radio',radioScreen(),'radio',sky);
  await build('voice-assistant',assistantScreen(),null,mint);
})().catch(err=>{console.error(err);process.exitCode=1;});
