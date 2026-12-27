// Supersampled from the three weather designs. City landmarks are composited on the device.
const { createCanvas, Path2D } = require('@napi-rs/canvas')
const W=480,H=290
const tau=Math.PI*2

function randomSeed(seed){
 let z=seed
 return ()=>{z=(z*1664525+1013904223)>>>0;return z/4294967296}
}
function buffer(){
 const a=createCanvas(960,580)
 const g=a.getContext('2d')
 g.scale(2,2)
 return g
}
function paint(g,path,fill){
 g.fillStyle=fill;g.fill(new Path2D(path))
}
function ellipse(g,x,y,w,h,fill){
 g.fillStyle=fill;g.beginPath();g.ellipse(x,y,w,h,0,0,tau);g.fill()
}
function gradient(g,x,y,a,b,colors){
 const v=g.createLinearGradient(x,y,a,b)
 colors.forEach((c,j)=>v.addColorStop(j/(colors.length-1),c))
 return v
}
function line(g,xy,color,width){
 g.beginPath();g.moveTo(xy[0],xy[1])
 for(let k=2;k<xy.length;k+=2)g.lineTo(xy[k],xy[k+1])
 g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.stroke()
}
function halo(g,x,y,r,color){
 const fill=g.createRadialGradient(x,y,0,x,y,r)
 fill.addColorStop(0,color);fill.addColorStop(1,color.slice(0,7)+'00')
 ellipse(g,x,y,r,r,fill)
}
// Keep the sky common to all cities. Only the Qingdao bay belongs to
// this layer. All other geography is on the transparent city layer.
function horizon(g,i,night){
 const base=['#071626','#101714','#1a1411'][i]
 g.fillStyle=gradient(g,0,131,0,240,[base+'00',base+(night?'82':'5b'),base+'df',base])
 g.fillRect(0,131,W,159)
}
function bay(g,i,night,sky){
 const r=randomSeed(195)
 const water=(night?[
  ['#40739c','#20436b','#071626'],['#539e98','#1a5559','#101714'],['#cc7a5a','#69384d','#21172c']
 ]:[
  ['#8cdee5','#2a8ebd','#103254'],['#99ded1','#328580','#122d2d'],['#ffcb83','#bb6445','#46233c']
 ])[i]
 const light=night?'#ffe6b7':i===2?'#ffed93':'#fffbd4'
 const ridge=night?'#1a364f':i===2?'#ad5850':i===1?'#3b776d':'#5488a4'
 paint(g,'M0 164Q91 132 151 158T223 162L247 172H0Z M389 173Q417 158 443 155L480 142V174Z',ridge)
 g.fillStyle=gradient(g,0,170,0,243,water);g.fillRect(0,170,W,100)
 line(g,[0,170,480,170],light+'c4',1.4)
 for(let j=0;j<175;j++){
  const y=172+63*r(),x=480*r()
  g.fillStyle=r()<.5?light+'57':'#10345044'
  g.fillRect(x,y,2+r()*22,.55+r()*.85)
 }
 if(sky<2)for(let k=0;k<25;k++){
  const x=(i===2?294:277)+(r()-.5)*(14+k*2.7),y=172+k*2
  line(g,[x-4,y,x+13*r(),y],light+'be',.85+r()*.7)
 }
 for(const [x,y,s] of [[247,203,1.05],[447,192,.65]]){
  g.save();g.translate(x,y);g.scale(s,s)
  paint(g,'M0 -29L-12 -2H0Z M2 -21V-2H10Z',night?'#bdd6f3':'#fff0c8')
  paint(g,'M-14 0L14 -1L8 4H-10Z','#173752')
  line(g,[-10,7,9,7],light,1.3);line(g,[-4,10,5,10],light,.9)
  g.restore()
 }
}
function initScene(i,night,sky,seaside){
 const g=buffer(),land=buffer(),veil=buffer(),rng=randomSeed(i*21+151)
 const [sunX,sunY]=[[277,110],[276,109],[294,113]][i]
 const air=night?[
   ['#07152d','#1b3968','#6679a4'],['#061c28','#104044','#85aeb0'],['#211832','#4d3457','#cc7760']
 ][i]:[
   ['#124382','#398fc4','#ffd29b'],['#134648','#6fa691','#f2eaaa'],['#77332d','#e3713c','#ffca73']
 ][i]
 const skyColors=sky<2?air:night?['#09162a','#1a3247','#566580']:sky===2?['#243e5c','#54738c','#8da7ae']:['#385478','#83a6bf','#dae9ec']
 g.fillStyle=gradient(g,0,0,0,193,skyColors);g.fillRect(0,0,480,290)
 const stars=Array.from({length:64},()=>[rng()*480,rng()*142,rng()*.95+.35,rng()*6])
 const particles=Array.from({length:sky===3?83:87},()=>[rng()*560,rng()*335,rng(),rng()*7])
 const cloudTiles=[]
 for(let c=0;c<5;c++){
  const tile=buffer(),big=sky!==0,scale=big?1.18:.82
  tile.translate(190,117)
  tile.scale(scale,scale)
  const light=night?'#a1b9cc':sky===2?'#a8b7c8':sky===3?'#edf7ff':i===2?'#ffde9a':i===1?'#e4f6da':'#fff6dc'
  const dark=night?'#47618a':sky===2?'#536581':sky===3?'#bbd2de':i===2?'#fda364':i===1?'#a2c9b0':'#b0d8ed'
  const fill=gradient(tile,0,-41,0,9,[light,dark])
  const bank=[]
  for(let k=0;k<31;k++){
   const x=-126+8.22*k,t=Math.max(0,1-Math.abs(x)/132)
   const radius=7+Math.pow(t,1.3)*(9+rng()*28)
   bank.push([x,3-radius*.29,radius*1.65,radius*.81])
  }
  for(const [x,y,a,b] of bank)ellipse(tile,x,y,a,b,fill)
  for(let k=0;k<12;k++){
   const x=(rng()-.5)*268
   ellipse(tile,x,10+rng()*10,7+rng()*59,rng()+.5,light+'95')
  }
  cloudTiles.push(tile.canvas)
 }
 if(seaside)bay(land,i,night,sky)
 else horizon(land,i,night)
 const base=['#071626','#101714','#1a1411'][i]
 const shade=veil.createLinearGradient(0,0,280,0)
 shade.addColorStop(0,base+'d5');shade.addColorStop(.46,base+'aa');shade.addColorStop(.72,base+'60');shade.addColorStop(1,base+'00')
 veil.fillStyle=shade;veil.fillRect(0,0,W,H)
 veil.fillStyle=gradient(veil,0,0,0,87,[base+'ad',base+(sky===1||sky===3?'8c':'4c'),base+'00'])
 veil.fillRect(0,0,W,88)
 veil.fillStyle=gradient(veil,0,197,0,240,[base+'00',base+'64',base+'f0',base])
 veil.fillRect(0,197,W,93)
 return {i,night,sky,seaside,stars,particles,sunX,sunY,skyTile:g.canvas,land:land.canvas,veil:veil.canvas,cloudTiles}
}
function draw(i,sc,g,t){
 const {night,sky,sunX:x,sunY:y}=sc
 g.drawImage(sc.skyTile,0,0,W,H)
 if(night){
  for(const [a,b,size,s] of sc.stars){
   g.globalAlpha=(.68+.29*Math.sin(t*1.2+s))*(sky>=2?.2:1)
   ellipse(g,a,b,size,size,'#edfaff')
   if(size>1.17){
    line(g,[a-3,b,a+3,b],'#efffff',.7)
    line(g,[a,b-3,a,b+3],'#efffff',.7)
   }
  }
  g.globalAlpha=1
 }
 if(sky<2){
  if(night){
   halo(g,x,y,74,'#c6ebff71')
   g.save();g.translate(x,y)
   paint(g,'M12 -29A31 31 0 1 0 30 14A30 30 0 0 1 12 -29Z','#fff2c3')
   g.restore()
  }else{
   const rad=[33,36,44][i]
   halo(g,x,y,133,'#ffb34785')
   halo(g,x,y,65+5*Math.sin(t*.75),'#ffdf89df')
   for(let j=0;j<3;j++){
    const r=rad+7+12*j+2.7*Math.sin(t*.65)
    ellipse(g,x,y,r,r,'#ffe89818')
   }
   ellipse(g,x,y,rad,rad,gradient(g,x,y-rad,x,y+rad,['#fffde3','#ffe996','#ffcc60']))
  }
 }
 const coords=sky===0?[[206,129,.36],[460,83,.51],[354,150,.51],[465,142,.45],[81,113,.57]]:
   [[86,53,1.1],[240,123,.86],[495,64,1.27],[390,139,.87],[48,150,1.16]]
 for(let k=0;k<coords.length;k++){
  const [a,b,s]=coords[k]
  const dx=16*Math.sin(t*.15+k*1.9)
  g.globalAlpha=sky===0?(night?.13:.65):night?.68:sky===1?.92:.91
  g.drawImage(sc.cloudTiles[k],a-190*s+dx,b-117*s,480*s,290*s)
 }
 g.globalAlpha=1
 if(sky>=2){
  g.fillStyle=night?'#11244047':'#22466528';g.fillRect(0,0,W,210)
 }
 g.drawImage(sc.land,0,0,W,H)
 if(i!==2 && sky<2){
  for(let j=0;j<3;j++){
   const a=223+j*22+13*Math.sin(.28*t+j*.22),b=92-j*6+4*Math.sin(t*.63+j*3),size=[6,8,4][j],wing=size*(.35+.24*Math.cos(t*3+j))
   g.beginPath();g.moveTo(a-size,b-wing);g.quadraticCurveTo(a-1,b-wing,a,b);g.quadraticCurveTo(a+2,b-wing-1,a+size,b-wing-1)
   g.strokeStyle=night?'#c6e8ed87':'#1c3345ce';g.lineWidth=1.4;g.stroke()
  }
 }
 if(sky===2||sky===3){
  for(const [a,b,f,q] of sc.particles){
   const yy=(b+t*(sky===2?120+f*131:17+f*23))%335-26
   if(sky===2){
    const xx=(a+560-yy*.22)%560-38
    line(g,[xx,yy,xx-2-f,yy+7+f*8],f>.6?'#ebf6ffba':'#caeaff80',.55+f*.79)
   }else{
    const xx=(a+13*Math.sin(q+t*.75)+560)%560-25
    ellipse(g,xx,yy,1+f*1.5,1+f*1.5,f>.37?'#f7ffffef':'#f3ffff99')
   }
  }
 }
 g.drawImage(sc.veil,0,0,W,H)
}

module.exports = (theme,sky,night,seaside=false)=>{
 const i=[1,0,2][theme], scene=initScene(i,night,sky,seaside), pen=buffer()
 draw(i,scene,pen,0)
 const out=createCanvas(480,240)
 out.getContext('2d').drawImage(pen.canvas,0,0,480,290)
 return out
}
