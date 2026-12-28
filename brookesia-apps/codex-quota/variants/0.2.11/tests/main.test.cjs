const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../src/app/main.js'),'utf8');
const source=code.replace(/\n\}\)\(\);\s*$/,'\nglobalThis.__test = expression => eval(expression);\n})();');
const screen=JSON.parse(fs.readFileSync(path.join(__dirname,'../src/res/screens/main.json'),'utf8'));
const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'../src/manifest.json'),'utf8'));
assert.equal(manifest.package.name.zh_CN,'额度显示');
for(const card of screen.children.filter(n=>n.id.startsWith('card_')))assert.equal(card.children.find(n=>n.id.startsWith('label_')).style.fontSize,27);
assert.deepEqual(fs.readFileSync(path.join(__dirname,'../src/res/images/launcher_icon.png')),fs.readFileSync(path.join(__dirname,'../../../../../themes/cartoon-q-v1/flash-fallback/quota.png')));
const views=new Set(), nodes=new Map();
function indexViews(node,parent=''){const p=parent+'/'+node.id;views.add(p);nodes.set(p,node);for(const child of node.children||[])indexViews(child,p);}
indexViews(screen);
let desktop=null,mode='dark';let now=1000000;const calls=[],texts={},files={};
const packet={type:'quota',v:1,sampled_at:1000,bridge_at:1000,status:'ok',stale_after:180,
  windows:[{kind:'primary',used:27,reset_at:2000},{kind:'secondary',used:36,reset_at:4000}]};
class Clock extends Date{static now(){return now;}}
const ctx=vm.createContext({Date:Clock,console:{log(){}},brookesia:{start_service:x=>x,
  call_function(handle,name,json){const p=JSON.parse(json);calls.push({name,p});let data=null;
    if(p.Path && handle==='SystemGui')assert.ok(views.has(p.Path),'Missing view: '+p.Path);
    if(name==='SetBindings')for(const u of p.Updates){
      assert.ok(views.has(u.Path),'Missing binding view: '+u.Path);
      assert(Object.values(nodes.get(u.Path).bindings||{}).includes(u.Key),u.Path+' '+u.Key);
    }
    if(name==='GetViewFrame')data={width:(texts[p.Path]||'').length*36};
    if(handle==='DeviceModes'&&name==='GetState'){
      if(desktop==='fail')return JSON.stringify({success:false,error:'unavailable'});
      data=desktop;
    }
    if(name==='GetEnvironment')data={theme_id:mode};
    if(name==='FSReadText')data=JSON.stringify(packet);
    if(name==='FSWriteText')files[p.Path]=JSON.parse(p.Data);
    if(name==='StartPeriodic')data=99;
    if(name==='SetBindings')for(const u of p.Updates)if(u.Key==='value') texts[u.Path]=u.Value;
    if(name==='SetText')texts[p.Path]=p.Text;
    return JSON.stringify({success:true,data});}}});
