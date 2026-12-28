const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),code=fs.readFileSync(root+'/src/app/main.js','utf8');
const layout=JSON.parse(fs.readFileSync(root+'/src/res/screens/main.json','utf8')),resources=new Set(JSON.parse(fs.readFileSync(root+'/src/res/images/index.json','utf8')).images.map(i=>i.id));
const nodes=new Map();function walk(n,p=''){p+='/'+n.id;nodes.set(p,n);for(const c of n.children||[])walk(c,p);}walk(layout);
function setup({now=Date.UTC(2026,10,9,15,59,59),weatherCode=2,battery=86,online=true}={}){
 const env={now,battery,online,asleep:false,calls:[],files:{},timer:0};
 env.files['/littlefs/clock-face.json']={face:2};
 env.files['/littlefs/weather-cache.json']={mode:'shanghai',location:{city:'上海',latitude:31.2304,longitude:121.4737},received_at:now-1000,data:{current:{temperature_2m:23,weather_code:weatherCode,is_day:1},utc_offset_seconds:28800,daily:{time:['2026-11-09','2026-11-10'],sunrise:['2026-11-09T06:15','2026-11-10T06:16'],sunset:['2026-11-09T16:59','2026-11-10T16:58']}}};
 class Clock extends Date{static now(){return env.now;}}
 const context=vm.createContext({Date:Clock,brookesia:{subscribe_event(){},start_service:n=>n,call_function(h,n,j){
  const a=JSON.parse(j);env.calls.push({h,n,a});let data=null;
  if(n==='ExecuteBatch'){data={Success:true,Results:a.Commands.map((cmd,i)=>{env.calls.push({h,n:cmd.Name,a:cmd.Params});assert(!cmd.Params.Path||nodes.has(cmd.Params.Path));if(cmd.Name==='SetViewSrc')assert(resources.has(cmd.Params.Src));return {Name:cmd.Name,Data:{AnimationId:100+i}};})};}

  if(n==='FSReadText')data=JSON.stringify(env.files[a.Path]??null);
  if(n==='FSWriteText')env.files[a.Path]=JSON.parse(a.Data);
  if(n==='GetGeneralState')data=env.online?'Connected':'Disconnected';
  if(h==='DeviceModes'&&n==='GetState')data={battery_status:env.battery,screen_asleep:env.asleep};
  if(n==='StartPeriodic')data=++env.timer;
  if(n==='SetText'||n==='SetViewSrc'||n==='SetBinding'){
   assert(nodes.has(a.Path),a.Path);if(n==='SetViewSrc')assert(resources.has(a.Src),'unknown source '+a.Src);
   if(n==='SetBinding')assert(Object.values(nodes.get(a.Path).bindings||{}).includes(a.Key),'missing binding '+a.Path+' '+a.Key);
  }
  if(n==='SetBindings')for(const u of a.Updates){assert(nodes.has(u.Path));assert(Object.values(nodes.get(u.Path).bindings||{}).includes(u.Key));}
  return JSON.stringify({success:true,data});
 }}});
 vm.runInContext(code,context);env.app=context.brookesia_app;env.app.on_start();
 env.step=(ms,name='clock')=>{env.now+=ms;env.app.on_timer(1,name);};
 env.src=p=>env.calls.filter(c=>c.n==='SetViewSrc'&&c.a.Path===p).at(-1)?.a.Src;
 return env;
}

const e=setup({now:Date.UTC(2026,11,28,2,9,58)});
const ui=()=>e.files['/littlefs/clock-state.json'];
function swipe(dx,dy=0){
 e.app.on_action('facePress','',{x:200,y:170});
 e.app.on_action('faceMove','',{x:200+dx,y:170+dy});
 e.app.on_action('faceRelease','',{x:200+dx,y:170+dy});
 e.step(220);
}
const lastText=p=>e.calls.filter(v=>v.n==='SetText'&&v.a.Path==='/main/status/'+p).at(-1)?.a.Text;
assert.equal(lastText('week'),'周一');
assert.equal(lastText('date'),'12月28日');
assert.equal(lastText('weather/temperature'),'23°C');
swipe(0,100);assert.equal(ui().face,2);
swipe(-120);assert.equal(ui().face,0);
assert.equal(e.src('/main/companion/window/scene'),'icon_wifi_off');
assert.equal(e.src('/main/flip/seconds'),'seconds_58');
const initial=e.calls.length;
const seen=new Set();
for(let s=0;s<61;s++){
 e.step(1000);
 const sec='seconds_'+new Date(e.now).getUTCSeconds();
 seen.add(sec);assert.equal(e.src('/main/flip/seconds'),sec);
 if(s===1){
  const changed=e.calls.slice(initial).filter(v=>v.n==='SetViewSrc'&&v.a.Path.endsWith('/flap'));
  assert.equal(changed.length,2);
  for(let j=0;j<10;j++)e.step(40,'flip');
  assert.equal(e.src('/main/flip/d2/bottom'),'big_bottom_1');
  assert.equal(e.src('/main/flip/d3/bottom'),'big_bottom_0');
 }
}
assert.equal(seen.size,60);
assert(e.calls.slice(initial).filter(v=>v.n==='FSWriteText'&&v.a.Path==='/littlefs/clock-state.json').length<=1);
swipe(-120);assert.equal(ui().face,1);
assert.equal(e.src('/main/analog/dial'),'metal_dial');
for(let s=0;s<60;s++){
 let i=e.calls.length;e.step(1000);
 let u=e.calls.slice(i).filter(v=>v.n==='SetBindings').flatMap(c=>c.a.Updates);
 const hands=u.filter(a=>a.Key==='points');
 assert.equal(hands.length,3);
 for(const a of hands)for(const p of JSON.parse(a.Value))assert(p.x>=0&&p.x<344&&p.y>=0&&p.y<344);
}
swipe(-130);assert.equal(ui().face,2);
assert.equal(e.src('/main/analog/dial'),'icon_wifi_off');
assert(e.src('/main/companion/window/scene').startsWith('cat_background_'));
swipe(130);assert.equal(ui().face,1);
e.app.on_pause();e.app.on_resume();
assert.equal(ui().face,1);
console.log('Three faces passed: 60 seconds, 60 hand positions, multi-digit carry, swipes both ways, vertical pass-through, pause/resume and artwork release.');
