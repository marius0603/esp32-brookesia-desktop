(function(){'use strict';
const categories=['儿童','音乐','资讯','收藏'],timerOptions=[0,15,30,45];
let gui,storage,audio,modes,wifi,timer,waveTimer=0,phase=0,stations=[],current=0,category='儿童',favorites=[],minutes=0,draft=0,page=0,rows=[],available=[],hidden=false,screen='player',state={},cache={};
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
 if(a&&a.manifest&&a.manifest.id==='local.radio')call(audioThemeCore,'RequestCloseApp',{AppId:a.app_id});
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
function bind(path,key,value){if(key==='bg')value=audioThemeColor(value);value=String(value);const k=path+':'+key;if(hidden||cache[k]===value)return;call(gui,'SetBinding',{Path:'/main/'+path,Key:key,Value:value});cache[k]=value;}
function save(){try{call(storage,'FSWriteText',{Path:'/littlefs/radio-settings.json',Data:JSON.stringify({station:stations[current].id,favorites:favorites})});return true;}catch(_){text('player/status','设置保存失败');}}
function show(next){screen=next;for(const p of ['player','stations','timer'])bind(p,'hidden',p!==next);if(next==='stations')renderList();if(next==='timer'){draft=minutes;renderTimer();}}
function connecting(){return state.active&&!state.paused&&(state.network_pending||['Offline','Connecting','Buffering','Reconnecting'].includes(state.state));}
function waveform(){
 if(hidden||screen!=='player')return;
 const frame=waveTimer?1+(phase++%8):0;
 if(cache.wave===frame)return;
 call(gui,'SetViewSrc',{Path:'/main/player/wave',Src:'ui_wave'+frame});
 cache.wave=frame;
}
function animate(active){
 if(active&&!waveTimer){waveTimer=call(timer,'StartPeriodic',{Name:'wave',IntervalMs:160});}
 if(!active&&waveTimer){call(timer,'Stop',{TimerId:waveTimer});waveTimer=0;}
 if(!active||cache.wave===undefined)waveform();
}
function renderPlayer(){const s=available.includes(current)?stations[current]:null;
 const title=s?(s.display_name||s.name):'暂无可播放频道',fav=!!s&&favorites.includes(s.id);
 bind('player/detail/title','size',title.length>12?24:title.length>6?27:32);
 text('player/detail/title',title);text('player/detail/meta',s?s.group+'频道':'请检查频道授权');
 if(cache.fav!==fav){
  call(gui,'SetViewSrc',{Path:'/main/player/favorite/icon',Src:fav?'ui_star_on':'ui_star'});
  text('player/favorite/label',fav?'已收藏':'收藏');cache.fav=fav;
 }
 text('player/toggle/label',connecting()?'停止':state.active&&!state.paused?'暂停':state.state==='Error'?'重试':'播放');text('player/timer/label',state.sleep_active?Math.ceil(state.sleep_remaining_seconds/60)+'分钟':'定时');}
function filteredStations(){
 return available.map(i=>({s:stations[i],i:i})).filter(r=>category==='收藏'?favorites.includes(r.s.id):r.s.group===category);
}
function renderList(){
 const filtered=filteredStations();
 const pages=Math.max(1,Math.ceil(filtered.length/3));page=Math.min(page,pages-1);rows=filtered.slice(page*3,page*3+3);
 for(let i=0;i<4;i++)bind('stations/cat'+i,'bg',categories[i]===category?'#e5ad70':'#f4e7d4');
 for(let i=0;i<3;i++){bind('stations/row'+i,'hidden',!rows[i]);if(rows[i]){const r=rows[i];text('stations/row'+i+'/name',r.s.display_name||r.s.name);text('stations/row'+i+'/sub',r.s.sub);text('stations/row'+i+'/symbol',r.s.symbol);bind('stations/row'+i,'bg',r.i===current?'#ffedcf':'#fffaf1');}}
 text('stations/footer/label',!filtered.length?'本分类暂无频道':pages>1?'下一页 '+(page+1)+'/'+pages:'中文优先 · 英语已标注');
}
function renderTimer(){for(let i=0;i<timerOptions.length;i++)bind('timer/choice'+i,'bg',timerOptions[i]===draft?'#ffebc7':'#fffaf1');text('timer/note',draft?draft+'分钟后停止播放':'持续收听，不自动停止');}
function play(index){
 if(!available.includes(index))throw Error('请家长检查电台和频道白名单');
 call(audio,'Play',{Station:stations[index].id});current=index;if(minutes)call(audio,'SetSleepTimer',{Minutes:minutes});save();show('player');poll();}
function move(step){if(!available.length)return;const group=stations[current].group;const list=available.filter(i=>category==='收藏'?favorites.includes(stations[i].id):stations[i].group===group);if(!list.length)return;let at=list.indexOf(current);if(at<0)at=step>0?-1:0;play(list[(at+step+list.length)%list.length]);}
function poll(){
 state=call(audio,'GetState');
 const allowed=state.available_stations;
 const next=stations.map((_,i)=>i).filter(i=>allowed.includes(stations[i].id));
 const changed=next.join(',')!==available.join(',');
 available=next;
 const at=stations.findIndex(s=>s.id===state.station);
 if(available.includes(at)&&state.active)current=at;
 if(!available.includes(current))current=available.length?available[0]:-1;
 if(changed&&screen==='stations')renderList();
 const labels={Idle:'准备播放',Offline:'未联网',Connecting:'连接中',Buffering:'连接中',Playing:'直播中',Paused:'已暂停',Reconnecting:'连接中',TimerEnded:'定时结束',Error:'服务不可用'};
 let netStatus;
 try {
  const link=call(wifi,'GetGeneralState');
  netStatus=link==='Connected'?'':link==='Connecting'?'连接中':'未联网';
 } catch (_) {netStatus='服务不可用';}
 text('player/detail/connection',netStatus||'Wi-Fi 已连接');
 text('player/status',!available.length?'未授权':netStatus?'等待联网':
   state.error?'服务不可用':connecting()?'连接中':labels[state.state]||'');
 const mode=call(modes,'GetState');applyAudioTheme(mode);text('player/volume',mode.do_not_disturb?'静音':mode.resume_volume+'%');
 if(!state.sleep_active&&(state.state==='TimerEnded'||state.state==='Idle'))minutes=0;
 renderPlayer();
 animate(!netStatus&&screen==='player'&&available.includes(current)&&state.active&&!state.paused&&state.state==='Playing');
}
function action(name){
 if(name==='returnHome'){closePlayer();return;}
 if(name==='favorite'){
  if(!available.includes(current))return;
  const id=stations[current].id,old=favorites;
  favorites=old.includes(id)?old.filter(x=>x!==id):old.concat(id);
  if(!save())favorites=old;
  if(category==='收藏'&&!favorites.includes(id))category=stations[current].group;
  renderPlayer();return;
 }
 if(name==='stations'||name==='favorites'){
  category=name==='favorites'?'收藏':available.includes(current)?stations[current].group:'儿童';
  page=0;show('stations');return;
 }if(name==='back'||name==='timerBack'){show('player');return;}if(name==='timer'){show('timer');return;}
 if(name.indexOf('cat')===0){category=categories[Number(name.slice(3))];page=0;renderList();return;}
 if(name.indexOf('row')===0){const r=rows[Number(name.slice(3))];if(r)play(r.i);return;}
 if(name.indexOf('choice')===0){draft=timerOptions[Number(name.slice(6))];renderTimer();return;}
 if(name==='timerConfirm'){call(audio,'SetSleepTimer',{Minutes:draft});minutes=draft;show('player');poll();return;}
 if(name==='listNext'){page++;const n=filteredStations().length;if(page*3>=n)page=0;renderList();return;}
 if(name==='lockScreen'){call(modes,'LockScreen');return;}
 if(name==='previous'){move(-1);return;}if(name==='next'){move(1);return;}
 if(name==='toggle'){state=call(audio,'GetState');if(state.active){call(audio,connecting()?'Stop':state.paused?'Resume':'Pause');poll();}else play(current);}
}
globalThis.brookesia_app={
 on_start(){gui=brookesia.start_service('SystemGui');storage=brookesia.start_service('Storage');audio=brookesia.start_service('Radio');modes=brookesia.start_service('DeviceModes');wifi=brookesia.start_service('Wifi');timer=brookesia.start_service('SystemTimer');
  available=[];current=0;
  try{stations=JSON.parse(call(storage,'FSReadText',{Path:'/littlefs/apps/local.radio/app/catalog.json'}));}catch(_){stations=JSON.parse(call(storage,'FSReadText',{Path:'/sdcard/apps/local.radio/app/catalog.json'}));}
  try{const saved=JSON.parse(call(storage,'FSReadText',{Path:'/littlefs/radio-settings.json'}));favorites=Array.isArray(saved.favorites)?saved.favorites.filter(id=>stations.some(s=>s.id===id)):[];const at=stations.findIndex(s=>s.id===saved.station);if(at>=0)current=at;}catch(_){}
  const actions=['favorite','favorites','returnHome','stations','back','timerBack','timer','timerConfirm','listNext','lockScreen','previous','next','toggle','cat0','cat1','cat2','cat3','row0','row1','row2','choice0','choice1','choice2','choice3'];
  for(const n of actions)call(gui,'SubscribeAction',{Action:n});hidden=false;cache={};show('player');poll();call(timer,'StartPeriodic',{Name:'radio',IntervalMs:1000});return true;},
 on_action(name){try{action(name);}catch(e){if(screen==='stations')show('player');text('player/status',String(e));if(screen==='timer')text('timer/note',String(e));}return true;},
 on_timer(id,name){if(!hidden)try{if(name==='wave'){if(waveTimer)waveform();}else poll();}catch(_){text('player/status','服务不可用');}return true;},
 on_pause(){hidden=true;animate(false);return true;},
 on_resume(){hidden=false;cache={};show(screen);poll();return true;},
 on_stop(){hidden=true;animate(false);try{call(audio,'Stop');}catch(_){}return true;}
};
})();
