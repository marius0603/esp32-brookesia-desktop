(function () {
'use strict';
let wifi,link=null,actionError='',reconnect=true;
let gui, assistant, pcAssistant, cloudAssistant, storage, backend='pc', audio, modes, timer, timerId=0, hidden=false, cache={}, state={}, volume=20;
function call(h,name,args){const r=JSON.parse(brookesia.call_function(h,name,JSON.stringify(args||{})));if(!r.success)throw new Error(r.error||r.error_message||name);return r.data;}
const paths={status:'header/state/status',user:'conversation/user',answer:'conversation/answer',welcome:'conversation/welcome',volume:'header/volume','backend/label':'controls/backend/label'};
function text(id,value){value=String(value||'');if(hidden||cache[id]===value)return;call(gui,'SetText',{Path:'/main/'+(paths[id]||id),Text:value});cache[id]=value;}
function bind(path,key,value){const id=path+':'+key;value=String(value);if(hidden||cache[id]===value)return;call(gui,'SetBinding',{Path:'/main/'+path,Key:key,Value:value});cache[id]=value;}
function truncate(s,n){s=String(s||'');return s.length>n?s.slice(0,n-1)+'…':s;}
// The artwork only changes at phase transitions. Animate five short bars in one GUI call.
function pulse(phase,level){
  if(cache.phase!==phase){
    call(gui,'SetViewSrc',{Path:'/main/conversation/orb',Src:'ui_orb_'+phase});
    cache.phase=phase;
  }
  const time=Date.now()/1000,updates=[];
  for(let i=0;i<5;i++){
    const peak=1-Math.abs(i-2)*.24;
    let a=peak*(.34+.16*Math.sin(time*2.7));
    if(phase==='listen')a=peak*Math.min(1,level/80)*(.8+.2*Math.sin(i+time*5));
    if(phase==='think')a=.15+.5*(.5+.5*Math.cos(time*4-i*1.5));
    if(phase==='speak')a=peak*(.62+.36*Math.sin(time*6+i*2));
    const h=8+2*Math.round(21*a),id='bar'+i;
    if(cache[id]===h)continue;
    const Path='/main/conversation/'+id;
    updates.push({Path,Key:'y',Value:String(74-h/2)},{Path,Key:'h',Value:String(h)});
  }
  if(updates.length){
    call(gui,'SetBindings',{Updates:updates});
    for(const u of updates)if(u.Key==='h')cache[u.Path.slice(-4)]=Number(u.Value);
  }
}
function poll(){
  try{link=call(wifi,'GetGeneralState');}catch(_){link=null;}
  state=call(assistant,'GetState')||{};
  const statuses={Idle:'等待连接',Connecting:'连接中',Ready:'就绪',Starting:'准备中',Listening:'聆听中',Uploading:'上传中',Thinking:'思考中',Speaking:'回答中',Activation:'待激活',Error:'服务不可用',Closing:'断开中',Stopping:'断开中',Recognizing:'识别中'};
  text('backend/label',backend==='pc'?'电脑模式':'小智模式');
  const activation=state.state==='Activation',error=actionError||state.error||((state.state==='Error'||(state.stack_limit_hit&&state.state==='Ready'))?state.message:'');
  const offline=link!==null&&link!=='Connected'&&link!=='Connecting';
  text('status',offline?'未联网':link==='Connecting'?'连接中':link===null||error?'服务不可用':statuses[state.state]||(state.channel?'就绪':'连接中'));
  const listen=state.state==='Listening';
  const phase=error||offline?'ready':listen?'listen':state.state==='Speaking'?'speak':
    ['Thinking','Uploading','Recognizing','Starting'].includes(state.state)?'think':'ready';
  const hasConversation=Boolean(activation||error||(!listen&&(state.user_text||state.answer)));
  const level=Math.min(100,Math.max(0,Number(state.level)||0));
  text('user',activation?'激活码 '+(state.activation_code||'--'):state.user_text?'你：'+truncate(state.user_text,28):'');
  text('answer',truncate(error||(activation?'xiaozhi.me':state.answer),42));
  text('welcome',offline?'未联网':listen?'我在听':state.state==='Thinking'?'让我想一想':phase==='think'?'正在处理':'你好，我是小马。');
  bind('conversation/welcome','hidden',hasConversation);
  for(const name of ['user','divider','answer'])bind('conversation/'+name,'hidden',!hasConversation);
  bind('header/state/dot','color',error?'#ef929b':state.channel?'#78dfbb':'#e2c283');
  text('controls/talk/label',state.state==='Listening'?'发送':state.state==='Starting'?'准备中':state.state==='Uploading'?'上传中':activation?'待激活':!state.active?(error&&link==='Connected'?'重试':'连接'):!state.channel?'取消连接':'说话');
  volume=call(audio,'GetVolume');
  const sound=call(modes,'GetState');
  text('volume',sound.do_not_disturb?'静音':volume+'%');
  bind('meter','hidden',!listen);
  if(cache.listening!==listen){
    call(gui,'SetViewSrc',{Path:'/main/controls/talk/icon',Src:listen?'ui_send':'ui_mic'});
    cache.listening=listen;
  }
  pulse(phase,level);
  const width=listen?Math.round(level*3.6):0;
  if(cache.level!==width&&!hidden){call(gui,'SetBinding',{Path:'/main/meter/fill',Key:'width',Value:String(width)});cache.level=width;}
}
function invoke(name){actionError='';call(assistant,name);poll();}
function connect(){if(link==='Connected'&&!state.active)invoke('Connect');}
function action(name){
  if(name==='backend'){
    if(state.active)call(assistant,'Disconnect');
    backend=backend==='pc'?'xiaozhi':'pc';assistant=backend==='pc'?pcAssistant:cloudAssistant;cache={};
    try{call(storage,'FSWriteText',{Path:'/littlefs/voice-assistant-backend.json',Data:JSON.stringify({backend})});}catch(_){}
    actionError='';reconnect=true;poll();connect();return;
  }
  if(name==='talk'){
    if(state.state==='Starting'||state.state==='Uploading'||state.state==='Activation'||state.state==='Stopping')return;
    if(state.active&&!state.channel){reconnect=false;invoke('Disconnect');return;}
    if(link!=='Connected')return;
    if(state.state==='Listening')invoke('StopListening');
    else if(state.channel)invoke('StartListening');
    else {reconnect=true;connect();}
  }
}
globalThis.brookesia_app={
  on_start(){
    hidden=false;cache={};actionError='';reconnect=true;wifi=brookesia.start_service('Wifi');gui=brookesia.start_service('SystemGui');pcAssistant=brookesia.start_service('LocalVoice');cloudAssistant=brookesia.start_service('VoiceAssistant');storage=brookesia.start_service('Storage');
    backend='pc';try{const saved=JSON.parse(call(storage,'FSReadText',{Path:'/littlefs/voice-assistant-backend.json'}));if(saved.backend==='xiaozhi')backend='xiaozhi';}catch(_){}
    assistant=backend==='pc'?pcAssistant:cloudAssistant;
    audio=brookesia.start_service('AudioPlayback');modes=brookesia.start_service('DeviceModes');timer=brookesia.start_service('SystemTimer');
    for(const name of ['talk','backend'])call(gui,'SubscribeAction',{Action:name});
    try{volume=call(audio,'GetVolume');}catch(_){}
    // Leaving the audiobook screen already saved its bookmark; release its codec worker.
    try{const book=brookesia.start_service('Audiobook');if(call(book,'GetState').active)call(book,'Stop');}catch(_){}
    poll();
    try{connect();}catch(e){actionError=String(e.message||e);poll();}
    timerId=call(timer,'StartPeriodic',{Name:'voice-assistant',IntervalMs:250});return true;
  },
  on_timer(){if(!hidden)try{
    const previous=link;poll();
    if(reconnect && previous!=='Connected' && link==='Connected')connect();
  }catch(_){text('status','服务不可用');}return true;},
  on_action(name){try{action(name);}catch(e){actionError=String(e.message||e);text('status','服务不可用');}return true;},
  on_pause(){hidden=true;try{call(assistant,'Disconnect');}catch(_){}return true;},
  on_resume(){hidden=false;cache={};actionError='';reconnect=true;poll();try{connect();}catch(e){actionError=String(e.message||e);poll();}return true;},
  on_stop(){try{call(assistant,'Disconnect');}catch(_){}try{if(timerId)call(timer,'Stop',{TimerId:timerId});}catch(_){}timerId=0;return true;}
};
})();
