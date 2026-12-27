// Run from any directory with Node and @napi-rs/canvas 0.1.100.
const {createCanvas}=require('@napi-rs/canvas')
const fs=require('node:fs'),path=require('node:path')
const rows=require('./cities.json'),vista=require('./city_views.cjs'),landscape=require('./landscapes.cjs')
const dir=path.join(__dirname,'../src/res/images')
const file=path.join(dir,'index.json'),index=JSON.parse(fs.readFileSync(file,'utf8'))
index.images=index.images.filter(a=>!/^(land_|scene_|drift_|bay_)/.test(a.id))
const encode=require('../../../tools/encode_lvgl_rle.cjs')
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
