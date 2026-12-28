(function () {
'use strict';
const storyTitles={
  '01-xiaoma-yueliang.mp3':'小马和月亮灯',
  '02-gudong.mp3':'咕咚',
  '03-xiaokedou-zhao-mama.mp3':'小蝌蚪找妈妈',
  '04-wuya-heshui.mp3':'乌鸦喝水',
  '05-xiaohouzi-xiashan.mp3':'小猴子下山',
  '06-hujiahuwei.mp3':'狐假虎威',
  '07-zuojingguantian.mp3':'坐井观天',
  '08-xiaoma-guohe.mp3':'小马过河',
  '09-xuehaizi.mp3':'雪孩子',
  '10-wangyangbulao.mp3':'亡羊补牢'
};
const storyCovers={"咕咚":"story_01","小蝌蚪找妈妈":"story_02","乌鸦喝水":"story_03","小猴子下山":"story_04","狐假虎威":"story_05","坐井观天":"story_06","小马过河":"story_07","雪孩子":"story_08","亡羊补牢":"story_09","小公鸡和小鸭子":"story_10","树和喜鹊":"story_11","要下雨了":"story_12","棉花姑娘":"story_13","小壁虎借尾巴":"story_14","动物王国开大会":"story_15","一分钟":"story_16","文具的家":"story_17","小松鼠找花生果":"story_18","小山羊和小灰兔":"story_19","狐狸和乌鸦":"story_20","自己去吧":"story_21","一次比一次有进步":"story_22","借生日":"story_23","小熊住山洞":"story_24","小柳树和小枣树":"story_25","酸的和甜的":"story_26","称赞":"story_27","纸船和风筝":"story_28","小鹿的玫瑰花":"story_29","小蜗牛":"story_30","小马和月亮灯":"story_31"};
const sleepMinutes=[0,15,30,45];
const speeds=[0.5,0.75,1,1.25,1.5,2];
const backgroundFile='/littlefs/audiobook-background.json';
let background=false;
function backgroundLabel(){text('more/background/value',background?'开启':'关闭');}
let speed=1, pollTimer=0, savedMark='', voiceOpen=false, voiceUntil=0;
const palettes=[
  {accent:'#86E5D1',surface:'#1B2C24',selected:'#25473B'},
  {accent:'#85D7FF',surface:'#122C43',selected:'#194664'},
  {accent:'#FFC17D',surface:'#382A20',selected:'#58391F'}
];
function palette(){return palettes[audioThemeIndex]||palettes[0];}
const playModes=['sequence','random','repeat_one'];
let playMode='sequence';
let gui, audio, storage, modes, timer, playback, localVoice, tracks=[], index=0, current=null, playing=null, hidden=false, cache={}, volume=20, bookmark=null, lastSaved=0,sleepSelected=-1;
// AUDIO_THEME_BEGIN
// The native foreground palette resolves the surface tokens for each layout.
let audioThemeIndex=-1, audioThemeCore;
function audioThemeColor(value){
 return ['#e8c477','#e5ad70','#ffedcf','#ffebc7'].includes(value)?'#273721':'#1D2922';
}
function applyAudioTheme(mode){
 const index=Number(mode.desktop_theme_index)||0;
 if(audioThemeIndex===index&&cache.__audioTheme)return;
 audioThemeIndex=index;
 call(gui,'SetBinding',{Path:'/main',Key:'audioThemebgColor',Value:['#101714','#071626','#1A1411'][index]||'#101714'});
 const p=palette();
 const updates=[];
 for(const path of ['player/status','player/track/fill','transport/toggle','more/background/value'])
   updates.push({Path:'/main/'+path,Key:'accent',Value:p.accent});
 for(const path of ['header/lock','player/mark','player/more','transport/previous','transport/next','tools/shelf','tools/mode','tools/sleep'])
   updates.push({Path:'/main/'+path,Key:'surface',Value:p.surface});
 call(gui,'SetBindings',{Updates:updates});
 cache.__audioTheme=true;
}
function closePlayer(){
 if(!audioThemeCore)audioThemeCore=brookesia.start_service('SystemCore');
 const a=call(audioThemeCore,'GetActiveApp');
 if(a&&a.manifest&&a.manifest.id==='local.audiobook')call(audioThemeCore,'RequestCloseApp',{AppId:a.app_id});
}
function updateBar(s){
 const pct=s.duration>0?Math.max(1,Math.min(266,Math.round((s.position||0)*266/s.duration))):1;
 if(hidden||cache.bar===pct)return;
 call(gui,'SetBinding',{Path:'/main/player/track/fill',Key:'width',Value:String(pct)});
 cache.bar=pct;
}
// AUDIO_THEME_END
function call(handle,name,args){const r=JSON.parse(brookesia.call_function(handle,name,JSON.stringify(args||{})));if(!r.success)throw new Error(r.error||r.error_message||name);return r.data;}
const textPaths={volume:'header/volume',chapter:'player/chapter',progress:'player/progress',status:'player/status',sleepStatus:'sleep/sleepStatus'};
function text(id,value){value=String(value);
 if(id==='transport/toggle/label'&&!hidden&&cache.transportIcon!==value){
  const symbol={'暂停':'pause','停止':'stop','重试':'retry'}[value]||'play';
  call(gui,'SetViewSrc',{Path:'/main/transport/toggle/symbol',Src:'player_'+symbol});
  cache.transportIcon=value;
 }
 if(id==='transport/toggle/label')return;
 if(cache[id]===value||hidden)return;
 if(id==='chapter')call(gui,'SetBinding',{Path:'/main/player/chapter',Key:'size',Value:String(value.length>8?20:value.length>6?25:32)});
 call(gui,'SetText',{Path:'/main/'+(textPaths[id]||id),Text:value});cache[id]=value;}
function clock(t){
 t=Math.max(0,Math.floor(Number(t)||0));
 const pad=n=>String(n).padStart(2,'0');
 return (t>=3600?Math.floor(t/3600)+':':'')+pad(Math.floor(t/60)%60)+':'+pad(t%60);
}
function validBookmark(value){return value&&typeof value.path==='string'&&Number.isFinite(value.position)&&value.position>=0&&value.position<=86400;}
function save(){
  if(!playing||!tracks.some(track=>track.path===playing.path)||playing.state==='Loading'||(playing.state==='Error'&&!playing.bytes_written))return false;
  const next={path:playing.path,position:playing.state==='Ended'?0:playing.position||0};
  lastSaved=Date.now();
  const encoded=JSON.stringify(next);
  if(savedMark===encoded){bookmark=next;return true;}
  try{call(storage,'FSWriteText',{Path:'/littlefs/audiobook-bookmark.json',Data:encoded});savedMark=encoded;bookmark=next;return true;}
  catch(_){text('status','书签未保存，请检查存储');}
}
function syncMode(){if(hidden||cache.mode===playMode)return;call(gui,'SetViewSrc',{Path:'/main/tools/mode/icon',Src:'mode_'+playMode});text('tools/mode/label',({sequence:'顺序',random:'随机',repeat_one:'单篇'})[playMode]);cache.mode=playMode;}
function randomIndex(){if(tracks.length<2)return index;const at=Math.floor(Math.random()*(tracks.length-1));return at>=index?at+1:at;}
function startAt(at){index=at;current=tracks[index];bookmark={path:current.path,position:0};play();}
let shelfPage=0,shelfOpen=false;
function setCover(track){
 const image=track&&storyCovers[title(track)];
 const src=typeof image==='string'?image:'cover_book';
 if(hidden||cache.cover===src)return;
 try{call(gui,'SetViewSrc',{Path:'/main/player/cover',Src:src});cache.cover=src;}
 catch(_){try{call(gui,'SetViewSrc',{Path:'/main/player/cover',Src:'cover_book'});}catch(_){}}
}
function shelf(open,page){
 const pages=Math.max(1,Math.ceil(tracks.length/4));
 shelfPage=(page+pages)%pages;
 if(open){
  const updates=[],p=palette();
  text('library/page',(shelfPage+1)+' / '+pages);
  for(let i=0;i<4;i++){
   const pos=shelfPage*4+i,track=tracks[pos],path='/main/library/row'+i;
   if(track){
    const src=storyCovers[title(track)]||'cover_book';
    if(cache[path]!==src){call(gui,'SetViewSrc',{Path:path+'/cover',Src:src});cache[path]=src;}
    text('library/row'+i+'/label',title(track));
    text('library/row'+i+'/number',String(pos+1).padStart(2,'0'));
    updates.push({Path:path+'/number',Key:'ink',Value:index===pos?p.accent:'#A7B2A9'});
   }
   updates.push({Path:path,Key:'rowColor',Value:index===pos?p.selected:p.surface},
                {Path:path,Key:'hidden',Value:String(!track)});
  }
  call(gui,'SetBindings',{Updates:updates});
 }
 if(open!==shelfOpen)call(gui,'SetBinding',{Path:'/main/library',Key:'hidden',Value:String(!open)});
 shelfOpen=open;
}
function refresh(){
  const result=call(audio,'List');
  tracks=Array.isArray(result.tracks)?result.tracks:[];
  if(tracks.length){const at=bookmark?tracks.findIndex(t=>t.path===bookmark.path):-1;index=at>=0?at:Math.min(index,tracks.length-1);current=tracks[index];text('chapter',title(current));text('status','第 '+(index+1)+' / '+tracks.length+' 篇');}
  else {current=null;text('chapter','暂无故事');text('status',result.mounted?'没有可播放的故事':'未检测到 SD 卡');}
}
function title(track){
  const file=track.path.slice(track.path.lastIndexOf('/')+1);
  return storyTitles[file]||file.replace(/\.(mp3|wav)$/i,'');
}
function play(){
  if(!current){text('status','暂无可播放故事');return;}
  const position=bookmark&&bookmark.path===current.path?bookmark.position:0;
  call(audio,'Play',{Path:current.path,Position:position});text('chapter',title(current));poll();
}
function move(delta){if(!tracks.length)return;save();startAt(playMode==='random'?randomIndex():Math.max(0,Math.min(tracks.length-1,index+delta)));}
function syncSleep(next){
  const selected=next.sleep_active?Math.max(0,sleepMinutes.indexOf(next.sleep_minutes)):0;
  if(selected===sleepSelected)return;
  call(gui,'SetBinding',{Path:'/main/sleep/choice',Key:'selected',Value:String(selected)});sleepSelected=selected;
}
function poll(next){
  if(hidden)return;
  next=next||call(audio,'GetState');
  if(playModes.includes(next.play_mode))playMode=next.play_mode;
  syncMode();
  speed=speeds.includes(next.speed)?next.speed:1;text('more/speed/label',speed+'x');
  syncSleep(next);
  const actual=tracks.findIndex(t=>t.path===next.path);
  if(actual>=0&&(next.active||next.state==='Ended'||next.state==='SleepEnded')&&(!current||current.path!==next.path)){index=actual;current=tracks[index];text('chapter',title(current));}
  if(!playing&&background&&next.state==='Ended'&&actual>=0&&bookmark&&bookmark.path===next.path){
    playing=next;save();
  }
  if(playing&&playing.path===next.path&&playing.state!=='Ended'&&next.state==='Ended'&&actual>=0){
    playing=next;bookmark={path:next.path,position:0};save();
    if(playMode==='repeat_one'){startAt(index);return;}
    if(playMode==='random'){startAt(randomIndex());return;}
    if(index+1<tracks.length){startAt(index+1);return;}
  }
  setCover(current);
  updateBar(current&&next.path===current.path?next:{});
  const sleepJustEnded=next.state==='SleepEnded'&&(!playing||playing.state!=='SleepEnded');
  playing=next;
  if(next.path==='@tone'&&next.active)text('status','正在播放测试音');
  else if(next.state==='Error')text('status','播放失败：'+next.error);
  else if(next.active)text('status',next.state==='Goodnight'?'晚安':
    (next.state==='Paused'?'暂停':next.state==='Loading'?'加载中':background?'可后台':'播放中')+' · '+(index+1)+' / '+tracks.length);
  else if(next.state==='SleepEnded')text('status','已停止');
  else if(next.state==='Ended')text('status',next.path==='@tone'?'测试音播放结束':'本章播放结束');
  const remaining=Math.max(0,Number(next.sleep_remaining_seconds)||0);
  text('sleepStatus',next.sleep_finishing?'晚安':next.sleep_active?String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0'):next.sleep_completed?'已结束':'');
  text('tools/sleep/label',next.sleep_active?clock(remaining):'定时');
  try{const sound=call(modes,'GetState');applyAudioTheme(sound);volume=call(playback,'GetVolume');text('volume',sound.do_not_disturb?'静音':volume+'%');}catch(_){}
  if(voiceOpen||Date.now()<voiceUntil)try{const local=call(localVoice,'GetState');text('more/voice/label',local.listening?'正在听':'语音控制');text('more/feedback',local.error||'');if(local.error&&next.state!=='Error')text('status','离线语音不可用');}catch(_){}
  if((sleepJustEnded||next.state==='Error'&&next.bytes_written&&Date.now()-lastSaved>15000)&&actual>=0)save();
  text('progress',current&&next.path===current.path?clock(next.position):clock(current&&bookmark&&current.path===bookmark.path?bookmark.position:0));
  text('player/duration',current&&next.path===current.path&&next.duration?clock(next.duration):'--:--');
  text('transport/toggle/label',next.active&&next.state!=='Paused'?'暂停':'播放');
  if(next.active&&next.path!=='@tone'&&Date.now()-lastSaved>15000)save();
}
function panel(name,open){
  call(gui,'SetBinding',{Path:'/main/'+name,Key:'hidden',Value:String(!open)});
}
function action(name){
  if(name==='background'){
    call(storage,'FSWriteText',{Path:backgroundFile,Data:JSON.stringify({enabled:!background})});
    background=!background;backgroundLabel();poll();return;
  }
  if(name==='more'||name==='moreBack'){voiceOpen=name==='more';panel('more',voiceOpen);if(voiceOpen)poll();return;}
  if(name==='timer'||name==='timerBack'){panel('sleep',name==='timer');return;}
  if(name==='returnHome'){closePlayer();return;}
  if(name==='mark'){if(!playing||!tracks.some(t=>t.path===playing.path))text('status','请先播放');else if(save())text('status','书签已保存');return;}
  if(name==='shelf'){shelf(true,Math.floor(index/4));return;}
  if(name==='shelfClose'){shelf(false,0);return;}
  if(name==='shelfNext'||name==='shelfPrev'){shelf(true,shelfPage+(name==='shelfNext'?1:-1));return;}
  if(/^story[0-3]$/.test(name)){
    const pos=shelfPage*4+Number(name.slice(-1));
    if(!tracks[pos]||!shelfOpen)return;
    shelf(false,0);save();if(pos===index&&playing&&playing.active)return;
    if(pos===index)play();else startAt(pos);
    return;
  }
  if(name==='speed'){call(audio,'SetSpeed',{Speed:speeds[(speeds.indexOf(speed)+1)%speeds.length]});poll();return;}
  if(name==='playMode'){
    const shared=call(audio,'GetState');if(playModes.includes(shared.play_mode))playMode=shared.play_mode;
    const selected=playModes[(playModes.indexOf(playMode)+1)%playModes.length];
    call(audio,'SetPlayMode',{Mode:selected});playMode=selected;syncMode();return;
  }
  if(name==='offlineSpeak'){call(localVoice,'ListenNow');voiceOpen=false;voiceUntil=Date.now()+15000;panel('more',false);text('status','正在听');return;}
  if(name==='lockScreen'){save();call(modes,'LockScreen');return;}
  if(name==='sleepChoice'){
    const value=call(gui,'GetBinding',{Path:'/main/sleep/choice',Key:'selected'});
    if(typeof value!=='string'||!/^\d+$/.test(value))return;
    const selected=Number(value);if(!Number.isInteger(selected)||selected<0||selected>=sleepMinutes.length)return;
    call(audio,'SetSleepTimer',{Minutes:sleepMinutes[selected]});sleepSelected=selected;poll();
  }
  else if(name==='previous')move(-1);
  else if(name==='next')move(1);
  else if(name==='toggle'){
    if(playing&&playing.active){call(audio,playing.state==='Paused'?'Resume':'Pause');poll();save();}
    else play();
  }
}
function startPoll(){
  if(!pollTimer)pollTimer=call(timer,'StartPeriodic',{Name:'audiobook',IntervalMs:1000});
}
function suspend(){
  if(hidden)return;
  hidden=true;voiceOpen=false;voiceUntil=0;
  if(pollTimer){
    try{call(timer,'Stop',{TimerId:pollTimer});}catch(_){}
    pollTimer=0;
  }
  // Snapshot the native decoder at the transition, including phone seeks
  // since the last visible tick. Do not write an older position on stop.
  try{playing=call(audio,'GetState');save();}catch(_){}
}
globalThis.brookesia_app={
  on_start(){gui=brookesia.start_service('SystemGui');audio=brookesia.start_service('Audiobook');modes=brookesia.start_service('DeviceModes');storage=brookesia.start_service('Storage');timer=brookesia.start_service('SystemTimer');playback=brookesia.start_service('AudioPlayback');localVoice=brookesia.start_service('OfflineVoice');
    for(const name of ['more','moreBack','background','timer','timerBack','previous','next','toggle','sleepChoice','offlineSpeak','lockScreen','playMode','speed','shelf','mark','returnHome','shelfClose','shelfNext','shelfPrev','story0','story1','story2','story3'])call(gui,'SubscribeAction',{Action:name});
    try{const saved=JSON.parse(call(storage,'FSReadText',{Path:'/littlefs/audiobook-play-mode.json'}));if(saved&&playModes.includes(saved.mode))playMode=saved.mode;}catch(_){}
    call(audio,'SetPlayMode',{Mode:playMode});
    try{const saved=JSON.parse(call(storage,'FSReadText',{Path:'/littlefs/audiobook-bookmark.json'}));bookmark=validBookmark(saved)?saved:null;savedMark=bookmark?JSON.stringify(bookmark):'';}catch(_){bookmark=null;}
    try{background=JSON.parse(call(storage,'FSReadText',{Path:backgroundFile})).enabled===true;}catch(_){background=false;}
    backgroundLabel();
    try{volume=call(playback,'GetVolume');}catch(_){}
    hidden=false;sleepSelected=-1;text('volume',volume+'%');refresh();poll();startPoll();return true;},
  on_timer(){if(!hidden)try{poll();}catch(e){text('status',String(e));}return true;},
  on_action(name){if(hidden)return true;try{action(name);}catch(e){text('status',String(e));if(name==='offlineSpeak'||name==='speed')text('more/feedback',String(e));}return true;},
  on_pause(){suspend();return true;},
  on_resume(){
    const next=call(audio,'GetState');
    const reuse=hidden&&next.active&&tracks.some(t=>t.path===next.path);
    hidden=false;
    if(shelfOpen)shelf(false,0);
    panel('more',false);panel('sleep',false);sleepSelected=-1;
    if(!reuse)refresh();
    poll(next);startPoll();return true;
  },
  on_stop(){
    if(hidden){try{playing=call(audio,'GetState');save();}catch(_){}}
    else suspend();
    // Single-app firmware tears down the JS UI on every app switch.
    // The native player can finish the current story without a JS timer.
    if(!background||!playing||playing.state!=='Playing'||!playing.active||
       !tracks.some(t=>t.path===playing.path)){
      try{call(audio,'Stop');}catch(_){}
    }
    return true;
  }
};
})();
