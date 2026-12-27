const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname,'../src/app/main.js'),'utf8');
const nodes={};
const imageIndex=JSON.parse(fs.readFileSync(path.join(__dirname,'../src/res/images/index.json'),'utf8')).images;
const images=Object.fromEntries(imageIndex.map(asset=>[asset.id,asset]));
// Binding fields supported by the target Brookesia GUI ABI for these effects.
const supportedFxFields=new Set(['commonProps.hidden','style.bgColor','style.bgGradientColor','style.opacity','style.textColor','style.borderColor','placement.x','placement.y','labelProps.text','lineProps.points','dropdownProps.selectedIndex']);
function walk(node,parent=''){const p=parent+'/'+node.id;nodes[p]=node;for(const c of node.children||[])walk(c,p);}
walk(JSON.parse(fs.readFileSync(path.join(__dirname,'../src/res/screens/main.json'),'utf8')));
const template=require('../src/res/screens/hour_card.json');
for(let i=0;i<24;i++)walk({...template.node,id:'h'+i},'/main/content/hourly');
const fixture = {current:{time:'2026-10-18T20:00',temperature_2m:23.6,relative_humidity_2m:82,
  apparent_temperature:26.1,is_day:0,precipitation:0.1,weather_code:51,wind_speed_10m:3.06},
  hourly:{time:Array.from({length:25},(_,i)=>new Date(Date.UTC(2026,9,18,20+i)).toISOString().slice(0,16)),
    temperature_2m:Array(25).fill(24),weather_code:Array(25).fill(51),is_day:Array(25).fill(0)}};

