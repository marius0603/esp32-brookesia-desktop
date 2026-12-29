const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/../src/app/main.js','utf8');
const assets=new Map(require('../src/res/images/index.json').images.map(x=>[x.id,x]));
const layout=require('../src/res/screens/main.json');
const names=['jade','coast','amber'],layers=['flip','analog','companion'];
const nodes=new Map();
function walk(n,base=''){
 const key=base+'/'+n.id;
 assert(!nodes.has(key));nodes.set(key,n);
 if(n.imageProps)assert(assets.has(n.imageProps.src.slice(8,-1)));
 for(const child of n.children||[])walk(child,key);
}
walk(layout);
function run(index,face,day){
 let now=Date.UTC(2026,9,18,day?2:14,8,23);
 const files={'/littlefs/clock-face.json':{face},'/littlefs/weather-settings.json':{mode:'qingdao'},
  '/littlefs/weather-cache-qingdao.json':{mode:'qingdao',location:{city:'青岛',latitude:36.0671,longitude:120.3826},
   received_at:now,data:{current:{temperature_2m:18,weather_code:2,is_day:+day}}}};
 const screen=structuredClone(layout),tree=new Map();
 function visit(n,k=''){k+='/'+n.id;tree.set(k,n);for(const q of n.children||[])visit(q,k);}
 visit(screen);
 let writes=0,applied=index,requested=(index+1)%3,readable=true;
 function update(a){
  const node=tree.get(a.Path);assert(node,a.Path);
  const target=Object.keys(node.bindings).find(key=>node.bindings[key]===a.Key);
  assert(target,a.Path+' '+a.Key);
  const [field,prop]=target.split('.');
  node[field][prop]=a.Value.startsWith('#')?a.Value:JSON.parse(a.Value);
 }
 function call(n,a){
  switch(n){
   case 'GetState':if(!readable)throw Error('offline');return {desktop_theme_applied:applied,desktop_theme_index:requested,battery_status:86};
   case 'GetGeneralState':return 'Connected';
   case 'SetBindings':a.Updates.forEach(update);break;
   case 'SetBinding':update(a);break;
   case 'SetText':tree.get(a.Path).labelProps.text=a.Text;break;
   case 'SetViewSrc':{
    const img=assets.get(a.Src);assert(img,a.Src);
    const el=tree.get(a.Path);assert(el?.imageProps,a.Path);
    el.src=img;
    break;
   }
   case 'FSReadText':return JSON.stringify(files[a.Path]||null);
   case 'FSWriteText':writes++;files[a.Path]=JSON.parse(a.Data);break;
   case 'ExecuteBatch':return {Success:true,Results:a.Commands.map(cmd=>({Name:cmd.Name,Data:call(cmd.Name,cmd.Params)}))};
   case 'StartViewAnimation':return {AnimationId:1};
   case 'StartPeriodic':return 1;
  }
 }
 const ctx=vm.createContext({Date:class extends Date{static now(){return now;}},brookesia:{
  subscribe_event(){},start_service:s=>s,call_function(h,n,j){
   return JSON.stringify({success:true,data:call(n,JSON.parse(j))});
  }
 }});
 vm.runInContext(source,ctx);const app=ctx.brookesia_app;app.on_start();
 function check(expected){
  const state=files['/littlefs/clock-state.json'];
  assert.equal(state.theme,expected);assert.equal(state.face,face);
  assert.equal(state.digits,day?(face===2?'100823':'1008'):(face===2?'220823':'2208'));
  const root='/main/'+layers[face];
  for(let n=0;n<3;n++)assert.equal(tree.get('/main/'+layers[n]).commonProps.hidden,n!==face);
  for(const [key,el] of tree){
   if(!key.startsWith(root+'/')||!el.imageProps||el.commonProps.hidden||key.endsWith('/flap'))continue;
   assert(el.src?.id.startsWith(el.id==='motion'?'cat_':expected+'_'),key+' '+el.src?.id);
   assert.equal(el.src.width,el.placement.width,key);
   assert.equal(el.src.height,el.placement.height,key);
  }
  assert.equal(tree.get('/main/status/percent').labelProps.text,'86%');
  if(face===0)assert.equal(tree.get(root+'/marker').placement.x,164);
  if(face===1){
   assert.equal(tree.get(root+'/day').labelProps.text,'18');
   assert.equal(state.handSample[2],138);
   assert(Math.abs(state.handSample[0]-304.19167)<.001);
  }
  if(face===2)assert.equal(state.cat_scene,day?'day':'night');
 }
 check(names[index]);
 const snapshot=structuredClone(screen);
 requested=index;applied=(index+1)%3;
 app.on_pause();app.on_resume();check(names[applied]);
 readable=false;app.on_pause();app.on_resume();check(names[applied]);
 readable=true;applied=-1;app.on_pause();app.on_resume();check(names[requested]);
 applied=(index+2)%3;now+=5100;app.on_timer(1,'clock');
 assert.equal(files['/littlefs/clock-state.json'].theme,names[applied]);
 assert.equal(files['/littlefs/clock-face.json'].face,face);
 const before=writes;
 // Exercise both directions with the real release path and no delay for storage.
 let current=face;
 for(const direction of [1,1,1,-1,-1,-1,1,-1,1]){
  now+=310;
  const touch=(action,x)=>app.on_action('face'+action,'/main/swipe',JSON.stringify({x,y:200}));
  touch('Press',240);touch('Move',240-direction*70);touch('Release',240-direction*135);
  current=(current+direction+3)%3;
  const root='/main/'+layers[current];
  for(let n=0;n<3;n++)assert.equal(tree.get('/main/'+layers[n]).commonProps.hidden,n!==current);
  const family=names[applied]+'_'+['big','dial','clock'][current];
  for(let i=0;i<4;i++)assert(tree.get(root+'/tile'+i).src.id.startsWith(family));
  if(current!==1){
   const date=new Date(now+28800000);
   const digits=date.toISOString().slice(11,current===2?19:16).replaceAll(':','');
   for(let i=0;i<digits.length;i++)for(const half of ['top','bottom']){
    const prefix=names[applied]+'_'+(current===0?'big':i<4?'clock':'accent');
    assert.equal(tree.get(root+'/d'+i+'/'+half).src.id,prefix+'_'+half+'_'+digits[i]);
   }
  }
  assert.equal(writes,before);
 }
 app.on_stop();
 assert.equal(files['/littlefs/clock-face.json'].face,current);
 assert.equal(writes,before+1);

 return snapshot;
}
if(require.main===module){
 for(let i=0;i<3;i++)for(let f=0;f<3;f++)for(const day of [true,false])run(i,f,day);
 console.log('9 faces, both sun states, real asset bindings, hand angles, theme changes and fallback passed');
}
module.exports=run;
