const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),raw=fs.readFileSync(path.join(root,'src/app/main.js'),'utf8');
const source=raw.replaceAll('reportError(e);','throw e;').replace(/\n\}\)\(\);\s*$/,'\nglobalThis.__test={validatePack,validateIndex,mediaPath,read:()=>({mode,index,packIndex,pending})};\n})();');
const starter=JSON.parse(fs.readFileSync(path.join(root,'packs/starter/pack.json'),'utf8'));
assert.deepEqual(starter.cards.slice(0,6).map(c=>c.name),['猫','狗','牛','马','兔子','鸭']);
assert.deepEqual(starter.cards.slice(0,6).map(c=>c.english),['Cat','Dog','Cow','Horse','Rabbit','Duck']);
assert.equal(new Set(starter.cards.map(c=>c.id)).size,starter.cards.length);
const fonts=JSON.parse(fs.readFileSync(path.join(root,'../../platform/super_s3_216/littlefs/system/fonts/index.json'),'utf8'));
assert(fonts.fonts.every(f=>Array.isArray(f.languages)&&f.languages.length),'Font registration requires languages');
const doc=JSON.parse(fs.readFileSync(path.join(root,'src/res/screens/main.json'),'utf8')),views=new Map();
const actions=new Set();
(function scan(n,p=''){p+='/'+n.id;views.set(p,n);for(const event of n.events||[]){assert(!actions.has(event.action),'Document actions must be unique: '+event.action);actions.add(event.action);}for(const c of n.children||[])scan(c,p);})(doc);
const files={'/sdcard/learning/index.json':JSON.stringify({schema:1,packs:[{id:'starter',title:'启蒙包'},{id:'second',title:'加包演示'}]}),'/sdcard/learning/packs/starter/pack.json':JSON.stringify(starter),'/sdcard/learning/packs/second/pack.json':JSON.stringify({...starter,id:'second',title:'加包演示'})};
let theme=1,audio={state:'Idle',active:false,recorded_bytes:0,recorded_ms:0},calls=[],texts={},values={},now=1000;
class Clock extends Date{static now(){return now;}}
const ctx=vm.createContext({Date:Clock,brookesia:{start_service:n=>n,call_function(h,n,j){const a=JSON.parse(j);calls.push({h,n,a});let data=null;
 if(h==='SystemGui'&&a.Path)assert(views.has(a.Path),'Missing view '+a.Path);
 if(n==='SetText')texts[a.Path]=a.Text;
 if(n==='SetBinding'){assert(Object.values(views.get(a.Path).bindings||{}).includes(a.Key),'Missing binding '+a.Key);values[a.Path+':'+a.Key]=a.Value;}
 if(n==='SetBindings'){
  assert(a.Updates.length<=12);
  for(const {Path,Key,Value} of a.Updates){
   assert(views.has(Path),Path);
   assert(Object.values(views.get(Path).bindings||{}).includes(Key),Path+' '+Key);
   values[Path+':'+Key]=Value;
  }
 }
 if(n==='GetBinding')data=values[a.Path+':'+a.Key];
 if(n==='FSReadText'){if(!(a.Path in files))return JSON.stringify({success:false,error:'Missing content'});data=files[a.Path];}
 if(n==='GetVolume')data=35;
 if(n==='GetState')data=h==='LearningAudio'?audio:{desktop_theme_applied:theme,do_not_disturb:false,resume_volume:35};
 if(h==='LearningAudio'){
  if(n==='Discard')audio={state:'Idle',active:false,recorded_bytes:0,recorded_ms:0};
  if(n==='PlayFile'||n==='Replay')audio={...audio,state:'Playing',active:true};
  if(n==='StartRecording')audio={state:'Recording',active:true,recorded_bytes:0,recorded_ms:0};
  if(n==='StopRecording')audio={state:'Recorded',active:false,recorded_bytes:32000,recorded_ms:1000};
  if(n==='Stop')audio={...audio,state:'Idle',active:false};
 }
 if(n==='StartPeriodic')data=8;
 return JSON.stringify({success:true,data});}}});