vm.runInContext(source,ctx);ctx.brookesia_app.on_start();
assert.equal(texts['/main/sync/status'],'连接中');
const initialRequest=files['/littlefs/quota-request.json'];
assert.equal(initialRequest.active,true);
assert.equal(initialRequest.type,'quota_request');
// Fresh cache/heartbeats cannot satisfy a request without its exact ID.
packet.bridge_at=1001;ctx.brookesia_app.on_timer(98,'quota');
assert.equal(texts['/main/sync/status'],'连接中');
packet.request_id=initialRequest.request_id;ctx.brookesia_app.on_timer(98,'quota');
assert.equal(texts['/main/card_primary/primary'],'73');
assert.equal(texts['/main/card_secondary/secondary'],'64');
assert.equal(ctx.__test("cache.primaryUnitX"),95);
assert.equal(ctx.__test("cache.secondaryUnitX"),95);
assert.equal(texts['/main/sync/status'],'已同步');
assert.equal(ctx.__test('reset(1000+2*3600+13*60+45,1000)'),'02:13:45');
assert.equal(ctx.__test('reset(1000+3*86400+4*3600+20*60+11,1000)'),'3天 04:20:11');
assert.equal(ctx.__test('reset(null,1000)'),'暂无重置时间');
assert.equal(ctx.__test('reset(999,1000)'),'等待同步');
assert.equal(ctx.__test('pacX(100)'),358);
assert.equal(ctx.__test('pellets(27).reduce((a,b)=>a+b,0)/255*5'),73);
assert.equal(ctx.__test('usedValue({used:null})'),null);
assert.equal(ctx.__test('usedValue({used:200})'),100);
assert.equal(ctx.__test('usedValue({used:-2})'),0);
ctx.__test("resetText('secondary',1000+3*86400+4*3600+20*60+11,1000)");
assert.equal(texts['/main/card_secondary/days_secondary'],'3天');
assert.equal(texts['/main/card_secondary/reset_secondary'],'04:20:11');
ctx.__test("percent('primary',0)");assert.equal(texts['/main/card_primary/primary'],'100');
ctx.__test("percent('primary',0.4)");assert.equal(texts['/main/card_primary/primary'],'99.6');
ctx.__test("percent('primary',27)");
mode='light';ctx.__test('applyTheme()');assert.equal(ctx.__test('theme'),'light');
assert.ok(calls.some(c=>c.name==='SetBindings'&&c.p.Updates.some(u=>u.Path==='/main'&&u.Value==='#EAF0F8')));
mode='dark';ctx.__test('applyTheme()');assert.equal(ctx.__test('theme'),'dark');
const beansBefore=ctx.__test('JSON.stringify(pellets(primaryUsed))');
for(let i=0;i<8;i++){now+=240;ctx.brookesia_app.on_timer(99,'pacman');}
assert.equal(files['/littlefs/quota-ui-state.json'].animation_frames,8);
assert.equal(files['/littlefs/quota-ui-state.json'].primary_remaining,73);
assert.equal(ctx.__test('JSON.stringify(pellets(primaryUsed))'),beansBefore);
now=1060000;ctx.brookesia_app.on_timer(98,'quota');
const nextRequest=files['/littlefs/quota-request.json'];
assert.notEqual(nextRequest.request_id,initialRequest.request_id);
assert.equal(texts['/main/sync/status'],'连接中');
now+=15000;packet.bridge_at=Math.floor(now/1000);ctx.brookesia_app.on_timer(98,'quota');const before=ctx.__test('frames');
assert.equal(texts['/main/sync/status'],'服务不可用');
ctx.brookesia_app.on_timer(99,'pacman');assert.equal(ctx.__test('frames'),before);
assert.equal(texts['/main/card_primary/primary'],'73');
// A delayed answer for a previous request still cannot renew this sample.
packet.sampled_at=packet.bridge_at;ctx.brookesia_app.on_timer(98,'quota');
assert.equal(texts['/main/sync/status'],'服务不可用');
packet.request_id=nextRequest.request_id;
packet.bridge_at=Math.floor(now/1000);packet.sampled_at=packet.bridge_at;packet.status='auth_required';
ctx.brookesia_app.on_timer(98,'quota');assert.equal(texts['/main/sync/status'],'服务不可用');
assert.equal(texts['/main/card_primary/primary'],'73'); // Retain the last real allowance.
packet.status='ok';ctx.brookesia_app.on_timer(98,'quota');
assert.equal(texts['/main/sync/status'],'已同步');
ctx.brookesia_app.on_pause();assert.equal(ctx.__test('fxTimer'),0);
assert.equal(files['/littlefs/quota-request.json'].active,false);
ctx.brookesia_app.on_resume();
assert.notEqual(files['/littlefs/quota-request.json'].request_id,nextRequest.request_id);
assert.equal(texts['/main/sync/status'],'连接中');
// No packet at all shows service unavailable after 15s, rather than a blank page.
ctx.__test('data=null');packet.type='invalid';now+=15000;ctx.brookesia_app.on_timer(98,'quota');
assert.equal(texts['/main/sync/status'],'服务不可用');
// A failed request has two retries, then waits for the on-screen refresh.
now+=5000;ctx.brookesia_app.on_timer(98,'quota');const retry1=files['/littlefs/quota-request.json'].request_id;
now+=15000;ctx.brookesia_app.on_timer(98,'quota');
now+=15000;ctx.brookesia_app.on_timer(98,'quota');const retry2=files['/littlefs/quota-request.json'].request_id;
assert.notEqual(retry1,retry2);
now+=15000;ctx.brookesia_app.on_timer(98,'quota');
now+=120000;ctx.brookesia_app.on_timer(98,'quota');
assert.equal(files['/littlefs/quota-request.json'].request_id,retry2);
ctx.brookesia_app.on_action('refresh');
const manual=files['/littlefs/quota-request.json'].request_id;
assert.notEqual(manual,retry2);
packet.type='quota';packet.request_id=manual;packet.bridge_at=Math.floor(now/1000);
packet.sampled_at=packet.bridge_at-200;
ctx.brookesia_app.on_timer(98,'quota');
assert.equal(texts['/main/sync/status'],'数据过期');
assert.equal(texts['/main/card_primary/primary'],'73');
packet.type='quota';
vm.runInContext(source,ctx);ctx.brookesia_app.on_start(); // Same retained VM: no global redeclaration.
assert.equal(typeof ctx.brookesia_app.on_timer,'function');
const original=ctx.brookesia.call_function;ctx.brookesia.call_function=(h,n,a)=>n==='Stop'?JSON.stringify({success:false,error:'timer already removed'}):original(h,n,a);assert.equal(ctx.brookesia_app.on_stop(),true);assert.equal(ctx.__test('fxTimer'),0);
console.log('Quota regression passed: device requests every 60s, exact-ID acknowledgements, 15s timeout, cached values, animation and resume');