function harness(online=true, files={}, compact=false, device=null) {
  let now=1792324800000, nextId=1;
  const calls=[], texts={};
  class Clock extends Date {static now(){return now;}}
  const ctx=vm.createContext({console,Date:Clock,brookesia:{
    start_service:name=>name, subscribe_event:()=>1,
    call_function(handle,name,json) {
      const p=JSON.parse(json); calls.push({handle,name,p}); let data=null;
      if(name==='SetBindings')for(const u of p.Updates){
        const field=Object.entries(nodes[u.Path]?.bindings||{}).find(([field,key])=>key===u.Key)?.[0];
        assert.ok(field,'Missing GUI binding '+u.Path+' '+u.Key);assert.ok(supportedFxFields.has(field),'Unsupported target GUI field '+field);
      }
      if (name==='SetViewSrc' && p.Path==='/main/sky_texture') {
        assert.equal(nodes[p.Path].imageProps.innerAlign,'tile');
        assert.ok(images[p.Src],p.Src);
      }
      if (name==='FSReadText') {if (!(p.Path in files)) return JSON.stringify({success:false,error:'missing'});data=JSON.stringify(files[p.Path]);}
      if (name==='FSWriteText') files[p.Path]=JSON.parse(p.Data);
      if (name==='GetGeneralState') data=online?'Connected':'Started';
      if (handle==='DeviceModes' && name==='GetState') data=device;
      if (name==='GetViewFrame' && compact) data={width:480,height:480};
      if (name==='RequestAsync') data=nextId++;
      if (name==='StartPeriodic') data=99;
      if (name==='SetText') texts[p.Path]=p.Text;
      return JSON.stringify({success:true,data});
    }
  }});
  vm.runInContext(code.replace(/\n\}\)\(\);\s*$/, '\nglobalThis.__test = expression => eval(expression);\n})();'),ctx);
  return {app:ctx.brookesia_app,calls,texts,files,
    value:s=>ctx.__test(s), advance:n=>{now+=n;},setTime:n=>{now=n;}, online:b=>{online=b;},
    requests:()=>calls.filter(c=>c.name==='RequestAsync'),
    complete:(id,body=fixture,status=200)=>ctx.brookesia_app.on_event('Http','RequestCompleted',
      JSON.stringify({RequestId:id,Response:{status_code:status,error:'Ok',body:JSON.stringify(body)}}))};
}
let count=0;
function test(name,fn) {fn();count++;console.log('ok '+name);}
test('compact weather draws six live values and opens the original detail view',()=>{
  const h=harness(true,{},true);
  h.app.on_start();
  h.complete(1);
  const updates=h.calls.filter(call=>call.name==='SetBindings').flatMap(call=>call.p.Updates);
  const trace=updates.findLast(update=>update.Path==='/main/compact/home/data/forecast/trace');
  assert.deepEqual(JSON.parse(trace.Value).map(point=>point.x),[45,112,179,246,313,380]);
  assert.equal(updates.findLast(update=>update.Path==='/main/compact/home/data/hero/temperature').Value,'24°');
  assert.equal(h.calls.some(call=>call.name==='StartPeriodic' && call.p.Name==='weather_fx'),true);
  h.app.on_action('compact.details');
  assert.equal(h.texts['/main/content/temperature'],'23.6°C');
  assert.equal(h.calls.some(call=>call.name==='StartPeriodic' && call.p.Name==='weather_fx'),true);
});
test('desktop colors cover overview, city choice and all hourly cards',()=>{
  const overview='/main/compact/home';
  const detail='/main/content';
  const h=harness(true,{},true,{app_background_follows_theme:true});
  const role=name=>'${color.'+name+'}';
  for (const [suffix,field,name] of [
    ['/city','bgColor','surface.base'],
    ['/data/forecast','bgColor','surface.base'],
    ['/data/forecast','borderColor','border.default'], ['/data/forecast/trace','lineColor','primary.fill'],
    ['/data/forecast/hour0','textColor','text.muted'], ['/refresh','bgColor','surface.base']
  ]) assert.equal(nodes[overview+suffix].style[field],role(name));
  assert.equal(nodes[detail+'/hourly/h0'].style.bgColor,role('surface.base'));
  h.app.on_start();
  h.complete(1,solarFixture(0));
  h.app.on_action('compact.details');
  const read=(path,key)=>h.calls.filter(c=>c.name==='SetBindings').flatMap(c=>c.p.Updates)
    .findLast(u=>u.Path===path && u.Key===key)?.Value;
  assert.equal(read('/main','sky'),role('bg.base'));
  assert.equal(read('/main','sky_bottom'),role('bg.overlay'));
  assert.equal(read('/main/sky_texture','opacity'),'16');
  assert.equal(read(detail+'/temperature','ink'),role('primary.fill'));
  const surfaces=new Set();
  for(let i=0;i<24;i++){
    const card=detail+'/hourly/h'+i;
    surfaces.add(read(card,'card_bg'));
    assert.equal(read(card+'/temperature','ink'),role('primary.fill'));
    assert.equal(read(card+'/condition','muted_ink'),role('text.muted'));
  }
  assert.deepEqual(surfaces,new Set([role('surface.base'),role('surface.raised')]));
  assert.ok(h.value('fxTimer'));
});
test('missing values and WMO codes',()=>{
  const h=harness();assert.equal(h.value('num(null)'), '--');assert.equal(h.value('num(0)'), '0');
  assert.equal(h.value('condition(0,0)'), '晴夜');assert.equal(h.value('condition(97,1)'), '强雷雨');
  assert.throws(()=>h.value('validateWeather({current:{temperature_2m:null}})'));
});
test('offline -> connected starts asynchronous Shanghai request and updates GUI/cache',()=>{
  const h=harness(false);h.app.on_start();assert.equal(h.requests().length,0);
  assert.match(h.texts['/main/content/source'],/^未联网/);
  h.online(true);h.app.on_timer();assert.equal(h.requests().length,1);
  assert.match(h.requests()[0].p.Request.url,/latitude=31.2304/);
  assert.equal(h.requests()[0].p.Request.tls_verify,'Verify');h.complete(1);
  assert.equal(h.texts['/main/content/temperature'],'23.6°C');assert.equal(h.texts['/main/content/condition'],'小毛毛雨');
  assert.equal(h.files['/littlefs/weather-cache.json'].data.current.temperature_2m,23.6);
  assert.equal(h.calls.filter(c=>c.name==='Request').length,0);
});
test('ten minute refresh, failure retains data, backoff, unrelated completion ignored',()=>{
  const h=harness();h.app.on_start();h.complete(1);h.advance(601000);h.app.on_timer();
  assert.equal(h.requests().length,2);h.complete(2,{},503);
  assert.equal(h.texts['/main/content/temperature'],'23.6°C');assert.match(h.texts['/main/content/condition'],/缓存/);
  h.advance(5000);h.app.on_timer();assert.equal(h.requests().length,2);
  h.advance(60000);h.app.on_timer();assert.equal(h.requests().length,3);
  h.complete(999);assert.equal(h.value('pending.id'),3);
});
test('connection budget stops after three failures and tapping refresh re-arms it',()=>{
  const h=harness();h.app.on_start();
  assert.match(h.texts['/main/content/source'],/^连接中/);
  h.complete(1,{},503);assert.match(h.texts['/main/content/source'],/^服务不可用/);
  h.advance(10000);h.app.on_timer();h.complete(2,{},503);
  h.advance(30000);h.app.on_timer();h.complete(3,{},503);
  h.advance(900000);h.app.on_timer();assert.equal(h.requests().length,3);
  h.app.on_action('refresh');assert.equal(h.requests().length,4);
  h.app.on_stop();assert.ok(h.calls.some(c=>c.name==='CancelRequest'&&c.p.RequestId===4));
});
test('disconnect cancels pending operation, reconnect retries',()=>{
  const h=harness();h.app.on_start();h.online(false);h.app.on_timer();
  assert.equal(h.value('pending'),null);assert.equal(h.calls.filter(c=>c.name==='CancelRequest').length,1);
  h.online(true);h.app.on_timer();assert.equal(h.requests().length,2);
});
test('city selection saves the choice and never displays the previous city or its late response',()=>{
  const h=harness(true,{},true);h.app.on_start();
  assert.match(h.requests()[0].p.Request.url,/latitude=31.2304/);
  h.app.on_action('compact.city','/main/compact/city',JSON.stringify({selectedIndex:1}));
  assert.match(h.requests()[1].p.Request.url,/latitude=36.0671/);
  assert.equal(h.files['/littlefs/weather-settings.json'].mode,'qingdao');
  assert.equal(h.files['/littlefs/weather-state.json'].temperature,null);
  h.complete(1);
  assert.equal(h.files['/littlefs/weather-state.json'].temperature,null);
  h.complete(2);
  assert.equal(h.files['/littlefs/weather-cache-qingdao.json'].mode,'qingdao');
  const restarted=harness(false,h.files,true);restarted.app.on_start();
  assert.equal(restarted.files['/littlefs/weather-state.json'].location.city,'青岛');
  assert.equal(restarted.files['/littlefs/weather-state.json'].temperature,23.6);
});
test('legacy automatic location defaults to Shanghai in the regional picker',()=>{
  const h=harness(true,{'/littlefs/weather-settings.json':{mode:'auto'}},true);h.app.on_start();
  assert.match(h.requests()[0].p.Request.url,/latitude=31.2304/);
  assert.equal(h.files['/littlefs/weather-state.json'].mode,'shanghai');
});
test('cache is restored offline and stale data is marked',()=>{
  const h=harness();h.app.on_start();h.complete(1);
  const restarted=harness(false,h.files);restarted.advance(1900000);restarted.app.on_start();
  assert.equal(restarted.texts['/main/content/temperature'],'23.6°C');
  assert.match(restarted.texts['/main/content/condition'],/缓存/);
  assert.match(restarted.texts['/main/content/source'],/数据过期/);
  assert.equal(restarted.requests().length,0);
});
test('24 hourly entries, accurate themes, bounded droplet updates and pause',()=>{
  const h=harness();h.app.on_start();h.complete(1);
  assert.equal(h.value('hours24(data).length'),24);assert.equal(h.value('fxScene'),'rain');
  assert.equal(h.texts['/main/content/hourly/h23/time'],'19:00');
  assert.equal(h.value('sceneFor(97,1)'),'storm');assert.equal(h.value('sceneFor(75,0)'),'snow');
  assert.equal(h.value('sceneFor(45,1)'),'fog');assert.equal(h.value('sceneFor(0,0)'),'clear_night');
  for(let i=0;i<8;i++){h.advance(125);h.app.on_timer(99,'weather_fx');}
  assert.equal(h.value('fxFrames'),8);
  h.app.on_pause();const countBefore=h.calls.length;h.app.on_timer(99,'weather_fx');h.app.on_timer();
  assert.equal(h.calls.length,countBefore); // Neither background drawing nor Wi-Fi polling.
  assert.equal(h.files['/littlefs/weather-state.json'].fx_active,false);
});

