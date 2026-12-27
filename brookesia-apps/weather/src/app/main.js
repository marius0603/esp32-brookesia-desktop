(function () {
'use strict';
// Device-side Wi-Fi -> verified HTTPS -> GUI. No computer weather bridge.
// Generated from tools/cities.json by tools/build_cities.cjs.
const PLACES = [
  ["北京","beijing","北京",39.9042,116.4074,"天坛祈年殿"],
  ["天津","tianjin","天津",39.0842,117.201,"天津之眼"],
  ["河北","tangshan","唐山",39.6305,118.1804,"开滦矿井井架"],
  ["河北","shijiazhuang","石家庄",38.0428,114.5149,"石家庄电视塔"],
  ["山西","taiyuan","太原",37.8706,112.5489,"永祚寺双塔"],
  ["山西","lvliang","吕梁",37.5193,111.1449,"碛口古镇黑龙庙"],
  ["内蒙古","ordos","鄂尔多斯",39.6086,109.7813,"成吉思汗陵"],
  ["内蒙古","baotou","包头",40.6574,109.8403,"草原风电场"],
  ["辽宁","dalian","大连",38.914,121.6147,"星海湾大桥"],
  ["辽宁","shenyang","沈阳",41.8057,123.4315,"沈阳故宫大政殿"],
  ["吉林","changchun","长春",43.8171,125.3235,"净月潭碧松净月塔"],
  ["吉林","jilin","吉林",43.8378,126.5497,"松花江雾凇"],
  ["黑龙江","harbin","哈尔滨",45.8038,126.535,"圣索菲亚教堂"],
  ["黑龙江","daqing","大庆",46.5907,125.1038,"油田抽油机"],
  ["上海","shanghai","上海",31.2304,121.4737,"东方明珠"],
  ["江苏","suzhou","苏州",31.2989,120.5853,"东方之门"],
  ["江苏","nanjing","南京",32.0603,118.7969,"紫峰大厦"],
  ["浙江","hangzhou","杭州",30.2741,120.1551,"雷峰塔与三潭印月"],
  ["浙江","ningbo","宁波",29.8683,121.544,"三江口灵桥"],
  ["安徽","hefei","合肥",31.8206,117.2272,"天鹅湖安徽广电中心"],
  ["安徽","wuhu","芜湖",31.3525,118.4331,"芜湖长江大桥"],
  ["福建","fuzhou","福州",26.0745,119.2965,"于山白塔"],
  ["福建","quanzhou","泉州",24.8741,118.6759,"开元寺东西塔"],
  ["江西","nanchang","南昌",28.682,115.8579,"滕王阁"],
  ["江西","ganzhou","赣州",25.8311,114.935,"郁孤台"],
  ["山东","qingdao","青岛",36.0671,120.3826,"五月的风"],
  ["山东","jinan","济南",36.6512,117.1201,"泉城广场泉标"],
  ["河南","zhengzhou","郑州",34.7466,113.6254,"千玺广场"],
  ["河南","luoyang","洛阳",34.6197,112.454,"应天门"],
  ["湖北","wuhan","武汉",30.5928,114.3055,"黄鹤楼"],
  ["湖北","yichang","宜昌",30.6919,111.2865,"三峡大坝"],
  ["湖南","changsha","长沙",28.2282,112.9388,"贺龙体育中心摩天轮"],
  ["湖南","yueyang","岳阳",29.3571,113.1289,"岳阳楼"],
  ["广东","shenzhen","深圳",22.5431,114.0579,"平安金融中心"],
  ["广东","guangzhou","广州",23.1291,113.2644,"广州塔"],
  ["广西","nanning","南宁",22.817,108.3669,"南宁大桥"],
  ["广西","liuzhou","柳州",24.3264,109.4286,"蟠龙山双塔"],
  ["海南","haikou","海口",20.044,110.1999,"世纪大桥"],
  ["海南","sanya","三亚",18.2528,109.5119,"凤凰岛"],
  ["重庆","chongqing","重庆",29.563,106.5516,"来福士朝天扬帆"],
  ["四川","chengdu","成都",30.5728,104.0668,"天府熊猫塔"],
  ["四川","mianyang","绵阳",31.4675,104.6796,"越王楼"],
  ["贵州","guiyang","贵阳",26.647,106.6302,"甲秀楼与浮玉桥"],
  ["贵州","zunyi","遵义",27.7257,106.9272,"遵义会议会址"],
  ["云南","kunming","昆明",25.0389,102.7183,"金马碧鸡坊"],
  ["云南","qujing","曲靖",25.49,103.7963,"九龙瀑布群"],
  ["西藏","lhasa","拉萨",29.652,91.1721,"布达拉宫"],
  ["西藏","shigatse","日喀则",29.2675,88.8814,"扎什伦布寺"],
  ["陕西","xian","西安",34.3416,108.9398,"大雁塔"],
  ["陕西","yulin","榆林",38.2852,109.7346,"镇北台"],
  ["甘肃","lanzhou","兰州",36.0611,103.8343,"中山桥"],
  ["甘肃","qingyang","庆阳",35.7091,107.6436,"董志塬窑洞"],
  ["甘肃","dunhuang","敦煌",40.1421,94.6619,"鸣沙山月牙泉"],
  ["青海","xining","西宁",36.6171,101.7782,"塔尔寺八宝如意塔"],
  ["青海","haidong","海东",36.4821,102.4017,"瞿昙寺"],
  ["宁夏","yinchuan","银川",38.4872,106.2309,"西夏陵"],
  ["宁夏","wuzhong","吴忠",37.9975,106.1984,"黄河楼"],
  ["新疆","urumqi","乌鲁木齐",43.8256,87.6168,"国际大巴扎观光塔"],
  ["新疆","karamay","克拉玛依",45.5799,84.8892,"大油泡"],
  ["香港","hongkong","香港",22.3193,114.1694,"中银大厦"],
  ["澳门","macao","澳门",22.1987,113.5439,"大三巴牌坊"],
  ["台湾","taipei","台北",25.033,121.5654,"台北101"],
  ["台湾","newtaipei","新北",25.012,121.4657,"淡水情人桥"]
];
const CITIES=Object.create(null), REGIONS=[];
for(const [region,id,city,latitude,longitude,landmark] of PLACES){
  if(REGIONS.indexOf(region)<0)REGIONS.push(region);
  CITIES[id]={region,city,latitude,longitude,landmark,origin:'手动选择'};
}
const CACHE = '/littlefs/weather-cache.json', SETTINGS = '/littlefs/weather-settings.json';
const STATE = '/littlefs/weather-state.json', REFRESH_MS = 10*60*1000, STALE_MS = 30*60*1000;
const RETRY_DELAYS = [10000,30000];
// Asset generator reads this JSON-compatible object to render matching RGB565 tiles.
const SKY_PALETTES = {
  "idle":["#081421","#142b43"], "clear_day":["#70b8ec","#d1ebfa"], "clear_night":["#080e24","#122b43"],
  "cloudy_day":["#91afc6","#d7e3eb"], "cloudy_night":["#122030","#060e1c"],
  "rain_day":["#749bb5","#b7ccd9"], "rain_night":["#101f34","#050c18"],
  "storm_day":["#8199ad","#b0c3d2"], "storm_night":["#10182a","#050a13"],
  "snow_day":["#a5cbe7","#e3f1fa"], "snow_night":["#162d44","#081629"],
  "fog_day":["#a5b9c5","#d8e3e8"], "fog_night":["#202e3b","#0d1723"]
};
let gui, storage, http, wifi, timer, modes, core;
let hasCompact = false, compact = false;
let compactKey = '';
let screenAsleep=false, fxProbe=null, themedBackground=false;
let mode = 'shanghai', location = CITIES.shanghai, data = null, receivedAt = 0;
let connected = false, paused = false, pending = null, nextFetch = 0, failures = 0;
let lastRequest = 0, error = '', status = '未联网', rendered = {};
let fxDay=1, fxSky=null;
let fxScene='', fxTimer=0, tickTimer=0, fxLastTick=0, fxElapsed=0, fxInterval=250, fxFrames=0, fxError='', fxValues={};

const desktopColors = {
  background: '${color.bg.base}', sky: '${color.bg.overlay}', card: '${color.surface.base}', raised: '${color.surface.raised}',
  edge: '${color.border.default}', mutedEdge: '${color.border.muted}',
  text: '${color.text.default}', muted: '${color.text.muted}', accent: '${color.primary.fill}'
};

function call(handle, name, args) {
  const result = JSON.parse(brookesia.call_function(handle, name, JSON.stringify(args || {})));
  if (!result.success) throw new Error(result.error || name);
  return result.data;
}
function read(path) { try { return JSON.parse(call(storage,'FSReadText',{Path:path})); } catch (_) { return null; } }
function write(path, value) { try { call(storage,'FSWriteText',{Path:path,Data:JSON.stringify(value)}); } catch (_) {} }
function text(id, value) {
  value = String(value);
  if (paused || rendered[id] === value) return;
  call(gui,'SetText',{Path:'/main/content/'+id,Text:value}); rendered[id] = value;
}
function num(value, digits) {
  return typeof value === 'number' && Number.isFinite(value) ? value.toFixed(digits || 0) : '--';
}
function condition(code, day) {
  const names = {0:day===0?'晴夜':'晴',1:'晴间多云',2:'多云',3:'阴',45:'雾',48:'雾凇',
    51:'小毛毛雨',53:'毛毛雨',55:'强毛毛雨',56:'冻毛毛雨',57:'强冻毛毛雨',61:'小雨',63:'中雨',65:'大雨',
    66:'冻雨',67:'强冻雨',71:'小雪',73:'中雪',75:'大雪',77:'米雪',80:'小阵雨',81:'阵雨',82:'强阵雨',
    85:'小阵雪',86:'强阵雪',95:'雷雨',96:'雷雨伴冰雹',97:'强雷雨',99:'强雷雨伴冰雹'};
  return names[code] || '天气未知';
}
function forecastUrl(place) {
  return 'https://api.open-meteo.com/v1/forecast?latitude='+place.latitude+'&longitude='+place.longitude+
    '&current=temperature_2m,relative_humidity_2m,is_day,weather_code,apparent_temperature'+
    '&hourly=temperature_2m,weather_code,is_day&daily=sunrise,sunset,daylight_duration,temperature_2m_max,temperature_2m_min,weather_code&forecast_days=3&forecast_hours=25&timezone=auto';
}
// API ISO times use the returned fixed city offset, never the device TZ.
function cityTime(value) {
  const offset=value.utc_offset_seconds,now=Date.now();
  if(Number.isFinite(offset) && Math.abs(offset)<=86400 && now>=1704067200000)
    return new Date(now+offset*1000).toISOString().slice(0,19);
  return value.current.time;
}
function daylightAt(value,localTime,fallback) {
  const daily=value.daily;
  if(daily && Array.isArray(daily.time)){
    const i=daily.time.indexOf(localTime.slice(0,10));
    if(i>=0){
      const rise=daily.sunrise && daily.sunrise[i],set=daily.sunset && daily.sunset[i];
      const valid=t=>typeof t==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?$/.test(t) && t.slice(0,10)===localTime.slice(0,10);
      if(valid(rise)&&valid(set)&&rise<set){
        const seconds=t=>t.length===16?t+':00':t;
        return {day:seconds(localTime)>=seconds(rise)&&seconds(localTime)<seconds(set)?1:0,source:'sunrise_sunset',sunrise:rise,sunset:set};
      }
      const duration=daily.daylight_duration && daily.daylight_duration[i];
      if(duration===0 || duration>=86399)return {day:duration===0?0:1,source:'polar',sunrise:null,sunset:null};
    }
  }
  return {day:fallback===0?0:1,source:'weather_flag',sunrise:null,sunset:null};
}
function daylightNow(){return data?daylightAt(data,cityTime(data),data.current.is_day):{day:1,source:'unavailable',sunrise:null,sunset:null};}
function hours24(value) {
  const h=value.hourly, out=[];
  for (let i=0;i<h.time.length && out.length<24;i++) {
    if (h.time[i]>=value.current.time) out.push({time:h.time[i],temperature:h.temperature_2m[i],code:h.weather_code[i],day:daylightAt(value,h.time[i],h.is_day[i]).day});
  }
  return out;
}
function validateWeather(value) {
  if (!value || value.error || !value.current || !value.hourly ||
      typeof value.current.temperature_2m !== 'number' || !Number.isFinite(value.current.temperature_2m) ||
      typeof value.current.time !== 'string' || !Array.isArray(value.hourly.time) ||
      !Array.isArray(value.hourly.temperature_2m) || !Array.isArray(value.hourly.weather_code) ||
      !Array.isArray(value.hourly.is_day) || hours24(value).length!==24) throw new Error('天气数据格式错误');
  return value;
}
function sceneFor(code,day) {
  if (code>=95 && code<=99) return 'storm';
  if ((code>=51 && code<=67) || (code>=80 && code<=82)) return 'rain';
  if ((code>=71 && code<=77) || code===85 || code===86) return 'snow';
  if (code===45 || code===48) return 'fog';
  if (code>=1 && code<=3) return day===0?'cloudy_night':'cloudy_day';
  return day===0?'clear_night':'clear_day';
}
function iconFor(code,day) {
  const scene=sceneFor(code,day);
  if (scene.indexOf('cloudy')===0) return 'wx_cloud';
  if (scene==='clear_day') return 'wx_sun';
  if (scene==='clear_night') return 'wx_moon';
  return 'wx_'+scene;
}
function updateBindings(updates) { call(gui,'SetBindings',{Updates:updates}); }
function binding(path,key,value) { return {Path:path,Key:key,Value:String(value)}; }
function stopFx() {
  if (fxTimer) { try { call(timer,'Stop',{TimerId:fxTimer}); } catch(_) {} fxTimer=0; }
}
function stopTick() {
  if (tickTimer) { try { call(timer,'Stop',{TimerId:tickTimer}); } catch(_) {} tickTimer=0; }
}
function startTick() {
  if (!tickTimer) tickTimer=call(timer,'StartPeriodic',{Name:'weather',IntervalMs:5000});
}

// The full detail strip contains 120 views. Only mount it when requested,
// after releasing the two large overview textures. Never keep both in RAM.
let mountedHours=0;
function mountHours(){
  while(mountedHours<24){
    call(gui,'CreateView',{TemplateId:'weather_hour',ParentPath:'/main/content/hourly',InstanceId:'h'+mountedHours});
    mountedHours++;
  }
}
function releaseHours(){
  while(mountedHours>0){
    call(gui,'DestroyView',{Path:'/main/content/hourly/h'+(mountedHours-1)});
    mountedHours--;
  }
}
function releasePicture(path){
  if(!rendered[path])return;
  // Move the view off its old binary source before asking for a second buffer.
  updateBindings([binding(path,'hidden',true)]);
  call(gui,'SetViewSrc',{Path:path,Src:'wx_cloud'});
  delete rendered[path];
}
function showCompact(show) {
  if (!hasCompact) return;
  stopFx();
  if(show)releaseHours();
  else{
    releasePicture(HERO+'/sky');
    releasePicture(HERO+'/landmark');
    try{mountHours();}
    catch(e){
      releaseHours();fxError=String(e);compactKey='';fxScene='';render();persistState();return;
    }
  }
  compact = show;
  compactKey = '';
  rendered = {};
  fxScene = '';
  updateBindings([
    binding('/main/content', 'hidden', show),
    binding('/main/backdrop', 'hidden', show),
    binding('/main/sky_texture', 'hidden', show),
    binding('/main/compact', 'hidden', !show),
    binding('/main/compact_return', 'hidden', show)
  ]);
}

const HOME='/main/compact/home', PICK='/main/compact/picker', HERO=HOME+'/data/hero';
let picking=false, region='', page=0, tab='hours', theme=1, drift='';
const pages=Math.ceil(REGIONS.length/12);
function readTheme(){
  try{
    const s=call(modes,'GetState');
    themedBackground=!!s.app_background_follows_theme;
    const index=s.desktop_theme_applied ?? s.desktop_theme_index;
    if(index===0||index===1||index===2) theme=index;
    screenAsleep=!!s.screen_asleep;
  }catch(_){}
}
function flush(updates){
  for(let i=0;i<updates.length;i+=16)updateBindings(updates.slice(i,i+16));
}
function picture(path,src){
  if(rendered[path]===src)return;
  call(gui,'SetViewSrc',{Path:path,Src:src});
  rendered[path]=src;
}
function picker(show){
  picking=show;
  stopFx();compactKey='';
  if(show){
    const paths=PICK+(region?'/cities':'/regions');
    const choices=region?PLACES.filter(r=>r[0]===region):REGIONS.slice(12*page,12*page+12);
    const list=[binding(PICK+'/title','text',region||'选择地区'),
      binding(PICK+'/regions','hidden',!!region),binding(PICK+'/cities','hidden',!region),
      binding(PICK+'/regions/page','text',(page+1)+' / '+pages)];
    for(let i=0;i<(region?3:12);i++){
      const path=paths+(region?'/c':'/r')+i,item=choices[i];
      list.push(binding(path,'hidden',!item));
      if(!item)continue;
      const selected=region?item[1]===mode:item===location.region;
      list.push(binding(path+'/text','text',region?item[2]:item),
        binding(path+'/text','ink',selected?desktopColors.accent:desktopColors.text));
    }
    flush(list);
  }
  updateBindings([binding(HOME,'hidden',show),binding(PICK,'hidden',!show)]);
  if(!show)render();
}
function choose(action){
  if(action==='pick'){
    region='';page=Math.floor(REGIONS.indexOf(location.region)/12);
    picker(true);return;
  }
  if(!picking)return;
  if(action==='cancel'){
    if(region){region='';picker(true);}else picker(false);
  }else if(!region&&(action==='prev'||action==='next')){
    page=(page+(action==='next'?1:pages-1))%pages;picker(true);
  }else if(!region&&/^r(\d|1[01])$/.test(action)){
    const name=REGIONS[page*12+Number(action.slice(1))];
    if(!name)return;
    const rows=PLACES.filter(r=>r[0]===name);
    if(rows.length===1){selectCity(rows[0][1]);picker(false);}
    else {region=name;picker(true);}
  }else if(region&&/^c[012]$/.test(action)){
    const row=PLACES.filter(r=>r[0]===region)[Number(action.slice(1))];
    if(row){selectCity(row[1]);picker(false);}
  }
}
function driftUpdates(t){
  const list=[];
  const snow=drift==='snow',rain=drift==='rain';
  for(let i=0;i<(snow||rain?6:1);i++){
    const p=HERO+'/motion'+i;
    if(snow||rain){
      const y=(t*(rain?109:22+i*3)+i*81)%203;
      list.push(binding(p,'y',Math.round(y)),
        binding(p,'x',Math.round(198+43*i+(snow?10*Math.sin(t+i):12-y*.19))));
    }else if(drift==='star'){
      list.push(binding(p,'opacity',Math.round(146+90*Math.sin(t*1.6))));
    }else{
      list.push(binding(p,'x',Math.round(229+34*Math.sin(t*.36))),
        binding(p,'y',Math.round(84+7*Math.cos(t*.56))));
    }
  }
  return list;
}
function sceneOverview(day,scene){
  const sky=scene==='snow'?3:scene==='rain'||scene==='storm'?2:scene==='fog'||scene.startsWith('cloudy')?1:0;
  // A city without a cache must not allocate a spare full-size daytime image.
  // Leave the previous texture hidden and reuse it if the new forecast matches.
  const family=mode==='qingdao'?'bay_':'scene_';
  const name=data?family+theme+'_'+sky+'_'+day:null;
  const land='land_'+mode;
  const changed=rendered[HERO+'/landmark']!==land;
  if(changed)releasePicture(HERO+'/landmark');
  if(name&&rendered[HERO+'/sky']!==name)releasePicture(HERO+'/sky');
  if(name)picture(HERO+'/sky',name);
  picture(HERO+'/landmark',land);
  if(!changed && fxSky===name && fxScene===scene && (fxTimer||!data))return;
  stopFx();
  fxSky=name;fxScene=scene;fxDay=day;fxFrames=0;fxProbe=null;fxError='';
  drift=['bird','cloud','rain','snow'][sky];
  if(!day&&sky<2)drift='star';
  const list=[binding(HERO+'/sky','hidden',!data),binding(HERO+'/landmark','hidden',false)];
  for(let i=0;i<6;i++){
    const path=HERO+'/motion'+i, visible=!!data&&(i===0||sky>=2);
    list.push(binding(path,'hidden',!visible));
    if(visible){
      picture(path,'drift_'+drift);
      list.push(binding(path,'opacity',sky===1?98:206));
    }
  }
  flush(list);
  if(!data)return;
  flush(driftUpdates(0));
  fxInterval=sky===2?150:250;fxLastTick=Date.now();fxElapsed=0;
  fxTimer=call(timer,'StartPeriodic',{Name:'weather_fx',IntervalMs:fxInterval});
}
function dailyRange(d,i){
  const min=d?.temperature_2m_min?.[i],max=d?.temperature_2m_max?.[i];
  return Number.isFinite(min)&&Number.isFinite(max)?num(min)+'° / '+num(max)+'°':'';
}
function renderCompact(){
  if(picking||screenAsleep||paused)return;
  const stale=!!data && (Date.now()-receivedAt>=STALE_MS || Date.now()<receivedAt);
  const cached=!!data&&(!connected||stale||!!error);
  const now=data?.current,day=daylightNow().day,scene=data?sceneFor(now.weather_code,day):'idle';
  const key=JSON.stringify([receivedAt,mode,theme,day,status,cached,tab]);
  if(key===compactKey)return;
  sceneOverview(day,scene);
  const d=data?.daily, daily=tab==='days';
  const hasDays=d?.time?.length>=3 && !!dailyRange(d,0);
  const show=!!data&&(!daily||hasDays);
  const updates=[];
  const put=(path,text)=>updates.push(binding(path,'text',text));
  const hide=(path,value)=>updates.push(binding(HOME+'/data/'+path,'hidden',value));
  put(HOME+'/city/text',location.city+'  >');
  put(HOME+'/refresh/text',status==='无法保存城市'?status:cached?'缓存 · 刷新':status==='已更新'?now.time.slice(11,16)+' 刷新':status==='连接中'?'连接中':'刷新');
  put(HERO+'/temperature',data?num(now.temperature_2m)+'°':'--°');
  const feel=Number.isFinite(now?.apparent_temperature)?'体感 '+num(now.apparent_temperature)+'°':'湿度 '+num(now?.relative_humidity_2m)+'%';
  put(HERO+'/condition',data?condition(now.weather_code,day)+'  '+feel:status);
  put(HERO+'/range',dailyRange(d,0)?'今日  '+dailyRange(d,0):'');
  hide('forecast',!show||daily);hide('daily',!show||!daily);hide('empty',show);
  for(const name of ['hours','days']){
    updates.push(binding(HOME+'/'+name+'/text','ink',tab===name?desktopColors.accent:desktopColors.muted),
      binding(HOME+'/'+name,'fill',tab===name?desktopColors.raised:desktopColors.card));
  }
  if(!show)put(HOME+'/data/empty/status',data?'暂无三天预报':status);
  else if(daily){
    const path=HOME+'/data/daily/';
    for(let j=0;j<3;j++){
      const code=d.weather_code?.[j];
      const date=typeof d.time[j]==='string'?d.time[j]:'';
      put(path+'date'+j,date===cityTime(data).slice(0,10)?'今天':date.slice(5).replace('-','/'));
      put(path+'sky'+j,Number.isFinite(code)?condition(code,1):'--');
      put(path+'range'+j,dailyRange(d,j)||'--');
      hide('daily/icon'+j,!Number.isFinite(code));
      if(Number.isFinite(code))picture(path+'icon'+j,iconFor(code,1));
    }
  }else{
    const list=hours24(data),samples=[{temperature:now.temperature_2m,code:now.weather_code,day},...([1,3,5,7,9].map(i=>list[i]))];
    const temps=samples.map(h=>h.temperature).filter(Number.isFinite);
    const low=Math.min(...temps),span=Math.max(2,Math.max(...temps)-low);
    const points=[],path=HOME+'/data/forecast/';
    samples.forEach((h,i)=>{
      const valid=Number.isFinite(h.temperature);
      const y=valid?78-Math.round((h.temperature-low)*38/span):78;
      if(valid)points.push({x:45+67*i,y});
      put(path+'temp'+i,valid?num(h.temperature)+'°':'--');
      updates.push(binding(path+'temp'+i,'point_y',y-33));
      put(path+'hour'+i,i?h.time.slice(11,16):'现在');
      picture(path+'icon'+i,iconFor(h.code,h.day));
    });
    updates.push(binding(path+'trace','points',JSON.stringify(points.length>1?points:[])));
  }
  flush(updates);compactKey=key;
}
function applyScene() {
  if (paused) return;
  if(screenAsleep){stopFx();return;}
  const solar=daylightNow(),day=solar.day,code=data?data.current.weather_code:0;
  const scene=data?sceneFor(code,day):'idle';
  if (scene===fxScene && day===fxDay && (scene==='idle' || fxTimer)) return;
  stopFx();
  const skyName=SKY_PALETTES[scene]?scene:scene+(day?'_day':'_night');
  const c=SKY_PALETTES[skyName] || SKY_PALETTES.idle, rain=scene==='rain'||scene==='storm';
  const clouds=scene.indexOf('cloudy')===0 || rain || scene==='snow';
  const celestial=scene!=='idle' && scene!=='fog' && scene!=='storm' && code!==3;
  const stars=!day && (scene==='clear_night' || (scene==='cloudy_night' && code!==3));
  const light=day && scene!=='idle';
  const darkInk=light && !themedBackground;
  const updates=[binding('/main','sky',themedBackground?desktopColors.background:c[0]),
    binding('/main','sky_bottom',themedBackground?desktopColors.sky:c[1]),
    binding('/main/backdrop/shade','opacity',themedBackground?0:light?12:45),
    binding('/main/backdrop/rain','opacity',light?140:255),
    binding('/main/content/temperature','ink',themedBackground?desktopColors.accent:darkInk?'#102f4d':'#ffffff'),
    binding('/main/content/humidity','ink',themedBackground?desktopColors.muted:darkInk?'#183c55':'#c6e5ef'),
    binding('/main/content/condition','ink',themedBackground?desktopColors.text:darkInk?'#183c55':'#ffda83'),
    binding('/main/backdrop/rain','hidden',!rain),binding('/main/backdrop/sun','hidden',!(day && celestial)),
    binding('/main/backdrop/moon','hidden',!(!day && celestial)),
    binding('/main/backdrop/stars','hidden',!stars),
    binding('/main/backdrop/clouds','hidden',!clouds),
    binding('/main/backdrop/fog','hidden',scene!=='fog'),binding('/main/backdrop/snow','hidden',scene!=='snow')];
  for (let i=0;i<4;i++) updates.push(binding('/main/backdrop/drop'+i,'hidden',!rain));
  try {
    try {
      const skySrc='sky_'+(SKY_PALETTES[skyName]?skyName:'idle');
      call(gui,'SetViewSrc',{Path:'/main/sky_texture',Src:skySrc});
      updates.push(binding('/main/sky_texture','hidden',false),
        binding('/main/sky_texture','opacity',themedBackground?16:255));
      fxSky=skySrc;
    } catch (_) {
      // Keep the color fallback and the animation if a tile is unavailable.
      updates.push(binding('/main/sky_texture','hidden',true));
      fxSky=null;
    }
    updateBindings(updates); fxScene=scene;fxDay=day; fxLastTick=Date.now(); fxElapsed=0; fxFrames=0; fxError='';fxValues={};fxProbe=null;
    fxInterval=rain?125:250;
    if (scene!=='idle') fxTimer=call(timer,'StartPeriodic',{Name:'weather_fx',IntervalMs:fxInterval});
  } catch(e) { fxError=String(e); }
}
function animateFx() {
  if (paused || !fxTimer) return;
  const now=Date.now(),delta=now-fxLastTick;fxLastTick=now;
  fxElapsed+=(delta>=0 && delta<=1000?delta:fxInterval)/1000;
  if(compact){
    if(screenAsleep||picking)return;
    try{
      updateBindings(driftUpdates(fxElapsed));fxFrames++;
      if(fxFrames===8||fxFrames===40){
        const path=HERO+'/motion0';
        fxProbe={path,frame:call(gui,'GetViewFrame',{Path:path}),tick:fxFrames};persistState();
      }
    }catch(e){fxError=String(e);stopFx();persistState();}
    return;
  }
  const elapsed=fxElapsed, updates=[];
  function add(path,key,value) {
    value=Math.round(value);const id=path+'/'+key;
    if(fxValues[id]!==value){updates.push(binding('/main/backdrop/'+path,key,value));fxValues[id]=value;}
  }
  if (fxScene==='rain'||fxScene==='storm') {
    const speeds=[12,18,10,16];
    for(let i=0;i<4;i++)add('drop'+i,'y',Math.floor((i*110+80+elapsed*speeds[i])%576)-48);
  }
  if (fxScene.indexOf('cloudy')===0 || fxScene==='rain' || fxScene==='storm' || fxScene==='snow') {
    add('clouds/c0','x',310+42*Math.sin(elapsed/2.5));add('clouds/c0','y',74+9*Math.sin(elapsed/3));
    add('clouds/c1','x',282+34*Math.sin(elapsed/3+1.8));add('clouds/c1','y',119+7*Math.sin(elapsed/4+1));
  }
  if (fxDay===1 && fxScene!=='idle' && fxScene!=='fog' && fxScene!=='storm') {
    add('sun','opacity',205+50*Math.sin(elapsed/1.8));add('sun','y',64+10*Math.sin(elapsed/2.5));
  } else if (fxDay===0 && fxScene!=='idle' && fxScene!=='fog' && fxScene!=='storm') {
    add('moon','opacity',210+45*Math.sin(elapsed/2));add('moon','y',70+10*Math.sin(elapsed/2.5));
  }
  if (fxScene==='fog') {
    for(let i=0;i<4;i++){
      add('fog/f'+i,'x',-20+12*Math.sin(elapsed/7+i));add('fog/f'+i,'opacity',220+30*Math.sin(elapsed/5+i));
    }
  } else if (fxScene==='snow') {
    add('snow','x',6*Math.sin(elapsed/9));
    for(let i=0;i<20;i++)add('snow/s'+i,'y',((24+i*61)%450+elapsed*(8+i%5*2))%520-8);
  }
  if(fxScene==='clear_night' || fxScene==='cloudy_night'){
    for(let i=0;i<8;i++)add('stars/s'+i,'opacity',145+110*Math.sin(elapsed*2+i*1.7));
    const phase=elapsed%12;
    add('stars/shooting','opacity',phase<2?245:0);
    add('stars/shooting','x',250+phase*80);add('stars/shooting','y',26+phase*46);
  }
  try {
    if(updates.length)updateBindings(updates);fxFrames++;
    if(fxFrames===8 || fxFrames===40){
      const path=fxScene.indexOf('cloudy')===0?'clouds/c0':fxScene==='clear_night'?'moon':fxScene==='clear_day'?'sun':fxScene==='snow'?'snow/s0':fxScene==='fog'?'fog/f0':'drop0';
      try{fxProbe={path:path,frame:call(gui,'GetViewFrame',{Path:'/main/backdrop/'+path}),expected:fxValues[path+'/y'],tick:fxFrames};}catch(_){}
      persistState();
    }
  }
  catch(e) { fxError=String(e);stopFx();persistState(); }
}
function persistState() {
  write(STATE,{version:5,theme,tab,mounted_hours:mountedHours,landmark:location.landmark,daily_count:data?.daily?.temperature_2m_max?.length||0,background:fxScene,sky_texture:fxSky,day_phase:fxDay?'day':'night',solar:daylightNow(),screen_asleep:screenAsleep,fx_probe:fxProbe,fx_frames:fxFrames,fx_error:fxError,fx_active:!!fxTimer,fx_interval_ms:fxInterval,paused:paused,hourly_count:data?hours24(data).length:0,status:status,error:error,connected:connected,mode:mode,location:location,
    pending:pending?pending.kind:null,last_weather_request_id:lastRequest,
    received_at:receivedAt,source_time:data?data.current.time:null,
    temperature:data?data.current.temperature_2m:null,ui_updated:!paused && !!data});
}
function hourlyTheme(day) {
  if (themedBackground) {
    return {background:day===0?desktopColors.card:desktopColors.raised,
      edge:day===0?desktopColors.mutedEdge:desktopColors.edge,
      ink:desktopColors.text, muted:desktopColors.muted, temperature:desktopColors.accent};
  }
  return day===0?{background:'#102b42',edge:'#55728b',ink:'#e6effa',muted:'#abc8de'}:
    {background:'#fff5e5',edge:'#7693aa',ink:'#183c55',muted:'#35566e'};
}
function syncHourlyThemes(hours) {
  if(paused)return;
  const updates=[],changed=[];
  for(let i=0;i<hours.length;i++){
    const day=hours[i].day===0?0:1,key='hourTheme'+i;
    if(rendered[key]===day)continue;
    const t=hourlyTheme(day),path='/main/content/hourly/h'+i;
    updates.push(binding(path,'card_bg',t.background),binding(path,'card_edge',t.edge),
      binding(path+'/time','ink',t.ink),binding(path+'/temperature','ink',t.temperature || t.ink),
      binding(path+'/condition','muted_ink',t.muted));
    changed.push([key,day]);
  }
  // Keep each request bounded, and repaint only cards whose daylight changes.
  for(let i=0;i<updates.length;i+=20)updateBindings(updates.slice(i,i+20));
  for(const item of changed)rendered[item[0]]=item[1];
}
function render() {
  if (compact) {
    if (!paused) renderCompact();
    return;
  }
  applyScene();
  const stale=!!data && (Date.now()-receivedAt>=STALE_MS || Date.now()<receivedAt);
  const networkLabel=status==='已更新'?(stale?'数据过期':'Open-Meteo'):status+(stale?' · 数据过期':'');
  text('source',networkLabel+' · 刷新');
  if (!data) { text('condition',status); return; }
  const c=data.current;
  text('temperature',num(c.temperature_2m,1)+'°C');
  text('humidity','湿度 '+num(c.relative_humidity_2m)+'%');
  text('condition',(!connected || error || stale?'缓存 · ':'')+condition(c.weather_code,daylightNow().day));
  const hours=hours24(data);
  for (let i=0;i<hours.length;i++) {
    const h=hours[i], path='hourly/h'+i;
    text(path+'/time',h.time.slice(11,16));
    text(path+'/temperature',num(h.temperature)+'°');
    text(path+'/condition',condition(h.code,h.day));
    const icon=iconFor(h.code,h.day), key='icon'+i;
    if (!paused && rendered[key]!==icon) {
      call(gui,'SetViewSrc',{Path:'/main/content/'+path+'/icon',Src:icon});rendered[key]=icon;
    }
  }
  syncHourlyThemes(hours);
}
function setStatus(value) { status=value; render(); persistState(); }
function cancelPending() {
  const request = pending;
  pending = null;
  if (request) { try { call(http, 'CancelRequest', {RequestId:request.id}); } catch (_) {} }
}
function request(kind, url) {
  const id = call(http,'RequestAsync',{Request:{url:url,method:'Get',timeout_ms:15000,
    max_response_size:8192,retry_count:0,tls_verify:'Verify',use_crt_bundle:true,
    headers:{Accept:'application/json','User-Agent':'BrookesiaWeather/0.2'}}});
  pending={id:id,kind:kind,started:Date.now()};
  setStatus('连接中');
}
function requestWeather() { request('weather',forecastUrl(location)); }
function beginFetch() {
  if (pending || !connected || failures>RETRY_DELAYS.length) return;
  try {
    requestWeather();
  } catch (e) { failed(String(e)); }
}
function failed(message) {
  pending=null; error=String(message).slice(0,160); failures++;
  nextFetch=failures<=RETRY_DELAYS.length?Date.now()+RETRY_DELAYS[failures-1]:Infinity;
  setStatus('服务不可用');
}
function handleResponse(items) {
  if (!pending || items.RequestId !== pending.id) return;
  const id=pending.id, response=items.Response || {};
  pending=null;
  const ok=response.status_code===200 && response.error==='Ok';
  if (!ok) { failed('HTTP '+(response.status_code||0)+' '+(response.error||'RequestFailed')); return; }
  try {
    const value=validateWeather(JSON.parse(response.body));
    data=value; receivedAt=Date.now(); lastRequest=id; failures=0; error=''; nextFetch=receivedAt+REFRESH_MS;
    write(cachePath(), {version:2, mode, location, received_at:receivedAt, data});
    setStatus('已更新');
  } catch(e) { failed(String(e)); }
}
function tick() {
  try {
    if(modes){try{const state=call(modes,'GetState'),asleep=!!(state && state.screen_asleep);if(asleep!==screenAsleep){screenAsleep=asleep;compactKey='';if(asleep)stopFx();else render();persistState();}}catch(_){}}
    if(screenAsleep)stopFx();
    let link;
    try {link=call(wifi,'GetGeneralState',{});} catch (_) {link=null;}
    if (link!=='Connected') {
      const offlineStatus=link===null?'服务不可用':link==='Connecting'?'连接中':'未联网';
      if (connected || status!==offlineStatus) { connected=false; cancelPending(); setStatus(offlineStatus); }
      render();return;
    }
    if (!connected) { connected=true; nextFetch=0; failures=0; }
    if (pending && Date.now()-pending.started>25000) { cancelPending(); failed('请求超时'); }
    if (!pending && Date.now()>=nextFetch) beginFetch();
    render();
  } catch(e) { failed(String(e)); }
}
function cachePath() {
  return mode==='shanghai'?CACHE:'/littlefs/weather-cache-'+mode+'.json';
}
function loadCityCache() {
  location = CITIES[mode];
  data = null;
  receivedAt = 0;
  const cache = read(cachePath());
  if (!cache || cache.version !== 2 || cache.mode !== mode) return;
  try {
    data = validateWeather(cache.data);
    receivedAt = cache.received_at || 0;
  } catch (_) {}
}
function selectCity(next) {
  if(!CITIES[next] || next===mode)return;
  try {
    const previous = read(SETTINGS) || {};
    call(storage, 'FSWriteText', {Path:SETTINGS, Data:JSON.stringify({...previous, mode:next})});
  } catch (_) {
    compactKey = '';
    setStatus('无法保存城市');
    return;
  }
  cancelPending();
  mode = next;
  loadCityCache();
  failures = 0;
  error = '';
  nextFetch = 0;
  lastRequest = 0;
  compactKey = '';
  if(!compact)rendered = {};
  setStatus(connected ? '正在更新' : '未联网');
  tick();
}
globalThis.brookesia_app = {
  on_start() {
    themedBackground=false;
    try{
      modes=brookesia.start_service('DeviceModes');
      readTheme();
    }catch(_){}
    gui=brookesia.start_service('SystemGui'); storage=brookesia.start_service('Storage');
    wifi=brookesia.start_service('Wifi'); http=brookesia.start_service('Http'); timer=brookesia.start_service('SystemTimer');
    for (const event of ['RequestCompleted','RequestFailed','RequestCanceled']) brookesia.subscribe_event(http,event);
    brookesia.subscribe_event(wifi,'GeneralEventHappened');
    call(gui,'SubscribeAction',{Action:'refresh'});
    try { hasCompact = Boolean(call(gui, 'GetViewFrame', {Path: '/main/compact'})?.width); } catch (_) { hasCompact = false; }
    if (hasCompact) {
      core = brookesia.start_service('SystemCore');
      for (const action of ['compact.back', 'compact.details', 'compact.overview', 'compact.refresh', 'compact.city']) call(gui, 'SubscribeAction', {Action: action});
      for(const action of ['pick','cancel','prev','next','hours','days',
          'r0','r1','r2','r3','r4','r5','r6','r7','r8','r9','r10','r11','c0','c1','c2']){
        call(gui,'SubscribeAction',{Action:'compact.'+action});
      }
      showCompact(true);
    }
    if(!hasCompact)mountHours();
    const settings = read(SETTINGS);
    mode = CITIES[settings?.mode] ? settings.mode : 'shanghai';
    status = '未联网';
    loadCityCache();
    stopFx();stopTick();fxScene='';paused=false;rendered={};render();startTick();tick();return true;
  },
  on_action(name, path, payload) {
    if (name === 'compact.city' && !paused) {
      let selected;
      try { selected = JSON.parse(payload || '{}').selectedIndex; } catch (_) {}
      if(selected===0||selected===1)selectCity(selected===1?'qingdao':'shanghai');
      return true;
    }
    if((name==='refresh'||name==='compact.refresh')&&!paused&&!pending){failures=0;nextFetch=0;tick();}
    if (!paused && hasCompact) {
      if(compact&&(name==='compact.pick'||picking)){
        choose(name.slice(8));
      }else if(compact&&(name==='compact.hours'||name==='compact.days')){
        tab=name.slice(8);render();
      }else if (name === 'compact.back') {
        const app = call(core, 'GetActiveApp');
        if (app?.manifest?.id === 'local.weather') call(core, 'RequestCloseApp', {AppId:app.app_id});
      } else if (name === 'compact.details' || name === 'compact.overview') {
        showCompact(name === 'compact.overview');
        render();persistState();
      }
    }
    return true;
  },
  on_timer(id,name) { if(paused)return true;if (name==='weather_fx') animateFx(); else tick(); return true; },
  on_event(service,event,json) {
    if(paused)return true;
    try {
      if (service==='Http') handleResponse(JSON.parse(json));
      else if (service==='Wifi') tick();
    } catch(e) { failed(String(e)); }
    return true;
  },
  on_pause() { paused=true;stopFx();stopTick();cancelPending();persistState();return true; },
  on_resume() { readTheme();paused=false;failures=0;nextFetch=0;if(!compact)rendered={};fxScene='';compactKey='';render();startTick();tick();persistState();return true; },
  on_stop() { paused=true;stopFx();stopTick();cancelPending();persistState();return true; }
};

})();
