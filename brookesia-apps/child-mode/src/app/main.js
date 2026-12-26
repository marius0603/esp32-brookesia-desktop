(function(){
'use strict';
let gui,policy,timer,timerId=0,token='',pin='',first='',purpose='',page='gate',hidden=false,state={},cache={},idleTicks=0,assistantArmed=0,notice='';
const appOptions=[
 ['book','听书','allow_audiobook'],['songs','儿歌','allow_songs'],['radio','电台','allow_radio'],
 ['weather','天气','allow_weather'],['clock','时钟','allow_clock'],['assistant','小马助手','allow_assistant'],
 ['learning','学习/迷宫','allow_learning']
];
let stations=[],stationPage=0;
const stationRows=4;
function call(h,name,args){const pinWork=h===policy&&['SetupPin','VerifyPin','ChangePin'].indexOf(name)>=0;
 const r=JSON.parse(brookesia.call_function(h,name,JSON.stringify(args||{}),pinWork?15000:3000));if(!r.success)throw new Error(r.error||r.error_message||name);return r.data;}
function text(path,value){value=String(value);if(hidden||cache[path]===value)return;call(gui,'SetText',{Path:'/main/'+path,Text:value});cache[path]=value;}
function show(next){call(gui,'SetBindings',{Updates:['gate','control','apps','times','channels'].map(p=>({Path:'/main/'+p,Key:'hidden',Value:p===next?'false':'true'}))});page=next;}
function message(s){text('status',s);}
function read(){state=call(policy,'GetState');return state;}
function lock(){if(token)try{call(policy,'Lock',{Token:token});}catch(_){}token='';pin='';first='';purpose='';notice='';idleTicks=0;show('gate');render();}
function renderChannels(){
 const approved=state.radio_allowed_stations;
 const pages=Math.max(1,Math.ceil(stations.length/stationRows));
 const updates=[];
 message('已选 '+approved.length+' 个频道');
 for(let i=0;i<stationRows;i++){
  const station=stations[stationPage*stationRows+i],path='channels/channel'+i;
  updates.push({Path:'/main/'+path,Key:'hidden',Value:station?'false':'true'});
  if(station)text(path+'/label',station.name+'  '+(approved.includes(station.id)?'已允许':'未允许'));
 }
 call(gui,'SetBindings',{Updates:updates});
 text('channels/channel_next/label',pages>1?'下一页 '+(stationPage+1)+'/'+pages:'第 1 页');
}
function render(){
 text('title',page==='gate'?'家长验证':page==='channels'?'电台白名单':page==='times'?'休息时间':page==='apps'?'应用管理':'儿童模式');
 if(page==='gate'){
  text('gate/dots',pin?new Array(pin.length+1).join('* '):'------');
  let prompt=purpose==='change'?(first?'再次输入新 PIN':'设置新的六位 PIN'):
      state.configured?'输入家长 PIN 后点确定':first?'再输入一次相同 PIN 后点确定':'首次使用：设置六位 PIN';
  if(state.locked_seconds>0)prompt='请 '+state.locked_seconds+' 秒后再试';
  message(notice||prompt);return;
 }
 if(page==='channels'){renderChannels();return;}
 message(state.resting?'当前处于休息限制':state.enabled?'家长管理':'家长模式 · 完整桌面');
 text('control/mode/label',state.enabled?'已开启':'已关闭');
 text('control/volume',state.max_volume+'%');
 text('control/limit',state.daily_minutes?state.daily_minutes+' 分钟':'不限时');
 const remaining = Math.max(0, Math.ceil(state.remaining_seconds / 60));
 const duration = state.daily_minutes;
 const usage = state.enabled ? (duration ? '今日还可使用 '+remaining+' / '+duration+' 分钟' : '今日时长不限') : '开启后应用使用限制';
 text('control/summary/usage',usage);
 const width = state.enabled && duration ? Math.max(1, Math.min(398, Math.round(398 * remaining / duration))) : 1;
 const appearance = state.enabled+':'+width;
 if (page==='control' && cache.appearance!==appearance) {
  call(gui,'SetBindings',{Updates:[
   {Path:'/main/control/mode',Key:'fill',Value:state.enabled?'#273721':'#1B271F'},
   {Path:'/main/control/mode/label',Key:'ink',Value:state.enabled?'#D5F588':'#A7B2A9'},
   {Path:'/main/control/summary/track/fill',Key:'width',Value:String(width)}
  ]});
  cache.appearance=appearance;
 }
 for(const [action,label,key] of appOptions)
   text('apps/'+action+'/label',label+'：'+(state[key]?'允许':'关闭'));
 text('apps/channels/label','频道白名单 '+state.radio_allowed_stations.length);
 text('times/night/label','夜间休息：'+(state.night_enabled?'开启':'关闭'));
 text('times/start',('0'+state.night_start).slice(-2)+':00');
 text('times/end',('0'+state.night_end).slice(-2)+':00');
 if(page==='times'&&state.night_enabled&&!state.clock_ready)message('时间未同步，儿童应用暂时休息');
}
function save(settings){call(policy,'Configure',{Token:token,Settings:settings});read();render();}
function submit(){
 if(pin.length!==6){message('请输入六位数字');return;}
 message('正在校验，请稍候…');
 if(!state.configured||purpose==='change'){
  if(!first){first=pin;pin='';render();return;}
  if(pin!==first){pin='';first='';notice='两次 PIN 不同，请重新设置';render();return;}
  if(purpose==='change')call(policy,'ChangePin',{Token:token,Pin:pin});
  else token=call(policy,'SetupPin',{Pin:pin}).token;
 }else token=call(policy,'VerifyPin',{Pin:pin}).token;
 pin='';first='';purpose='';idleTicks=0;read();show('control');render();
}
function action(name){
 idleTicks=0;notice='';
 if(page==='gate'){
  if(/^digit[0-9]$/.test(name)){if(pin.length<6)pin+=name.slice(5);render();}
  else if(name==='erase'){pin=pin.slice(0,-1);render();}
  else if(name==='enter')submit();return;
 }
 if(name==='lock'){lock();return;}
 if(name==='mode')save({enabled:!state.enabled});
 else if(name==='apps'){show('apps');render();}
 else if(name==='channels'&&page==='apps'){
  stations=call(policy,'GetRadioStations').stations;stationPage=0;show('channels');render();
 }
 else if(name==='back_channels'&&page==='channels'){show('apps');render();}
 else if(name==='channel_next'&&page==='channels'){
  stationPage=(stationPage+1)%Math.max(1,Math.ceil(stations.length/stationRows));renderChannels();
 }
 else if(/^channel[0-3]$/.test(name)&&page==='channels'){
  const station=stations[stationPage*stationRows+Number(name.slice(7))];
  if(!station)return;
  const approved=state.radio_allowed_stations;
  save({radio_allowed_stations:approved.includes(station.id)?approved.filter(id=>id!==station.id):approved.concat(station.id)});
 }
 else if(name==='time'){show('times');render();}
 else if(name==='back_apps'||name==='back_time'){show('control');render();}
 else if(name==='change'){pin='';first='';purpose='change';show('gate');render();}
 else if(name==='reset'){call(policy,'ResetUsage',{Token:token});read();render();message('今日时长已重置');}
 else if(name==='night')save({night_enabled:!state.night_enabled});
 else if(name==='volume_minus'||name==='volume_plus')save({max_volume:Math.max(10,Math.min(100,state.max_volume+(name==='volume_plus'?10:-10)))});
 else if(name==='limit_minus'||name==='limit_plus'){
  const choices=[0,10,20,30,45,60,90,120];let i=choices.indexOf(state.daily_minutes);if(i<0)i=3;
  save({daily_minutes:choices[(i+(name==='limit_plus'?1:choices.length-1))%choices.length]});
 }else if(name.indexOf('start_')===0||name.indexOf('end_')===0){
  const key=name.indexOf('start_')===0?'night_start':'night_end';const v=(state[key]+(name.endsWith('_plus')?1:23))%24;
  const params={};params[key]=v;save(params);
 }else{
  const option=appOptions.find(option=>option[0]===name);
  if(option&&page==='apps'){
   if(name==='assistant'&&!state.allow_assistant){
    if(!assistantArmed||Date.now()-assistantArmed>8000){assistantArmed=Date.now();message('再次点击开启：语音会上传小智');return;}
    assistantArmed=0;
   }
   const key=option[2];save({[key]:!state[key]});
  }
 }
}
globalThis.brookesia_app={
 on_start(){hidden=false;cache={};gui=brookesia.start_service('SystemGui');policy=brookesia.start_service('ChildMode');timer=brookesia.start_service('SystemTimer');
  const actions=['erase','enter','mode','apps','time','lock','back_apps','back_time','change','reset','night','channels','back_channels','channel_next',...appOptions.map(option=>option[0]),'volume_minus','volume_plus','limit_minus','limit_plus','start_minus','start_plus','end_minus','end_plus'];
  for(let i=0;i<10;i++)actions.push('digit'+i);
  for(let i=0;i<stationRows;i++)actions.push('channel'+i);
  for(const a of actions)call(gui,'SubscribeAction',{Action:a});
  token='';pin='';first='';purpose='';notice='';idleTicks=0;read();show('gate');render();timerId=call(timer,'StartPeriodic',{Name:'child-mode',IntervalMs:1000});return true;
 },
 on_action(name){try{action(name);}catch(e){pin='';first='';notice=String(e.message||e);if(/timeout|超时/i.test(notice))notice='校验等待超时，请稍后再试';if(notice.indexOf('重新验证')>=0){token='';purpose='';show('gate');}try{read();render();}catch(_){}message(notice);}return true;},
 on_timer(){if(hidden)return true;try{if(token&&++idleTicks>=45)lock();else if(page==='gate'){read();render();}}catch(_){}return true;},
 on_pause(){try{lock();}catch(_){}hidden=true;return true;},
 on_resume(){hidden=false;cache={};read();show('gate');render();return true;},
 on_stop(){try{lock();}catch(_){}try{if(timerId)call(timer,'Stop',{TimerId:timerId});}catch(_){}hidden=true;token='';pin='';first='';return true;}
};
})();