test('all actual weather scenes animate using declared, bounded GUI updates',()=>{
  for(const [code,day,scene] of [[2,1,'cloudy_day'],[3,0,'cloudy_night'],[0,1,'clear_day'],[0,0,'clear_night'],[45,1,'fog'],[75,1,'snow'],[95,1,'storm']]){
    const h=harness(),value=JSON.parse(JSON.stringify(fixture));value.current.weather_code=code;value.current.is_day=day;
    h.app.on_start();h.complete(1,value);assert.equal(h.value('fxScene'),scene);assert.ok(h.value('fxTimer'));
    const start=h.calls.length;
    for(let i=0;i<8;i++){h.advance(250);h.app.on_timer(99,'weather_fx');}
    const batches=h.calls.slice(start).filter(c=>c.name==='SetBindings');
    assert.ok(batches.length>0,scene);assert.ok(batches.every(c=>c.p.Updates.length<=32));
    assert.equal(h.files['/littlefs/weather-state.json'].fx_frames,8);
    h.app.on_pause();assert.equal(h.value('fxTimer'),0);assert.equal(h.value('tickTimer'),0);
    h.app.on_resume();assert.ok(h.value('fxTimer'));assert.ok(h.value('tickTimer'));
    h.app.on_stop();h.app.on_start();assert.ok(h.value('fxTimer'),'restart must restart '+scene);
    h.advance(100000000000);h.app.on_timer(99,'weather_fx');assert.ok(h.value('fxElapsed')<=1,'clock sync must not jump the animation');
  }
});
test('night effect has visible movement and stops drawing while screen sleeps',()=>{
  const h=harness(),value=JSON.parse(JSON.stringify(fixture));value.current.weather_code=0;value.current.is_day=0;
  h.app.on_start();h.complete(1,value);
  const ys=[],opacities=[];
  for(let i=0;i<48;i++){
    h.advance(250);h.app.on_timer(99,'weather_fx');
    ys.push(h.value("fxValues['moon/y']"));opacities.push(h.value("fxValues['stars/s0/opacity']"));
  }
  assert.ok(Math.max(...ys)-Math.min(...ys)>=18);
  assert.ok(Math.max(...opacities)-Math.min(...opacities)>=200);
  h.value('screenAsleep=true;applyScene()');assert.equal(h.value('fxTimer'),0);
  const before=h.calls.length;h.app.on_timer(99,'weather_fx');assert.equal(h.calls.length,before);
  h.value('screenAsleep=false;applyScene()');assert.ok(h.value('fxTimer'));
});

