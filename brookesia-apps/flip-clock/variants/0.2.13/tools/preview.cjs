// Sample the real app's view tree and decode the exact textures shipped in the BPK.
const {createCanvas,ImageData}=require('@napi-rs/canvas');
const {PNG}=require('pngjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const snapshot=require('../tests/themes.test.cjs');
function texture({src,width:w,height:h}){
 const data=fs.readFileSync(path.join(__dirname,'../src/res/images',src));
 if(src.endsWith('.png'))return PNG.sync.read(data);
 const buf=Buffer.alloc(data.readUInt32LE(20));
 let i=24,p=0;
 while(i<data.length){
  const n=data[i++],len=n&127;
  for(let k=0;k<len;k++)p=buf.writeUInt16LE(data.readUInt16LE(i+(n&128?2*k:0)),p);
  i+=n&128?2*len:2;
 }
 assert.equal(p,buf.length);
 const rgba=new Uint8ClampedArray(4*w*h);
 for(let j=0;j<w*h;j++){
  const rgb=buf.readUInt16LE(j*2);
  rgba.set([(rgb>>11)*255/31,((rgb>>5)&63)*255/63,(rgb&31)*255/31,data[1]===20?buf[2*w*h+j]:255],4*j);
 }
 return {data:rgba,width:w,height:h};
}
function draw(ctx,n){
 if(n.commonProps?.hidden||n.style.opacity===0)return;
 const {x,y,width:w,height:h}=n.placement||{x:0,y:0,width:480,height:480},s=n.style;
 ctx.save();ctx.translate(x,y);
 ctx.globalAlpha*=((s.opacity??255)/255);
 ctx.beginPath();ctx.roundRect(0,0,w,h,s.radius||0);ctx.clip();
 if(s.bgColor&&s.bgOpacity!==0){ctx.fillStyle=s.bgColor;ctx.fill();}
 if(n.type==='image'){
  const img=texture(n.src);
  const c=createCanvas(img.width,img.height);
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.data),img.width,img.height),0,0);
  ctx.drawImage(c,0,0,w,h);
 }
 if(n.type==='line'){
  const [a,b]=n.lineProps.points;
  ctx.lineWidth=s.lineWidth;ctx.strokeStyle=s.lineColor;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
 }
 if(n.type==='label'){
  ctx.fillStyle=s.textColor;ctx.textBaseline='middle';ctx.textAlign=s.textAlign;
  ctx.font='bold '+s.fontSize+'px "Microsoft YaHei"';
  ctx.fillText(n.labelProps.text,{center:w/2,left:0,right:w}[s.textAlign],h/2,w);
 }
 for(const child of n.children||[])draw(ctx,child);
 ctx.restore();
}
const day=!process.argv.includes('--night');
const grid=createCanvas(1536,1536),g=grid.getContext('2d');
g.fillStyle='#F1F4F7';g.fillRect(0,0,1536,1536);
[1,0,2].forEach((theme,row)=>{
 for(let face=0;face<3;face++){
  g.save();g.translate(16+512*face,16+512*row);
  g.beginPath();g.roundRect(0,0,480,480,54);g.clip();
  draw(g,snapshot(theme,face,day));g.restore();
 }
});
fs.writeFileSync(path.join(__dirname,day?'../preview.png':'../preview-night.png'),grid.toBuffer('image/png'));
