// Build the 480 x 480 view tree. Only visible images get native textures at runtime.
const fs=require('node:fs'),path=require('node:path');
const src=path.resolve(__dirname,'../src');
const write=(name,data)=>fs.writeFileSync(path.join(src,name),JSON.stringify(data,null,2)+'\n');
const old=require('../../../src/res/screens/main.json');
const manifest=require('../../../src/manifest.json');
manifest.package.version='0.2.13';
write('manifest.json',manifest);
write('res/root.json',{...require('../../../src/res/root.json'),version:manifest.package.version});
const place=(x,y,width,height)=>({mode:'absolute',x,y,width,height});
const hide={'commonProps.hidden':'hidden'},move={'placement.x':'x','placement.y':'y'},color={'style.bgColor':'color'};
function node(type,id,placement,style={},bindings={}){
 return {type,id,placement,style:{padding:0,borderWidth:0,bgOpacity:0,...style},
  commonProps:{scrollable:false,clickable:false,...(bindings['commonProps.hidden']?{hidden:true}:{})},bindings};
}
function group(id,placement,children,bindings={},style={}){
 return {...node('container',id,placement,style,bindings),children};
}
function box(id,placement,radius,fill,bindings={}){
 return node('container',id,placement,{bgOpacity:255,bgColor:fill,radius},bindings);
}
function image(id,placement,bindings={},src='icon_wifi_off'){
 return {...node('image',id,placement,{},bindings),imageProps:{src:'${image.'+src+'}',innerAlign:'stretch'}};
}
function label(id,placement,size,bindings={},align='center'){
 return {...node('label',id,placement,{font:'${font.zh_CN}',fontSize:size,textColor:'#FFF9E8',textAlign:align},bindings),labelProps:{text:''}};
}
const full=place(0,0,480,480);
function background(dial=false){
 return [0,1,2,3].map(i=>image('tile'+i,dial?place(35+i%2*205,14+(i>>1)*205,205,205):place(0,120*i,480,120)));
}
function digits(small){
 const w=small?62:96,h=small?51:88,y=small?82:119;
 const pos=small?[21,89,175,243,329,397]:[25,128,256,359];
 return pos.map((x,i)=>{
  const top=place(0,0,w,h),bottom=place(0,h+2,w,h);
  const props={'placement.y':'y','placement.height':'height','style.opacity':'opacity'};
  const flap=image('flap',top,small?{...props,...hide}:props);
  flap.style.opacity=0;
  const pages=[image('top',top),image('bottom',bottom),flap];
  if(small)pages.push(image('incoming',bottom,{...props,...hide}));
  return group('d'+i,place(x,y,w,2*h+2),pages,{},{
   bgOpacity:255,bgColor:'#050D16',radius:small?12:16,clipCorner:true
  });
 });
}
const flip=group('flip',full,[
 ...background(),...digits(false),
 image('rail',place(26,346,357,36)),
 group('progress',place(26,346,1,36),[image('lit',place(0,0,357,36))],{'placement.width':'width',...hide}),
 box('marker',place(26,346,3,36),1,'#FFFAE9',{'placement.x':'x',...hide}),
 label('seconds',place(389,334,66,60),38,{'style.textColor':'color'})
],{...hide,...move});
function line(id,width,tint){
 return {...node('line',id,place(35,14,410,410),{lineColor:tint,lineWidth:width},
  {'lineProps.points':'points','style.lineColor':'color'}),lineProps:{points:[{x:205,y:205},{x:205,y:206}]}};
}
const analog=group('analog',full,[
 ...background(true),image('moon',place(180,255,120,74),hide),label('day',place(347,202,48,34),25),
 group('hands',full,[
  line('hourEdge',15,'#31262A'),line('hour',11,'#C6B9A1'),line('hourInlay',5,'#FFFAE9'),
  line('minuteEdge',10,'#31262A'),line('minute',7,'#C6B9A1'),line('minuteInlay',3,'#FFFAE9'),
  line('second',2,'#FC8058'),
  box('weight',place(232,254,16,16),8,'#FC8058',{...move,...color}),
  box('hollow',place(235,257,10,10),5,'#102E48',{...move,...color}),
  box('hubEdge',place(229,208,22,22),11,'#261B19'),
  box('hub',place(231,210,18,18),9,'#F8DBAA',color),
  box('pin',place(236,215,8,8),4,'#FC8058',color)
 ],hide)
],{...hide,...move});
const companion=group('companion',full,[
 ...background(),image('motion',place(194,206,278,216)),...digits(true)
],{...hide,...move});
const status=group('status',full,[
 label('date',place(29,24,211,42),25,{...hide,'placement.y':'y'},'left'),
 group('weather',place(0,24,480,42),[
  label('city',place(280,0,64,42),24,{'placement.x':'x','placement.width':'width','style.fontSize':'fontSize'}),
  image('symbol',place(344,4,44,33),{'placement.x':'x'},'icon_weather_unknown'),
  label('temperature',place(388,0,70,42),27,{'placement.x':'x','placement.width':'width'})
 ],{...hide,'placement.y':'y'}),
 label('weatherAge',place(235,64,211,18),14,{...hide,'placement.y':'y'}),
 image('network',place(30,436,36,27)),
 label('percent',place(352,431,53,36),19,{},'right'),
 image('battery',place(408,434,40,30),{},'icon_battery_unknown')
],move);
const pager=group('pager',full,[0,1,2].map(i=>box('page'+i,place(182+i*53,444,10,10),5,'#65778D',
 {...color,'placement.width':'width','placement.x':'x'})),move);
write('res/screens/main.json',{...old,style:{bgColor:'#081D37',padding:0},bindings:{'style.bgColor':'color'},
 children:[flip,analog,companion,status,pager,...old.children.filter(n=>['shade','swipe'].includes(n.id))]});
