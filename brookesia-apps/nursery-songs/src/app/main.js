(function(){'use strict';
const modes=['sequence','random','repeat_one'],modeLabels=['顺序','随机','单曲'],minutes=[0,15,30,45];
const location={kind:'AppData',relative_path:'player.json'};
let gui,audio,core,device,timer,timerId,allTracks=[],collection='nursery',bookmarks={},tracks=[],index=0,rows=[],page=0,view='player',creditsFrom='player',hidden=false,cache={},state={},bookmark=null,mode='sequence',lastSaved=0,draft=0,startFresh=false;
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
 cache.__audioTheme=true;
}
function closePlayer(){
 if(!audioThemeCore)audioThemeCore=brookesia.start_service('SystemCore');
 const a=call(audioThemeCore,'GetActiveApp');
 if(a&&a.manifest&&a.manifest.id==='local.nurserysongs')call(audioThemeCore,'RequestCloseApp',{AppId:a.app_id});
}
function updateBar(s){
 const pct=s.duration>0?Math.max(1,Math.min(266,Math.round((s.position||0)*266/s.duration))):1;
 if(hidden||cache.bar===pct)return;
 call(gui,'SetBinding',{Path:'/main/player/detail/track/fill',Key:'width',Value:String(pct)});
 cache.bar=pct;
}
// AUDIO_THEME_END
function call(h,n,p){const r=JSON.parse(brookesia.call_function(h,n,JSON.stringify(p||{})));if(!r.success)throw Error(r.error||r.error_message||n);return r.data;}
function text(path,value){value=String(value);
 if(path==='player/toggle/label'&&!hidden&&cache.transportIcon!==value){
  const symbol={'暂停':'pause','停止':'stop','重试':'retry'}[value]||'play';
  call(gui,'SetViewSrc',{Path:'/main/player/toggle/symbol',Src:'player_'+symbol});
  cache.transportIcon=value;
 }
 if(path==='player/toggle/label')return;
 if(hidden||cache[path]===value)return;call(gui,'SetText',{Path:'/main/'+path,Text:value});cache[path]=value;}
function bind(path,key,value){if(key==='bg')value=audioThemeColor(value);value=String(value);const id=path+':'+key;if(hidden||cache[id]===value)return;call(gui,'SetBinding',{Path:'/main/'+path,Key:key,Value:value});cache[id]=value;}
function title(t){return t.title||t.path.slice(t.path.lastIndexOf('/')+1).replace(/\.(mp3|wav)$/i,'');}
function clock(t){
 t=Math.max(0,Math.floor(Number(t)||0));
 const pad=n=>String(n).padStart(2,'0');
 return (t>=3600?Math.floor(t/3600)+':':'')+pad(Math.floor(t/60)%60)+':'+pad(t%60);
}
function own(s){return !!s.path&&s.path.startsWith('/sdcard/audiobooks/songs/');}
function section(path){return path.startsWith('/sdcard/audiobooks/songs/lullabies/')?'lullaby':'nursery';}
function sectionName(){return collection==='lullaby'?'摇篮曲':'快乐儿歌';}
function validBookmark(value){return value&&typeof value.path==='string'&&value.path.startsWith('/sdcard/audiobooks/songs/')&&Number.isFinite(value.position)&&value.position>=0&&value.position<=86400;}
function save(){
 if(own(state)&&(state.active&&state.state!=='Loading'||state.state==='Ended'||state.state==='SleepEnded'||state.state==='Error'&&state.bytes_written))bookmarks[section(state.path)]={path:state.path,position:state.state==='Ended'?0:state.position||0};
 bookmark=bookmarks[collection]||null;
 lastSaved=Date.now();
 try{call(core,'StorageWrite',{Location:location,Data:JSON.stringify({bookmark:bookmark,bookmarks:bookmarks,collection:collection,mode:mode})});}
 catch(_){text('player/detail/count','书签未保存，请检查 SD 卡');}
}
function selectTracks(){
 tracks=allTracks.filter(t=>section(t.path)===collection);bookmark=bookmarks[collection]||null;
 const at=bookmark?tracks.findIndex(t=>t.path===bookmark.path):-1;
 index=at>=0?at:Math.max(0,Math.min(index,tracks.length-1));
 render();
}
function selectCollection(next){
 state=call(audio,'GetState');save();
 if(next!==collection&&own(state)&&state.active){call(audio,'Stop');state=call(audio,'GetState');}
 collection=next;index=0;selectTracks();startFresh=true;save();show('player');poll();
}
function refresh(){
 const list=call(audio,'ListSongs');allTracks=Array.isArray(list.tracks)?list.tracks:[];
 selectTracks();
 text('collections/nursery/label','快乐儿歌 · '+allTracks.filter(t=>section(t.path)==='nursery').length+'首');
 text('collections/lullaby/label','摇篮曲 · '+allTracks.filter(t=>section(t.path)==='lullaby').length+'首');
 if(!tracks.length)text('player/detail/count',list.mounted?'本专区暂无歌曲':'请插入 SD 卡');
}

function render(){
 const cover=collection==='lullaby'?'cover_lullaby':'cover_nursery';
 if(!hidden&&cache.cover!==cover){call(gui,'SetViewSrc',{Path:'/main/player/detail/cover',Src:cover});cache.cover=cover;}
 const night=collection==='lullaby',accent=night?'#C4B5FF':'#FFCE7B';
 bind('player/night','hidden',!night);
 for(const id of ['toggle','detail/count','detail/track/fill'])bind('player/'+id,'accent',accent);
 const name=tracks.length?title(tracks[index]):sectionName();
 bind('player/detail/title','size',name.length>8?20:name.length>6?25:32);
 text('player/detail/title',name);
 if(!hidden&&cache.mode!==mode){
  call(gui,'SetViewSrc',{Path:'/main/player/mode/icon',Src:'mode_'+mode});cache.mode=mode;
 }
 text('player/mode/label',modeLabels[modes.indexOf(mode)]);
}
function renderList(){
 text('songs/heading',sectionName());
 const pages=Math.max(1,Math.ceil(tracks.length/4));page=Math.max(0,Math.min(page,pages-1));rows=tracks.slice(page*4,page*4+4);
 for(let i=0;i<4;i++){bind('songs/row'+i,'hidden',!rows[i]);bind('songs/row'+i,'bg',page*4+i===index?'#e8c477':'#fff6e2');text('songs/row'+i+'/label',rows[i]?(page*4+i+1)+'. '+title(rows[i]):'');}
 text('songs/page',(page+1)+' / '+pages);
}
function show(next){view=next;bind('shade','hidden',next!=='player'||!state.sleep_active);for(const n of ['collections','player','songs','timer','credits'])bind(n,'hidden',n!==next);if(next==='songs')renderList();}
function random(){if(tracks.length<2)return index;const n=Math.floor(Math.random()*(tracks.length-1));return n>=index?n+1:n;}
function play(at,resume){
 if(!tracks.length){refresh();return;}
 startFresh=false;index=at;const t=tracks[index];const position=resume&&bookmark&&bookmark.path===t.path?bookmark.position||0:0;
 call(audio,'SetSpeed',{Speed:1});call(audio,'Play',{Path:t.path,Position:position});
 state=call(audio,'GetState');bookmark={path:t.path,position:position};save();show('player');render();poll();
}
function poll(){
 const next=call(audio,'GetState');
 if(modes.includes(next.song_play_mode)&&mode!==next.song_play_mode){mode=next.song_play_mode;render();}
 if(own(next)&&next.active&&section(next.path)!==collection){collection=section(next.path);selectTracks();}
 const at=own(next)?tracks.findIndex(t=>t.path===next.path):-1;
 const ended=at>=0&&own(state)&&state.path===next.path&&state.state!=='Ended'&&next.state==='Ended';
 state=next;if(at>=0&&next.active){index=at;render();}
 if(ended){
  save();if(mode==='repeat_one'){play(index,false);return;}
  if(mode==='random'){play(random(),false);return;}
  if(index+1<tracks.length){play(index+1,false);return;}
 }
 const active=own(state)&&state.active;
 const same=at===index&&at>=0;
 if(tracks.length)text('player/detail/count',same&&state.error?'播放失败':
   same&&state.state==='Goodnight'?'晚安':same&&state.state==='SleepEnded'?'定时结束':
   same&&state.state==='Ended'?'歌曲结束':sectionName()+' · '+(index+1)+' / '+tracks.length);
 const position=same?state.position:(!startFresh&&bookmark&&tracks[index]&&bookmark.path===tracks[index].path?bookmark.position:0);
 updateBar(same?state:{});
 text('player/detail/progress',clock(position));
 text('player/detail/duration',same&&state.duration?clock(state.duration):'--:--');
 text('player/toggle/label',active&&state.state!=='Paused'?'暂停':'播放');
 const d=call(device,'GetState');applyAudioTheme(d);text('header/volume',d.do_not_disturb?'静音':d.resume_volume+'%');
 text('player/sleepButton/label',state.sleep_active?clock(state.sleep_remaining_seconds):'定时');
 bind('shade','hidden',view!=='player'||!state.sleep_active);
 if((active||at>=0&&next.state==='Error'&&next.bytes_written)&&Date.now()-lastSaved>=15000)save();
}
function action(n){
 if(n==='returnHome'){closePlayer();return;}
 if(n==='nursery'||n==='lullaby'){selectCollection(n);return;}
 if(n==='collections'){save();refresh();show('collections');return;}
 if(n==='credits'||n==='sources'){creditsFrom=view;show('credits');return;}
 if(n==='creditsBack'){show(creditsFrom);return;}
 if(n==='zonesBack'){show('player');return;}
 if(n==='toggle'){state=call(audio,'GetState');if(!startFresh&&tracks[index]&&state.path===tracks[index].path&&state.active){call(audio,state.state==='Paused'?'Resume':'Pause');poll();save();}else {const resume=!startFresh;startFresh=false;play(index,resume);}return;}
 if(n==='previous'||n==='next'){if(tracks.length){save();play(mode==='random'?random():(index+(n==='next'?1:tracks.length-1))%tracks.length,false);}return;}
 if(n==='mode'){const selected=modes[(modes.indexOf(mode)+1)%modes.length];call(audio,'SetSongMode',{Mode:selected});mode=selected;save();render();return;}
 if(n==='songs'){page=Math.floor(index/4);show('songs');return;}
 if(n==='back'||n==='timerBack'){show('player');return;}
 if(n==='listPrev'||n==='listNext'){page+=(n==='listNext'?1:-1);renderList();return;}
 if(/^row[0-3]$/.test(n)){const i=Number(n.slice(3));if(rows[i])play(page*4+i,false);return;}
 if(n==='sleep'){draft=state.sleep_active?Math.max(0,minutes.indexOf(state.sleep_minutes)):0;show('timer');renderTimer();return;}
 if(/^choice[0-3]$/.test(n)){draft=Number(n.slice(6));renderTimer();return;}
 if(n==='timerConfirm'){call(audio,'SetSleepTimer',{Minutes:minutes[draft]});show('player');poll();return;}
 if(n==='lock'){save();call(device,'LockScreen');}
}
function renderTimer(){for(let i=0;i<4;i++)bind('timer/choice'+i,'bg',draft===i?'#e8c477':'#fff6e2');}
globalThis.brookesia_app={
 on_start(){
  gui=brookesia.start_service('SystemGui');audio=brookesia.start_service('Audiobook');core=brookesia.start_service('SystemCore');device=brookesia.start_service('DeviceModes');timer=brookesia.start_service('SystemTimer');
  hidden=false;cache={};
  for(const n of ['returnHome','zonesBack','sources','collections','nursery','lullaby','credits','creditsBack','toggle','previous','next','mode','songs','back','timerBack','listPrev','listNext','row0','row1','row2','row3','sleep','choice0','choice1','choice2','choice3','timerConfirm','lock'])call(gui,'SubscribeAction',{Action:n});
  bookmarks={};
  try{
   const saved=JSON.parse(call(core,'StorageRead',{Location:location}));
   for(const key of ['nursery','lullaby']){
    const value=saved.bookmarks&&saved.bookmarks[key];
    if(validBookmark(value)&&section(value.path)===key)bookmarks[key]=value;
   }
   if(validBookmark(saved.bookmark)&&!bookmarks[section(saved.bookmark.path)])bookmarks[section(saved.bookmark.path)]=saved.bookmark;
   if(saved.collection==='nursery'||saved.collection==='lullaby')collection=saved.collection;
   if(modes.includes(saved.mode))mode=saved.mode;
  }catch(_){}
  state=call(audio,'GetState');refresh();show('player');poll();timerId=call(timer,'StartPeriodic',{Name:'nursery-songs',IntervalMs:1000});return true;
 },
 on_action(n){try{action(n);}catch(e){show('player');text('player/detail/count',String(e.message||e));}return true;},
 on_timer(){if(!hidden)try{poll();}catch(e){text('player/detail/count',String(e.message||e));}return true;},
 on_pause(){try{save();}catch(_){}hidden=true;return true;},
 on_resume(){hidden=false;cache={};refresh();show(view);poll();return true;},
 on_stop(){try{save();}catch(_){}try{if(own(call(audio,'GetState')))call(audio,'Stop');}catch(_){}try{if(timerId)call(timer,'Stop',{TimerId:timerId});}catch(_){}hidden=true;return true;}
};
})();