for (const kind of ['primary','secondary']) {
 const band=screen.children.find(n=>n.id==='rows_'+kind);
 const card=screen.children.find(n=>n.id==='card_'+kind);
 const timer=card.children.find(n=>n.id==='reset_'+kind);
 assert.equal(band.style.bgOpacity,255);
 assert.equal(band.style.bgColor,screen.style.bgColor);
 assert.equal(band.style.borderWidth,0);
 assert.equal(band.bindings['style.borderColor'],'phase');
 for (const palette of ['light','dark']) {
  mode=palette;
  ctx.__test('applyTheme()');
  const colors=calls.at(-1).p.Updates;
  const bg=colors.find(u=>u.Path==='/main' && u.Key==='themebgColor').Value;
  assert.equal(colors.find(u=>u.Path==='/main/rows_'+kind && u.Key==='themebgColor').Value,bg);
 }
 assert.equal(band.commonProps.clickable,false);
 assert.equal(band.placement.width,480);
 assert.equal(band.placement.x,0);
 const y=card.placement.y+timer.placement.y;
 assert(band.placement.y<=y-10 && band.placement.y+band.placement.height>=y+timer.placement.height+10);
 assert.equal(timer.bindings['labelProps.text'],'value');
 let phase;
 for(let t=0;t<65;t++) {
  const start=calls.length;
  ctx.__test("resetText('"+kind+"', 5000,"+(1000+t)+")");
  const updates=calls.slice(start).filter(x=>x.name==='SetBindings');
  assert.equal(updates.length,1);
  const batch=updates[0].p.Updates;
  assert.equal(batch[0].Path,'/main/rows_'+kind);
  assert.equal(batch[0].Key,'phase');
  assert(!batch.some(u=>u.Key==='themebgColor'));
  assert.notEqual(batch[0].Value,phase);
  phase=batch[0].Value;
  assert.equal(batch.at(-1).Value,ctx.__test('reset(5000,'+(1000+t)+')'));
  const end=calls.length;
  ctx.__test("resetText('"+kind+"', 5000,"+(1000+t)+")");
  assert.equal(calls.length,end);
 }
}
console.log('Countdown repaint regression passed: both rows, unchanged values, minute rollovers and 130 timed updates.');

const pill=screen.children.find(n=>n.id==='sync');
let end=0;
for(const child of pill.children){
 const p=child.placement;
 assert.equal(p.mode,'absolute');
 assert(p.x>=end && p.x+p.width<=pill.placement.width);
 assert(p.y>0 && p.y+p.height<=pill.placement.height);
 end=p.x+p.width;
}
console.log('Fallback themes match the page background, timer changes only the invisible border and text, sync header boxes do not overlap.');

assert.equal(manifest.package.version,'0.2.11');
assert.equal(nodes.get('/main/sync/button/refresh').labelProps.text,'刷新');
assert.equal(nodes.get('/main/sync').events[0].action,'refresh');
assert.equal(nodes.get('/main/sync/button').commonProps.clickable,false);
for(const kind of ['primary','secondary']){
  const p='/main/card_'+kind;
  const total=nodes.get(p+'/'+kind),unit=nodes.get(p+'/unit_'+kind);
  const days=nodes.get(p+'/days_'+kind).placement;
  assert.equal(total.style.fontSize,72);
  assert(days.x+days.width<=nodes.get(p+'/reset_'+kind).placement.x);
  assert.equal(nodes.get('/main/rows_'+kind).placement.y%2,0);
  const track=p+'/track_'+kind;
  const pac=nodes.get(track+'/pac');
  for(const used of [null,0,0.1,50,99.9,100,null]){
    const from=calls.length;
    ctx.__test("percent('"+kind+"',"+used+");showTrack('track_"+kind+"',"+used+")");
    const updates=calls.slice(from).filter(e=>e.name==='SetBindings').flatMap(e=>e.p.Updates);
    const unitX=ctx.__test("cache."+kind+"UnitX");
    assert(unitX+unit.placement.width<=days.x);
    const opacity=used===null?'0':'255';
    assert.equal(updates.find(u=>u.Path===p+'/unit_'+kind&&u.Key==='opacity').Value,opacity);
    assert.equal(updates.find(u=>u.Path===track+'/pac'&&u.Key==='opacity').Value,opacity);
    assert(Number(updates.find(u=>u.Path===track+'/pac'&&u.Key==='x').Value)+1+pac.placement.width<=nodes.get(track).placement.width);
  }
}
packet.type='quota';
packet.windows=[{kind:'secondary',used:30,reset_at:900000}];
ctx.__test("paused=false;data=null;cache={};tick()");
assert.equal(texts['/main/card_primary/primary'],'--');
assert.equal(texts['/main/card_secondary/secondary'],'70');
console.log('Percent widths, missing windows, marker visibility and refresh bindings passed.');


