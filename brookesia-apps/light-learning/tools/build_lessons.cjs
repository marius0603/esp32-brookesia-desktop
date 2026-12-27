// Author the 480px screen separately from the gesture and audio state machine.
const fs=require('node:fs'),path=require('node:path');
const place=(x,y,width,height)=>({mode:'absolute',x,y,width,height});
const pos={'placement.x':'x','placement.y':'y'},rect={...pos,'placement.width':'w','placement.height':'h'};
const ink='#163949',mint='#d8f4ec',hidden={'commonProps.hidden':'hidden'},fill={'style.bgColor':'fill'};
const font='${font.learning}';
function panel(id,x,y,w,h,children=[],color=null,radius=0){
 return {type:'container',id,placement:place(x,y,w,h),commonProps:{scrollable:false,clickable:false},
  style:{padding:0,borderWidth:0,bgOpacity:color?255:0,radius,bgColor:color||'#fff9e9'},children};
}
function bind(v,keys){v.bindings={...v.bindings,...keys};return v;}
function off(v){v.commonProps.hidden=true;return bind(v,hidden);}
function label(id,x,y,w,h,size,text='',align='center',color=ink){
 return {type:'label',id,placement:place(x,y,w,h),commonProps:{clickable:false},
  style:{font,fontSize:size,textColor:color,textAlign:align},labelProps:{text},bindings:{'style.textColor':'ink','style.fontSize':'size'}};
}
function picture(id,x,y,w,h,src){
 return {type:'image',id,placement:place(x,y,w,h),commonProps:{clickable:false},imageProps:{innerAlign:'contain',...(src?{src:'${image.'+src+'}'}:{})}};
}
function button(v,action){
 v.type='button';v.commonProps.clickable=true;v.events=[{type:'clicked',action}];return v;
}
function arrow(id,act,x,y,symbol){
 return bind(button(panel(id,x,y,60,60,[picture('icon',13,13,34,34,'symbol_'+symbol)],mint,30),act),{...pos,...hidden,...fill});
}
const picker=off({type:'dropdown',id:'pack',placement:place(255,17,200,58),commonProps:{},
 style:{font,fontSize:21,bgColor:mint,textColor:ink,radius:20,padding:6,borderWidth:0},
 dropdownProps:{options:['启蒙包'],selectedIndex:0},bindings:{'dropdownProps.options':'options','dropdownProps.selectedIndex':'selected'},
 events:[{type:'valueChanged',action:'pack'}]});
function tile(id,x,y,w,h){
 return bind(button(panel(id,x,y,w,h,[
  bind(picture('art',0,0,w,h),rect),
  bind(label('count',33,93,88,36,21,'','left'),{...pos,...hidden})
 ]),id),rect);
}
const home=off(panel('home',0,0,480,480,[
 picture('book',24,17,56,56,'book'),label('title',90,21,153,52,34,'轻学习','left'),
 bind(label('status',230,30,225,38,21,'启蒙包','right'),hidden),picker,
 tile('cards',22,90,436,172),tile('arithmetic',22,274,210,180),tile('english',248,274,210,180)
]));
const header=panel('header',0,0,480,84,[
 arrow('back','back',22,14,'back'),
 button(panel('center',177,14,126,60,[label('title',0,10,126,46,28,'动物卡片')]),'center'),
 label('count',375,30,87,36,21,'1 / 15')
]);
const animal=off(panel('animalCard',24,84,432,376,[
 picture('picture',0,0,432,292),
 bind(panel('voice',366,226,52,52,[picture('icon',9,9,34,34,'symbol_speaker')],mint,26),fill),
 label('name',61,309,142,66,39,'猫','right'),label('caption',222,295,150,46,30,'Cat','left'),
 label('pinyin',222,337,156,38,21,'māo','left')
]));
animal.commonProps.clickable=true;animal.commonProps.pressLock=true;
animal.events=['pressed','released','pressLost','clicked'].map((type,i)=>({type,action:['cardPress','cardRelease','cardCancel','cardTap'][i]}));
const math=off(bind(panel('math',24,84,432,238,[
 picture('garden',0,160,78,78,'garden'),picture('rabbit',354,160,78,78,'peek'),
 label('formula',6,11,420,82,57,'1 + 2 = ?'),
 ...Array.from({length:10},(_,i)=>off(bind(picture('fruit'+i,0,102,46,46),rect))),
 off(bind(label('plus',193,104,46,64,43,'+'),pos))
],'#e0f6f3',30),fill));
const english=off(bind(panel('english',24,84,432,210,[
 bind(panel('sky',0,0,170,210,[picture('bird',3,20,164,174)],mint,29),fill),
 label('prompt',174,37,248,112,49,'Hello'),
 label('meaning',174,124,248,49,26,'你好'),
 off(panel('bars',186,151,226,52,Array.from({length:13},(_,i)=>bind(panel('b'+i,10+i*16,15,8,22,[],mint,4),
 {'placement.y':'y','placement.height':'h',...fill}))))
],'#ffffff',30),fill));
const answers=off(panel('answers',24,345,432,108,[0,1,2].map((i)=>{
 const x=149*i;
 return bind(button(panel('a'+i,x,0,134,102,[label('label',1,12,132,78,48,'3')],mint,25),'a'+i),fill);
})));
const englishKeys=off(panel('actions',18,309,444,148,['speaker','mic','replay'].map((key,i)=>{
 const n=i===1?96:76;
 return button(panel('e'+i,i*148,0,148,148,[
  bind(panel('disk',(148-n)/2,101-n,n,n,[picture('icon',(n-42)/2,(n-42)/2,42,42,'symbol_'+key)],i===1?'#ff845d':mint,n/2),fill),
  label('label',0,109,148,38,22,['听示范','录音','回放'][i])
 ]),'e'+i);
})));
const lesson=off(panel('lesson',0,0,480,480,[header,animal,math,english,answers,englishKeys,
 arrow('previous','previous',22,392,'back'),arrow('next','next',398,392,'forward'),
 off(bind(label('feedback',90,267,300,42,24),{...hidden,...rect}))
]));
const screen={type:'viewScreen',id:'main',commonProps:{scrollable:false},style:{bgColor:'#fff9e9',padding:0},bindings:fill,
 children:[home,lesson,bind(panel('handle',194,464,92,5,[],'#b3c0ba',3),fill)]};
fs.writeFileSync(path.join(__dirname,'../src/res/screens/main.json'),JSON.stringify(screen,null,2)+'\n');
