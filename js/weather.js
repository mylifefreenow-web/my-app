function sleepCardHTML(){
 const pending=data.sleepPending;
 const d=ui.sleepDraft||{id:"",sleepDate:addDays(today(),-1),sleepTime:"23:00",wakeDate:today(),wakeTime:"07:00"};
 let h='<div class="card"><h2 class="h2">睡眠'+helpBtn("sleep")+'</h2>'+helpBox("sleep");
 if(pending)h+='<p class="sleep-pending">🌙 '+dateLabel(pending.sleepDate)+" "+esc(pending.sleepTime)+' に寝る記録あり。起きたら「今起きた」を押してね。</p>';
 h+='<div class="btns">'
  +'<button type="button" class="btn" onclick="markSleepNow()">今寝る</button>'
  +'<button type="button" class="btn" onclick="markWakeNow()">☀️ 今起きた</button></div>';
 h+='<div class="sleep-form"><b>'+(d.id?"睡眠記録を編集":"時刻を入れて記録")+'</b>'
  +'<div class="btns align-end">'
  +'<label class="field field-wide"><span>寝た日</span><input type="date" id="sleep-date" value="'+esc(d.sleepDate)+'"></label>'
  +'<label class="field field-time"><span>寝た時刻</span><input type="time" id="sleep-time" value="'+esc(d.sleepTime)+'"></label></div>'
  +'<div class="btns align-end">'
  +'<label class="field field-wide"><span>起きた日</span><input type="date" id="wake-date" value="'+esc(d.wakeDate)+'"></label>'
  +'<label class="field field-time"><span>起きた時刻</span><input type="time" id="wake-time" value="'+esc(d.wakeTime)+'"></label></div>'
  +'<div class="btns"><button type="button" class="btn" onclick="saveSleepLog()">'+(d.id?"保存する":"記録する")+'</button>'
  +(d.id?'<button type="button" class="btn" onclick="cancelSleepEdit()">キャンセル</button>':"")
  +'</div></div>';
 const list=sleepLogsData().slice().sort((a,b)=>(b.wakeDate+b.wakeTime).localeCompare(a.wakeDate+a.wakeTime)).slice(0,7);
 if(list.length){
  h+='<div class="sleep-recent"><b>最近の睡眠</b>'
   +list.map(x=>'<div class="row"><span class="grow u-tal" ><b>'+sleepDurLabel(x.minutes)+'</b>'
    +'<small>'+dateLabel(x.sleepDate)+" "+esc(x.sleepTime)+" → "+dateLabel(x.wakeDate)+" "+esc(x.wakeTime)+'</small></span>'
    +'<button type="button" class="btn" onclick="editSleepLog(\''+x.id+'\')">編集</button>'
    +'<button type="button" class="btn" aria-label="削除" onclick="deleteSleepLog(\''+x.id+'\')">🗑️</button></div>').join("")
   +'</div>';
 }
 return h+"</div>";
}
function nowTimeStr(now){
 now=now||new Date();
 return String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
}
function markSleepNow(){
 data.sleepPending={sleepDate:today(),sleepTime:nowTimeStr()};
 save();toast("おやすみなさい🌙 起きたら「今起きた」を押してね");render();
}
function markWakeNow(){
 const wakeDate=today(),wakeTime=nowTimeStr();
 const pending=data.sleepPending;
 if(!pending){
  ui.sleepDraft={id:"",sleepDate:addDays(wakeDate,-1),sleepTime:"23:00",wakeDate,wakeTime};
  ui.sleepOpen=true;
  toast("寝た時刻を入れて記録してね");render();return;
 }
 const minutes=sleepMinutesCalc(pending.sleepDate,pending.sleepTime,wakeDate,wakeTime);
 if(minutes===null){alert("睡眠時間が計算できませんでした。時刻を入れて記録してください。");return}
 sleepLogsData().push({id:uid(),sleepDate:pending.sleepDate,sleepTime:pending.sleepTime,wakeDate,wakeTime,minutes});
 data.sleepPending=null;
 save();render();
 celebrate("睡眠 "+sleepDurLabel(minutes)+" を記録しました");
}
function saveSleepLog(){
 const sleepDate=$("sleep-date").value,sleepTime=$("sleep-time").value;
 const wakeDate=$("wake-date").value,wakeTime=$("wake-time").value;
 const minutes=sleepMinutesCalc(sleepDate,sleepTime,wakeDate,wakeTime);
 if(minutes===null){alert("寝た時刻と起きた時刻を確認してください（起きた時刻が後になるように）。");return}
 const list=sleepLogsData();
 const id=ui.sleepDraft&&ui.sleepDraft.id;
 if(id){
  const x=byId(list,id);
  if(x)Object.assign(x,{sleepDate,sleepTime,wakeDate,wakeTime,minutes});
 }else list.push({id:uid(),sleepDate,sleepTime,wakeDate,wakeTime,minutes});
 ui.sleepDraft=null;
 save();render();
 celebrate("睡眠 "+sleepDurLabel(minutes)+" を記録しました");
}
function editSleepLog(id){
 const x=byId(sleepLogsData(),id);if(!x)return;
 ui.sleepDraft={id:x.id,sleepDate:x.sleepDate,sleepTime:x.sleepTime,wakeDate:x.wakeDate,wakeTime:x.wakeTime};
 ui.sleepOpen=true;
 render();
}
function cancelSleepEdit(){ui.sleepDraft=null;render()}
function deleteSleepLog(id){
 const x=byId(sleepLogsData(),id);
 if(!confirmDelete(x?("睡眠記録 "+(isValidDateString(x.sleepDate)?dateLabel(x.sleepDate):"")+(x.sleepTime?" "+x.sleepTime:"")+" → "+(isValidDateString(x.wakeDate)?dateLabel(x.wakeDate):"")+(x.wakeTime?" "+x.wakeTime:"")):"睡眠記録","寝た時刻と起きた時刻が消えます",false,()=>deleteSleepLog(id)))return;
 data.sleepLogs=sleepLogsData().filter(x=>x.id!==id);
 if(ui.sleepDraft&&ui.sleepDraft.id===id)ui.sleepDraft=null;
 save();toast("削除しました");render();
}