test('static backgrounds use supported opacity and the full-screen shade cannot cover effects',()=>{
  for(const [path,node] of Object.entries(nodes))assert.ok(!('bgOpacity' in (node.style||{})),path+' uses unsupported background opacity');
  const backdrop=nodes['/main/backdrop'],shade=nodes['/main/backdrop/shade'];
  assert.ok(shade.style.opacity>0 && shade.style.opacity<=64,'shade must leave weather effects visible');
  assert.ok(!backdrop.style.opacity,'the effects parent must retain full opacity');
  assert.ok(!nodes['/main/content'].style.bgColor,'text container must not paint over the effects');
  assert.ok(backdrop.children.indexOf(shade)>backdrop.children.indexOf(nodes['/main/backdrop/stars']));
});

test('moon uses the existing transparent crescent asset and stars have no rectangular trail',()=>{
  const moon=nodes['/main/backdrop/moon'];assert.equal(moon.type,'image');assert.equal(moon.imageProps.src,'${image.wx_moon}');assert.ok(!moon.children && !moon.style.bgColor);
  const shooting=nodes['/main/backdrop/stars/shooting'];assert.equal(shooting.placement.width,10);assert.equal(shooting.placement.height,10);assert.equal(shooting.children.length,3);
  assert.ok(shooting.children.some(c=>c.id==='vertical'));assert.ok(shooting.children.some(c=>c.id==='horizontal'));assert.ok(!shooting.style.bgColor);
});

