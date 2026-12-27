const fs=require('node:fs'),path=require('node:path')
const file=path.join(__dirname,'../src/res/screens/main.json')
const screen=JSON.parse(fs.readFileSync(file,'utf8'))
const role=name=>'${color.'+name+'}'
const bg=role('bg.base'),card=role('surface.base'),raised=role('surface.raised'),edge=role('border.default')
const ink=role('text.default'),muted=role('text.muted'),accent=role('primary.fill')
const hidden={'commonProps.hidden':'hidden'},fill={'style.bgColor':'fill'}
const passive={scrollable:false,clickable:false}
const place=(x,y,width,height)=>({mode:'absolute',x,y,width,height})
function panel(id,x,y,w,h,children,style={},hide=false){
 return {type:'container',id,placement:place(x,y,w,h),commonProps:{...passive,hidden:hide},
  bindings:hidden,style:{padding:0,...style},children}
}
function label(id,x,y,w,h,text,size,color=ink,align='center',extra={}){
 return {type:'label',id,placement:place(x,y,w,h),commonProps:passive,labelProps:{text},
  bindings:{'labelProps.text':'text',...extra},style:{textColor:color,fontSize:size,textAlign:align}}
}
function image(id,x,y,w,h,bindings={}){
 return {type:'image',id,placement:place(x,y,w,h),commonProps:passive,
  imageProps:{innerAlign:'contain'},bindings:{...hidden,...bindings}}
}
function button(id,x,y,w,h,text,action=id,color=raised,size=21){
 return {type:'button',id,placement:place(x,y,w,h),commonProps:{...passive,clickable:true},
  events:[{type:'clicked',action:'compact.'+action}],bindings:{...hidden,...fill},
  style:{padding:0,bgColor:color,borderWidth:0,radius:19},
  children:[label('text',2,Math.floor((h-size*1.38)/2),w-4,Math.ceil(size*1.38),text,size,ink,'center',{'style.textColor':'ink'})]}
}
const cardStyle={bgColor:card,borderColor:edge,borderWidth:1,radius:24}
const trace={type:'line',id:'trace',placement:place(0,0,424,150),commonProps:passive,
 lineProps:{points:[]},bindings:{'lineProps.points':'points'},style:{lineColor:accent,lineWidth:3}}
const hourly=[trace],daily=[]
for(let j=0;j<6;j++){
 const x=45+j*67
 hourly.push(label('temp'+j,x-31,13,62,29,'',21,ink,'center',{'placement.y':'point_y'}),
  image('icon'+j,x-16,86,32,32),label('hour'+j,x-32,123,64,28,'',18,muted))
}
for(let j=0;j<3;j++){
 const y=10+j*49
 daily.push(label('date'+j,16,y+2,71,34,'',22),image('icon'+j,95,y+2,32,32),
  label('sky'+j,142,y+4,136,32,'',19,muted,'left'),label('range'+j,273,y+2,143,36,'',22,accent))
}
const hero=panel('hero',0,0,480,240,[
 image('sky',0,0,480,240),image('landmark',288,77,184,156),
 ...Array.from({length:6},(_,i)=>image('motion'+i,222+i*35,78,52,26,
  {'placement.x':'x','placement.y':'y','style.opacity':'opacity'})),
 label('temperature',30,64,232,112,'--°',86,'#fff9e8','left'),
 label('condition',34,170,250,35,'',23,'#ffffff','left'),
 label('range',34,207,249,30,'',19,'#ffecbf','left')
])
const data=panel('data',0,0,480,470,[hero,
 panel('forecast',26,297,428,163,hourly,cardStyle),
 panel('daily',26,297,428,163,daily,cardStyle,true),
 panel('empty',26,297,428,163,[label('status',10,62,408,40,'正在更新',23,muted)],cardStyle,true)
])
const nav=[button('back',24,13,84,56,'返回','back',card,19),
 button('city',119,13,194,56,'上海  >','pick',card,23),button('refresh',324,13,132,56,'刷新','refresh',card,18),
 button('hours',26,236,133,56,'逐小时'),button('days',170,236,133,56,'三天预报'),
 button('detail',314,236,140,56,'24 小时','details',role('surface.muted'))]
const picker=panel('picker',0,0,480,480,[
 button('cancel',24,14,92,56,'返回'),label('title',125,24,235,42,'选择地区',26),
 panel('regions',0,80,480,380,[
  ...Array.from({length:12},(_,i)=>button('r'+i,24+147*(i%3),6+77*Math.floor(i/3),138,67,'','r'+i,card,22)),
  button('prev',24,320,135,56,'上一页'),label('page',165,332,150,38,'',22,muted),
  button('next',321,320,135,56,'下一页')
 ]),
 panel('cities',0,80,480,380,Array.from({length:3},(_,i)=>
  button('c'+i,44,24+103*i,392,86,'','c'+i,card,26)),{},true)
],{bgColor:bg},true)
const compact=panel('compact',0,0,480,480,[panel('home',0,0,480,480,[data,...nav]),picker],{bgColor:bg})
screen.children[screen.children.findIndex(c=>c.id==='compact')]=compact
fs.writeFileSync(file,JSON.stringify(screen,null,2)+'\n')
