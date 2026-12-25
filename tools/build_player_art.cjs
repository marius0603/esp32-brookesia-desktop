// Original vector vignettes for the 480px player. Run with Node + sharp.
// The left fade reveals the live theme's surface. Only the displayed cover is decoded.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const root=path.join(__dirname,'..','brookesia-apps');
const ink='#302634',cream='#fff0ce',sun='#ffce6d',red='#f25c41',leaf='#72b772',white='#fffbec',sky='#81d3ef';
const g=(x,y,s,body,flip=false)=>'<g transform="translate('+x+' '+y+') scale('+(flip?-s:s)+' '+s+')">'+body+'</g>';
const oval=(x,y,w,h,c)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+c+'"/>';
const dot=(x,y,r,c)=>oval(x,y,r,r,c);
const rect=(x,y,w,h,c,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" rx="'+r+'"/>';
const shape=(d,c)=>'<path d="'+d+'" fill="'+c+'"/>';
const pen=(d,c,w=3)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+w+'"/>';
const pair=f=>f(-1)+f(1);
const series=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const star=(x,y,s)=>g(x,y,s,shape('M0-9Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9',cream));
const tree=(x,y,k,col)=>g(x,y,k,shape('M-2 0V-9H-17L-8-24H-14L-5-39H-9L0-56 9-39H5L14-24H8L17-9H2V0Z',col));
const colors=[
 ['#3d7091','#ffb678','#6c7580','#344f64','#18373f','#102932'],
 ['#276e85','#bfe1ad','#70b88c','#438678','#235d54','#153f48'],
 ['#1a295d','#8e7cb2','#55588e','#343f71','#242d58','#151d3c'],
 ['#5b5587','#f2a58d','#bf6b66','#8f5353','#573c47','#392d40'],
 ['#4f81a6','#c1eff6','#91bbd7','#72a8c6','#c1e4f2','#6192b4']
];
function landscape(n,water=false){
 const [a,b,c,d,e,f]=colors[n],night=n===2;
 return '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient></defs>'+rect(0,0,204,106,'url(#sky)')+
 (night?shape('M154 9A24 24 0 1 1 126 36Q156 38 154 9',cream)+series(12,i=>star(24+i*14,8+(i*19)%45,.25+(i%3)*.14)):dot(124,48,29,'#ffffff22')+dot(124,48,23,'#ffecac')+oval(83,38,26,2,cream)+oval(155,35,16,1.5,cream))+
 shape('M0 50L50 57 70 40 112 74 144 54 156 60 196 26 204 23V120H0Z',c)+
 shape('M0 58Q50 40 86 71T160 68L204 49V136H0Z',d)+
 (water?rect(0,81,204,55,'#40889d')+series(8,i=>rect(46+(i*49)%130,86+i*6,7+(i%5)*5,2,'#b3e3da',1)):shape('M0 91Q45 57 116 93T204 78V136H0Z',e))+
 [24,42,58,187,203].map((x,i)=>tree(x,92+[0,8,-2,10,5][i],[1.7,.8,.65,1.1,1.7][i],d)).join('')+
 shape('M0 101Q35 87 85 115T204 107V136H0Z',f)+tree(22,137,1.4,f)+tree(199,131,1.5,f)+
 series(10,i=>dot(36+i*17,122+i%3*5,1.5,sun));
}
const eye=(x,y)=>dot(x,y,2.15,ink)+dot(x-.5,y-.8,.65,white);
function mammal(kind,x,y,k,flip=false){
 const c=({fox:'#f78037',tiger:'#fda32f',wolf:'#8b92a9',bear:'#be7245',squirrel:'#ca6739',rabbit:'#fdf2d8',monkey:'#99512e',goat:'#ffefd4',deer:'#d38446',sheep:'#f2eade',hedgehog:'#a05234',pony:'#cb7b47'})[kind];
 const rabbit=kind==='rabbit',wool=kind==='sheep',prongs=kind==='goat'||kind==='deer',horse=kind==='pony';
 let s=oval(0,23,22,4,'#16202a55');
 if(kind==='squirrel')s+=pen('M-7 12Q-28 17-28-7Q-29-24-18-17',c,15)+pen('M-30-14Q-39 14-13 18',sun,3);
 if(kind==='fox')s+=shape('M-8 22Q-42 26-38-16Q-15-8-8 22Z',c)+shape('M-38-16L-23-8-37 0Z',cream);
 if(kind==='monkey')s+=pen('M-8 17Q-30 20-30 2Q-30-12-22-9T-22 0',c,5);
 if(kind==='hedgehog')s+=shape('M15 0L17 24H-25L-38 11-31 6-37-4-27-5-32-14-19-13-20-26-10-19-6-29 1-20 12-24Z','#61352c');
 if(prongs)s+=pair(i=>g(0,0,1,pen('M9-20L15-34M14-29L20-31','#7d4827',4),i===-1));
 s+=pair(i=>g(0,0,1,rabbit?oval(10,-26,6,16,c)+oval(10,-26,2,11,'#fea9a4'):
 ['fox','wolf','pony'].includes(kind)?shape('M3-17L19-30 18-6Z',c)+shape('M9-17L16-24 15-12Z','#f3ac7f'):
 dot(15,-16,8,c)+dot(15,-16,4,'#df8d6a'),i===-1));
 s+=oval(0,9,15,16,c)+oval(0,13,9,11,cream)+pair(i=>oval(i*11,21,6,4,c));
 if(wool)s+=series(10,i=>dot(18*Math.cos(.628*i),-7+16*Math.sin(.628*i),8,white));
 s+=oval(0,-7,20,17,wool?'#dcac83':c);
 if(kind==='tiger')s+=shape('M-8-23L-6-16-3-24 0-14 3-24 6-16 9-23M-20-7L-11-4-18-2M20-7L11-4 18-2',ink);
 if(kind==='monkey')s+=pair(i=>dot(i*6,-7,9,'#ffcc8f'));
 if(horse)s+=shape('M-15-16Q-6-33 10-19L2-19 6-16Q-1-11-12-8L-7-15Z','#733832');
 s+=oval(0,0,horse?15:11,horse?9:7,cream)+pair(i=>eye(i*8,-8))+(horse?pair(i=>dot(i*6,0,1.6,ink)):oval(0,-3,3.8,2.5,ink)+pen('M-4 1Q0 6 4 1',ink,1.35));
 if(['bear','pony','rabbit','monkey'].includes(kind))s+=shape('M-15 5Q0 10 15 5V11L8 12 13 22H6L2 13Q-7 14-15 10Z',red);
 return g(x,y,k,s,flip)
}
function bird(kind,x,y,k,flip=false){
 const c=({duck:sun,chick:'#ffad40',crow:'#283043',magpie:'#294e67',swallow:'#203447',blue:'#5bb7e3'})[kind];
 let s=shape('M-8 14L-32 0-24 19Z',c)+oval(-4,12,22,14,c)+oval(2,17,14,8,kind==='crow'?'#48536a':cream)+oval(-12,10,12,7,kind==='duck'||kind==='chick'?'#ff8b38':'#4a90b2');
 if(kind==='chick')s+=dot(1,-19,6,red)+dot(9,-20,7,red);
 return g(x,y,k,s+dot(6,-6,16,c)+dot(11,-9,4,white)+eye(12,-9)+shape('M20-8L34-3 20 1Z','#ff9d39'),flip)
}
const frog=(x,y,k)=>g(x,y,k,pair(i=>dot(12*i,9,8,'#75b84a')+dot(10*i,-9,8,'#90cb5a'))+oval(0,3,19,14,'#90cb5a')+pair(i=>dot(i*10,-10,5,white)+eye(i*10,-10))+pen('M-7 4Q0 11 7 4',ink,2));
const veg=(x,y,k)=>g(x,y,k,shape('M0 0L-8-28 0-24 8-29Z',leaf)+dot(0,1,11,red));
const flower=(x,y,k,c)=>g(x,y,k,pen('M0 0V24M0 19L-8 13M0 14L8 9',leaf)+series(5,i=>dot(Math.cos(i*1.257)*8,Math.sin(i*1.257)*8,7,c))+dot(0,0,6,sun));
const cake=rect(113,81,51,28,'#f48974',5)+rect(113,80,51,10,cream,4)+rect(136,66,5,15,sky)+oval(138,60,4,6,sun)+series(5,i=>dot(119+i*10,98,2,cream));
const grapes=(x,y,k)=>g(x,y,k,pen('M0 0Q7-20 22-12',leaf,5)+oval(-8,-8,12,5,leaf)+series(6,i=>dot([-11,0,11,-6,6,0][i],[0,0,0,10,10,20][i],7,['#aa71e2','#8560cb','#c599ff'][i%3])));
const pond=oval(122,110,48,7,'#66b87c');
const bush=(x,y,k,c=leaf)=>g(x,y,k,rect(-4,0,8,50,'#7c4836')+dot(-11,-1,18,c)+dot(10,-2,19,c)+dot(0,-16,19,c));
const rain=series(13,i=>pen('M'+(45+(i*43)%138)+' '+(10+i*17%56)+'l-5 12',sky,2));
const cloud=(x,y,k)=>g(x,y,k,dot(0,-7,13,white)+dot(-13,0,10,white)+dot(13,0,10,white)+rect(-15,0,30,10,white));
const book=g(121,85,1.45,shape('M-34-18Q-14-22 0-12Q14-22 34-18V19Q17 16 0 26Q-17 16-34 19Z',sun)+shape('M-30-22Q-16-22 0-15Q16-22 30-22V14Q13 13 0 21Q-13 13-30 14Z',cream)+pen('M0-14V20','#c98946',2)+star(0,-34,1.5));
const covers={
 '咕咚':[1,true,mammal('rabbit',78,89,.94)+oval(149,85,14,9,'#ed8037')+pen('M125 97Q117 87 114 90M135 105Q151 111 164 105M165 94Q174 84 179 87',white,3)+dot(173,77,3,sky)],
 '小蝌蚪找妈妈':[1,true,pond+frog(133,86,1.25)+series(3,i=>g(70+i*16,94+(i%2)*12,1,pen('M0 0Q-6 7-14 1',ink,2)+dot(0,0,4,ink)))],
 '乌鸦喝水':[0,false,shape('M126 65H148V75Q176 112 145 116H128Q103 107 126 75Z','#9edfdc')+oval(137,65,11,4,'#315877')+series(5,i=>dot(122+i*7,104-i%2*4,5,'#698690'))+bird('crow',96,60,1.04)+dot(132,58,4,'#676070')],
 '小猴子下山':[1,false,mammal('monkey',106,79,1.34)+oval(156,99,22,16,'#79bb50')+pen('M140 91Q151 101 142 110M154 85Q166 100 155 114M166 90Q176 100 166 109','#406439',3)],
 '狐假虎威':[3,false,mammal('tiger',143,75,1.47)+mammal('fox',84,92,.98)],
 '坐井观天':[0,false,rect(74,85,85,37,'#997367',8)+oval(116,84,47,14,'#dfaf85')+oval(116,84,36,9,ink)+frog(110,75,1)+bird('blue',155,37,.62,true)],
 '小马过河':[1,true,pen('M61 94Q111 79 174 95','#d9a361',9)+mammal('pony',111,61,1.13)+pen('M105 105h31M137 98h20',white,2)],
 '雪孩子':[4,false,dot(134,93,26,white)+dot(134,57,20,white)+eye(127,56)+eye(141,56)+shape('M134 60L151 65 134 66Z','#ff873f')+rect(115,72,37,7,red,3)+rect(119,28,30,13,'#3885ae',5)+mammal('rabbit',78,95,.69)+series(15,i=>dot(22+i*12,i*31%97,2,white))],
 '亡羊补牢':[0,false,mammal('sheep',133,71,1.2)+series(6,i=>rect(61+20*i,85+i%2*4,12,36,'#e1a065',4))+rect(55,98,126,8,'#a85c37')],
 '小公鸡和小鸭子':[1,true,bird('chick',85,72,.99)+bird('duck',148,88,.93,true)],
 '树和喜鹊':[1,false,bush(108,58,1.3)+pen('M103 90L142 69','#895039',5)+bird('magpie',138,53,.81,true)],
 '要下雨了':[2,true,rain+cloud(136,34,1.5)+mammal('rabbit',90,91,.87)+bird('swallow',151,80,.72,true)],
 '棉花姑娘':[1,false,pen('M100 67V112M100 98L80 85M100 98L119 85',leaf,7)+cloud(99,66,1.45)+eye(90,63)+eye(107,63)+dot(142,73,14,red)+dot(152,64,7,ink)+dot(141,67,3,ink)+dot(135,76,3,ink)+dot(146,78,3,ink)],
 '小壁虎借尾巴':[1,false,pen('M50 106Q112 116 170 77','#bc8152',12)+g(123,79,1,pen('M-50 24Q-24 8-9 4M-20 8l-10-14M-12 8l5 14M0 0l-3-15M2 0l14 7','#a1d453',6)+oval(-10,6,23,10,leaf)+oval(10,-7,19,12,'#abe162')+dot(16,-12,6,white)+eye(17,-12))],
 '动物王国开大会':[0,false,mammal('tiger',116,57,1.1)+mammal('bear',77,89,.9)+mammal('rabbit',150,91,.76)+shape('M104 84L135 75V103L104 94Z',sun)],
 '一分钟':[3,false,g(121,77,1.14,pair(i=>dot(i*24,-26,11,red)+pen('M'+i*17+' 26l'+i*6+' 7',sun,5))+dot(0,0,33,red)+dot(0,0,27,cream)+series(12,i=>dot(22*Math.cos(i*.524),22*Math.sin(i*.524),1.6,ink))+pen('M0-17V0L13 5',ink,4)+dot(0,0,3,red))],
 '文具的家':[0,false,series(4,i=>rect(92+15*i,33+i%3*9,11,64,[red,sun,sky,leaf][i],3)+shape('M'+(92+15*i)+' '+(33+i%3*9)+'l5-12 6 12Z',cream))+rect(77,70,88,45,'#f48b52',11)+rect(83,80,76,4,cream,2)+star(121,98,.85)],
 '小松鼠找花生果':[0,false,mammal('squirrel',103,81,1.15)+oval(148,99,12,10,'#edb75c')+oval(161,96,10,9,'#f4c778')+pen('M146 91l4 14M157 90l3 13','#c28245',2)],
 '小山羊和小灰兔':[1,false,mammal('goat',90,80,1.22)+mammal('rabbit',145,90,.93)],
 '狐狸和乌鸦':[3,false,mammal('fox',101,88,1.07)+pen('M124 66L189 56','#9b6447',7)+bird('crow',149,39,.89,true)+shape('M108 43l18 6-5 10Z',sun)],
 '自己去吧':[1,true,bird('duck',90,76,1.24)+bird('duck',149,97,.61,true)+bird('blue',156,29,.54)],
 '一次比一次有进步':[0,false,bird('swallow',104,58,1.04)+veg(144,100,1.16)+oval(93,104,23,7,leaf)],
 '借生日':[2,false,cake+star(123,41,.75)+star(158,55,.6)+mammal('rabbit',81,85,.93)],
 '小熊住山洞':[0,true,shape('M45 120Q55 31 94 45Q137 30 157 119Z','#6a5b56')+shape('M70 116Q74 55 108 65Q130 63 139 116Z','#392f37')+mammal('bear',121,87,1.22)],
 '小柳树和小枣树':[1,false,bush(84,56,1.18)+series(6,i=>pen('M'+(55+i*12)+' 53q-6 19-4 34','#8ed367',4))+bush(150,65,.93,'#92ba49')+series(7,i=>dot(132+i*6,50+(i*13)%26,4,red))],
 '酸的和甜的':[3,false,mammal('fox',92,89,1.13)+grapes(146,57,1.43)],
 '称赞':[1,false,mammal('hedgehog',95,86,1.1)+mammal('bear',148,78,1.05)+star(117,41,1.1)],
 '纸船和风筝':[0,true,pen('M145 43Q128 72 106 86',white,1.6)+shape('M119 35L143 17 166 36 144 56Z',red)+shape('M119 35L143 17 144 56Z',sun)+shape('M63 87L126 89 109 105H80Z',cream)+shape('M76 88L94 69 114 89Z',white)+shape('M94 69V88L113 89Z','#f7a464')],
 '小鹿的玫瑰花':[1,false,mammal('deer',103,76,1.16)+flower(147,82,1.09,red)+flower(68,93,.83,'#ff99ae')],
 '小蜗牛':[1,false,pen('M69 104H154Q162 99 155 80','#f3c469',14)+pen('M154 83L146 64M157 80L166 65','#f3c469',4)+eye(146,63)+eye(166,64)+dot(109,79,27,'#ed774d')+pen('M128 92Q140 67 114 61T95 87Q108 99 116 85T107 76',cream,5)],
 '小马和月亮灯':[2,false,mammal('pony',94,82,1.2)+rect(142,68,22,27,sun,8)+rect(140,67,26,5,red,3)+pen('M147 67Q152 47 159 67',cream,2)],
 'book':[0,false,book],
 'nursery':[1,false,bird('blue',102,79,1.28)+pen('M142 62V36L165 29V55',cream,5)+oval(136,63,8,6,sun)+oval(159,55,8,6,sun)],
 'lullaby':[2,false,cloud(95,86,1.7)+star(82,51,1.12)+pen('M137 97V74L159 69V91',sun,4)+oval(131,97,8,5,sun)+oval(153,91,8,5,sun)],
 'radio':[2,false,series(4,i=>pen('M'+(103-i*8)+' '+(37-i*5)+'q'+(-8-i*4)+' 12 1 '+(22+i*5),sky,2))+pen('M100 68L145 29',cream,4)+rect(78,56,94,58,'#eb935c',11)+rect(83,61,84,47,cream,7)+dot(108,84,19,ink)+dot(108,84,10,sky)+rect(133,69,26,6,ink,2)+dot(146,92,10,'#43768c')+pen('M146 92l4-6',cream,2)]
};
async function build(){
 const map={};
 for(const [i,[name,[n,water,scene]]] of Object.entries(covers).entries()){
  const dir=['nursery','lullaby'].includes(name)?'nursery-songs':name==='radio'?'radio':'audiobook';
  const id=Object.hasOwn({book:1,nursery:1,lullaby:1,radio:1},name)?'cover_'+name:'story_'+String(i+1).padStart(2,'0');
  if(id.startsWith('story_'))map[name]=id;
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="204" height="136"><defs><linearGradient id="fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".31" stop-color="white"/></linearGradient><mask id="trim"><rect width="204" height="136" rx="18" fill="url(#fade)"/></mask></defs><g mask="url(#trim)">'+landscape(n,water)+scene+'</g></svg>';
  await sharp(Buffer.from(svg)).png({palette:true,colours:128,dither:0}).toFile(path.join(root,dir,'src/res/images',id+'.png'));
 }
 const transport={
  previous:pen('M7 6V30',white,4)+shape('M29 5L10 18 29 31Z',white),
  next:pen('M29 6V30',white,4)+shape('M7 5L26 18 7 31Z',white),
  play:shape('M7 5Q7 1 11 4L32 16Q35 18 32 20L11 32Q7 35 7 31Z','#0a1a21'),
  pause:rect(6,4,9,28,'#0a1a21',3)+rect(21,4,9,28,'#0a1a21',3),
  stop:rect(4,4,28,28,'#0a1a21',5),
  retry:pen('M31 16A13 13 0 1 0 30 25M31 5V16H21','#0a1a21',4)
 };
 for(const [id,drawing] of Object.entries(transport)){
  const png=await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36">'+drawing+'</svg>')).ensureAlpha().png().toBuffer();
  for(const name of ['audiobook','radio','nursery-songs']){
   if(name!=='radio'&&['stop','retry'].includes(id))continue;
   fs.writeFileSync(path.join(root,name,'src/res/images','player_'+id+'.png'),png);
  }
 }
 const file=path.join(root,'audiobook/src/app/main.js');
 const data=fs.readFileSync(file,'utf8');
 if(!/^const storyCovers=/m.test(data))throw Error('Missing storyCovers binding');
 fs.writeFileSync(file,data.replace(/^const storyCovers=.*$/m,'const storyCovers='+JSON.stringify(map)+';'));
}
build().catch(e=>{console.error(e);process.exitCode=1});