test('cloud layers use filled transparent cloud artwork rather than oval containers',()=>{
  for(const id of ['c0','c1']){
    const n=nodes['/main/backdrop/clouds/'+id];assert.equal(n.type,'image');
    assert.equal(n.imageProps.src,'${image.wx_cloud}');assert.ok(!n.style.bgColor && !n.children);
    assert.ok(n.style.opacity>=160);assert.equal(n.bindings['placement.x'],'x');assert.equal(n.bindings['placement.y'],'y');
  }
});
test('re-evaluating app in retained JavaScript context does not redeclare globals',()=>{const c=vm.createContext({});vm.runInContext(code,c);vm.runInContext(code,c);assert.equal(typeof c.brookesia_app.on_start,'function');});
function solarFixture(code=61){
 const v=JSON.parse(JSON.stringify(fixture));v.current.weather_code=code;v.current.is_day=1;v.utc_offset_seconds=28800;
 v.daily={time:['2026-10-18','2026-10-19'],sunrise:['2026-10-18T06:10','2026-10-19T06:11'],sunset:['2026-10-18T17:20','2026-10-19T17:19'],daylight_duration:[40200,40080]};return v;
}
test('city sunrise inclusive and sunset exclusive override stale current is_day',()=>{
 const h=harness();h.setTime(Date.parse('2026-10-18T06:09:59+08:00'));h.app.on_start();h.complete(1,solarFixture(0));
 assert.match(h.requests()[0].p.Request.url,/daily=sunrise,sunset,daylight_duration/);
 assert.equal(h.value('fxDay'),0);assert.equal(h.value('fxScene'),'clear_night');
 h.advance(1000);h.app.on_timer();assert.equal(h.value('fxDay'),1);assert.equal(h.value('fxScene'),'clear_day');
 h.setTime(Date.parse('2026-10-18T17:20:00+08:00'));h.app.on_timer();assert.equal(h.value('fxDay'),0);assert.equal(h.value('fxScene'),'clear_night');
 assert.match(h.texts['/main/content/condition'],/晴夜$/);
});
test('each precipitation layer has distinct day/night sky and keeps its animation',()=>{
 for(const [code,scene] of [[61,'rain'],[95,'storm'],[75,'snow'],[45,'fog'],[2,'cloudy_day']]){
  const h=harness();h.setTime(Date.parse('2026-10-18T12:00:00+08:00'));h.app.on_start();h.complete(1,solarFixture(code));
  assert.equal(h.value('fxScene'),scene);const daySky=h.calls.filter(c=>c.name==='SetBindings').flatMap(c=>c.p.Updates).filter(u=>u.Key==='sky').at(-1).Value;
  h.online(false);h.setTime(Date.parse('2026-10-18T17:20:00+08:00'));h.app.on_timer();
  assert.equal(h.value('fxDay'),0,'offline sunset must still switch');
  const nightSky=h.calls.filter(c=>c.name==='SetBindings').flatMap(c=>c.p.Updates).filter(u=>u.Key==='sky').at(-1).Value;
  assert.notEqual(daySky,nightSky);assert.ok(h.value('fxTimer'));
  const tiles=h.calls.filter(c=>c.name==='SetViewSrc' && c.p.Path==='/main/sky_texture').map(c=>c.p.Src);
  const root=scene.includes('_')?scene.split('_')[0]:scene;
  assert.deepEqual(tiles.slice(-2),['sky_'+root+'_day','sky_'+root+'_night']);
  h.advance(250);h.app.on_timer(99,'weather_fx');assert.ok(h.value('fxFrames')>0);
 }
});
test('city offset, midnight next-day solar data, hourly icons and missing/polar fallback',()=>{
 const h=harness();h.setTime(Date.parse('2026-10-18T22:15:00Z'));h.app.on_start();h.complete(1,solarFixture());
 assert.equal(h.value('cityTime(data)'), '2026-10-19T06:15:00');assert.equal(h.value('daylightNow().day'),1);
 h.setTime(Date.parse('2026-10-18T21:00:00Z'));h.app.on_timer();assert.equal(h.value('fxDay'),0);
 assert.equal(h.value("daylightAt(data,'2026-10-19T06:00',1).day"),0);
 assert.equal(h.value("daylightAt(data,'2026-10-19T07:00',0).day"),1);
 assert.equal(h.value("daylightAt(data,'2026-10-20T12:00',0).source"),'weather_flag');
 h.value('data.daily.sunrise[1]=null;data.daily.sunset[1]=null;data.daily.daylight_duration[1]=0');assert.equal(h.value('daylightNow().source'),'polar');assert.equal(h.value('daylightNow().day'),0);
 h.value('data.daily.daylight_duration[1]=86400');assert.equal(h.value('daylightNow().day'),1);
 h.value('data.daily.daylight_duration[1]=123;data.current.is_day=0');assert.equal(h.value('daylightNow().source'),'weather_flag');
});
test('sunset while screen sleeps applies on wake without drawing or growing timers asleep',()=>{
 const h=harness();h.setTime(Date.parse('2026-10-18T17:19:00+08:00'));h.app.on_start();h.complete(1,solarFixture());
 h.value('screenAsleep=true;applyScene()');assert.equal(h.value('fxTimer'),0);
 h.advance(120000);h.app.on_timer(99,'weather_fx');assert.equal(h.value('fxTimer'),0);
 h.value('screenAsleep=false;applyScene()');assert.equal(h.value('fxDay'),0);assert.ok(h.value('fxTimer'));
});
test('day skies stay visibly light with readable dark text; night restores original ink and shade',()=>{
 const luminance=hex=>{const c=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
 for(const code of [0,2,61,95,75,45]){
  const h=harness();h.setTime(Date.parse('2026-10-18T12:00:00+08:00'));h.app.on_start();h.complete(1,solarFixture(code));
  const get=(path,key)=>h.calls.filter(c=>c.name==='SetBindings').flatMap(c=>c.p.Updates).filter(u=>u.Path===path&&u.Key===key).at(-1).Value;
  const sky=get('/main','sky'),ink=get('/main/content/temperature','ink');assert.ok(luminance(sky)>.25,'day sky must not look like night');
  assert.ok((luminance(sky)+.05)/(luminance(ink)+.05)>4.5,'large temperature contrast');
  assert.equal(get('/main/backdrop/shade','opacity'),'12');assert.equal(get('/main/backdrop/rain','opacity'),'140');
  h.setTime(Date.parse('2026-10-18T19:00:00+08:00'));h.app.on_timer();
  assert.ok(luminance(get('/main','sky'))<.08);assert.equal(get('/main/content/temperature','ink'),'#ffffff');assert.equal(get('/main/backdrop/shade','opacity'),'45');
 }
});
test('hour cards use their forecast daylight, keep edge separation and avoid repainting unchanged themes',()=>{
 const h=harness();h.setTime(Date.parse('2026-10-18T12:00:00+08:00'));h.app.on_start();h.complete(1,solarFixture(2));
 const get=(path,key)=>h.calls.filter(c=>c.name==='SetBindings').flatMap(c=>c.p.Updates).filter(u=>u.Path===path&&u.Key===key).at(-1).Value;
 assert.equal(h.value('fxDay'),1); // Current sky is daytime, first forecast is 20:00.
 assert.equal(get('/main/content/hourly/h0','card_bg'),'#102b42');
 assert.equal(get('/main/content/hourly/h11','card_bg'),'#fff5e5'); // Next day 07:00.
 assert.notEqual(get('/main/content/hourly/h11','card_bg'),get('/main','sky_bottom'));
 assert.equal(get('/main/content/hourly/h11/time','ink'),'#183c55');
 assert.equal(get('/main/content/hourly/h0/time','ink'),'#e6effa');
 for(let i=0;i<24;i++){
  const node=nodes['/main/content/hourly/h'+i];assert.equal(node.style.borderWidth,1);assert.equal(node.style.radius,16);
  assert.equal(node.bindings['style.borderColor'],'card_edge');
 }
 const paints=()=>h.calls.filter(c=>c.name==='SetBindings').flatMap(c=>c.p.Updates).filter(u=>u.Key==='card_bg').length;
 const before=paints();h.advance(5000);h.app.on_timer();assert.equal(paints(),before);
 h.app.on_pause();h.app.on_resume();assert.equal(paints(),before+24,'resume must restore card styling');
 const themeBatches=h.calls.filter(c=>c.name==='SetBindings'&&c.p.Updates.some(u=>u.Key==='card_bg'));
 assert.ok(themeBatches.every(c=>c.p.Updates.length<=20));
});

test('all sky palettes ship with dithered LVGL RGB565 tiles',()=>{
 const palettes=harness().value('SKY_PALETTES');
 for(const [name,endpoints] of Object.entries(palettes)){
  const asset=images['sky_'+name];assert.ok(asset,name);
  const tile=fs.readFileSync(path.join(__dirname,'../src/res/images',asset.src));
  assert.equal(tile[0],0x19);assert.equal(tile[1],0x12);
  assert.equal(tile.readUInt16LE(4),asset.width);
  assert.equal(tile.readUInt16LE(6),asset.height);
  assert.equal(tile.length,12+asset.width*asset.height*2);
  const row=y=>Array.from({length:asset.width},(_,x)=>tile.readUInt16LE(12+(y*asset.width+x)*2));
  const average=y=>row(y).reduce((rgb,pixel,_,pixels)=>{
   rgb[0]+=((pixel>>11)/31)*255/pixels.length;
   rgb[1]+=(((pixel>>5)&63)/63)*255/pixels.length;
   rgb[2]+=((pixel&31)/31)*255/pixels.length;
   return rgb;
  },[0,0,0]);
  for(const [index,y] of [0,asset.height-1].entries()){
   const expected=endpoints[index].slice(1).match(/../g).map(c=>parseInt(c,16));
   assert.ok(average(y).every((value,channel)=>Math.abs(value-expected[channel])<3),name);
  }
  assert.ok(Array.from({length:asset.height},(_,y)=>y).some(y=>new Set(row(y)).size>1),name);
 }
});

test('picker reaches the 63 distinct landmarks via all 34 regions, with persistent coordinates',()=>{
 const rows=require('../tools/cities.json'),regions=[...new Set(rows.map(r=>r[0]))];
 assert.equal(regions.length,34);assert.equal(rows.length,63);
 assert.equal(rows.find(r=>r[1]==='qingdao')[5],'五月的风');
 assert.equal(new Set(rows.map(r=>r[1])).size,63);
 const hashes=new Set(),h=harness(true,{},true,{desktop_theme_applied:1});
 h.app.on_start();
 assert.deepEqual(JSON.parse(h.value('JSON.stringify(PLACES)')),rows);
 for(const [area,id,name,lat,lon,art] of rows){
   const group=rows.filter(r=>r[0]===area);
   assert.equal(group.length,['北京','上海','天津','重庆','香港','澳门'].includes(area)?1:area==='甘肃'?3:2);
   const asset=images['land_'+id];
   assert.ok(asset && asset.preload===false,id);
   const bytes=fs.readFileSync(path.join(__dirname,'../src/res/images',asset.src));
   assert.equal(bytes.readUInt16LE(4),296);assert.equal(bytes.readUInt16LE(6),164);
   hashes.add(require('node:crypto').createHash('sha256').update(bytes).digest('hex'));
   h.app.on_action('compact.pick');assert.equal(h.value('fxTimer'),0);
   const n=regions.indexOf(area);
   for(let j=0;j<3&&h.value('page')!==Math.floor(n/12);j++)h.app.on_action('compact.next');
   h.app.on_action('compact.r'+(n%12));
   if(group.length>1)h.app.on_action('compact.c'+group.findIndex(r=>r[1]===id));
   assert.equal(h.value('picking'),false);
   assert.equal(h.value('location.city'),name);
   assert.equal(h.value('location.landmark'),art);
   assert.equal(h.files['/littlefs/weather-settings.json'].mode,id);
   assert.ok(h.requests().at(-1).p.Request.url.includes('latitude='+lat+'&longitude='+lon+'&'));
   assert.ok(h.calls.some(c=>c.name==='SetViewSrc'&&c.p.Src==='land_'+id));
 }
 assert.equal(hashes.size,63);
 assert.equal(harness(false,h.files,true).app.on_start(),true);
 assert.equal(h.files['/littlefs/weather-state.json'].mode,'newtaipei');
});
test('all 24 skies, animation, day ranges, screen sleep and pause use valid resources',()=>{
 for(let i=0;i<3;i++)for(let day=0;day<=1;day++)for(const [sky,code] of [0,3,61,71].entries()){
   const device={desktop_theme_applied:i,screen_asleep:false};
   const h=harness(true,{},true,device),v=JSON.parse(JSON.stringify(fixture));
   v.current.is_day=day;v.current.weather_code=code;
   v.daily={time:['2026-10-18','2026-10-19','2026-10-20'],temperature_2m_max:[25,21,19],
     temperature_2m_min:[15,13,9],weather_code:[code,3,71]};
   h.app.on_start();h.complete(1,v);
   assert.equal(h.value('fxSky'),'scene_'+i+'_'+sky+'_'+day);
   assert.equal(h.value('fxDay'),day);assert.ok(h.value('fxTimer'));
   h.advance(300);h.app.on_timer(99,'weather_fx');assert.equal(h.value('fxFrames'),1);
   h.app.on_action('compact.days');
   const updates=h.calls.filter(c=>c.name==='SetBindings').flatMap(c=>c.p.Updates);
   assert.equal(updates.findLast(u=>u.Path.endsWith('/daily/range2')).Value,'9° / 19°');
   assert.equal(updates.findLast(u=>u.Path.endsWith('/daily/sky2')).Value,'小雪');
   h.app.on_action('compact.hours');
   device.screen_asleep=true;h.app.on_timer();assert.equal(h.value('fxTimer'),0);
   device.screen_asleep=false;h.app.on_timer();assert.ok(h.value('fxTimer'));
   h.app.on_pause();assert.equal(h.value('fxTimer'),0);
   h.app.on_resume();assert.ok(h.value('fxTimer'));
   for(const c of h.calls){
     if(c.name==='SetViewSrc'){assert.ok(images[c.p.Src]);assert.equal(nodes[c.p.Path].type,'image');}
     if(c.name==='SetBindings')assert.ok(c.p.Updates.length<=16);
   }
 }
});
test('picker backs out without a write and keeps forecast hidden across an async response',()=>{
 const h=harness(true,{},true);h.app.on_start();h.app.on_action('compact.pick');
 h.app.on_action('compact.prev');assert.equal(h.value('page'),2);
 h.app.on_action('compact.next');h.app.on_action('compact.r2');
 h.complete(1);assert.equal(h.value('fxTimer'),0);assert.equal(h.value('region'),'河北');
 h.app.on_action('compact.cancel');assert.equal(h.value('picking'),true);
 h.app.on_action('compact.cancel');assert.equal(h.value('picking'),false);
 assert.ok(h.value('fxTimer'));assert.equal(h.value('mode'),'shanghai');
 assert.equal(h.files['/littlefs/weather-settings.json'],undefined);
});

test('uncached city transitions do not load a day texture or reload the same night texture',()=>{
 const h=harness(true,{},true);
 const skies=()=>h.calls.filter(c=>c.name==='SetViewSrc'&&c.p.Path.endsWith('/hero/sky')).map(c=>c.p.Src);
 h.app.on_start();assert.deepEqual(skies(),[]);
 h.complete(1);assert.deepEqual(skies(),['scene_1_2_0']);
 h.app.on_action('compact.pick');h.app.on_action('compact.r0');
 assert.equal(h.value('mode'),'beijing');assert.equal(h.value('fxSky'),null);
 h.complete(2);assert.deepEqual(skies(),['scene_1_2_0']);
 const last=h.calls.filter(c=>c.name==='SetBindings').flatMap(c=>c.p.Updates)
  .filter(u=>u.Path.endsWith('/hero/sky')&&u.Key==='hidden').map(u=>u.Value);
 assert.deepEqual(last.slice(-2),['true','false']);
 assert.ok(h.value('fxTimer'));
});

test('Qingdao keeps its bay in every theme, sky and solar phase',()=>{
 for(let theme=0;theme<3;theme++)for(let day=0;day<2;day++)for(const [sky,code] of [0,3,61,71].entries()){
  const files={'/littlefs/weather-settings.json':{mode:'qingdao'}};
  const h=harness(true,files,true,{desktop_theme_applied:theme});
  h.app.on_start();
  h.complete(1,{...fixture,current:{...fixture.current,weather_code:code,is_day:day}});
  const id='bay_'+theme+'_'+sky+'_'+day;
  assert.equal(h.value('fxSky'),id);assert.equal(images[id].preload,false);
  assert.equal(h.value('location.landmark'),'五月的风');
  assert.equal(images[id].width,480);assert.equal(images[id].height,240);
  assert.ok(h.calls.some(c=>c.name==='SetViewSrc'&&c.p.Src==='land_qingdao'));
 }
});

test('all large overview images use bounded native buffers and valid two-byte RLE blocks',()=>{
 const art=imageIndex.filter(a=>/^(scene|bay|land)_/.test(a.id));
 assert.equal(art.length,111);
 for(const a of art){
  const b=fs.readFileSync(path.join(__dirname,'../src/res/images',a.src));
  const alpha=a.id.startsWith('land_');
  assert.equal(b[0],0x19);assert.equal(b[1],alpha?0x14:0x12);
  assert.equal(b.readUInt16LE(2),8);assert.equal(b.readUInt16LE(8),a.width*2);
  assert.equal(b.readUInt32LE(12),1);assert.equal(b.readUInt32LE(16),b.length-24);
  let p=24,n=0;
  while(p<b.length){
   const code=b[p++],len=code&127;
   assert.ok(len>0);
   p+=code&128?len*2:2;n+=len*2;
  }
  assert.equal(p,b.length);assert.equal(n,b.readUInt32LE(20));
  assert.equal(n,a.width*a.height*(alpha?3:2));
 }
});

test('the 24-hour strip and overview textures never stay mounted together',()=>{
 const h=harness(true,{},true);h.app.on_start();h.complete(1);
 assert.equal(nodes['/main/content/hourly'].children.length,0);
 assert.equal(h.value('mountedHours'),0);
 for(let i=0;i<2;i++){
  h.app.on_action('compact.details');
  assert.equal(h.value('mountedHours'),24);
  const added=h.calls.filter(c=>c.name==='CreateView');
  assert.equal(added.length,24*(i+1));
  assert.equal(added.at(-1).p.TemplateId,template.id);
  assert.equal(added.at(-1).p.InstanceId,'h23');
  h.app.on_action('compact.overview');
  assert.equal(h.value('mountedHours'),0);
  assert.equal(h.calls.filter(c=>c.name==='DestroyView').length,24*(i+1));
  assert.equal(h.value('fxSky'),'scene_1_2_0');
 }
});

test('each city outside Qingdao has a distinct painted landscape beyond its landmark and fits the hero',()=>{
 const crypto=require('node:crypto'),local=new Set();
 const box=nodes['/main/compact/home/data/hero/landmark'].placement;
 assert.equal(box.x+box.width,480);assert.equal(box.y+box.height,240);
 for(const [,id] of require('../tools/cities.json')){
  const a=images['land_'+id];
  assert.equal(a.width,box.width);assert.equal(a.height,box.height);
  const bytes=fs.readFileSync(path.join(__dirname,'../src/res/images',a.src));
  const decoded=Buffer.alloc(bytes.readUInt32LE(20));
  let n=0;
  for(let i=24;i<bytes.length;){
   const code=bytes[i++],len=code&127;
   if(code&128){bytes.copy(decoded,n,i,i+2*len);i+=2*len;}
   else{decoded.fill(bytes.subarray(i,i+2),n,n+2*len);i+=2;}
   n+=2*len;
  }
  // The left 100 columns exclude the landmark. Qingdao uses dedicated bay skies.
  const hash=crypto.createHash('sha256');let painted=0;
  for(let y=0;y<a.height;y++){
   const j=y*a.width;
   hash.update(decoded.subarray(2*j,2*j+200));
   const alpha=decoded.subarray(2*a.width*a.height+j,2*a.width*a.height+j+100);
   painted+=alpha.filter(v=>v>20).length;
   assert.equal(alpha[0]<8,true,id);
  }
  if(id==='qingdao')assert.equal(painted,0);
  else {assert.ok(painted>900,id+' is missing its landscape');local.add(hash.digest('hex'));}
 }
 assert.equal(local.size,62);
});

console.log(count+' weather tests passed');
