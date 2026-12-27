// Shared inks and architectural details for hand-drawn 184 × 156 landmarks.
// All coordinates are local to the illustration. The foot of the skyline is y=139.
const { createCanvas, Path2D } = require('@napi-rs/canvas')
const ink='#152b46', blue='#305573', teal='#468398', glass='#98d6d3', snow='#fff1cb',
  gold='#ffbd60', clay='#d86944', red='#9e4241', moss='#327671', pale='#f5cb92'
module.exports = id=>{
 const art=createCanvas(552,468), g=art.getContext('2d')
 g.scale(3,3)
 g.lineCap='round';g.lineJoin='round'
 function path(d,c,stroke,w=1){
  const p=new Path2D(d)
  if(c){g.fillStyle=c;g.fill(p)}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke(p)}
 }
 const line=(d,c=ink,w=1.5)=>path(d,null,c,w)
 function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
 function oval(x,y,r,h,c,stroke,w=1){
  g.beginPath();g.ellipse(x,y,r,h,0,0,Math.PI*2)
  if(c){g.fillStyle=c;g.fill()}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}
 }
 function at(x,y,s,fn){g.save();g.translate(x,y);g.scale(s,s);fn();g.restore()}
 function ramp(x,y,u,v,...colors){
  const grad=g.createLinearGradient(x,y,u,v)
  colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c))
  return grad
 }
 function ball(x,y,r,c=clay){
  const shine=g.createRadialGradient(x-r*.4,y-r*.6,0,x,y,r)
  ;[snow,c,ink].forEach((col,i)=>shine.addColorStop(i/2,col))
  oval(x,y,r,r,shine,ink,1)
 }
 function windows(x,y,w,h,dx=6,dy=8){
  for(let j=0;j<h-2;j+=dy) for(let i=0;i<w-1;i+=dx)
   box(x+i,y+j,2.1,3,(j+i*3)%11<4?gold:glass)
 }
 function block(x,y,w,base=140,c=blue){
  box(x,y,w,base-y,c);box(x,y,2,base-y,glass)
  box(x+w*.68,y,w*.32,base-y,ink);windows(x+4,y+4,w-6,base-y-5)
 }
 function skyline(offset){
  for(let i=0;i<10;i++){
   const h=10+((offset+13*i)*17%42)
   block(9+16*i,140-h,18,140,i%2?teal:blue)
  }
 }
 function eave(x,y,w,h,roof=blue){
  at(x,y,1,()=>{
   path(`M${-w} -6 Q${-w*.47} 0 ${-w*.23} ${-h} H${w*.23} Q${w*.47} 0 ${w} -6 Q${w*.89} 2 ${w*.60} 3 H${-w*.60} Q${-w*.89} 2 ${-w} -6Z`,roof,ink,1.3)
   line(`M${-w} -7 Q${-w*.48} -2 ${-w*.23} ${-h-1} H${w*.23} Q${w*.48} -2 ${w} -7`,gold,1.6)
   box(-w*.68,1,w*1.36,2,ink);box(-w*.58,3,w*1.16,1.3,pale)
  })
 }
 function hall(x,y,w,h,roof=blue,body=red){
  box(x-w*.7,y-h,w*1.4,h,body)
  for(let i=-2;i<=2;i++){
   box(x+i*w*.25-w*.075,y-h+4,w*.15,h-5,ink)
   box(x+i*w*.25-w*.055,y-h+6,w*.11,Math.max(1,h*.35),gold)
  }
  box(x-w*.79,y-2,w*1.58,2,pale)
  eave(x,y-h,w,Math.min(w*.44,18),roof)
 }
 function tower(x,y,w,n,h,roof=blue,body=red,shrink=.11){
  for(let i=0;i<n;i++) hall(x,y-i*h,w*(1-i*shrink),h,roof,body)
  const tip=y-n*h-Math.min(w*(1-(n-1)*shrink)*.44,18)
  box(x-1,tip-10,2,11,ink)
  for(let j=0;j<3;j++)oval(x,tip-3*j,3-j*.6,1.3,gold,ink,.5)
 }
 function steps(x,y,w,n,h,c=pale){
  for(let i=0;i<n;i++){box(x-w+i*3,y-(i+1)*h,2*w-6*i,h,c);box(x-w+i*3,y-i*h-2,2*w-6*i,2,blue)}
 }
 function trees(x,y,count,scale=1){
  for(let j=0;j<count;j++)at(x+j*9*scale,y,scale*(.78+j*17%6*.09),()=>{
   box(-1,-18,2,18,ink)
   path('M-8 -5L-4 -14H-6L0 -29L6 -14H4L8 -5Z',j%3?moss:blue,ink,1)
   line('M-5 -14L0 -28M-7 -6L-4 -12',glass,.9)
  })
 }
 function hill(x,y,w,h,c=moss){
  path(`M${x-w} ${y}q${w} ${-h*2} ${2*w} 0Z`,c,ink)
 }
 function arch(x,y,r,h,c=ink){
  path(`M${x-r} ${y}v${r-h}a${r} ${r} 0 0 1 ${2*r} 0v${h-r}Z`,c)
 }
 function wheel(x,y,r){
  line(`M${x-25} 140L${x} ${y}L${x+25} 140`,ink,7)
  line(`M${x-25} 140L${x} ${y}L${x+25} 140`,pale,3)
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12,u=x+Math.sin(a)*r,v=y+Math.cos(a)*r
   line(`M${x} ${y}L${u} ${v}`,snow,.9)
   oval(u,v,3,3,i%3?clay:gold,ink)
  }
  oval(x,y,r,r,null,ink,2);oval(x,y,r-4,r-4,null,gold,2);ball(x,y,7)
 }
 function bridge(y){
  box(5,y,174,7,ink);box(5,y,174,2,gold)
  for(const x of [38,139]){box(x,y+7,9,140-y-7,blue);box(x,y+7,3,140-y-7,pale)}
 }
 function spire(x,y,s){
  at(x,y,s,()=>{
   line('M-21 0L-3 -69H3L21 0M0 -64V-128',ink,4)
   line('M0 0V-97',glass,3)
   for(let i=0;i<3;i++){oval(0,-62-i*7,17-i*3,5,blue,ink,2);box(-14+i*3,-64-i*7,28-i*6,2,gold)}
   ball(0,-91,6);box(-1,-120,2,14,clay)
  })
 }
 function dome(x,y,s){
  at(x,y,s,()=>{
   path('M-20 0C-23 -22 -8 -17 0 -36C7 -17 23 -22 20 0Z',ramp(-20,0,20,0,teal,glass,moss,ink),ink,2)
   line('M0 -44V-34M-5 -41H5',gold,2);box(-21,-2,42,4,ink)
  })
 }
 function home(x,y,s){
  at(x,y,s,()=>{
   box(-20,-19,40,19,pale);box(-8,-15,11,15,red);windows(6,-14,12,10)
   path('M-25 -18L-12 -30H11L25 -18Z',blue,ink,2)
  })
 }
 function main(){
  switch(id){
  case 'beijing':
   steps(92,141,74,3,6)
   for(let j=0;j<3;j++){
    const y=123-j*22,w=56-j*10
    box(92-w*.72,y-24,1.44*w,24,red)
    for(let i=-3;i<=3;i++)box(91+i*w*.2,y-20,3,19,gold)
    oval(92,y-19,w,6,ink)
    path(`M${92-w} ${y-20}Q92 ${y-72+j*8} ${92+w} ${y-20}Q92 ${y-11} ${92-w} ${y-20}`,blue,ink,1.5)
    oval(92,y-20,w,5,null,gold,1.5)
   }
   ball(92,39,5,gold);box(91,28,2,9,gold);break
  case 'tianjin':
   wheel(92,70,53);bridge(118);break
  case 'tangshan':
   home(40,140,1.45);box(135,64,10,76,red);box(132,61,16,6,ink)
   line('M45 138L79 32H99L113 138M76 138L96 34M72 51H108V29H71Z',ink,6)
   line('M46 137L100 105L62 87L96 65L70 60L98 48M74 113H105',gold,2)
   oval(89,36,13,13,blue,ink,3);oval(89,36,7,7,null,gold,2);break
  case 'shijiazhuang':
   skyline(8);spire(94,140,1)
   line('M61 139L94 78L128 139M74 112H114M67 125H119',clay,3);break
  case 'taiyuan':
   trees(13,141,17,.94)
   for(const x of [57,127])tower(x,138,22,13,8,blue,pale,.039)
   hall(92,140,29,18);break
  case 'lvliang':
   hill(84,141,84,66,clay);steps(88,93,43,3,5);hall(88,78,43,24);hall(88,54,30,15)
   for(let i=0;i<4;i++)home(34+i*37,139-(i%2)*18,.98)
   trees(12,135,3);break
  case 'ordos':
   for(const x of [42,142,92])at(x,140,x===92?1:.64,()=>{
    box(-31,-49,62,49,red);box(-14,-33,28,33,ink)
    for(let i=-2;i<=2;i++)box(i*14-2,-46,4,44,gold)
    oval(0,-52,36,29,ramp(-36,0,36,0,clay,snow,gold,clay),ink,2)
    box(-39,-58,78,12,blue);box(-38,-54,76,3,gold)
    line('M0 -95V-78',ink,3);ball(0,-84,5,gold)
   });break
  case 'baotou':
   hill(94,141,88,31);hill(66,141,55,18,teal)
   for(const [x,y,s] of [[35,134,.61],[147,140,.7],[89,144,1]])at(x,y,s,()=>{
    path('M-5 0L-1 -84H2L5 0Z',snow,blue)
    at(0,-84,1,()=>{for(let i=0;i<3;i++){
     g.rotate(Math.PI*2/3);path('M0 0L-3 -16L0 -44L3 -10Z',snow,blue)
    }})
    ball(0,-84,5)
   });break
  case 'dalian':
   bridge(116)
   for(const x of [42,143]){box(x-3,42,7,76,ink);box(x-3,42,3,74,snow);box(x-5,42,11,5,clay)}
   line('M6 105Q29 88 42 48Q94 138 143 48Q155 85 178 105',ink,4)
   line('M6 105Q29 88 42 48Q94 138 143 48Q155 85 178 105',snow,2)
   for(let i=1;i<12;i++)box(42+i*8.4,48+180*i/12*(1-i/12),1.6,68-180*i/12*(1-i/12),pale)
   break
  case 'shenyang':
   steps(92,140,70,3,6);hall(92,122,57,38,clay);eave(92,68,49,31,clay)
   box(73,77,38,10,blue);box(83,79,18,6,gold)
   for(const x of [62,121]){box(x,89,6,31,gold);line(`M${x} 117l6 -6l-6 -6l6 -6l-6 -6`,red,2)}
   ball(92,32,5,gold);break
  case 'changchun':
   trees(11,141,12,1.55)
   path('M79 140L87 50H99L106 140Z',snow,ink,2)
   for(let i=0;i<4;i++)oval(93,56-i*6,25-i*4,5,i%2?glass:teal,ink,1.5)
   path('M75 41L93 12L111 41Z',teal,ink);box(89,61,7,77,blue);break
  case 'jilin':
   for(const [x,s] of [[31,.55],[143,.77],[79,.91]])at(x,141,s,()=>{
    line('M0 0L-5 -60L2 -114',ink,6)
    for(let i=0;i<6;i++)for(const k of [-1,1]){
     const w=k*(35-i*4),y=-27-i*15
     line(`M-2 ${y}l${w} -24`,blue,4)
     for(let j=1;j<=6;j++)oval(-1+w*j/6,y-5*j,4,8,glass,"#edfaff",2.5)
    }
   });break
  case 'harbin':
   for(const x of [48,136]){box(x-15,91,30,49,red);dome(x,89,.8);arch(x,140,9,37)}
   box(66,70,52,70,clay);dome(92,69,1.27);arch(92,140,17,50,ink);arch(92,139,12,44,red);arch(92,139,8,38,gold)
   path('M59 91L92 67L126 91Z',red,ink,2);oval(92,82,6,6,gold,ink);break
  case 'daqing':
   for(const [x,s] of [[46,.61],[118,1]])at(x,140,s,()=>{
    line('M-28 0L0 -68L23 0M-16 -23H15M-39 -4V-84',ink,5)
    line('M-44 -83L44 -48',clay,9);line('M-44 -87L44 -52',gold,2)
    path('M-44 -100Q-65 -78 -53 -58L-33 -77Z',clay,ink,2);ball(0,-66,6)
    box(20,-19,26,19,blue);line('M38 -50L34 -19',red,4)
   });break
  case 'shanghai':
   skyline(4);block(112,54,23);block(142,71,16)
   path('M112 54L134 41V54Z',glass,blue);box(118,54,5,85,teal)
   line('M32 140L63 94L91 140M63 136V19',ink,7)
   line('M32 140L63 94L91 140M63 136V19',snow,3)
   box(57,46,12,78,teal);box(61,46,3,68,snow)
   for(const [y,r] of [[97,21],[48,13],[25,5]]){
    ball(63,y,r,'#e85469');oval(63,y,r,3,null,snow,1.3)
   }
   box(62,6,2,16,clay);break
  case 'suzhou':
   skyline(1)
   path('M42 140V57Q91 0 142 57V140H105V83Q92 48 79 83V140Z',ramp(42,0,142,0,blue,glass,teal,blue,ink),ink,2)
   line('M53 139V59Q92 17 130 59V139M64 139V64Q92 35 120 64V139',snow,1.6)
   for(let j=0;j<13;j++){box(46,68+j*5,27,1,blue);box(109,68+j*5,28,1,glass)}
   break
  case 'nanjing':
   skyline(13);block(84,39,34);block(67,66,21);block(115,89,12)
   path('M85 38L108 16V38Z M68 65L84 44V65Z',teal,ink);box(107,9,2,114,snow)
   line('M70 111L116 79M69 118L117 85',pale,2);trees(12,141,16,1.1);break
  case 'hangzhou':
   hill(119,139,60,21);tower(118,124,39,5,16,blue,clay)
   trees(67,138,4,.79);trees(149,139,4,.82)
   for(const x of [19,40,61]){
    oval(x,139,12,2,glass);oval(x,129,6,7,pale,ink)
    eave(x,122,10,7);ball(x,112,3,gold);oval(x,130,2,3,ink)
   }break
  case 'ningbo':
   skyline(27);bridge(117)
   for(let j=0;j<2;j++){
    const y=115-j*9
    line(`M10 ${y}Q90 ${y-116} 174 ${y}`,ink,6)
    line(`M10 ${y}Q90 ${y-116} 174 ${y}`,glass,3)
   }
   for(let i=1;i<14;i++){const h=232*i/14*(1-i/14);box(10+164*i/14,115-h,2,h,blue)}
   break
  case 'hefei':
   skyline(17);block(42,48,36);block(106,48,36)
   path('M36 47Q91 26 148 47L140 56Q91 45 42 56Z',glass,ink,2)
   for(let j=0;j<2;j++)line(`M${41+64*j} 54l35 78M${41+64*j} 130l35 -76`,gold,2)
   box(74,76,36,13,blue);windows(78,79,30,7);break
  case 'wuhu':
   bridge(106)
   for(const x of [53,131]){
    line(`M${x-45} 105L${x} 39L${x+45} 105M${x-26} 105L${x} 39L${x+26} 105`,snow,1.8)
    box(x-4,38,8,102,blue);box(x-4,38,3,102,pale)
   }
   line('M8 126H175M9 112l10 14 10 -14 10 14 10 -14 10 14 10 -14 10 14 10 -14 10 14 10 -14 10 14 10 -14 10 14 10 -14 10 14 10 -14 10 14',clay,3);break
  case 'fuzhou':
   steps(91,140,41,3,5);tower(91,125,26,7,13,glass,snow,.069)
   trees(21,141,5,1.19);hall(138,140,34,21);break
  case 'quanzhou':
   tower(48,140,31,5,19,blue,pale,.057);tower(136,140,32,5,20,teal,pale,.057)
   trees(68,140,6);hall(92,140,33,22);break
  case 'nanchang':
   steps(92,141,79,3,7);tower(92,120,59,3,26,teal,red,.14)
   for(const x of [29,155])hall(x,119,24,17,teal)
   for(let i=0;i<3;i++)arch(72+i*20,140,5,14)
   break
  case 'ganzhou':
   hill(89,140,85,38);trees(12,132,5,1.25);trees(136,135,4,1.18)
   tower(98,115,42,3,21,blue,pale);steps(98,132,32,4,4);break
  case 'qingdao':{
   // May Wind at May Fourth Square. Front and back arcs are drawn in depth
   // order, leaving clear air between the core and the wide steel ribbons.
   const shadow='#631128',lip='#fc7661'
   const vermilion=ramp(24,0,162,0,'#a41428','#ef3033','#ff6450','#e6262b','#bf1428','#800e24')
   const lacquer=ramp(56,0,129,0,'#b51529','#f03530','#ff5443','#db1524','#8d0b22')
   const dark=ramp(30,0,156,0,'#7f1727','#450e20','#710d1c','#370e1b')
   // A low stone plinth on the waterfront, clear of the main openings.
   box(55,133,74,9,ink);box(55,133,74,2,pale)
   box(59,136,66,4,blue)
   // Exposed undersides of the cantilevered turns.
   path('M25 67C25 96 162 95 162 66L150 65C150 84 36 85 36 66Z',dark,shadow,.7)
   path('M40 85C41 103 144 105 145 85L134 85C130 97 55 95 52 85Z',dark)
   path('M46 47Q55 59 83 56L111 45Q133 44 131 34L116 34L71 39Z',dark)
   // Stepped drum and core.
   path('M71 133V100L66 91V55L61 43L80 25H103L115 44V89L110 103V133Z',dark)
   path('M66 133V127Q85 123 112 127V133Z',lacquer,shadow,.7)
   path('M73 126V120Q96 115 115 120V127Q96 124 73 126Z',lacquer,shadow,.6)
   path('M76 119V109L113 110V120Q100 117 76 119Z',lacquer,shadow,.8)
   path('M61 108Q65 117 84 112H117Q129 111 128 106L94 101Z',dark)
   path('M61 108V103Q66 97 112 98L112 104Q75 103 61 108Z',lacquer,shadow,.6)
   path('M87 111V105Q118 102 128 106V111Q117 108 87 111Z',lacquer)
   path('M74 102V94Q105 90 132 94L132 100Q110 96 74 102Z',lacquer,shadow,.7)
   // The lower offset loop, with a second turn crossing its face.
   path('M40 85Q50 68 127 73L135 81Q55 73 45 92Q40 89 40 85Z',dark)
   path('M40 85V81C42 69 89 66 137 74V81C100 75 54 75 40 85Z',vermilion,shadow,.7)
   line('M43 79Q61 66 129 73',lip,.95)
   path('M77 92V85Q142 80 145 86V92Q130 87 77 92Z',lacquer,shadow,.7)
   path('M80 74V65Q103 61 128 65V72Q98 69 80 74Z',lacquer,shadow,.7)
   // Three upright tips and the narrow upper spiral.
   path('M82 28V18L85 17V12L89 10V6L93 4L96 6V13L99 15V20L102 21V28Z',lacquer,shadow,.75)
   line('M89 10V23M85 17V25M94 14V25',shadow,1.3)
   line('M90 7V11M87 13V18',lip,1.25)
   path('M72 31Q79 16 117 25Q130 27 131 34V39Q121 28 72 31Z',lacquer,shadow,.7)
   path('M46 47V41Q50 28 100 30L113 37Q64 34 46 47Z',vermilion,shadow,.7)
   line('M49 38Q60 29 99 30',lip,1)
   path('M58 48Q76 35 114 36Q148 37 149 50V56Q136 46 104 47L59 52Z',vermilion,shadow,.8)
   path('M62 50V44Q87 39 131 42V49L78 53Z',lacquer)
   // Continuous front edge of the widest outer ring.
   path('M25 67C25 43 157 39 162 66L162 72C146 52 43 55 25 73Z',dark,shadow,.7)
   path('M25 67V60C27 36 160 35 162 59V67C156 48 30 49 25 67Z',vermilion,shadow,.8)
   line('M29 56C45 42 110 38 144 49',lip,1.2)
   line('M71 44L71 52','#ffac82',1.3)
   line('M68 31L68 36M64 72L64 77','#ff9974',1.6)
   break
  }
  case 'jinan':
   skyline(6)
   path('M92 137C9 109 55 35 89 47C49 59 59 88 83 92Q106 97 108 115Q139 71 91 47C152 50 157 128 92 137Z M88 86Q65 67 96 13Q88 52 108 70Z',teal,ink,2)
   line('M87 128Q29 88 75 54M116 113Q142 80 114 61M88 77L94 28',glass,4)
   oval(92,137,49,6,pale,ink);break
  case 'zhengzhou':
   skyline(5)
   path('M68 134Q55 74 77 25Q92 12 107 25Q129 74 116 134Z',ramp(65,0,120,0,clay,gold,snow,gold,clay),ink,2)
   for(let j=0;j<18;j++){
    const y=26+j*6,w=16+9*Math.sin(j/8)
    line(`M${92-w} ${y}q${w} 7 ${2*w} 0`,blue,1.6)
   }
   oval(92,137,48,6,snow,ink);break
  case 'luoyang':
   box(13,101,158,40,red);box(12,101,160,6,gold)
   for(const x of [69,92,115])arch(x,140,8,23)
   tower(92,102,45,2,24,blue,clay)
   for(const x of [30,154])tower(x,102,25,2,15,blue,red)
   break
  case 'wuhan':
   hill(90,141,82,17);trees(17,140,4,1.06);trees(142,140,4,1.05)
   tower(95,132,47,5,19,clay,red,.087)
   line('M15 46Q24 42 29 50Q33 40 46 41M139 32Q147 28 150 34Q155 25 162 25',snow,2);break
  case 'yichang':
   hill(46,140,45,88,blue);hill(132,140,46,68,moss)
   path('M14 83L166 65L169 126L18 139Z',teal,ink,2)
   line('M12 82L166 64',pale,5)
   for(let i=0;i<11;i++)at(26+12*i,85-i*1.5,1,()=>{
    box(-3,0,8,16,ink);box(-5,-15,3,13,clay)
    path('M-3 15H5L13 51H-1Z',i%3?snow:glass)
   })
   for(let i=0;i<13;i++)oval(21+i*12,136-i*.6,10,5,snow);break
  case 'changsha':
   skyline(18);wheel(104,71,49)
   path('M9 115Q56 123 119 103L109 135H25Z',glass,ink,2)
   line('M15 119Q70 129 114 109M25 129H107',blue,3);break
  case 'yueyang':
   box(21,113,142,26,red);arch(92,140,12,22)
   tower(92,112,49,3,20,clay,pale,.13)
   path('M52 48Q90 50 92 15Q94 50 132 48Q92 61 52 48Z',gold,red,2)
   trees(17,120,3);trees(146,120,3);break
  case 'shenzhen':
   skyline(2);block(37,71,19);block(132,59,17)
   path('M69 140L79 38L94 6L109 38L119 140Z',ramp(69,0,120,0,blue,glass,teal,ink),ink,2)
   line('M76 139L87 41L94 9L101 41L112 139M94 14V139',snow,2);break
  case 'guangzhou':
   skyline(23);box(96,8,4,40,red)
   path('M69 139Q97 79 78 43L114 38Q92 86 119 139Z',ramp(0,40,0,139,clay,gold,glass,teal),ink,2)
   for(let j=0;j<6;j++)line(`M${78+j*7} 42L${118-j*9} 139`,j%2?snow:blue,1.6)
   oval(96,40,18,5,clay,ink);oval(96,39,11,2,gold);break
  case 'nanning':
   skyline(28);bridge(115)
   line('M9 117Q59 -9 167 115M33 115Q132 19 177 115',ink,8)
   line('M9 117Q59 -9 167 115M33 115Q132 19 177 115',snow,5)
   for(let j=1;j<10;j++){let t=j/10;box(9+100*t+58*t*t,117-252*t+250*t*t,1.6,252*t-250*t*t,pale)}
   break
  case 'liuzhou':
   hill(56,140,55,72,moss);hill(127,140,51,50,teal)
   tower(56,87,18,5,11,blue,snow);tower(128,101,21,3,15,red,clay)
   trees(17,139,16);break
  case 'haikou':
   bridge(116)
   for(const x of [52,132]){
    for(let i=-5;i<=5;i++)line(`M${x} ${41+(5-Math.abs(i))*6}L${x+i*8} 115`,snow,1.5)
    line(`M${x-9} 136L${x} 34L${x+9} 136`,ink,6)
    line(`M${x-9} 136L${x} 34L${x+9} 136`,gold,2)
   }break
  case 'sanya':
   for(let i=0;i<5;i++)at(26+i*32,137,1-Math.abs(i-2)*.14,()=>{
    path('M-7 0C-20 -32 -23 -88 5 -103Q29 -58 8 0Z',ramp(-16,0,18,0,teal,snow,teal,blue),ink,2)
    for(let j=0;j<8;j++)line(`M-8 ${-12-j*10}l17 -7`,blue,2)
   })
   oval(90,139,79,5,glass,blue);break
  case 'chongqing':
   skyline(16)
   for(let j=0;j<6;j++)at(28+25*j,141,1,()=>{
    const h=[81,99,118,116,94,83][j]
    path(`M-8 0L-3 ${-h}L14 ${-h-7}L9 0Z`,teal,ink,2)
    line(`M-5 0L0 ${-h}M5 0L10 ${-h}`,glass,2)
   })
   path('M17 66Q96 44 168 65L165 82Q94 64 19 82Z',pale,ink,2)
   line('M24 72Q91 54 161 72',blue,5);break
  case 'chengdu':
   skyline(7);spire(94,138,.99);oval(94,70,23,9,clay,ink,2)
   oval(94,68,22,4,gold,ink);oval(94,51,9,4,blue,ink);break
  case 'mianyang':
   steps(91,140,68,3,7);tower(92,119,51,6,14,red,clay,.078)
   for(const x of [33,151])hall(x,118,23,15,red);break
  case 'guiyang':
   box(15,115,153,25,pale)
   for(const x of [39,92,145])arch(x,141,19,23,teal)
   tower(92,114,37,3,21,blue,clay)
   trees(19,116,3);trees(147,116,3);break
  case 'zunyi':
   trees(16,139,8,2);box(24,72,136,68,pale)
   for(const y of [106,139]){
    for(let i=0;i<6;i++){arch(37+22*i,y,9,29,red);box(33+22*i,y-20,8,20,ink)}
    box(21,y-2,142,4,blue)
   }
   path('M14 72L41 49H137L171 72Z',blue,ink,2)
   for(let i=0;i<16;i++)box(41+i*6,56,1,15,teal)
   box(72,95,40,11,ink);windows(76,98,36,6);break
  case 'kunming':
   for(const x of [47,137])at(x,140,.89,()=>{
    for(const i of [-34,-19,19,34]){box(i-4,-67,8,67,red);box(i-5,-9,10,9,pale)}
    box(-39,-74,78,25,teal);box(-40,-60,80,5,gold)
    for(const i of [-32,32])eave(i,-75,18,14,red)
    eave(0,-83,34,21,clay);box(-15,-79,30,15,blue);box(-9,-75,18,7,gold)
   });break
  case 'qujing':
   hill(76,141,72,114,moss);hill(126,142,52,80,teal)
   for(let i=0;i<3;i++)at(72+i*13,47+28*i,.94+i*.11,()=>{
    oval(0,0,40,8,blue)
    path('M-29 0H28L36 31H-19Z',glass)
    for(let j=0;j<9;j++)line(`M${-27+j*6} 0q1 16 10 30`,j%2?snow:'#ffffff',3)
    oval(8,28,31,5,snow)
   });trees(15,135,4);break
  case 'lhasa':
   hill(94,145,83,80,clay)
   for(let i=0;i<7;i++){
    const y=43+Math.abs(i-3)*20
    box(14+i*23,y,23,133-y,snow);box(14+i*23,y,23,7,red)
    for(let j=y+10;j<124;j+=12)for(let k=0;k<3;k++)box(18+i*23+k*6,j,3,6,ink)
   }
   box(60,47,63,52,red);windows(64,54,57,38,7,9)
   for(const x of [68,91,114])eave(x,45,x===91?22:14,x===91?18:11,gold)
   line('M16 130L55 103L32 130L81 104L55 131L103 108',pale,4);break
  case 'shigatse':
   for(const [x,s] of [[37,.63],[142,.77],[88,1]])at(x,140,s,()=>{
    box(-30,-75,60,75,red);box(-32,-76,64,7,snow)
    eave(0,-80,40,17,gold);eave(0,-95,30,12,clay)
    for(let j=0;j<4;j++){box(-25+j*15,-65,5,65,gold);windows(-19+j*15,-60,7,55)}
    arch(0,0,11,30);ball(0,-114,5,gold)
   });break
  case 'xian':
   steps(93,141,58,2,6)
   for(let j=0;j<7;j++){
    const y=129-j*15,w=37-3.6*j
    box(93-w,y-15,w*2,15,pale);box(93+w*.4,y-15,w*.6,15,clay)
    box(90-w,y-16,6+2*w,3,blue);arch(93,y,3.8,11)
   }
   ball(93,19,6,gold);trees(16,139,4);trees(138,138,4);break
  case 'yulin':
   for(let j=0;j<4;j++){
    const y=140-j*22,w=68-13*j
    path(`M${92-w} ${y}l5 -22h${w*2-10}l5 22Z`,j%2?pale:clay,ink)
    for(let k=0;k<2*w-10;k+=10)box(97-w+k,y-27,6,8,red)
    arch(92,y,6,14)
   }
   hall(92,50,21,15);break
  case 'lanzhou':
   bridge(113)
   for(let j=0;j<5;j++)at(7+34*j,112,1,()=>{
    path('M0 0V-18Q17 -56 34 -18V0',null,ink,4)
    line('M0 -1V-18Q17 -56 34 -18V0M0 -19H34M1 0L17 -34L33 0M0 -17L17 0L34 -17',pale,1.8)
    box(-2,8,5,19,blue)
   });break
  case 'qingyang':
   hill(85,139,78,102,clay);hill(128,140,50,88,pale)
   for(let row=0;row<2;row++)for(let j=0;j<3;j++)at(46+j*41+row*7,99+row*41,1,()=>{
    box(-21,-37,42,37,pale);box(-22,-40,44,5,clay)
    arch(0,0,16,34,red);arch(0,0,12,29,ink)
    for(const x of [-7,0,7])box(x-2,-20,4,13,gold)
   });trees(11,138,2);break
  case 'dunhuang':
   path('M6 128Q49 29 147 52Q134 95 179 131L104 144Z',ramp(0,51,0,145,snow,gold,clay),red)
   path('M15 130Q67 54 146 52Q97 73 100 115Z',clay)
   oval(92,131,84,14,gold)
   path('M13 131Q69 154 168 121Q61 137 27 116Z',teal,glass,2)
   tower(112,122,23,3,13,blue,clay);hall(74,123,24,12)
   trees(137,127,4,.63);break
  case 'xining':
   hill(88,140,75,49,red);hall(93,100,49,21,gold,red)
   for(let i=0;i<8;i++)at(15+i*22,140,1-Math.abs(3.5-i)*.08,()=>{
    box(-10,-16,20,16,snow);oval(0,-23,10,11,snow,blue)
    box(-7,-8,14,3,red);path('M-6 -33L0 -61L6 -33Z',gold,ink)
    for(let j=0;j<4;j++)box(-5+j,-34-j*5,10-2*j,2,blue)
    ball(0,-61,3,gold)
   });break
  case 'haidong':
   hill(97,141,85,79,teal);trees(15,141,10,1.7)
   steps(92,141,67,3,5);hall(92,126,69,32,blue,red);hall(92,78,45,19,teal,clay)
   box(75,101,34,22,ink);box(83,103,18,8,gold);break
  case 'yinchuan':
   for(const [x,s] of [[35,.54],[140,.7],[82,1]])at(x,140,s,()=>{
    path('M-42 0L-34 -40L-23 -66L-18 -89L0 -107L22 -91L27 -62L44 0Z',pale,red,2)
    path('M0 -107L22 -91L27 -62L44 0H12L10 -50Z',clay)
    for(let i=0;i<5;i++)line(`M${-37+4*i} ${-12-16*i}l${44-4*i} -5l${29-3*i} 4`,red,2)
   });break
  case 'wuzhong':
   steps(92,141,68,3,5);tower(92,126,48,5,17,blue,red,.072)
   for(const x of [34,150])tower(x,126,24,2,14,clay)
   break
  case 'urumqi':
   for(const x of [35,145]){box(x-19,99,38,41,pale);dome(x,99,.9);arch(x,139,11,26,red)}
   path('M68 140L77 43H107L116 140Z',ramp(69,0,116,0,red,gold,clay,red),ink,2)
   for(let j=0;j<5;j++){box(76-j,51+j*17,32+j*2,5,j%2?teal:blue);windows(82,58+j*17,22,7)}
   box(73,24,38,20,pale);windows(77,28,32,13);dome(92,25,.5);break
  case 'karamay':
   for(const [x,y,r] of [[28,117,20],[145,117,24],[87,86,52],[41,126,14],[133,125,13],[163,134,7]]){
    ball(x,y,r,teal)
    oval(x-r*.20,y-r*.6,r*.47,r*.09,snow)
    path(`M${x-r*.83} ${y+r*.4}q${r} ${r*.32} ${r*1.72} 0q${-r} ${r} ${-r*1.72} 0Z`,ink)
   }break
  case 'hongkong':
   skyline(12);block(39,66,21);block(133,55,17)
   path('M71 140V62L96 26L119 65V140Z',blue,ink,2)
   path('M71 63L96 27V97L118 66V139L96 98L71 139Z',teal)
   line('M71 140L118 67L96 27L71 63L118 139M96 10V138M103 18V38M71 64H118M72 138H118',snow,2.4);break
  case 'macao':
   path('M32 140V92Q52 91 56 60L74 43Q76 26 92 19Q112 32 112 44L129 61Q135 90 152 92V140Z',pale,ink,2)
   for(let i=0;i<3;i++){
    const y=140-28*i,w=60-14*i
    box(91-w,y-29,2*w+2,3,red)
    for(let j=0;j<4;j++)box(92-w+(w*2-4)*j/3,y-26,4,25,snow)
    for(const j of [-1,0,1])arch(92+j*w*.64,y-2,w*.11,21,j===0?ink:blue)
   }
   oval(92,40,7,7,teal,red);line('M92 6V21M86 10H98',gold,3);break
  case 'taipei':
   skyline(14);block(75,110,34);box(90,5,4,30,ink)
   for(let i=0;i<8;i++){
    const y=117-i*11
    path(`M76 ${y}l-5 -13h42l-5 13Z`,ramp(71,0,113,0,blue,glass,teal,ink),ink,1.1)
    box(71,y-13,42,2,glass)
   }
   box(81,22,22,6,blue);ball(92,117,6,gold);break
  case 'newtaipei':
   bridge(118)
   path('M51 140L105 24Q125 18 153 126L141 125Q120 44 109 42L64 140Z',snow,ink,2)
   for(let j=0;j<10;j++)line(`M${106-j*3} ${27+j*7}L${9+j*6} 117`,pale,1.7)
   line('M106 27L62 126',clay,2);break
  default:throw Error('Missing artwork: '+id)
  }
 }
 oval(92,140,91,7,ink+'aa')
 main()
 oval(92,142,89,4,ink)
 if(id==='qingdao')line('M25 145H77M102 147H155M72 151H118',glass,1.2)
 const out=createCanvas(184,156)
 out.getContext('2d').drawImage(art,0,0,184,156)
 return out
}