/* ---------- v7.1.0: 天気（Open-Meteo、キー不要。結果は3時間キャッシュ） ---------- */
const WEATHER_TTL_MS=3*60*60*1000;      /* キャッシュの有効時間（3時間） */
const WEATHER_RETRY_MS=10*60*1000;      /* 失敗したら10分は自動で再試行しない */
let weatherState={status:"idle",key:"",failedAt:0}; /* idle|loading|error（保存しない） */
function weatherPlace(){
 const p=data.profile||{};
 return{pref:String(p.prefecture||"").trim(),city:String(p.city||"").trim()};
}
function weatherKey(){const w=weatherPlace();return w.pref+"|"+w.city}
function weatherCacheData(){
 const c=data.weatherCache;
 if(!c||typeof c!=="object"||Array.isArray(c))return null;
 if(typeof c.key!=="string"||typeof c.date!=="string"||!Number.isFinite(Number(c.fetchedAt)))return null;
 return c;
}
function weatherFresh(){
 const c=weatherCacheData();
 return !!c&&c.key===weatherKey()&&c.date===today()&&c.hourlyChecked===true
  &&(Date.now()-Number(c.fetchedAt))<WEATHER_TTL_MS;
}
function weatherCodeInfo(code){
 const c=Number(code);
 if(c===0)return["☀️","快晴"];
 if(c===1)return["🌤️","晴れ"];
 if(c===2)return["⛅","晴れ時々くもり"];
 if(c===3)return["☁️","くもり"];
 if(c===45||c===48)return["🌫️","霧"];
 if(c>=51&&c<=57)return["🌦️","霧雨"];
 if(c>=61&&c<=67)return["🌧️","雨"];
 if(c>=71&&c<=77)return["🌨️","雪"];
 if(c>=80&&c<=82)return["🌦️","にわか雨"];
 if(c===85||c===86)return["🌨️","雪"];
 if(c>=95)return["⛈️","雷雨"];
 return["🌤️","天気"];
}
function weatherNeedsFetch(){
 const w=weatherPlace();
 if(!w.pref||!w.city)return false;
 if(weatherFresh())return false;
 if(weatherState.status==="loading"&&weatherState.key===weatherKey())return false;
 if(weatherState.status==="error"&&weatherState.key===weatherKey()
  &&(Date.now()-weatherState.failedAt)<WEATHER_RETRY_MS)return false;
 return true;
}
/* ホーム描画のついでに呼ばれる。描画の邪魔をしないよう少し遅らせて取得する */
function maybeFetchWeather(){
 if(!weatherNeedsFetch())return;
 weatherState={status:"loading",key:weatherKey(),failedAt:0};
 setTimeout(()=>{fetchWeather(false)},0);
}
function refreshWeather(){
 const w=weatherPlace();
 if(!w.pref||!w.city){go("settings");return}
 if(weatherState.status==="loading")return;
 weatherState={status:"loading",key:weatherKey(),failedAt:0};
 render();
 fetchWeather(true);
}
/* v10.4.0: 天気取得が返ってこないときに待ち続けないよう、8秒で打ち切る */
async function fetchWithTimeout(url,ms){
 if(typeof AbortController==="undefined")return fetch(url);
 const controller=new AbortController();
 const timer=setTimeout(()=>{try{controller.abort()}catch(e){}},ms||8000);
 try{return await fetch(url,{signal:controller.signal})}
 finally{clearTimeout(timer)}
}
async function fetchWeather(manual){
 const w=weatherPlace(),key=weatherKey();
 try{
  if(typeof fetch!=="function")throw new Error("no fetch");
  /* 県・市から位置を引く（日本の候補を優先し、県名が合うものを選ぶ） */
  const geoUrl="https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(w.city)
   +"&count=10&language=ja&format=json";
  const geoRes=await fetchWithTimeout(geoUrl);
  if(!geoRes||!geoRes.ok)throw new Error("geocoding failed");
  const geo=await geoRes.json();
  let results=(geo&&Array.isArray(geo.results))?geo.results:[];
  const norm=x=>String(x||"").replace(/(都|道|府|県)$/,"");
  const jpOf=list=>list.filter(r=>r&&r.country_code==="JP"
   &&Number.isFinite(Number(r.latitude))&&Number.isFinite(Number(r.longitude)));
  let jp=jpOf(results);
  if(!jp.length&&!/(市|区|町|村)$/.test(w.city)){
   for(const suf of ["市","区","町","村"]){
    try{
     const r=await fetchWithTimeout("https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(w.city+suf)+"&count=10&language=ja&format=json");
     if(r&&r.ok){const g=await r.json();const rs=(g&&Array.isArray(g.results))?g.results:[];const j=jpOf(rs);if(j.length){results=rs;jp=j;break}}
    }catch(e){}
   }
  }
  /* 同名の市が他県にもあるときは、県名を付けてもう一度探す */
  if(!jp.some(r=>norm(r.admin1)===norm(w.pref))){
   try{
    const geo2Res=await fetchWithTimeout("https://geocoding-api.open-meteo.com/v1/search?name="
     +encodeURIComponent(w.city+" "+w.pref)+"&count=10&language=ja&format=json");
    if(geo2Res&&geo2Res.ok){
     const geo2=await geo2Res.json();
     const results2=(geo2&&Array.isArray(geo2.results))?geo2.results:[];
     if(results2.length){results=results2;jp=jpOf(results2)}
    }
   }catch(e){}
  }
  const place=jp.find(r=>norm(r.admin1)===norm(w.pref))||jp[0]||results[0];
  if(!place||!Number.isFinite(Number(place.latitude)))throw new Error("place not found");
  const fcUrl="https://api.open-meteo.com/v1/forecast?latitude="+Number(place.latitude)
   +"&longitude="+Number(place.longitude)
   +"&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m"
   +"&hourly=temperature_2m,weather_code,precipitation,precipitation_probability,wind_speed_10m,wind_direction_10m"
   +"&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
   +"&timezone=Asia%2FTokyo&forecast_days=2&wind_speed_unit=ms";
  const fcRes=await fetchWithTimeout(fcUrl);
  if(!fcRes||!fcRes.ok)throw new Error("forecast failed");
  const fc=await fcRes.json();
  const daily=fc&&fc.daily,current=fc&&fc.current;
  if(!daily||!Array.isArray(daily.weather_code)||!daily.weather_code.length)throw new Error("no daily");
  const numOrNull=v=>(v===null||v===undefined||!Number.isFinite(Number(v)))?null:Number(v);
  const hourlyRaw=(fc&&fc.hourly&&Array.isArray(fc.hourly.time))?fc.hourly:{};
  const hourly=(hourlyRaw.time||[]).slice(0,48).map((time,i)=>({
   time:String(time||""),
   code:numOrNull((hourlyRaw.weather_code||[])[i]),
   temp:numOrNull((hourlyRaw.temperature_2m||[])[i]),
   precip:numOrNull((hourlyRaw.precipitation||[])[i]),
   precipProb:numOrNull((hourlyRaw.precipitation_probability||[])[i]),
   wind:numOrNull((hourlyRaw.wind_speed_10m||[])[i]),
   windDir:numOrNull((hourlyRaw.wind_direction_10m||[])[i])
  })).filter(x=>/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(x.time));
  data.weatherCache={
   key:key,date:today(),fetchedAt:Date.now(),
   placeName:String(place.name||w.city),prefecture:w.pref,city:w.city,
   lat:Number(place.latitude),lon:Number(place.longitude),
   code:Number(daily.weather_code[0]),
   currentTemp:current?numOrNull(current.temperature_2m):null,
   currentCode:current?numOrNull(current.weather_code):null,
   currentWind:current?numOrNull(current.wind_speed_10m):null,
   currentWindDir:current?numOrNull(current.wind_direction_10m):null,
   hourly:hourly,hourlyChecked:true,
   tempMax:numOrNull((daily.temperature_2m_max||[])[0]),
   tempMin:numOrNull((daily.temperature_2m_min||[])[0]),
   precipProb:numOrNull((daily.precipitation_probability_max||[])[0])
  };
  weatherState={status:"idle",key:key,failedAt:0};
  save();
 }catch(e){
  weatherState={status:"error",key:key,failedAt:Date.now()};
  if(manual)toast("天気を取得できませんでした");
 }
 if(tab==="home")render();
}

function weatherShortLabel(code){
 const c=Number(code);
 if(c===0)return"快晴";
 if(c===1)return"晴れ";
 if(c===2)return"晴れ時々くもり";
 if(c===3)return"くもり";
 if(c===45||c===48)return"霧";
 if(c>=51&&c<=57)return"霧雨";
 if(c>=61&&c<=67)return"雨";
 if(c>=71&&c<=77)return"雪";
 if(c>=80&&c<=82)return"にわか雨";
 if(c===85||c===86)return"雪";
 if(c>=95)return"雷雨";
 return"天気";
}
function toggleWeatherDetail(){ui.weatherOpen=!ui.weatherOpen;render()}
/* v10.9.0: 保存済みの1時間ごと予報を、今の時刻から24時間分だけ安全に取り出す */
function weatherHourlyRows(c){
 const list=(c&&Array.isArray(c.hourly))?c.hourly:[];
 const now=new Date();
 const floor=new Date(now.getFullYear(),now.getMonth(),now.getDate(),now.getHours()).getTime();
 const rows=[];
 for(const x of list){
  if(!x||typeof x!=="object"||Array.isArray(x))continue;
  const m=String(x.time||"").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if(!m)continue;
  const at=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]),Number(m[4]),Number(m[5]));
  if(!Number.isFinite(at.getTime())||at.getTime()<floor)continue;
  const num=v=>(v===null||v===undefined||!Number.isFinite(Number(v)))?null:Number(v);
  rows.push({at:at,code:num(x.code),temp:num(x.temp),precip:num(x.precip),
   precipProb:num(x.precipProb),wind:num(x.wind),windDir:num(x.windDir)});
 }
 rows.sort((a,b)=>a.at-b.at);
 return rows.slice(0,24);
}
function weatherHourlyHTML(c){
 const rows=weatherHourlyRows(c);
 if(!rows.length)return '<div class="weather-detail"><p class="weather-detail-note">'
  +'1時間ごとの予報はまだありません。右上の⟳で更新してください。</p></div>';
 const now=new Date();
 const wd=["日","月","火","水","木","金","土"];
 const cell=(label,values)=>'<tr><th scope="row">'+label+'</th>'+values.join("")+'</tr>';
 const cls=r=>(r.at.getFullYear()===now.getFullYear()&&r.at.getMonth()===now.getMonth()
  &&r.at.getDate()===now.getDate()&&r.at.getHours()===now.getHours())?" wnowcol":"";
 const precipText=v=>{
  if(v===null)return"—";
  if(v===0)return"0";
  return (Math.round(v*10)/10).toString();
 };
 let h='<div class="weather-detail"><p class="weather-detail-title">1時間ごとの天気</p>'
  +'<div class="weather-hourly-scroll" role="region" aria-label="1時間ごとの天気。横にスクロールできます">'
  +'<table class="weather-hourly"><caption class="sr-only sr-only-pos">時刻・天気・降水・気温・風の1時間ごとの予報</caption><tbody>';
 h+=cell("日",rows.map((r,i)=>{
  const show=i===0||r.at.getHours()===0;
  const label=show?((i===0?(r.at.getMonth()+1)+"/":"")+r.at.getDate()+"("+wd[r.at.getDay()]+")"):"";
  return '<td class="wdate'+cls(r)+'">'+esc(label)+'</td>';
 }));
 h+=cell("時",rows.map(r=>'<td class="whour'+cls(r)+'">'+r.at.getHours()
  +(cls(r)?'<small>今</small>':"")+'</td>'));
 h+=cell("天気",rows.map(r=>{
  const info=weatherCodeInfo(r.code);
  return '<td class="wicon'+cls(r)+'" aria-label="'+esc(weatherShortLabel(r.code))+'">'
   +info[0]+'</td>';
 }));
 h+=cell("降水",rows.map(r=>'<td class="'+cls(r).trim()+'"><b>'+precipText(r.precip)+'</b><small>mm'
  +(r.precipProb===null?"":"・"+Math.round(r.precipProb)+"%")+'</small></td>'));
 h+=cell("気温",rows.map(r=>'<td class="'+cls(r).trim()+'"><b>'
  +(r.temp===null?"—":Math.round(r.temp))+'</b><small>°C</small></td>'));
 h+=cell("風",rows.map(r=>{
  const arrow=r.windDir===null?"":'<span class="wwind-arrow" aria-hidden="true" style="transform:rotate('
   +Math.round(r.windDir+90)+'deg)">➤</span>';
  return '<td class="'+cls(r).trim()+'">'+arrow+'<small><b>'
   +(r.wind===null?"—":Math.round(r.wind))+'</b> m/s</small></td>';
 }));
 h+='</tbody></table></div>'
  +'<p class="weather-detail-note">横にスクロールできます。降水は量（mm）と確率、風は向きと速さです。</p></div>';
 return h;
}
function weatherHTML(){
 const w=weatherPlace();
 maybeFetchWeather();
 if(!w.pref||!w.city){
  return '<div class="weatherline weather-slim"><span class="wico">🌤️</span>'
   +'<span class="wmain">天気<small>設定で県・市を入れると出ます</small></span>'
   +'<button type="button" class="btn" onclick="go(\'settings\')">入れる</button></div>';
 }
 const c=weatherCacheData();
 const usable=c&&c.key===weatherKey()&&c.date===today()?c:null;
 const loading=weatherState.status==="loading"&&weatherState.key===weatherKey();
 const failed=weatherState.status==="error"&&weatherState.key===weatherKey();
 if(!usable){
  return '<div class="weatherline weather-slim"><span class="wico">🌤️</span>'
   +'<span class="wmain">'+esc(w.city)+'<small>'
   +(loading?"取得しています…":failed?"取得できませんでした":"まだ取得していません")
   +'</small></span>'
   +'<button type="button" class="btn weather-refresh" aria-label="天気を更新" onclick="event.stopPropagation();refreshWeather()">'+(loading?"…":"↻")+'</button></div>';
 }
 const currentInfo=weatherCodeInfo(usable.currentCode===null||usable.currentCode===undefined
  ?usable.code:usable.currentCode);
 const r1=v=>v===null||v===undefined?"—":String(Math.round(Number(v)));
 const temp1=v=>v===null||v===undefined?"":(Math.round(Number(v)*10)/10).toFixed(1);
 const parts=[];
 if(usable.precipProb!==null&&usable.precipProb!==undefined)parts.push("降水"+r1(usable.precipProb)+"%");
 if(usable.currentWind!==null&&usable.currentWind!==undefined)parts.push("風"+r1(usable.currentWind)+"m/s");
 const sub=esc(w.city)+(parts.length?"・"+parts.join("・"):"")
  +(failed?"・更新できませんでした":loading?"・更新中…":"");
 return '<div class="weather-card weather-slim-card"><div class="weatherline weather-slim" role="button" tabindex="0" aria-expanded="'+(!!ui.weatherOpen)+'" aria-label="天気の詳細" onclick="toggleWeatherDetail()">'
  +'<span class="wico">'+currentInfo[0]+'</span>'
  +'<span class="wmain">'
  +(usable.currentTemp!==null&&usable.currentTemp!==undefined
   ?'<span class="wnowtemp">'+temp1(usable.currentTemp)+'℃</span>':"")
  +'<small>'+sub+'</small></span>'
  +'<button type="button" class="btn weather-refresh" aria-label="天気を更新" onclick="event.stopPropagation();refreshWeather()">↻</button></div>'
  +(ui.weatherOpen?weatherHourlyHTML(usable):"")
  +'</div>';
}

/* ---------- ホーム ---------- */
