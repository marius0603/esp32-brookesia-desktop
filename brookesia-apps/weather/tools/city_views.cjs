// City-specific middle distance for the square weather illustration.
// Relative to (184,76): the landmark sits at (104,1), leaving the left bank,
// horizon, gaps in bridges and foreground available to describe the place.
const {createCanvas,Path2D}=require('@napi-rs/canvas')
const landmark=require('./landmarks.cjs')
const W=296,H=164
const ink='#152b46',slate='#355471',blue='#53869f',pale='#fff2ca',warm='#f6b85d',
 green='#29675a',leaf='#68a06d',mint='#b2cc87',brick='#ac4f38',ochre='#ce884d'
function vista(id){
 const layer=createCanvas(W*2,H*2), g=layer.getContext('2d')
 g.scale(2,2)
 g.lineCap='round';g.lineJoin='round'
 let seed=0
 for(const c of id)seed=(seed*31+c.charCodeAt(0))>>>0
 const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
 function path(d,c,edge,width=1){
  const p=new Path2D(d)
  if(c){g.fillStyle=c;g.fill(p)}
  if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke(p)}
 }
 function line(d,c,w=1){path(d,null,c,w)}
 function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
 function oval(x,y,w,h,c){
  g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=c;g.fill()
 }
 function local(x,y,s,fn){g.save();g.translate(x,y);g.scale(s,s);fn();g.restore()}
 function gradient(top,bottom,...colors){
  const fill=g.createLinearGradient(0,top,0,bottom)
  colors.forEach((v,i)=>fill.addColorStop(i/(colors.length-1),v))
  return fill
 }
 // Irregular mountain profiles break up the warm light near the horizon.
 function ridge(y,amp,c,step=34){
  let d='M-5 168'
  for(let x=-5;x<W+step;x+=step){
   const h=y-amp*(.16+.84*rand())
   d+='L'+x+' '+h+'l'+(step*.36)+' '+(4-9*rand())
  }
  path(d+'V168Z',c)
 }
 function hills(y=103,amp=32){
  ridge(y-5,amp,'#739dacaa',25)
  ridge(y+4,amp*.8,'#507e91ce',33)
  ridge(y+16,amp*.66,'#25566c',22)
 }
 function peaks(x=88,y=31){
  ridge(105,55,'#789ab1b8')
  for(const [a,b,s] of [[x-58,y+30,.8],[x+61,y+16,.9],[x+159,y+25,.9],[x,y,1]])local(a,b,s,()=>{
   path('M-80 80L-36 30L-25 34L0 0L16 21L21 18L42 43L50 40L80 80Z','#80a8be')
   path('M-8 9L0 0L16 21L21 18L42 43L50 40L80 80H5L13 48L1 39L6 25Z','#416280')
   path('M-45 40L-36 30L-25 34L0 0L16 21L21 18L40 42L24 32L22 38L9 25L8 32L-1 16L-13 37L-14 28L-25 43L-33 38L-49 54Z','#f4f6e5')
   path('M-2 2L5 19L-2 13L-15 24Z',pale)
  })
  ridge(123,36,'#365b73',27)
 }
 function ground(c=green,y=120){
  box(0,y,W,H-y,gradient(y,H,c,ink))
 }
 function bush(x,y,s,c=leaf){
  local(x,y,s,()=>{
   oval(0,0,12,6,green);oval(-6,-3,6,5,c);oval(2,-6,7,6,c);oval(8,-1,6,4,c)
  })
 }
 function grove(y=126,c=leaf){
  for(let x=-5;x<=W+10;x+=12)bush(x,y+rand()*5,.65+rand()*.86,c)
  ground(green,y+4)
 }
 function pines(y=126,s=1){
  ground(green,y)
  for(let x=-3;x<W+10;x+=9)local(x,y+4,s*(rand()*.72+.58),()=>{
   path('M0 -36L-6 -19H-3L-9 -9H-5L-11 0H11L5 -9H9L3 -19H6Z',green,ink,.65)
   path('M0 -36L-2 -18L-6 -19Z M-4 -14L-9 -9H-5Z M-6 -7L-11 0H-6Z',mint)
  })
 }
 function bend(c,edge,offset=0){
  local(0,offset,1,()=>{
   path('M167 98Q20 101 83 119Q134 134 0 147V168H61Q189 139 104 117Q59 103 184 99Z',c)
   line('M164 98Q20 101 83 119Q134 134 0 147',edge,1.8)
   line('M80 109H111M106 127H120M68 142H91M32 153H57',edge,1)
  })
 }
 function water(y=104,c='#65b9c5',shine='#c7f5ea'){
  box(0,y,W,H-y,gradient(y,H,c,'#275e81',ink));box(0,y,W,1.5,shine)
  for(let j=0;j<90;j++){
   const x=rand()*W,b=y+rand()*(H-y)
   box(x,b,3+rand()*19,.6+rand()*.85,j%2?shine+'a0':'#15436166')
  }
 }
 function palm(x,y,s=1){
  local(x,y,s,()=>{
   line('M4 0Q-7 -26 0 -52',ink,5);line('M3 0Q-8 -26 -1 -52',ochre,2)
   for(let j=0;j<7;j++){
    g.save();g.translate(0,-51);g.rotate(-2.87+j*.92)
    path('M0 0Q11 -20 29 -6L22 -7L23 -4L13 -6L15 -3L8 -4Z',j%2?green:leaf,ink,.7);g.restore()
   }
  })
 }
 function willow(x,y,s=1){
  local(x,y,s,()=>{
   line('M3 0Q-6 -19 0 -51M-1 -22L16 -42M-2 -26L-18 -38',ink,3.8)
   for(let j=-4;j<=4;j++){
    const a=6*j,b=32+rand()*24
    line(`M0 -44Q${a} -69 ${a} -36t2 ${b-24}`,j%2?leaf:mint,2)
   }
   bush(2,-49,1.05,leaf)
  })
 }
 function wall(x,y,w,h,c=pale){
  box(x,y-h,w,h,c);box(x+w*.68,y-h,w*.32,h,'#81574477')
  for(let j=0;j<w-5;j+=9)box(x+j+3,y-h+5,4,Math.min(h-6,9),ink)
 }
 function roof(x,y,s=1,c=ink){
  local(x,y,s,()=>{
   path('M-29 -2Q-17 1 -10 -11H10Q17 1 29 -2L24 4H-24Z',c,ink)
   line('M-27 -2Q-16 0 -10 -11H10Q16 0 27 -2',warm,1.1)
  })
 }
 function lane(y=122,color=pale,tile=ink){
  ground(slate,y)
  for(let x=0;x<W;x+=29){
   const h=12+Math.floor(rand()*20)
   wall(x,y,30,h,color);roof(x+15,y-h,.7,tile)
  }
 }
 function arch(x,y,s=1){
  local(x,y,s,()=>{
   path('M-50 0Q0 -46 50 0H26Q0 -32 -26 0Z',pale,ink)
   line('M-49 -7Q0 -54 49 -7',pale,2)
   for(let dx=-42;dx<=45;dx+=12)box(dx,-34+dx*dx/105,2,9,pale)
   line('M-26 1Q0 24 26 1','#d4e5cf77',1.8)
  })
 }
 function boat(x,y,s=1,sail=false){
  local(x,y,s,()=>{
   if(sail)path('M-12 -4L2 -32V-4ZM5 -22L15 -4H5Z',pale)
   else {path('M-13 0Q-12 -15 5 -10L10 0Z',ochre,ink);line('M13 -13L20 6',ink,1.8)}
   path('M-19 -2H19L13 3H-13Z',ink);box(-13,6,24,1,warm)
  })
 }
 function skyline(y=122,max=40,tint=blue){
  for(let layer=0;layer<2;layer++){
   for(let x=0;x<310;){
    const w=6+Math.floor(rand()*13),h=Math.round(7+rand()*max*(layer ? .64 : 1))
    box(x,y-h,w,h,layer?slate:tint)
    box(x,y-h,3,h,layer?blue:'#b3d2cddd')
    if(h>max*.75)box(x+w/2,y-h-8,1,8,ink)
    for(let i=4;i<w-1;i+=4)for(let j=y-h+4;j<y-3;j+=6)
     if(rand()>.46)box(x+i,j,2,2.4,rand()>.5?warm:pale)
    x+=w+1
   }
  }
  ground(ink,y)
 }
 function fields(y=108,c=mint){
  ground(c,y)
  for(let j=0;j<5;j++)line(`M0 ${y+5+j*11}Q110 ${y-15+j*10} 310 ${y+j*10}`,j%2?'#447956':c,5.5)
  for(let x=-100;x<340;x+=35)line(`M102 ${y-1}L${x} 160`,'#fce5a97f',1.25)
 }
 function silkRoad(){
  ridge(100,38,'#b77965aa')
  path('M0 126Q73 9 151 80Q203 123 300 67V170H0Z',gradient(65,145,'#ffde87','#c26d38'))
  path('M0 135Q33 74 105 63Q44 94 96 138Z',brick)
  path('M0 107Q59 163 156 99T303 85V166H0Z',gradient(105,170,'#ffcf6d','#974631',ink))
  line('M0 107Q59 163 156 99T303 85',pale,1.7)
 }
 function plateau(c=ochre){
  ridge(90,36,'#a67a65b0',47)
  ridge(113,44,c,36)
  ground(c,108)
  for(let j=0;j<4;j++)line(`M0 ${110+10*j}Q56 ${140+7*j} 130 ${103+8*j}T305 ${124+8*j}`,j%2?'#966044':warm,3)
 }
 function karst(){
  for(let i=0;i<2;i++){
   for(let x=-20;x<310;x+=28+rand()*14){
    const h=(i?30:54)+rand()*38
    path(`M${x} 136 q12 -11 17 ${-h*.82}q7 ${-h*.28} 19 -8q9 7 11 ${h*.6}l14 36Z`,i?'#286967':'#679a93b0')
    line(`M${x+16} ${136-h*.73}l-6 28`,'#a4caad90',1.7)
   }
  }
  ground(green,113)
 }
 function gorge(){
  hills(96,36)
  path('M0 42L34 47L60 66L70 85L106 101L152 91L200 37H300V168H0Z',slate)
  path('M0 58L27 69L48 105L86 112L142 105L218 61L305 47V168H0Z',green)
  bend('#6ca8ab',pale,7)
 }
 function oldTown(c=brick,tile=slate){
  hills(90,26);lane(114,c,tile);grove(141,green)
  wall(47,131,56,20,c);roof(75,111,1.16,tile);roof(75,102,.83,tile)
 }
 function greatWall(){
  hills(111,49);grove(138,green)
  const route='M-5 132Q37 109 44 82T80 84Q113 99 118 65L154 51'
  line(route,ink,10);line(route,'#b38b62',7);line(route,pale,2)
  for(const [x,y] of [[42,84],[85,89],[120,66]]){
   box(x-6,y-11,13,13,ochre);box(x-2,y-6,4,8,ink)
   for(let i=0;i<3;i++)box(x-6+i*5,y-14,3,4,pale)
  }
 }
 function port(x,y,s=1){
  local(x,y,s,()=>{
   line('M-13 0L-9 -43H14L18 0M-27 -43H39M-26 -43L-6 -61L35 -43M-7 -62V-10M-16 -21H17',ink,2.8)
   line('M-27 -44H39M-11 -21H17M29 -43V-22',warm,1.5)
   box(25,-22,10,8,brick)
   for(let i=0;i<3;i++)box(-26+i*15,-8,14,7,i%2?ochre:blue)
  })
 }
 function flags(x,y){
  line(`M${x} ${y}q60 39 134 -6`,ink,1.5)
  for(let i=0;i<14;i++){
   const t=i/14
   box(x+126*t,y+78*t*(1-t)-6*t*t,8,10,[blue,pale,brick,green,warm][i%5])
  }
 }
 function lantern(x,y,s){
  local(x,y,s,()=>{
   line('M-1 -16V11',warm,1.6);oval(0,0,8,10,brick);oval(0,-2,4,7,'#ff8347')
   box(-3,-11,6,3,warm);box(-3,9,6,2,warm)
  })
 }
 // The order of painting is deliberate: distant ridge, local detail, then
 // the foreground landmark. Coordinates are kept clear of the weather text.
 switch(id){
 case 'beijing':
  greatWall();wall(35,143,97,26,brick);roof(81,117,1.94,ochre);break
 case 'tianjin':
  skyline(110,36);water(111,'#5b94a1')
  for(let i=0;i<4;i++){const x=24+i*20,y=77+i%2*9;wall(x,111,19,111-y,i%2?brick:'#d99164');path(`M${x-1} ${y}l11 -14l11 14Z`,ink)}
  boat(83,131,.58);break
 case 'tangshan':
  hills(123,44);skyline(125,29)
  for(const x of [51,69,94]){
   box(x,55+x%23,9,65,brick);box(x,62+x%23,9,4,pale)
   for(let j=0;j<4;j++)oval(x+5+j*4,51+x%23-j*5,4+j,3+j,'#fff1c884')
  }
  box(12,120,125,9,ink);grove(141,leaf);break
 case 'shijiazhuang':
  hills(98,43);skyline(127,40);line('M0 140Q82 90 170 147',ink,11)
  line('M0 140Q82 90 170 147',pale,5);line('M0 140Q82 90 170 147',brick,2);break
 case 'taiyuan':
  hills(115,38);lane(116,'#c7a982');water(117,'#7db8b1');arch(76,132,.72);break
 case 'lvliang':
  plateau('#c67d4e');lane(110,'#d7a170');bend('#e3ab61',pale,8);break
 case 'ordos':
  ridge(97,22,'#559888');fields(95,mint)
  for(const x of [47,84,115]){const y=108+x%21;oval(x,y,15,12,pale);box(x-15,y,30,6,pale);box(x-15,y-4,30,3,brick);box(x-4,y,8,7,slate)}
  break
 case 'baotou':
  hills(95,42);fields(102,'#93b763')
  for(let j=0;j<10;j++){const x=37+rand()*74,y=109+rand()*24;oval(x,y,4.6,3,pale);oval(x+4,y,2,2,ink)}
  break
 case 'dalian':
  hills(90,22);water(92);port(60,106,.67)
  path('M17 145L31 117L64 134L82 140L124 156H0Z',slate);boat(100,122,.78,true);break
 case 'shenyang':
  hills(98,23);lane(120,brick,ochre);grove(139,green)
  for(let j=0;j<3;j++)lantern(52+23*j,104,1)
  break
 case 'changchun':
  hills(96,17);pines(104,1.48);water(109,'#6aac94');pines(147,.48);break
 case 'jilin':
  hills(90,36);pines(106,1.28);water(105,'#c4e7ef');line('M0 143Q42 121 66 137T156 140','#e9faff',7)
  for(let i=0;i<5;i++){const x=23+20*i;line(`M${x} 117v-43m0 29l11 -17m-11 8l-9 -11`,'#ddf8ff',2.4)}
  break
 case 'harbin':
  skyline(106,29);water(106,'#a1d9e8')
  for(let i=0;i<4;i++){
   const x=34+i*22,h=25+i%3*13
   box(x,128-h,21,h,'#76bfdb');box(x,128-h,3,h,pale)
   path(`M${x-2} ${128-h}l12 -24l12 24Z`,'#cbf3fc',blue);box(x+8,114-h/3,6,16,warm)
  }
  break
 case 'daqing':
  ridge(95,13,'#b58251');fields(93,'#c6af66')
  for(const x of [50,87,117])local(x,117,x===87?1:.72,()=>line('M-12 0L0 -66L12 0M-9 -12L7 -28L-4 -41L4 -46M-9 -20H9M-6 -36H6M-5 -54H5',ink,2.4))
  break
 case 'shanghai':
  skyline(105,50);water(106,'#6598af')
  for(let i=0;i<6;i++)wall(6+18*i,116,17,14+i%3*4,'#e7b87a')
  box(65,75,14,34,pale);box(64,77,16,5,ink);oval(72,88,5,5,slate)
  path('M62 75L72 56L82 75Z',green)
  line('M36 129H98L89 135H49Z',pale,2);box(52,119,29,9,ink);box(55,121,22,3,warm);break
 case 'suzhou':
  lane(101,pale,ink);water(102,'#679d95')
  arch(80,125,.86);boat(60,136,.76);willow(26,136,1.06);break
 case 'nanjing':
  hills(97,46);lane(110,pale);grove(139)
  box(10,108,139,28,'#736e64')
  for(let i=0;i<13;i++)box(9+i*11,101,7,9,slate)
  for(let i=0;i<3;i++)roof(77,99-11*i,1-i*.2,green)
  break
 case 'hangzhou':
  hills(101,39);water(108,'#6aa59c')
  line('M0 116Q62 109 141 113L300 109',green,5)
  for(let i=0;i<8;i++)bush(14+i*18,111,.52)
  arch(94,117,.66);willow(39,136,1.29);boat(96,140,.62);break
 case 'ningbo':
  hills(93,20);skyline(110,37);water(110);port(70,111,.89);boat(90,134,.8);break
 case 'hefei':
  skyline(98,40);grove(99);water(108,'#7bc6c2')
  for(let i=0;i<2;i++)local(66+i*29,122+i*8,.76,()=>{
   oval(0,0,10,5,pale);line('M6 0Q17 -20 9 -17Q4 -17 6 -10',pale,3.8);box(2,-11,5,2,ochre)
  })
  break
 case 'wuhu':
  hills(89,31);skyline(104,37);water(105);port(50,101,.71)
  line('M55 127H108L99 133H62Z',ink,3);box(64,119,14,7,brick);box(79,119,14,7,ochre);break
 case 'fuzhou':
  hills(99,46);lane(118,pale);grove(138)
  for(const x of [36,75]){line(`M${x} 139v-38`,ink,5);bush(x,96,2.1,green);bush(x+14,105,1.38,leaf)}
  break
 case 'quanzhou':
  hills(90,30);lane(115,'#df8a63',brick);water(115,'#5889a4')
  boat(79,133,.92,true);line('M79 108L70 125M79 114L73 126',brick,2.8);break
 case 'nanchang':
  skyline(98,46);water(99);arch(73,116,.88);boat(82,132,.76,true);break
 case 'ganzhou':
  hills(98,44);lane(110,pale);water(111,'#409491')
  for(let j=0;j<9;j++){oval(18+j*13,114+j*2,5,8,ink);box(11+j*13,109+j*2,14,4,ochre)}
  break
 case 'qingdao':break // Its dedicated bay is already present on every sky.
 case 'jinan':
  hills(98,38);lane(109,pale);water(109,'#70b8b2');willow(35,122,.96)
  for(let j=0;j<3;j++)local(64+j*18,135,j===1?1:.68,()=>{
   path('M-9 0Q-7 -8 -2 -39Q2 -56 6 -9L10 0Z','#cff8f9',pale)
   oval(0,0,14,4,'#a4eef2');line('M-8 -27Q-7 -42 1 -39Q11 -34 9 -26',pale,1.5)
  });break
 case 'zhengzhou':
  skyline(105,40);fields(106,warm)
  for(let j=0;j<9;j++)local(24+j*10,147,.49+rand()*.45,()=>{
   line('M0 0L8 -54',ochre,2);for(let n=0;n<6;n++)oval(5+n*.45+(n%2?2:-2),-35-n*4,2.8,4,pale)
  })
  break
 case 'luoyang':
  oldTown('#c76442');for(let j=0;j<6;j++)local(32+16*j,132+rand()*9,.65+rand()*.48,()=>{
   for(let i=0;i<6;i++)oval(Math.sin(i)*6,Math.cos(i)*6,5,5,i%2?'#e96180':'#ffb299')
   oval(0,0,3,3,warm)
  });break
 case 'wuhan':
  skyline(101,35);water(102,'#759fb3')
  for(let j=0;j<4;j++)local(15+j*33,106,1,()=>{
   box(0,0,4,18,slate);box(0,-5,34,4,ink);line('M0 -6L8 -14L16 -6L24 -14L33 -6M0 -14H34',brick,2)
  });boat(68,139,.55);break
 case 'yichang':
  gorge();path('M0 55L44 83L50 140H0Z','#31554c');line('M27 81L41 136M29 96L32 130',leaf,3);break
 case 'changsha':
  skyline(99,48);water(102)
  oval(71,121,60,10,green);for(let j=0;j<7;j++)bush(25+14*j,116,.68,j%2?leaf:ochre)
  boat(89,137,.6);break
 case 'yueyang':
  hills(107,16);water(106,'#8eafbe')
  for(const x of [53,100])boat(x,112+x%11,.72,true)
  for(let j=0;j<19;j++){let x=15+rand()*50;line(`M${x} 149l6 ${-rand()*29}`,mint,1.7)}
  break
 case 'shenzhen':
  hills(91,38);skyline(120,57)
  line('M0 136Q56 99 138 139',ink,11);line('M0 136Q56 99 138 139','#9fdddd',4)
  palm(50,137,1.14);break
 case 'guangzhou':
  skyline(104,38);water(105,'#618fa6')
  line('M0 118H164M19 118Q77 50 132 118',ink,6)
  line('M0 117H164M19 117Q77 50 132 117',pale,2)
  for(let j=0;j<8;j++){const t=j/8;box(19+113*t,117-134*t*(1-t),1,134*t*(1-t),warm)}
  boat(91,135,.79);break
 case 'nanning':
  hills(111,47);skyline(111,32);water(112,'#5eb693');palm(59,139,1.2);palm(34,139,.73);break
 case 'liuzhou':
  karst();bend('#67d4c3',pale,8);bush(63,132,1.2);break
 case 'haikou':
  water(102);path('M0 105Q70 120 144 159H0Z',ochre);palm(42,123,1.22);palm(65,134,.85);boat(105,115,.56,true);break
 case 'sanya':
  hills(114,24);water(109,'#4fc6c2')
  path('M0 142Q62 124 98 133T228 158H0Z','#eccb89')
  palm(53,134,1.52);palm(87,138,1.15);line('M28 140Q53 129 104 138',pale,2);break
 case 'chongqing':
  hills(99,55);skyline(111,47);water(111,'#729798')
  for(let j=0;j<3;j++){
   const x=27+j*25,h=45-j*11
   wall(x,117,26,h,brick);roof(x+12,117-h,.58)
   for(let k=0;k<3;k++)box(x+3+k*7,124-h,3,6,warm)
  }
  line('M-3 32L154 81',ink,2);line('M-3 39L154 88',slate)
  box(75,58,3,13,ink);path('M62 69H92V86H62Z',brick,ink);box(65,71,24,8,pale);box(75,71,2,8,ink)
  break
 case 'chengdu':
  peaks(80,35);ridge(113,28,'#4e8d87');fields(109,'#82b75c')
  for(let j=0;j<3;j++){wall(44+22*j,114,23,11);roof(55+22*j,101,.49)}
  for(let i=0;i<5;i++)local(23+i*7,143,.55+rand()*.63,()=>{
   line('M0 0L-3 -35L5 -66',green,3);path('M0 -43Q-16 -57 -19 -44L-2 -40M0 -32L19 -46Q19 -35 0 -29',leaf)
  });break
 case 'mianyang':
  hills(113,46);lane(115,pale,green);water(116,'#5ca899');arch(76,132,.89);break
 case 'guiyang':
  karst();lane(126,pale);water(127,'#4c9999');willow(49,135,.81);break
 case 'zunyi':
  hills(105,52);fields(102,leaf)
  for(let j=0;j<6;j++)line(`M0 ${106+j*8}Q52 ${147+j*6} 144 ${96+j*10}`,j%2?green:mint,4)
  break
 case 'kunming':
  hills(96,44);water(94,'#649fc7')
  for(let j=0;j<4;j++)local(47+j*17,123-j*8,.7,()=>line('M-9 -4Q-4 -5 0 0Q5 -7 12 -5',pale,2.4))
  for(let j=0;j<6;j++)bush(21+15*j,142,1.3,'#9b93c4')
  break
 case 'qujing':
  karst()
  for(let i=0;i<6;i++)line(`M-8 ${109+i*9}Q80 ${77+i*10} 140 ${123+i*4}`,i%2?'#f7ca45':'#8eac45',10)
  break
 case 'lhasa':
  peaks(91,12);ridge(124,48,'#886a62');ground('#906554',115);bend('#7cbbb4','#e6ce9e',10);flags(23,69);break
 case 'shigatse':
  peaks(75,20);fields(117,ochre)
  for(let j=0;j<3;j++){wall(34+26*j,129,28,21,pale);box(34+26*j,104,28,5,brick)}
  flags(31,83);break
 case 'xian':
  hills(96,49);lane(109,'#c68662',slate)
  box(0,104,156,40,slate);for(let j=0;j<15;j++)box(j*11,97,7,10,slate)
  for(let j=0;j<2;j++){wall(59+j*4,99-j*16,36-j*8,15,brick);roof(77,83-j*16,.91-j*.21)}
  path('M67 143V123A10 10 0 0 1 87 123V143Z',ink);break
 case 'yulin':
  plateau('#c67d4e')
  line('M-7 96Q64 51 130 103T297 66',brick,8)
  for(let j=0;j<9;j++)box(9+j*12,68+(j-4)*(j-4),7,8,ochre)
  for(let i=0;i<3;i++){box(26+i*40,72+i%2*4,18,18,ochre);box(25+i*40,69+i%2*4,20,5,brick)}
  break
 case 'lanzhou':
  plateau('#ad7255');water(110,'#d0a064','#f3d09a')
  for(let i=0;i<4;i++){box(70+i*2,76-i*10,17-4*i,11,pale);box(68+i*2,75-i*10,21-4*i,3,slate)}
  box(78,36,2,12,warm);break
 case 'qingyang':
  plateau('#c88652');path('M0 88H55L76 125L96 86H185L155 153H0Z','#e7ac69')
  for(let j=0;j<4;j++)line(`M${18+j*11} 88l8 40`,ochre,3)
  for(let i=0;i<7;i++)bush(15+19*i,88,.71,leaf);break
 case 'dunhuang':
  silkRoad()
  for(let j=0;j<3;j++)local(38+j*28,111+j*5,.78,()=>{
   path('M-10 -2L-12 -17L-8 -24L-1 -18L5 -24L10 -16L17 -29L24 -28L24 -24L20 -24L15 -7L9 -4H-3Z',ink)
   line('M-9 -8L-11 0M-6 -7L-4 0M9 -7L8 0M12 -7L15 0',ink,2.4)
  })
  break
 case 'xining':
  peaks(117,32);fields(112,'#c2af55')
  for(let j=0;j<4;j++){bush(34+22*j,122,1,'#e7c44d');bush(23+24*j,139,1,'#e1a13e')}
  break
 case 'haidong':
  peaks(50,41);ridge(107,38,ochre);pines(132,1.45);break
 case 'yinchuan':
  peaks(72,40);ground(ochre,105)
  path('M0 131Q51 76 105 109T300 98V164H0Z','#dfa960')
  line('M20 124Q85 146 151 114',pale,2)
  for(let j=0;j<5;j++)bush(16+rand()*98,137,rand()*.5+.4,green);break
 case 'wuzhong':
  ridge(101,23,'#bc8d6a');fields(93,leaf);bend('#d99e61',pale)
  for(let i=0;i<7;i++)bush(11+i*17,97,.75);break
 case 'urumqi':
  peaks(89,20);skyline(133,41,'#8e7064')
  for(let j=0;j<3;j++)local(38+j*27,128,1,()=>{
   box(-10,-19,20,20,ochre);oval(0,-21,10,9,'#47939a')
   line('M0 -29V-35',pale,2);box(-2,-14,5,14,ink)
  });break
 case 'karamay':
  ridge(118,53,'#bf7c52',41);ground(ochre,110)
  path('M0 89L28 50H48L54 75H65L70 63H91L117 100L129 75L173 76L178 140H0Z',brick)
  for(let i=0;i<5;i++)line(`M22 ${80+i*9}l39 6l32 -5l30 6`,ochre,3)
  path('M0 117Q71 100 130 127T296 120V165H0Z','#e39c5f')
  line('M61 110L0 164H42L68 110Z',ink,2);break
 case 'hongkong':
  hills(93,46);skyline(109,49);water(110)
  local(73,132,.96,()=>{
   path('M-29 -2H26L17 4H-20Z',ink)
   path('M-15 -4Q-22 -15 -10 -27L-6 -6ZM-3 -4Q-7 -29 4 -40L12 -7ZM15 -4L13 -28Q23 -18 24 -6Z','#e14230',brick)
   line('M-14 -14H-9M-2 -15H10M-2 -24H8M1 -32H6',warm)
  });break
 case 'macao':
  skyline(99,45);lane(132,'#f1bf6d',brick)
  for(let j=0;j<3;j++)line(`M0 ${135+j*9}q20 -9 40 0t40 0t40 0t40 0`,pale,4.2)
  line('M67 99L84 26L94 99M83 47H93',ink,3);oval(85,55,12,5,brick);box(74,54,22,2,warm);break
 case 'taipei':
  hills(111,66);skyline(133,31)
  line('M0 138Q43 95 137 123',ink,9);line('M0 136Q43 93 137 121',pale,4)
  for(let j=0;j<6;j++)bush(17+15*j,145,.89,leaf);break
 case 'newtaipei':
  hills(109,41);lane(117,'#b15c4c');water(117,'#bb806f')
  for(let j=0;j<3;j++)lantern(39+j*26,83-j*6,.83)
  line('M10 60Q77 84 125 45',ink,1.6);boat(81,138,.72,true);break
 default:throw Error('Missing local landscape: '+id)
 }
 // Fade into the theme-coloured sky on the text side; no opaque seam.
 g.globalCompositeOperation='destination-in'
 const edge=g.createLinearGradient(0,0,85,0)
 edge.addColorStop(0,'#0000');edge.addColorStop(.33,'#0004');edge.addColorStop(1,'#ffff')
 box(0,0,W,H,edge)
 box(0,0,W,H,gradient(139,164,'#fff','#fffe','#fff0'))
 g.globalCompositeOperation='source-over'
 g.drawImage(landmark(id),104,1,184,156)
 const out=createCanvas(W,H)
 out.getContext('2d').drawImage(layer,0,0,W,H)
 return out
}
module.exports=vista