// DeviceModes desktop layout takes priority over the global light/dark preference.
const names=['jade','coast','amber'];
const roots=['#101714','#071626','#1A1411'];
const panels=['#1C2922','#142E48','#30241D'];
const uiState=()=>files['/littlefs/quota-ui-state.json'];
const colorsSince=i=>calls.slice(i).filter(e=>e.name==='SetBindings' && e.p.Updates.some(u=>u.Path==='/main'));
const advance=()=>{now+=3000;ctx.brookesia_app.on_timer(98,'quota');};
function checkColors(from,i){
  const batches=colorsSince(from);
  assert.equal(batches.length,1);
  const list=batches[0].p.Updates;
  const color=(path,key='themebgColor')=>list.find(u=>u.Path==='/main'+path&&u.Key===key).Value;
  const p=ctx.__test('themePalettes[theme]');
  assert.equal(ctx.__test('theme'),names[i]);
  assert.equal(uiState().theme,names[i]);
  assert.equal(uiState().ui_version,manifest.package.version);
  assert.equal(color(''),roots[i]);
  assert.equal(color('/sync'),roots[i]);
  assert.equal(color('/sync/button'),p.btn);
  assert.equal(color('/sync/button/refresh','themetextColor'),p.btnInk);
  for(const kind of ['primary','secondary']){
    const base='/card_'+kind;
    assert.equal(color('/rows_'+kind),roots[i]);
    assert.equal(color(base),panels[i]);
    assert.equal(color(base+'/clock'),panels[i]);
    assert.equal(color(base+'/clock','themeborderColor'),p.muted);
    assert.equal(color(base+'/'+kind,'themetextColor'),p[kind]);
    assert.equal(color(base+'/unit_'+kind,'themetextColor'),p[kind]);
    assert.equal(color(base+'/reset_'+kind,'themetextColor'),p.ink);
    assert.equal(color(base+'/days_'+kind,'themetextColor'),p.muted);
    assert.equal(color(base+'/track_'+kind),p[kind+'Track']);
    for(let d=0;d<20;d++)assert.equal(color(base+'/track_'+kind+'/d'+d),p[kind+'Dot']);
  }
}
for(let i=0;i<3;i++){
  desktop={desktop_theme_applied:i,desktop_theme_index:(i+1)%3};
  packet.windows=[{kind:'primary',used:32,reset_at:now/1000+10000},{kind:'secondary',used:66,reset_at:now/1000+600000}];
  packet.sampled_at=packet.bridge_at=now/1000;
  const start=calls.length;
  vm.runInContext(source,ctx);ctx.brookesia_app.on_start();
  checkColors(start,i);
  packet.request_id=files['/littlefs/quota-request.json'].request_id;
  ctx.brookesia_app.on_timer(98,'quota');
  assert.equal(texts['/main/sync/status'],'已同步');
  for(let sec=0;sec<65;sec++){
    const n=calls.length;
    now+=1000;
    ctx.brookesia_app.on_timer(98,'quota');
    assert.equal(colorsSince(n).length,0);
    for(const kind of ['primary','secondary']){
      const rows=calls.slice(n).filter(e=>e.name==='SetBindings'&&e.p.Updates[0].Path==='/main/rows_'+kind);
      assert.equal(rows.length,1);
      assert.equal(rows[0].p.Updates[0].Key,'phase');
      assert.equal(rows[0].p.Updates.at(-1).Path,'/main/card_'+kind+'/reset_'+kind);
      assert(!rows[0].p.Updates.some(u=>u.Key==='themebgColor'));
    }
  }
  desktop='fail';
  const n=calls.length;advance();
  assert.equal(ctx.__test('theme'),names[i]);
  assert.equal(colorsSince(n).length,0);
  const next=(i+1)%3, req=files['/littlefs/quota-request.json'].request_id;
  desktop={desktop_theme_applied:-1,desktop_theme_index:next};
  const change=calls.length;advance();checkColors(change,next);
  assert.equal(files['/littlefs/quota-request.json'].request_id,req);
  assert.equal(texts['/main/card_primary/primary'],'68');
  assert.equal(texts['/main/card_secondary/secondary'],'34');
  ctx.brookesia_app.on_pause();
  desktop={desktop_theme_applied:i};
  const paused=calls.length;advance();assert.equal(calls.length,paused);
  ctx.brookesia_app.on_resume();checkColors(paused,i);
  ctx.brookesia_app.on_stop();
}
console.log('Jade, coast and amber: start, live switch, resume, failed state read, no redundant theme redraws, 390 timed row repaints passed.');
