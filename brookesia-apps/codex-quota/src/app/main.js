(function () {
'use strict';
let gui, storage, timer, lastBridge = 0, received = 0, rendered = 0, data = null, paused = false;
let fxTimer=0, frames=0, isStale=true, cache={}, primaryUsed=null, secondaryUsed=null;
let requestId='', requestAt=0, responded=false, fresh=false, quotaTimer=0;
let reason='', absolute=false, trendOpen=false, trendKey='';
const HISTORY='/littlefs/quota-week.json', kinds=['primary','secondary'];
let week={v:1,days:[],last:{}};
let nextFetch=0, failures=0, replyKey='';
const RETRY_DELAYS=[5000,15000];
const REQUEST_MS=60000, RESPONSE_MS=15000;
const PAC_TRAVEL=358;
// QUOTA_THEME_BEGIN
const themePalettes={"dark":{"root":"#0b1019","card":"#172232","edge":"#2a3648","ink":"#edf2f8","muted":"#a6b4c7","track":"#0c1420","gold":"#9dd6ff","mint":"#8ce9c6","pill":"#172a28","status":"#91dfbb"},"light":{"root":"#f5eddf","card":"#fffaf2","edge":"#dfd0b7","ink":"#453b31","muted":"#7d6b58","track":"#f0e5d2","gold":"#a86c12","mint":"#197e70","pill":"#e1eddb","status":"#35704e"}};
const themeNodes=[["/main","themebgColor","root"],["/main/sync","themebgColor","pill"],["/main/sync/status","themetextColor","status"],["/main/sync/refresh","themetextColor","status"],["/main/card_primary","themebgColor","card"],["/main/card_primary","themeborderColor","edge"],["/main/card_primary/label_primary","themetextColor","ink"],["/main/card_primary/primary","themetextColor","gold"],["/main/card_primary/unit_primary","themetextColor","gold"],["/main/card_primary/divider","themebgColor","edge"],["/main/card_primary/clock","themeborderColor","muted"],["/main/card_primary/clock/hour","themebgColor","muted"],["/main/card_primary/clock/minute","themebgColor","muted"],["/main/card_primary/days_primary","themetextColor","muted"],["/main/card_primary/reset_primary","themetextColor","ink"],["/main/card_primary/track_primary","themebgColor","track"],["/main/card_primary/track_primary/d0","themebgColor","gold"],["/main/card_primary/track_primary/d1","themebgColor","gold"],["/main/card_primary/track_primary/d2","themebgColor","gold"],["/main/card_primary/track_primary/d3","themebgColor","gold"],["/main/card_primary/track_primary/d4","themebgColor","gold"],["/main/card_primary/track_primary/d5","themebgColor","gold"],["/main/card_primary/track_primary/d6","themebgColor","gold"],["/main/card_primary/track_primary/d7","themebgColor","gold"],["/main/card_primary/track_primary/d8","themebgColor","gold"],["/main/card_primary/track_primary/d9","themebgColor","gold"],["/main/card_primary/track_primary/d10","themebgColor","gold"],["/main/card_primary/track_primary/d11","themebgColor","gold"],["/main/card_primary/track_primary/d12","themebgColor","gold"],["/main/card_primary/track_primary/d13","themebgColor","gold"],["/main/card_primary/track_primary/d14","themebgColor","gold"],["/main/card_primary/track_primary/d15","themebgColor","gold"],["/main/card_primary/track_primary/d16","themebgColor","gold"],["/main/card_primary/track_primary/d17","themebgColor","gold"],["/main/card_primary/track_primary/d18","themebgColor","gold"],["/main/card_primary/track_primary/d19","themebgColor","gold"],["/main/card_secondary","themebgColor","card"],["/main/card_secondary","themeborderColor","edge"],["/main/card_secondary/label_secondary","themetextColor","ink"],["/main/card_secondary/secondary","themetextColor","mint"],["/main/card_secondary/unit_secondary","themetextColor","mint"],["/main/card_secondary/divider","themebgColor","edge"],["/main/card_secondary/clock","themeborderColor","muted"],["/main/card_secondary/clock/hour","themebgColor","muted"],["/main/card_secondary/clock/minute","themebgColor","muted"],["/main/card_secondary/days_secondary","themetextColor","muted"],["/main/card_secondary/reset_secondary","themetextColor","ink"],["/main/card_secondary/track_secondary","themebgColor","track"],["/main/card_secondary/track_secondary/d0","themebgColor","mint"],["/main/card_secondary/track_secondary/d1","themebgColor","mint"],["/main/card_secondary/track_secondary/d2","themebgColor","mint"],["/main/card_secondary/track_secondary/d3","themebgColor","mint"],["/main/card_secondary/track_secondary/d4","themebgColor","mint"],["/main/card_secondary/track_secondary/d5","themebgColor","mint"],["/main/card_secondary/track_secondary/d6","themebgColor","mint"],["/main/card_secondary/track_secondary/d7","themebgColor","mint"],["/main/card_secondary/track_secondary/d8","themebgColor","mint"],["/main/card_secondary/track_secondary/d9","themebgColor","mint"],["/main/card_secondary/track_secondary/d10","themebgColor","mint"],["/main/card_secondary/track_secondary/d11","themebgColor","mint"],["/main/card_secondary/track_secondary/d12","themebgColor","mint"],["/main/card_secondary/track_secondary/d13","themebgColor","mint"],["/main/card_secondary/track_secondary/d14","themebgColor","mint"],["/main/card_secondary/track_secondary/d15","themebgColor","mint"],["/main/card_secondary/track_secondary/d16","themebgColor","mint"],["/main/card_secondary/track_secondary/d17","themebgColor","mint"],["/main/card_secondary/track_secondary/d18","themebgColor","mint"],["/main/card_secondary/track_secondary/d19","themebgColor","mint"]];
// QUOTA_THEME_END
let core, theme='dark';
function applyTheme(){
  try{if(!core)core=brookesia.start_service('SystemCore');theme=call(core,'GetEnvironment').theme_id==='dark'?'dark':'light';}catch(_){theme='dark';}
  const palette=themePalettes[theme];
  const updates=themeNodes.map(n=>binding(n[0],n[1],palette[n[2]]));
  updates.push(binding('/main/lastSync','muted',palette.muted));
  for(const [kind,color] of [['primary','gold'],['secondary','mint']]){
    updates.push(binding('/main/card_'+kind+'/trend',color,palette[color]));
    delete cache[kind+'Color'];
  }
  call(gui,'SetBindings',{Updates:updates});
  trendKey='';
}
function percent(id,used){
  const remaining=used===null?null:100-used;
  const color=remaining!==null&&remaining<=10?(theme==='dark'?'#ff8088':'#bf2f42'):
    remaining!==null&&remaining<=20?(theme==='dark'?'#ffbe54':'#a25000'):
    themePalettes[theme][id==='primary'?'gold':'mint'];
  if(cache[id+'Color']!==color){
    call(gui,'SetBindings',{Updates:[id,'unit_'+id].map(k=>binding(textPath(k),'themetextColor',color))});
    cache[id+'Color']=color;
  }
  const value=used===null?'--':String(Number((100-used).toFixed(1)));
  const size=value.length<=2?72:value.length<=3?52:value.length<=4?40:32;
  if(cache[id+'Size']!==size){call(gui,'SetBindings',{Updates:[binding(textPath(id),'fontSize',size)]});cache[id+'Size']=size;}
  const changed=cache[id]!==value;
  text(id,value);
  if(changed){
    let width=value.length*size*0.55;
    try{const frame=call(gui,'GetViewFrame',{Path:textPath(id)});if(frame&&frame.width>0)width=frame.width;}catch(_){}
    const x=Math.min(178,18+Math.ceil(width)+4);
    call(gui,'SetBindings',{Updates:[binding(textPath('unit_'+id),'x',x)]});cache[id+'UnitX']=x;
  }
}
function dayOf(ts){return Math.floor((ts+28800)/86400);}
function stamp(ts,date){
  const d=new Date((ts+28800)*1000),pad=n=>String(n).padStart(2,'0');
  return date?pad(d.getUTCMonth()+1)+'/'+pad(d.getUTCDate()):pad(d.getUTCHours())+':'+pad(d.getUTCMinutes());
}
function resetText(kind,at,now){
  const value=absolute&&at>now?stamp(at,true)+' '+stamp(at,false):reset(at,now),split=value.indexOf(' ');
  text('days_'+kind,split>=0?value.slice(0,split):at>now?'距重置':'');
  text('reset_'+kind,split>=0?value.slice(split+1):value);
  const size=/^\d{2}:/.test(split>=0?value.slice(split+1):value)?27:18;
  if(cache[kind+'TimeSize']!==size){call(gui,'SetBindings',{Updates:[binding(textPath('reset_'+kind),'fontSize',size)]});cache[kind+'TimeSize']=size;}
}
function requestQuota(active=true){
  if(active){requestId=String(Date.now())+'-'+String(Math.random()).slice(2);requestAt=Date.now();responded=false;replyKey='';}
  try{call(storage,'FSWriteText',{Path:'/littlefs/quota-request.json',Data:JSON.stringify({
    type:'quota_request',v:1,request_id:requestId,active:active
  })});}catch(_){} // No successful response still expires locally.
}
function retry(){
  failures=0;fresh=false;requestQuota();
}
function requestFailed(now,status){
  reason=status;responded=true;fresh=false;++failures;
  nextFetch=status!=='auth_required'&&failures<=RETRY_DELAYS.length?now+RETRY_DELAYS[failures-1]:Infinity;
}
function trackPath(name){return '/main/card_'+name.replace('track_','')+'/'+name;}
function textPath(id){return id==='lastSync'||id.startsWith('week/')?'/main/'+id:id==='status'?'/main/sync/status':'/main/card_'+(id.endsWith('primary')?'primary':'secondary')+'/'+id;}
function call(handle, name, args) {
  const result = JSON.parse(brookesia.call_function(handle, name, JSON.stringify(args || {})));
  if (!result.success) throw new Error(result.error || name);
  return result.data;
}
function text(id, value) {
  value=String(value);if(cache[id]===value)return;
  call(gui,'SetText',{Path:textPath(id),Text:value});cache[id]=value;
}
function binding(path,key,value){return {Path:path,Key:key,Value:String(value)};}
function usedValue(window){return window && typeof window.used==='number' && Number.isFinite(window.used)?Math.max(0,Math.min(100,window.used)):null;}
function pellets(used){return Array.from({length:20},(_,i)=>used===null?0:Math.round(255*Math.max(0,Math.min(1,((i+1)*5-used)/5))));}
function pacX(used){return Math.round(PAC_TRAVEL*(used===null?0:used)/100);}
function showTrack(name,used){
  if(cache[name]===used)return;
  const updates=pellets(used).map((opacity,i)=>binding(trackPath(name)+'/d'+i,'opacity',opacity));
  updates.push(binding(trackPath(name)+'/pac','x',pacX(used)));
  call(gui,'SetBindings',{Updates:updates});cache[name]=used;
}
function persistState(){
  try{call(storage,'FSWriteText',{Path:'/littlefs/quota-ui-state.json',Data:JSON.stringify({version:2,
    sampled_at:data?data.sampled_at:0,primary_remaining:primaryUsed===null?null:100-primaryUsed,
    secondary_remaining:secondaryUsed===null?null:100-secondaryUsed,stale:isStale,animation_frames:frames,
    primary_x:pacX(primaryUsed),secondary_x:pacX(secondaryUsed),request_id:requestId,
    responded:responded,status:cache.status,theme:theme,ui_version:'0.2.9',reason:fresh?'':reason,history_days:week.days.length})});}catch(_){}
}
function animate(){
  if(paused||trendOpen||!data||isStale||data.status!=='ok')return;
  const phase=['open','mid','closed','mid'][frames%4];
  for(const [track,used] of [['track_primary',primaryUsed],['track_secondary',secondaryUsed]]){
    if(used===null)continue;
    const frame=used>=100?'closed':phase;
    if(cache[track+'Frame']===frame)continue;
    call(gui,'SetViewSrc',{Path:trackPath(track)+'/pac',Src:'pac_'+frame});
    cache[track+'Frame']=frame;
  }
  frames++;if(frames===8)persistState();
}
function startFx(){if(!fxTimer&&!trendOpen)fxTimer=call(timer,'StartPeriodic',{Name:'pacman',IntervalMs:240});}
function stopFx(){if(fxTimer){try{call(timer,'Stop',{TimerId:fxTimer});}catch(_){}fxTimer=0;}}
function reset(at, now) {
  if (!at) return '暂无重置时间';
  const seconds = Math.max(0, Math.floor(at-now));
  if (!seconds) return '等待同步';
  const days = Math.floor(seconds/86400), hours=Math.floor(seconds%86400/3600), minutes=Math.floor(seconds%3600/60);
  return (days ? days+'天 ' : '')+String(hours).padStart(2,'0')+':'+String(minutes).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
function readHistory(){
  try{
    const h=JSON.parse(call(storage,'FSReadText',{Path:HISTORY}));
    if(h.v===1&&Array.isArray(h.days)&&h.last&&typeof h.last==='object'&&
       h.days.length<=7&&h.days.every(d=>d&&Number.isInteger(d.day)))week=h;
  }catch(_){}
}
// A first sample is a baseline. Never spread a gap over unobserved days,
// carry decreases forward, or subtract samples on opposite sides of a reset.
function observe(packet){
  const ts=packet.sampled_at,day=dayOf(ts);
  if(ts<=week.at)return;
  const before=JSON.stringify(week);
  week.days=week.days.filter(d=>d.day>=day-6&&d.day<=day);
  let row=week.days.find(d=>d.day===day);
  for(const kind of kinds){
    const w=packet.windows.find(v=>v.kind===kind),used=usedValue(w),prev=week.last[kind];
    if(used===null)continue;
    if(prev&&prev.day===day&&prev.reset===w.reset_at&&(!prev.reset||ts<prev.reset)){
      if(!row){row={day};week.days.push(row);}
      const delta=Math.max(0,used-prev.used);
      row[kind]=Number(((row[kind]||0)+delta).toFixed(3));
    }
    week.last[kind]={day,used,reset:w.reset_at};
  }
  if(JSON.stringify(week)===before)return;
  week.at=ts;
  try{call(storage,'FSWriteText',{Path:HISTORY,Data:JSON.stringify(week)});}catch(_){}
}
function drawWeek(now){
  const today=dayOf(now),key=[theme,today,week.at].join('/');
  if(!trendOpen||trendKey===key)return;
  const palette=themePalettes[theme],updates=[];
  const set=(id,k,v)=>updates.push(binding('/main/week'+(id?'/'+id:''),k,v));
  set('','card',palette.card);set('heading','ink',palette.ink);
  for(const id of ['close','hint'])set(id,'muted',palette.muted);
  const rows=[];
  for(let i=0;i<7;i++){
    const day=today-6+i;
    rows.push(week.days.find(d=>d.day===day)||{});
    set('date'+i,'muted',palette.muted);
    text('week/date'+i,i===6?'今天':stamp(day*86400,true));
  }
  for(const kind of kinds){
    const primary=kind==='primary',col=primary?'gold':'mint',base=primary?81:207;
    const max=Math.max(1,...rows.map(row=>row[kind]||0));
    const points=rows.map(row=>Number.isFinite(row[kind])?56-Math.round(50*row[kind]/max):null);
    set(kind,col,palette[col]);set('base'+kind,'edge',palette.edge);
    for(let i=0;i<7;i++){
      const y=points[i],next=points[i+1],dot=kind+'Dot'+i,seg=kind+'Line'+i,id=kind+'Value'+i;
      set(id,'ink',palette.ink);
      text('week/'+id,y===null?'--':String(Number(rows[i][kind].toFixed(1))));
      set(dot,'hidden',y===null);
      if(y!==null){set(dot,'y',base+y-4);set(dot,col,palette[col]);}
      if(i===6)continue;
      set(seg,'hidden',y===null||next===null);
      if(y!==null&&next!==null){
        set(seg,col,palette[col]);set(seg,'points',JSON.stringify([{x:0,y},{x:58,y:next}]));
      }
    }
  }
  for(let i=0;i<updates.length;i+=40)call(gui,'SetBindings',{Updates:updates.slice(i,i+40)});
  trendKey=key;
}
function noReply(){
  try{
    const receipt=JSON.parse(call(storage,'FSReadText',{Path:'/littlefs/quota-receipt.json'}));
    if(receipt.type==='quota_receipt'&&receipt.request_id===requestId)return 'timeout';
  }catch(_){}
  return 'offline';
}
function tick() {
  if (paused) return;
  const localNow=Date.now();
  if(!requestId || localNow<requestAt)retry();
  if(!responded||!fresh)try {
    const packet = JSON.parse(call(storage,'FSReadText',{Path:'/littlefs/quota.json'}));
    if(packet.v!==1 || packet.type!=='quota' || !Array.isArray(packet.windows))throw new Error('quota format');
    const hasSample=Number.isFinite(packet.sampled_at) && packet.sampled_at>0 && packet.windows.some(w=>usedValue(w)!==null);
    const usable=packet.status==='ok'&&hasSample;
    if((!data&&hasSample || usable&&packet.request_id===requestId) &&
       (!data || packet.sampled_at!==data.sampled_at || packet.bridge_at!==lastBridge || packet.request_id!==data.request_id)){
      data=packet;lastBridge=packet.bridge_at||packet.sampled_at;received=localNow;
    }
    if(packet.request_id===requestId){
      const key=JSON.stringify([packet.bridge_at,packet.sampled_at,packet.status]);
      if(key!==replyKey){
        replyKey=key;
        if(usable){
          responded=true;fresh=true;failures=0;nextFetch=requestAt+REQUEST_MS;
          if(Math.max(localNow/1000,lastBridge)-packet.sampled_at<(Number(packet.stale_after)||180))observe(packet);
        }
        else requestFailed(localNow,/timeout/i.test(packet.error||'')?'timeout':packet.status);
      }
    }
  } catch (_) { /* Keep the last usable sample when a file or transport is unavailable. */ }
  if(!responded && localNow-requestAt>=RESPONSE_MS)requestFailed(localNow,noReply());
  if(responded && localNow>=nextFetch)requestQuota();

  const now=Math.max(localNow/1000,lastBridge+Math.max(0,localNow-received)/1000);
  const expired=!!data && now-data.sampled_at>=(Number(data.stale_after)||180);
  const oldStatus=cache.status;
  isStale=expired||!fresh;
  const failure={offline:'电脑未响应',timeout:'请求超时',auth_required:'请登录'}[reason]||'服务不可用';
  const status=!responded?'连接中':!fresh?failure:expired?'数据过期':'已同步';
  const last=data&&data.sampled_at;
  text('lastSync',last?'同步 '+(dayOf(last)===dayOf(now)?'今天':stamp(last,true))+' '+stamp(last,false):'上次同步  --');
  drawWeek(now);
  text('status',status);
  const dotColor=status==='已同步'?'#62e69b':responded&&!fresh?'#ef8991':'#e9b65d';
  if(cache.dotColor!==dotColor){call(gui,'SetBindings',{Updates:[binding('/main/sync/dot','color',dotColor)]});cache.dotColor=dotColor;}
  if (!data){percent('primary',null);percent('secondary',null);if(oldStatus!==status)persistState();return;}
  const primary=data.windows.find(w=>w.kind==='primary')||data.windows[0];
  const secondary=data.windows.find(w=>w.kind==='secondary')||data.windows[1];
  primaryUsed=usedValue(primary);secondaryUsed=usedValue(secondary);
  percent('primary',primaryUsed);percent('secondary',secondaryUsed);
  showTrack('track_primary',primaryUsed);showTrack('track_secondary',secondaryUsed);
  resetText('primary',primary&&primary.reset_at,now);resetText('secondary',secondary&&secondary.reset_at,now);
  if (data.sampled_at !== rendered || oldStatus!==status) {
    console.log('Codex quota UI updated: '+data.sampled_at);
    rendered=data.sampled_at;
    persistState();
  }
}
globalThis.brookesia_app = {
  on_start() {
    gui=brookesia.start_service('SystemGui');
    storage=brookesia.start_service('Storage');
    timer=brookesia.start_service('SystemTimer');
    applyTheme();
    readHistory();
    for(const Action of ['refresh','toggleTime','toggleTimeWeek','trend','trendWeek','trendClose'])call(gui,'SubscribeAction',{Action});
    paused=false;
    if(!quotaTimer)quotaTimer=call(timer,'StartPeriodic',{Name:'quota',IntervalMs:1000});
    retry();
    tick();
    startFx();
    return true;
  },
  on_action(name){
    if(paused)return true;
    if(name==='refresh'&&responded){retry();tick();}
    if((name==='toggleTime'||name==='toggleTimeWeek')&&!trendOpen){absolute=!absolute;tick();}
    if(name==='trend'||name==='trendWeek'||name==='trendClose'){
      trendOpen=!trendOpen;
      if(trendOpen){stopFx();tick();}else startFx();
      call(gui,'SetBindings',{Updates:[binding('/main/week','hidden',!trendOpen)]});
    }
    return true;
  },
  on_timer(id,name) {if(name==='pacman')animate();else tick(); return true;},
  on_pause() {paused=true;requestQuota(false);stopFx();return true;},
  on_resume() {paused=false;cache={};applyTheme();retry();tick();startFx();return true;},
  on_stop() {paused=true;requestQuota(false);stopFx();if(quotaTimer){try{call(timer,'Stop',{TimerId:quotaTimer});}catch(_){}quotaTimer=0;}return true;}
};
})();
