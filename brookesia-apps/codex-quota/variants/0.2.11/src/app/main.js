(function () {
'use strict';
let gui, storage, timer, lastBridge = 0, received = 0, rendered = 0, data = null, paused = false;
let fxTimer=0, frames=0, isStale=true, cache={}, primaryUsed=null, secondaryUsed=null;
let requestId='', requestAt=0, responded=false, fresh=false, quotaTimer=0;
let nextFetch=0, failures=0, replyKey='';
const RETRY_DELAYS=[5000,15000];
const REQUEST_MS=60000, RESPONSE_MS=15000;
const PAC_TRAVEL=358;
// QUOTA_THEME_BEGIN
const themePalettes={
  "light": {
    "root": "#EAF0F8",
    "ink": "#142546",
    "muted": "#526483",
    "primary": "#2855DB",
    "secondary": "#007864",
    "primaryCard": "#FFFFFF",
    "secondaryCard": "#FFFFFF",
    "primaryTrack": "#192F65",
    "secondaryTrack": "#103F42",
    "primaryDot": "#A9CBFF",
    "secondaryDot": "#74ECD2",
    "btn": "#295DDA",
    "btnInk": "#FFFFFF",
    "ok": "#00836D",
    "wait": "#C36B05",
    "err": "#CE3448"
  },
  "dark": {
    "root": "#080F1D",
    "ink": "#F0F6FF",
    "muted": "#B0C1DA",
    "primary": "#90BBFF",
    "secondary": "#53E4C2",
    "primaryCard": "#142541",
    "secondaryCard": "#102D34",
    "primaryTrack": "#07162C",
    "secondaryTrack": "#061A22",
    "primaryDot": "#88BAFF",
    "secondaryDot": "#57DFBC",
    "btn": "#3871E8",
    "btnInk": "#FFFFFF",
    "ok": "#47DFB7",
    "wait": "#FFBF65",
    "err": "#FF8893"
  },
  "jade": {
    "root": "#101714",
    "ink": "#F3F6E8",
    "muted": "#B3C2B9",
    "primary": "#81EAC3",
    "secondary": "#D3F38C",
    "primaryCard": "#1C2922",
    "secondaryCard": "#1C2922",
    "primaryTrack": "#0B1B16",
    "secondaryTrack": "#121F13",
    "primaryDot": "#81EAC3",
    "secondaryDot": "#D3F38C",
    "btn": "#D3F38C",
    "btnInk": "#101714",
    "ok": "#78E3B1",
    "wait": "#FFD486",
    "err": "#FF958C"
  },
  "coast": {
    "root": "#071626",
    "ink": "#F5FBFF",
    "muted": "#C1D9EE",
    "primary": "#85D1FF",
    "secondary": "#76EFDE",
    "primaryCard": "#142E48",
    "secondaryCard": "#142E48",
    "primaryTrack": "#081D34",
    "secondaryTrack": "#092334",
    "primaryDot": "#85D1FF",
    "secondaryDot": "#76EFDE",
    "btn": "#A2E3FF",
    "btnInk": "#071626",
    "ok": "#69E9CC",
    "wait": "#FFD58C",
    "err": "#FF969F"
  },
  "amber": {
    "root": "#1A1411",
    "ink": "#FFF5E3",
    "muted": "#D6BDA8",
    "primary": "#FFBC77",
    "secondary": "#FFE196",
    "primaryCard": "#30241D",
    "secondaryCard": "#30241D",
    "primaryTrack": "#201411",
    "secondaryTrack": "#271C10",
    "primaryDot": "#FFBC77",
    "secondaryDot": "#FFE196",
    "btn": "#FFBC77",
    "btnInk": "#1A1411",
    "ok": "#9DE6B1",
    "wait": "#FFD689",
    "err": "#FF9380"
  }
};
const themeNodes=[
  ["/main", "themebgColor", "root"],
  ["/main/title", "themetextColor", "ink"],
  ["/main/sync", "themebgColor", "root"],
  ["/main/sync/status", "themetextColor", "muted"],
  ["/main/sync/button", "themebgColor", "btn"],
  ["/main/sync/button/refresh", "themetextColor", "btnInk"],
  ["/main/bar0", "themebgColor", "secondary"],
  ["/main/bar1", "themebgColor", "primary"],
  ["/main/bar2", "themebgColor", "primary"],
  ["/main/card_primary", "themebgColor", "primaryCard"],
  ["/main/card_primary/accent", "themebgColor", "primary"],
  ["/main/card_primary/label_primary", "themetextColor", "ink"],
  ["/main/card_primary/primary", "themetextColor", "primary"],
  ["/main/card_primary/unit_primary", "themetextColor", "primary"],
  ["/main/card_primary/clock", "themebgColor", "primaryCard"],
  ["/main/card_primary/clock", "themeborderColor", "muted"],
  ["/main/card_primary/clock/hour", "themebgColor", "muted"],
  ["/main/card_primary/clock/minute", "themebgColor", "muted"],
  ["/main/card_primary/caption", "themetextColor", "muted"],
  ["/main/card_primary/days_primary", "themetextColor", "muted"],
  ["/main/card_primary/reset_primary", "themetextColor", "ink"],
  ["/main/rows_primary", "themebgColor", "root"],
  ["/main/card_primary/track_primary", "themebgColor", "primaryTrack"],
  ["/main/card_primary/track_primary/d0", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d1", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d2", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d3", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d4", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d5", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d6", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d7", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d8", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d9", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d10", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d11", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d12", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d13", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d14", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d15", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d16", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d17", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d18", "themebgColor", "primaryDot"],
  ["/main/card_primary/track_primary/d19", "themebgColor", "primaryDot"],
  ["/main/card_secondary", "themebgColor", "secondaryCard"],
  ["/main/card_secondary/accent", "themebgColor", "secondary"],
  ["/main/card_secondary/label_secondary", "themetextColor", "ink"],
  ["/main/card_secondary/secondary", "themetextColor", "secondary"],
  ["/main/card_secondary/unit_secondary", "themetextColor", "secondary"],
  ["/main/card_secondary/clock", "themebgColor", "secondaryCard"],
  ["/main/card_secondary/clock", "themeborderColor", "muted"],
  ["/main/card_secondary/clock/hour", "themebgColor", "muted"],
  ["/main/card_secondary/clock/minute", "themebgColor", "muted"],
  ["/main/card_secondary/caption", "themetextColor", "muted"],
  ["/main/card_secondary/days_secondary", "themetextColor", "muted"],
  ["/main/card_secondary/reset_secondary", "themetextColor", "ink"],
  ["/main/rows_secondary", "themebgColor", "root"],
  ["/main/card_secondary/track_secondary", "themebgColor", "secondaryTrack"],
  ["/main/card_secondary/track_secondary/d0", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d1", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d2", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d3", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d4", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d5", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d6", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d7", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d8", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d9", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d10", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d11", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d12", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d13", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d14", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d15", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d16", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d17", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d18", "themebgColor", "secondaryDot"],
  ["/main/card_secondary/track_secondary/d19", "themebgColor", "secondaryDot"]
];
// QUOTA_THEME_END
const desktopThemes=['jade','coast','amber'];
let core,modes,theme='',themeCheckedAt=0;
function readTheme(){
  try{
    if(!modes)modes=brookesia.start_service('DeviceModes');
    const state=call(modes,'GetState');
    // A saved selection can precede the actual desktop change.
    for(const index of [state.desktop_theme_applied,state.desktop_theme_index]){
      if(Number.isInteger(index)&&desktopThemes[index])return desktopThemes[index];
    }
  }catch(_){modes=null;}
  // Keep the last desktop colors across a transient service failure.
  if(desktopThemes.includes(theme))return theme;
  try{
    if(!core)core=brookesia.start_service('SystemCore');
    return call(core,'GetEnvironment').theme_id==='dark'?'dark':'light';
  }catch(_){return 'dark';}
}
function statusColor(palette,status){
  return palette[status==='已同步'?'ok':status==='服务不可用'?'err':'wait'];
}
function applyTheme(force=true){
  themeCheckedAt=Date.now();
  const next=readTheme();
  if(!force&&next===theme)return false;
  const palette=themePalettes[next];
  const updates=themeNodes.map(n=>binding(n[0],n[1],palette[n[2]]));
  const dot=statusColor(palette,cache.status);
  updates.push(binding('/main/sync/dot','color',dot));
  call(gui,'SetBindings',{Updates:updates});
  theme=next;
  cache.dotColor=dot;
  return true;
}
function percent(id,used){
  const value=used===null?'--':String(Number((100-used).toFixed(1)));
  if(cache[id]===value)return;
  // At 72 px the widest one-decimal value still fits the numeric column.
  text(id,value);
  let width=value.length*40;
  try{
    const frame=call(gui,'GetViewFrame',{Path:textPath(id)});
    if(frame&&frame.width>0)width=frame.width;
  }catch(_){}
  const x=Math.min(160,23+Math.ceil(width));
  const unit=textPath('unit_'+id);
  call(gui,'SetBindings',{Updates:[
    binding(unit,'x',x),binding(unit,'opacity',used===null?0:255)
  ]});
  cache[id+'UnitX']=x;
}
// CO5300: keep countdown damage full-width, including LVGL text overdraw.
// The fill always matches the page. Only change the zero-width border to
// invalidate the strip atomically with the label without changing any pixels.
// Unchanged or expired countdowns add no repaint work.
function resetText(kind,at,now){
  const value=reset(at,now),split=value.indexOf(' ');
  const id='reset_'+kind, field=split>=0?value.slice(split+1):value;
  text('days_'+kind,split>=0?value.slice(0,split):'');
  if(cache[id]===field)return;
  const phase=!cache[id+'Phase'];
  const size=/^\d{2}:/.test(field)?35:23;
  const updates=[binding('/main/rows_'+kind,'phase',phase?themePalettes[theme].root:themePalettes[theme][kind+'Card'])];
  if(cache[kind+'TimeSize']!==size)updates.push(binding(textPath(id),'fontSize',size));
  updates.push(binding(textPath(id),'value',field));
  call(gui,'SetBindings',{Updates:updates});
  cache[id]=field;
  cache[id+'Phase']=phase;
  cache[kind+'TimeSize']=size;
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
  responded=true;fresh=false;++failures;
  nextFetch=status!=='auth_required'&&failures<=RETRY_DELAYS.length?now+RETRY_DELAYS[failures-1]:Infinity;
}
function trackPath(name){return '/main/card_'+name.replace('track_','')+'/'+name;}
function textPath(id){return id==='status'?'/main/sync/status':'/main/card_'+(id.endsWith('primary')?'primary':'secondary')+'/'+id;}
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
  updates.push(binding(trackPath(name)+'/pac','x',pacX(used)),
               binding(trackPath(name)+'/pac','opacity',used===null?0:255));
  call(gui,'SetBindings',{Updates:updates});cache[name]=used;
}
function persistState(){
  try{call(storage,'FSWriteText',{Path:'/littlefs/quota-ui-state.json',Data:JSON.stringify({version:2,
    sampled_at:data?data.sampled_at:0,primary_remaining:primaryUsed===null?null:100-primaryUsed,
    secondary_remaining:secondaryUsed===null?null:100-secondaryUsed,stale:isStale,animation_frames:frames,
    primary_x:pacX(primaryUsed),secondary_x:pacX(secondaryUsed),request_id:requestId,
    responded:responded,status:cache.status,theme:theme,ui_version:'0.2.11'})});}catch(_){}
}
function animate(){
  if(paused||!data||isStale||data.status!=='ok')return;
  const phase=['open','mid','closed','mid'][frames%4],updates=[];
  for(const item of [['track_primary',primaryUsed],['track_secondary',secondaryUsed]]){
    const name=item[0],used=item[1];if(used===null)continue;
    call(gui,'SetViewSrc',{Path:trackPath(name)+'/pac',Src:'pac_'+(used>=100?'closed':phase)});
    updates.push(binding(trackPath(name)+'/pac','x',Math.min(PAC_TRAVEL,pacX(used)+(used>=100?0:frames%2))));
  }
  if(updates.length)call(gui,'SetBindings',{Updates:updates});frames++;if(frames===8)persistState();
}
function startFx(){if(!fxTimer)fxTimer=call(timer,'StartPeriodic',{Name:'pacman',IntervalMs:240});}
function stopFx(){if(fxTimer){try{call(timer,'Stop',{TimerId:fxTimer});}catch(_){}fxTimer=0;}}
function reset(at, now) {
  if (!at) return '暂无重置时间';
  const seconds = Math.max(0, Math.floor(at-now));
  if (!seconds) return '等待同步';
  const days = Math.floor(seconds/86400), hours=Math.floor(seconds%86400/3600), minutes=Math.floor(seconds%3600/60);
  return (days ? days+'天 ' : '')+String(hours).padStart(2,'0')+':'+String(minutes).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
function tick() {
  if (paused) return;
  const localNow=Date.now();
  // Also follow changes while visible. Reuse the quota tick and skip unchanged colors.
  const changedTheme=(localNow<themeCheckedAt||localNow-themeCheckedAt>=3000)&&applyTheme(false);
  if(!requestId || localNow<requestAt)retry();
  try {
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
        if(usable){responded=true;fresh=true;failures=0;nextFetch=requestAt+REQUEST_MS;}
        else requestFailed(localNow,packet.status);
      }
    }
  } catch (_) { /* Keep the last usable sample when a file or transport is unavailable. */ }
  if(!responded && localNow-requestAt>=RESPONSE_MS)requestFailed(localNow,'timeout');
  if(responded && localNow>=nextFetch)requestQuota();

  const now=Math.max(localNow/1000,lastBridge+Math.max(0,localNow-received)/1000);
  const expired=!!data && now-data.sampled_at>=(Number(data.stale_after)||180);
  const oldStatus=cache.status;
  isStale=expired||!fresh;
  const status=expired?'数据过期':!responded?'连接中':fresh?'已同步':'服务不可用';
  text('status',status);
  const dotColor=statusColor(themePalettes[theme],status);
  if(cache.dotColor!==dotColor){call(gui,'SetBindings',{Updates:[binding('/main/sync/dot','color',dotColor)]});cache.dotColor=dotColor;}
  if (!data){
    percent('primary',null);percent('secondary',null);
    showTrack('track_primary',null);showTrack('track_secondary',null);
    if(changedTheme||oldStatus!==status)persistState();
    return;
  }
  // A missing named window must never copy the other window's percentage.
  const primary=data.windows.find(w=>w.kind==='primary')||(!data.windows[0]?.kind&&data.windows[0]);
  const secondary=data.windows.find(w=>w.kind==='secondary')||(!data.windows[1]?.kind&&data.windows[1]);
  primaryUsed=usedValue(primary);secondaryUsed=usedValue(secondary);
  percent('primary',primaryUsed);percent('secondary',secondaryUsed);
  showTrack('track_primary',primaryUsed);showTrack('track_secondary',secondaryUsed);
  resetText('primary',primary&&primary.reset_at,now);resetText('secondary',secondary&&secondary.reset_at,now);
  if (changedTheme || data.sampled_at !== rendered || oldStatus!==status) {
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
    call(gui,'SubscribeAction',{Action:'refresh'});
    paused=false;
    if(!quotaTimer)quotaTimer=call(timer,'StartPeriodic',{Name:'quota',IntervalMs:1000});
    retry();
    tick();
    startFx();
    return true;
  },
  on_action(name){if(name==='refresh'&&!paused&&responded){retry();tick();}return true;},
  on_timer(id,name) {if(name==='pacman')animate();else tick(); return true;},
  on_pause() {paused=true;requestQuota(false);stopFx();return true;},
  on_resume() {paused=false;cache={};applyTheme();retry();tick();startFx();return true;},
  on_stop() {paused=true;requestQuota(false);stopFx();if(quotaTimer){try{call(timer,'Stop',{TimerId:quotaTimer});}catch(_){}quotaTimer=0;}return true;}
};
})();
