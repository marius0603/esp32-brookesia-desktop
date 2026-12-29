// Bake the approved vector artwork into small native, RLE-compressed RGB565 textures.
// No browser, font or SVG engine is needed on the S3.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{PNG}=require('pngjs');
const dir=path.join(__dirname,'../src/res/images');
const images=[];
function encode(im,x,y,w,h,alpha){
 assert(x>=0&&y>=0&&x+w<=im.width&&y+h<=im.height);
 const pixels=new Uint16Array(w*h*(alpha?1.5:1));
 const mask=new Uint8Array(pixels.buffer,w*h*2);
 for(let i=0;i<h;i++)for(let j=0;j<w;j++){
  const p=4*((i+y)*im.width+x+j),a=im.data;
  if(alpha)mask[i*w+j]=a[p+3];
  pixels[i*w+j]=((a[p]>>3)<<11)|((a[p+1]>>2)<<5)|(a[p+2]>>3);
 }
 const out=Buffer.alloc(24+3*pixels.length);
 out.set([25,alpha?20:18,8,0]);out.writeUInt16LE(w,4);out.writeUInt16LE(h,6);out.writeUInt16LE(w*2,8);
 out.writeUInt32LE(1,12);out.writeUInt32LE(pixels.byteLength,20);
 let pos=24;
 const run=i=>pixels[i]===pixels[i+1]&&pixels[i]===pixels[i+2];
 for(let i=0;i<pixels.length;){
  const first=i++;
  if(run(first)){
   while(i<pixels.length&&i-first<127&&pixels[i]===pixels[first])i++;
   out[pos++]=i-first;pos=out.writeUInt16LE(pixels[first],pos);
  }else{
   while(i<pixels.length&&i-first<127&&!run(i))i++;
   out[pos++]=128+i-first;
   for(let j=first;j<i;j++)pos=out.writeUInt16LE(pixels[j],pos);
  }
 }
 out.writeUInt32LE(pos-24,16);
 return out.subarray(0,pos);
}
function native(id,im,x,y,width,height,alpha=false){
 const src=id+'.bin';
 fs.writeFileSync(path.join(dir,src),encode(im,x,y,width,height,alpha));
 images.push({id,src,width,height});
}
async function render(browser){
 const page=await browser.newPage({viewport:{width:480,height:480},deviceScaleFactor:1});
 page.on('pageerror',e=>{throw e});
 await page.setContent(fs.readFileSync(path.join(__dirname,'art.html'),'utf8'));
 const capture=async()=>PNG.sync.read(await page.screenshot());
 const themes=['coast','jade','amber'];
 for(const [index,name] of themes.entries()){
  for(const [face,kind] of [[1,'big'],[0,'clock'],[2,'dial']]){
   for(const time of (face===1?['day']:['day','night'])){
    const positions=await page.evaluate(a=>setup(...a),[index,face,time==='night']);
    const prefix=name+'_'+kind;
    if(face===0)await page.evaluate(()=>document.querySelector('.fc-mascot').style.visibility='hidden');
    const im=await capture();
    if(face===2){
     // A full dial would require a single 336 KB allocation.
     if(time==='night')native(name+'_moon',im,180,255,120,74);
     else for(let j=0;j<4;j++)native(prefix+'_'+time+j,im,35+j%2*205,14+(j>>1)*205,205,205);
     continue;
    }
    const coords=face===1?[25,128,256,359]:[21,89,175,243,329,397];
    assert.deepEqual(positions.map(p=>p[0]),coords);
    for(let j=0;j<4;j++)native(prefix+'_'+time+j,im,0,120*j,480,120);
    if(face===0&&index===0){
     // The transparent cat is independent of the landscape and shared across themes.
     const style=await page.addStyleTag({content:`
      #fc4589-lab .fc,#fc4589-lab .fc .fc-main {background:transparent!important}
      .fc-land svg > :not(.fc-mascot),.fc-flips {visibility:hidden!important}
      .fc-mascot {visibility:visible!important}
     `});
     for(let i=0;i<(time==='day'?6:5);i++){
      await page.evaluate(f=>pose(f),i);
      const sprite=PNG.sync.read(await page.screenshot({omitBackground:true}));
      for(let y=0;y<480;y++)for(let x=0;x<480;x++){
       if(sprite.data[4*(y*480+x)+3])assert(x>=194&&x<472&&y>=206&&y<422,'cat exceeds bounds');
      }
      native('cat_'+time+'_'+i,sprite,194,206,278,216,true);
     }
     await style.evaluate(el=>el.remove());
    }
    if(time==='night')continue;
    for(const value of '0123456789-'){
     await page.evaluate(digit=>{
      for(const el of document.querySelectorAll('.fc-sheet span'))el.textContent=digit;
     },value);
     const frame=await capture();
     for(const i of face===1?[0]:[0,4]){
      const [x,y,w,h]=positions[i],half=h/2-1;
      const tile=name+'_'+(i===4?'accent':kind);
      native(tile+'_top_'+value,frame,x,y,w,half);
      native(tile+'_bottom_'+value,frame,x,y+half+2,w,half);
     }
    }
   }
  }
  const [bg,off,on]=[
   [0x081d37,0x345169,0x80ebed],[0x091c1a,0x345248,0xffce80],[0x211917,0x594337,0xffcb78]
  ][index];
  for(const [suffix,ink] of [['rail',off],['elapsed',on]]){
   const ticks=new PNG({width:357,height:36});
   for(let y=0;y<36;y++)for(let x=0;x<357;x++){
    const color=x%6<3&&Math.abs(y-17.5)<(x%30<3?12:5)?ink:bg;
    ticks.data.writeUInt32BE((color*256+255)>>>0,(y*357+x)*4);
   }
   native(name+'_'+suffix,ticks,0,0,357,36);
  }
  console.log(name,images.length);
 }
 const old=path.resolve(__dirname,'../../0.2.12/src/res/images');
 for(const info of JSON.parse(fs.readFileSync(path.join(old,'index.json'))).images){
  if(info.id.startsWith('icon_')||info.id==='launcher_icon'){
   fs.copyFileSync(path.join(old,info.src),path.join(dir,info.src));images.push(info);
  }
 }
 assert.equal(new Set(images.map(i=>i.id)).size,images.length);
 fs.writeFileSync(path.join(dir,'index.json'),JSON.stringify({type:'imageSet',images},null,2)+'\n');
 console.log('Resources',images.length);
}
(async()=>{
 const browser=await chromium.launch({channel:process.env.CLOCK_BROWSER||'msedge'});
 try{await render(browser);}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
