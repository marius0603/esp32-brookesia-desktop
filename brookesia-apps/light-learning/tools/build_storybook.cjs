// Build offline with Node and @napi-rs/canvas. The device never parses SVG.
const fs=require('node:fs'),path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const encode=require('../../../tools/encode_lvgl_rle.cjs');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'src/res/images');
const svg=fs.readFileSync(path.join(__dirname,'storybook.svg'),'utf8');
const read=f=>fs.readFileSync(f,'utf8');
const index=path.join(dir,'index.json');
const images=JSON.parse(read(index)).images.filter(x=>x.id==='launcher_icon');
const ids=['cards','arithmetic','english'],names=['动物卡片','口算','英语跟读'];
const themes=[
 {base:'#102e29',ink:'#fff8df',
  tiles:[[22,90,436,110,'#237569','#174a43','#0b211b','#f7ffe6'],
         [22,214,436,110,'#915f32','#654024','#211d15','#fff5d5'],
         [22,338,436,110,'#4c5c7f','#344460','#0a1e22','#eeeaff']]},
 {base:'#fff9e9',ink:'#163949',
  tiles:[[22,90,436,166,'#bdf2df','#75d8d6','#62b7a5','#114a45'],
         [22,274,210,174,'#ffe9ab','#ffce77','#e8a151','#673616'],
         [248,274,210,174,'#e7e3ff','#c2b9f5','#9c8fd7','#383064']]},
 {base:'#37231f',ink:'#fff4d6',
  tiles:[[22,90,210,358,'#ffe196','#ffb158','#b96832','#66391c'],
         [248,90,210,170,'#ffdfb4','#f8a78d','#ad6549','#673620'],
         [248,278,210,170,'#d2edc9','#95cdad','#578e79','#194d42']]}
];
const layouts=[],sprites=new Map();
async function draw(g,id,x,y,w,h,body=''){
 const key=id+w+':'+h+body;
 if(!sprites.has(key)){
  const use=body||'<use xlink:href="#ll-'+id+'"/>';
  const content=svg.replace('<svg ','<svg width="'+w+'" height="'+h+'" ').replace('</svg>',use+'</svg>');
  sprites.set(key,await loadImage(Buffer.from(content)));
 }
 g.drawImage(sprites.get(key),x,y);
}
function box(g,x,y,w,h,r,c){
 g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill();
}
function text(g,s,x,y,n,color){
 g.fillStyle=color;g.textBaseline='middle';g.font='bold '+n+'px "Microsoft YaHei"';g.fillText(s,x,y);
}
function arrow(g,x,y,color){
 g.strokeStyle=color;g.lineWidth=3.3;g.lineCap='round';g.lineJoin='round';
 g.beginPath();g.moveTo(x-3,y-6);g.lineTo(x+3,y);g.lineTo(x-3,y+6);g.stroke();
}
function asset(id,c,alpha=true){
 const src=id+'.bin';
 fs.writeFileSync(path.join(dir,src),encode(c,alpha));
 images.push({id,src,width:c.width,height:c.height,preload:false});
}
async function tile(t,i,preview){
 const {tiles,base}=themes[t];
 const [x,y,w,h,a,b,foot,ink]=tiles[i],c=createCanvas(w,h+6),g=c.getContext('2d');
 const grad=g.createLinearGradient(36,0,w,h);grad.addColorStop(0,a);grad.addColorStop(1,b);
 box(g,0,0,w,h+6,0,base);box(g,0,5,w,h,31,foot);box(g,0,0,w,h,31,grad);
 g.save();g.clip();
 let countX=0,countY=0,arrowX=w-34,arrowY=h-33,arrowBg='#ffffff88',arrowInk=ink;
 if(t===0){
  box(g,16,-5,145,145,72,'#ffffff0d');
  if(i===0)await draw(g,'friends',0,0,174,110);
  else{
   g.save();g.translate(5,i===1?10:4);g.scale(.83,.83);
   await draw(g,i===1?'numbers':'chirp',0,0,207,122);g.restore();
  }
  text(g,names[i],177,38,30,ink);countX=179;countY=58;
  arrowY=55;arrowBg='#ffffff24';
 }else if(i===0){
  if(t===1){
   await draw(g,'shore',0,0,436,166);
   text(g,names[i],22,58,36,ink);
   box(g,21,87,118,46,23,'#edffedeb');
   countX=33;countY=90;arrowX=116;arrowY=110;arrowBg='#1a776d';
  }else{
   await draw(g,'safari',0,0,210,230);
   text(g,names[i],24,259,34,ink);
   countX=25;countY=289;arrowX=166;arrowY=309;arrowBg='#874924';
  }
  arrowInk='#fff';
 }else{
  if(i===1)await draw(g,'numbers',12,16,197,110);
  else await draw(g,'chirp',0,5,205,121);
  text(g,names[i],19,h-33,28,ink);
 }
 box(g,arrowX-18,arrowY-18,36,36,18,arrowBg);arrow(g,arrowX,arrowY,arrowInk);
 g.restore();
 asset(ids[i]+t,c,false);
 preview.drawImage(c,x,y);
 if(countX)text(preview,['15 张','12 题','8 句'][i],x+countX,y+countY+20,21,ink);
 return [x,y,w,h+6,countX,countY,ink];
}
async function main(){
 const book=createCanvas(66,66);
 await draw(book.getContext('2d'),'book',0,6,66,60);asset('book',book);
 const sheet=createCanvas(1440,480),preview=sheet.getContext('2d');
 for(let t=0;t<3;t++){
  const {base,ink}=themes[t];
  preview.save();preview.translate([480,0,960][t],0);
  box(preview,0,0,480,480,0,base);preview.drawImage(book,24,17,56,56);
  text(preview,'轻学习',90,47,34,ink);text(preview,'启蒙包',386,46,21,ink);
  const items=[];
  for(let i=0;i<3;i++)items.push(await tile(t,i,preview));
  layouts.push(items);preview.restore();
 }
 fs.writeFileSync(path.join(root,'assets/storybook.png'),sheet.toBuffer('image/png'));
 for(const [id,w,h,drawing] of [
  ['bird',164,174,'<use xlink:href="#ll-bird" transform="scale(1.14)"/><use xlink:href="#ll-twinkle" x="22" y="33" color="#fdb547"/>'],
  ['garden',78,78,'<use xlink:href="#ll-fan" transform="translate(11 82) scale(.8)"/><use xlink:href="#ll-flower" transform="translate(45 62) scale(.88)"/>'],
  ['peek',78,78,'<use xlink:href="#ll-bunny" transform="translate(4 8) rotate(9 50 80) scale(.60)"/>'],
  ['apple',46,46],['taken',46,46,'<use xlink:href="#ll-apple" opacity=".42"/><path d="M4 42L42 4" stroke="#c44137" stroke-width="4" stroke-linecap="round"/>']
 ]){
  const c=createCanvas(w,h);await draw(c.getContext('2d'),id,0,0,w,h,drawing);asset(id,c);
 }
 const icons={
  back:'M20 6L10 16L20 26',forward:'M12 6L22 16L12 26',
  speaker:'M3 12H8L15 6V26L8 20H3ZM20 11Q25 16 20 21M24 6Q34 16 24 26',
  mic:'M11 8a5 5 0 0 1 10 0v7a5 5 0 0 1 -10 0ZM6 14v1a10 10 0 0 0 20 0v-1M16 25V30M11 30H21',
  replay:'M10 6L26 16L10 26Z',stop:'M9 8H23V24H9Z',wave:'M4 13V19M10 8V24M16 4V28M22 8V24M28 13V19'
 };
 for(const [id,shape] of Object.entries(icons)){
  const c=createCanvas(42,42),fill=['replay','stop'].includes(id)?'#163949':'none';
  await draw(c.getContext('2d'),id,0,0,42,42,'<path transform="translate(2 2) scale(1.18)" d="'+shape+'" stroke="#163949" stroke-width="3.1" stroke-linejoin="round" stroke-linecap="round" fill="'+fill+'"/>');
  asset('symbol_'+id,c);
 }
 asset('blank',createCanvas(2,2));
 fs.writeFileSync(index,JSON.stringify({type:'imageSet',images},null,2)+'\n');
 const app=path.join(root,'src/app/main.js');
 fs.writeFileSync(app,read(app).replace(/^const layouts=.*$/m,'const layouts='+JSON.stringify(layouts)+'; // Generated by build_storybook.cjs'));
 console.log('Storybook images:',images.length);
}
main().catch(e=>{console.error(e);process.exitCode=1});