vm.runInContext(source,ctx);ctx.brookesia_app.on_start();
assert.equal(ctx.__test.read().mode,'home');assert.equal(texts['/main/home/cards/count'],starter.cards.length+' 张');
assert.deepEqual(JSON.parse(values['/main/home/pack:options']),['启蒙包','加包演示']);
ctx.brookesia_app.on_action('cards');assert.equal(texts['/main/lesson/animalCard/name'],'猫');
assert.equal(calls.filter(c=>c.n==='PlayFile').at(-1).a.Path,'/sdcard/learning/packs/starter/audio/card-cat.wav');
assert.equal(calls.filter(c=>c.n==='SetViewSrc'&&c.a.Path.endsWith('/picture')).at(-1).a.Src,'/sdcard/learning/packs/starter/images/cat.png');
assert.equal(views.get('/main/lesson/animalCard').commonProps.pressLock,true);
assert(!views.has('/main/lesson/readName'));
const drag=(x,y,x2,y2)=>{now+=300;ctx.brookesia_app.on_action('cardPress','/main/lesson/animalCard',JSON.stringify({x,y}));ctx.brookesia_app.on_action('cardRelease','/main/lesson/animalCard',JSON.stringify({x:x2,y:y2}));};
drag(350,230,110,235);
assert.equal(texts['/main/lesson/animalCard/name'],'狗');
const swipedCalls=calls.length;ctx.brookesia_app.on_action('cardTap');assert.equal(calls.length,swipedCalls,'Swipe release must not restart the spoken name');
assert.match(calls.filter(c=>c.n==='PlayFile').at(-1).a.Path,/card-dog.wav$/);
drag(110,230,350,235);
assert.equal(texts['/main/lesson/animalCard/name'],'猫');
drag(240,200,245,320);
assert.equal(texts['/main/lesson/animalCard/name'],'猫');
drag(240,200,250,205);assert.equal(texts['/main/lesson/animalCard/name'],'猫');
now+=300;ctx.brookesia_app.on_action('cardRelease','/main/lesson/animalCard','{"x":80,"y":200}');assert.equal(texts['/main/lesson/animalCard/name'],'猫');
ctx.brookesia_app.on_action('cardPress','/main/lesson/animalCard','{"x":350,"y":200}');ctx.brookesia_app.on_action('cardCancel');ctx.brookesia_app.on_action('cardRelease','/main/lesson/animalCard','{"x":80,"y":200}');assert.equal(texts['/main/lesson/animalCard/name'],'猫');
drag(110,230,350,235);assert.equal(texts['/main/lesson/animalCard/name'],starter.cards.at(-1).name);drag(350,230,110,235);assert.equal(texts['/main/lesson/animalCard/name'],'猫');
for(const card of starter.cards.slice(1)){
 drag(350,230,110,235);
 assert.equal(texts['/main/lesson/animalCard/name'],card.name);
 assert.equal(calls.filter(c=>c.n==='PlayFile').at(-1).a.Path,'/sdcard/learning/packs/starter/'+card.audio);
 assert.equal(calls.filter(c=>c.n==='SetViewSrc'&&c.a.Path.endsWith('/picture')).at(-1).a.Src,'/sdcard/learning/packs/starter/'+card.image);
}
drag(350,230,110,235);assert.equal(ctx.__test.read().index,0);
assert.equal(values['/main/lesson/previous:y'],'392');
ctx.brookesia_app.on_action('next');assert.equal(ctx.__test.read().index,1);
ctx.brookesia_app.on_action('previous');assert.equal(ctx.__test.read().index,0);
ctx.brookesia_app.on_action('arithmetic');ctx.brookesia_app.on_action('a0');assert.equal(texts['/main/lesson/feedback'],'再试一次');
ctx.brookesia_app.on_action('a1');assert.equal(texts['/main/lesson/feedback'],'答对了！');
now+=1200;ctx.brookesia_app.on_timer();assert.equal(ctx.__test.read().index,1);
ctx.brookesia_app.on_action('english');ctx.brookesia_app.on_action('e0');assert.match(calls.filter(c=>c.n==='PlayFile').at(-1).a.Path,/en-hello.wav$/);
ctx.brookesia_app.on_action('e1');
assert.equal(calls.filter(c=>c.n==='StartRecording').at(-1).a.Seconds,5);
ctx.brookesia_app.on_action('e1');assert.equal(audio.state,'Recorded');
ctx.brookesia_app.on_action('e2');assert.equal(calls.filter(c=>c.n==='Replay').length,1);
ctx.brookesia_app.on_action('next');assert.equal(audio.recorded_bytes,0,'Moving to another word erases the recording');
assert.equal(calls.filter(c=>c.n==='Connect'||c.n==='StartListening'||c.n==='FSWriteText').length,0,'No network, upload or persistent recordings');
values['/main/home/pack:selected']='1';ctx.brookesia_app.on_action('pack');assert.equal(ctx.__test.read().packIndex,1);
ctx.brookesia_app.on_action('english');assert.equal(texts['/main/lesson/english/prompt'],'Hello');
for(const bad of ['../outside.wav','/tmp/a.wav','audio/../x.wav','audio//x.wav','a\\x.wav','https://x/a.wav'])assert(!ctx.__test.mediaPath(bad));
const clone=()=>JSON.parse(JSON.stringify(starter));
let bad=clone();bad.arithmetic[0].answer=99;assert.throws(()=>ctx.__test.validatePack(bad,'starter'));
bad=clone();bad.arithmetic[0].choices=[3,3,4];assert.throws(()=>ctx.__test.validatePack(bad,'starter'));
bad=clone();bad.cards[0].image='../outside.png';assert.throws(()=>ctx.__test.validatePack(bad,'starter'));
bad=clone();bad.english[0].record_seconds=30;assert.throws(()=>ctx.__test.validatePack(bad,'starter'));
bad=clone();bad.cards[0].audio='../../outside.wav';assert.throws(()=>ctx.__test.validatePack(bad,'starter'));
assert.throws(()=>ctx.__test.validateIndex({schema:1,packs:[{id:'../bad',title:'坏包'}]}));
ctx.brookesia_app.on_pause();assert.equal(audio.recorded_bytes,0);let before=calls.length;ctx.brookesia_app.on_timer();assert.equal(calls.length,before);
ctx.brookesia_app.on_resume();assert.equal(ctx.__test.read().mode,'home');ctx.brookesia_app.on_stop();
vm.runInContext(source,ctx);ctx.brookesia_app.on_start();assert.equal(ctx.__test.read().mode,'home');
const art=JSON.parse(fs.readFileSync(path.join(root,'src/res/images/index.json'),'utf8')).images;
const byId=new Map(art.map(i=>[i.id,i]));
for(const img of art.filter(i=>i.src.endsWith('.bin'))){
 const b=fs.readFileSync(path.join(root,'src/res/images',img.src));
 assert.equal(img.preload,false);
 assert.equal(b[0],0x19);assert.equal(b.readUInt16LE(4),img.width);assert.equal(b.readUInt16LE(6),img.height);
 assert.equal(b.readUInt32LE(16),b.length-24);
 let written=0,i=24;
 while(i<b.length){
  const token=b[i++],words=token&127;
  assert(words>0);
  i+=token&128?2*words:2;written+=2*words;
 }
 assert.equal(i,b.length);
 assert.equal(written,b.readUInt32LE(20));
 assert.equal(written,img.width*img.height*(b[1]===0x14?3:2));
}
for(const t of [0,2,1]){
 ctx.brookesia_app.on_pause();theme=t;ctx.brookesia_app.on_resume();
 const rects=[];
 for(const id of ['cards','arithmetic','english']){
  const p='/main/home/'+id;
  const [x,y,w,h]=['x','y','w','h'].map(k=>Number(values[p+':'+k]));
  assert(w>56&&h>56&&x>=0&&y>=84&&x+w<=480&&y+h<=460);
  for(const [a,b,c,d] of rects)assert(x>=a+c||x+w<=a||y>=b+d||y+h<=b);
  rects.push([x,y,w,h]);
  const src=calls.filter(c=>c.n==='SetViewSrc'&&c.a.Path===p+'/art').at(-1).a.Src;
  assert.equal(src,id+t);
  assert.deepEqual([byId.get(src).width,byId.get(src).height],[w,h]);
 }
 ctx.brookesia_app.on_action('arithmetic');
 for(const [i,q] of starter.arithmetic.entries()){
  assert.equal(ctx.__test.read().index,i);
  const apples=q.operator==='+'?q.answer:q.a;
  for(let k=0;k<10;k++){
   const p='/main/lesson/math/fruit'+k;
   assert.equal(values[p+':hidden'],String(k>=apples));
   if(k<apples){
    const src=calls.filter(c=>c.n==='SetViewSrc'&&c.a.Path===p).at(-1).a.Src;
    assert.equal(src,q.operator==='-'&&k>=q.answer?'taken':'apple');
   }
  }
  ctx.brookesia_app.on_action('a'+q.choices.indexOf(q.answer));
  now+=1250;ctx.brookesia_app.on_timer();
 }
 assert.equal(ctx.__test.read().index,0);
 ctx.brookesia_app.on_action('back');ctx.brookesia_app.on_action('english');
 for(const item of starter.english){
  assert.equal(texts['/main/lesson/english/prompt'],item.text);
  ctx.brookesia_app.on_action('e2');assert.equal(audio.active,false);
  ctx.brookesia_app.on_action('e1');audio.level=88;ctx.brookesia_app.on_timer();
  assert.equal(values['/main/lesson/english/bars:hidden'],'false');
  assert(Number(values['/main/lesson/english/bars/b12:h'])>30);
  ctx.brookesia_app.on_action('e1');ctx.brookesia_app.on_timer();
  assert.equal(values['/main/lesson/english/bars:hidden'],'true');
  ctx.brookesia_app.on_action('e2');ctx.brookesia_app.on_action('next');
  assert.equal(audio.recorded_bytes,0);
 }
 ctx.brookesia_app.on_action('back');
}
console.log('Verified 3 layouts, all 12 maths problems, 8 phrases, level indicator and 23 LVGL assets.');
console.log('Learning passed: photo cards with horizontal pointer drags, matching voice, maths, local record/replay and erasure, JSON packs and lifecycle.');
