// Run from any directory with Node and @napi-rs/canvas 0.1.100.
const {createCanvas}=require('@napi-rs/canvas')
const fs=require('node:fs'),path=require('node:path')
const rows=require('./cities.json'),vista=require('./city_views.cjs'),landscape=require('./landscapes.cjs')
const dir=path.join(__dirname,'../src/res/images')
const file=path.join(dir,'index.json'),index=JSON.parse(fs.readFileSync(file,'utf8'))
index.images=index.images.filter(a=>!/^(land_|scene_|drift_|bay_)/.test(a.id))
// Native LVGL v9 RGB565 and RGB565A8, 2-byte RLE blocks including the alpha plane.
// Avoid allocating temporary 32-bit PNG decode buffers at each city change.
function encode(canvas,alpha){
 const {width:w,height:h}=canvas,count=w*h
 const rgba=canvas.getContext('2d').getImageData(0,0,w,h).data
 const raw=Buffer.alloc(count*(alpha?3:2))
 for(let i=0;i<count;i++){
  const p=4*i
  const rgb=((rgba[p]>>3)<<11)|((rgba[p+1]>>2)<<5)|(rgba[p+2]>>3)
  raw.writeUInt16LE(rgb,2*i)
  if(alpha)raw[2*count+i]=rgba[p+3]
  else if(rgba[p+3]!==255)throw Error('Transparent sky')
 }
 const words=new Uint16Array(raw.buffer,raw.byteOffset,raw.length/2)
 const out=Buffer.alloc(raw.length*2+24)
 let pos=24
 for(let i=0;i<words.length;){
  let n=1
  while(n<127&&i+n<words.length&&words[i]===words[i+n])n++
  if(n>=3){
   out[pos++]=n
   out.writeUInt16LE(raw.readUInt16LE(i*2),pos);pos+=2
  }else{
   while(i+n<words.length&&n<127){
    const j=i+n
    if(words[j]===words[j+1]&&words[j]===words[j+2])break
    n++
   }
   out[pos++]=128|n
   pos+=raw.copy(out,pos,i*2,(i+n)*2)
  }
  i+=n
 }
 out[0]=0x19;out[1]=alpha?0x14:0x12
 out.writeUInt16LE(8,2);out.writeUInt16LE(w,4);out.writeUInt16LE(h,6);out.writeUInt16LE(w*2,8)
 out.writeUInt32LE(1,12);out.writeUInt32LE(pos-24,16);out.writeUInt32LE(raw.length,20)
 return out.subarray(0,pos)
}
function save(id,canvas){
 const native=!id.startsWith('drift_')
 const src=id+(native?'.bin':'.png')
 fs.writeFileSync(path.join(dir,src),native?encode(canvas,id.startsWith('land_')):canvas.toBuffer('image/png'))
 index.images.push({id,src,width:canvas.width,height:canvas.height,preload:false})
}
const sheet=createCanvas(7*304,9*215),g=sheet.getContext('2d')
const clear=landscape(1,0,false),coast=landscape(1,0,false,true)
g.fillStyle='#071626';g.fillRect(0,0,sheet.width,sheet.height)
rows.forEach(([region,id,name],i)=>{
 const art=vista(id)
 save('land_'+id,art)
 g.save();g.translate(i%7*304,Math.floor(i/7)*215)
 g.save();g.beginPath();g.roundRect(4,4,296,164,14);g.clip()
 g.drawImage(id==='qingdao'?coast:clear,-180,-72)
 g.drawImage(art,4,4)
 g.restore()
 g.fillStyle='#f9eddb';g.font='20px "Microsoft YaHei"';g.textAlign='center'
 g.fillText(name,152,196)
 g.restore()
})
if(process.argv[2])fs.writeFileSync(process.argv[2],sheet.toBuffer('image/png'))
if(process.argv[3]){
 const example=createCanvas(1440,240),pen=example.getContext('2d')
 for(const [x,theme,sky,night] of [[0,1,0,false],[480,0,0,false],[960,2,0,false]]){
  pen.drawImage(landscape(theme,sky,night,true),x,0)
  pen.drawImage(vista('qingdao'),x+184,76)
 }
 fs.writeFileSync(process.argv[3],example.toBuffer('image/png'))
}
for(let i=0;i<3;i++)for(let sky=0;sky<4;sky++)for(let day=0;day<=1;day++){
 save('bay_'+i+'_'+sky+'_'+day,landscape(i,sky,!day,true))
 save('scene_'+i+'_'+sky+'_'+day,landscape(i,sky,!day))
}
for(const key of ['snow','rain','bird','star','cloud']){
 const c=createCanvas(52,26),p=c.getContext('2d')
 for(let j=0;j<3;j++){
  const x=7+16*j,y=[16,7,13][j]
  p.beginPath()
  p.strokeStyle='#fffae5';p.fillStyle='#f4fdff'
  if(key==='bird'){
   p.lineWidth=1.8;p.moveTo(x-6,y-2);p.quadraticCurveTo(x-2,y-3,x,y+1)
   p.quadraticCurveTo(x+2,y-4,x+6,y-3);p.stroke()
  }else if(key==='star'){
   p.fillRect(x-1,y-4,2,8);p.fillRect(x-4,y-1,8,2)
  }else if(key==='rain'){
   p.lineWidth=1.6;p.moveTo(x+2,y-6);p.lineTo(x-2,y+5);p.stroke()
  }else{
   p.arc(x,y,key==='cloud'?9:j===1?2.8:2,0,2*Math.PI);p.fill()
   if(key==='cloud')p.fillRect(5,14,39,7)
  }
 }
 save('drift_'+key,c)
}
fs.writeFileSync(file,JSON.stringify(index,null,2)+'\n')
const app=path.join(__dirname,'../src/app/main.js')
const source=fs.readFileSync(app,'utf8')
const table=rows.map(row=>'  '+JSON.stringify(row)).join(',\n')
const updated=source.replace(/const PLACES = \[[\s\S]*?\n\];/, 'const PLACES = [\n'+table+'\n];')
if(updated!==source)fs.writeFileSync(app,updated)
