function trendHTML(){
 const n=ui.trendDays||7;
 const o=balanceOn(today()),plan=goalPlan(today()),wt=weightTrend(n),f=trendFindings(n);
 const goal=Number(data.profile.goalWeight)||null;
 let h=headerHTML("✨ インサイト");
 h+='<button class="btn" onclick="go(\'home\')">‹ 戻る</button>';
 h+='<div class="card accent u-mt12" ><h2 class="h2 u-fs22" >インサイト'+helpBtn("trend")+'</h2>'+helpBox("trend")
  +'<p class="muted">食事・運動・体重から、いまの状態とこれからを見ます</p></div>';
 h+='<details class="acc review-acc"><summary>昨日の振り返り</summary><div class="inner">'
  +'<p class="pre-line">'+esc(yesterdayReviewText())+'</p>'
  +'<button type="button" class="btn primary full" onclick="copyYesterdayReview()">コピーする</button>'
  +'<p class="muted">My OSにそのまま貼れます。先週の振り返りは週の振り返りにあります。</p></div></details>';
 h+='<details class="acc" open><summary>まとめて見る</summary><div class="inner">'
  +'<div class="quick-grid">'
  +'<button type="button" class="quick-tile" onclick="go(\'finance\')"><b>👛 お金</b><small>食費・コンビニ・タバコ</small></button>'
  +'<button type="button" class="quick-tile" onclick="go(\'exercise\')"><b>🏃 運動・水</b><small>消費と水分</small></button>'
  +'<button type="button" class="quick-tile" onclick="go(\'meal\')"><b>🍚 食事</b><small>摂取カロリー</small></button>'
  +'<button type="button" class="quick-tile" onclick="go(\'timeline\')"><b>🕐 タイムライン</b><small>日ごとの記録</small></button>'
  +'</div></div></details>';
 /* 今日のバランス */
 h+='<details class="acc" open><summary>今日のバランス</summary><div class="inner">'+helpBtn("balance")+helpBox("balance");
 if(o.ready){
  h+='<div class="stats">'
   +'<div><small>摂取</small><b>'+num(o.intake)+'<small class="inline-16">kcal</small></b></div>'
   +'<div><small>消費</small><b>'+num(o.expenditure)+'<small class="inline-16">kcal</small></b></div>'
   +'<div><small>差し引き</small><b class="'+(o.net>0?"neg":"pos")+'">'+(o.net>=0?"+":"−")+num(Math.abs(o.net))+"</b></div></div>";
  h+='<p class="muted">消費 ＝ 基本 '+num(o.base)+'（基礎代謝＋日常の活動）＋ 運動 '+num(o.exercise)+"kcal</p>";
  if(o.targetIntake!==null)h+='<p class="'+(o.remaining>=0?"okline":"overline")+'">摂取の目安 '+num(o.targetIntake)+'kcal → '
   +(o.remaining>=0?"あと "+num(o.remaining)+"kcal 食べれる":num(-o.remaining)+"kcal オーバー")+"</p>";
  h+=noticeBubbleHTML(explainBalance());
 }else{
  h+='<div class="banner">「'+o.missing.join("・")+'」を入れると、消費カロリーと目安が出ます。</div>'
   +'<button class="btn full" onclick="go(\'settings\')">プロフィールと体重を入力</button>';
 }
 h+="</div></details>";
 /* 体重の推移 */
 h+='<details class="acc" open><summary>体重の推移</summary><div class="inner">'+helpBtn("weight")+helpBox("weight");
 if(wt.latest===null)h+='<p class="muted">体重の記録がありません。</p>';
 else h+='<p class="big-number">'+wt.latest.toFixed(1)
  +'<small class="sub-16">kg（'+wt.latestDate+"）</small></p>";
 if(goal!==null&&wt.latest!==null)
  h+='<p class="muted">目標 '+goal+"kg まで "
   +(plan&&plan.mode!=="maintain"?"あと "+Math.abs(plan.diffKg)+"kg":"（ほぼ達成）")
   +(wt.slopePerWeek===null?"":"／いまのペース 週"+(wt.slopePerWeek>0?"+":"")+wt.slopePerWeek+"kg")+"</p>";
 if(goal===null)h+='<button class="btn full" onclick="go(\'settings\')">目標体重を入力する</button>';
 h+=weightTrendChart(wt,goal)+"</div></details>";
 /* 直近7日／30日 */
 h+='<div class="seg">'+[7,30].map(d=>'<button class="'+(n===d?"on":"")+'" onclick="ui.trendDays='+d+';render()">直近'+d+"日</button>").join("")+"</div>";
 /* findings */
 h+='<details class="acc" open><summary>傾向と対策</summary><div class="inner">'+helpBtn("trend--findings")+helpBox("trend--findings");
 h+=f.findings.length
  ?f.findings.map(x=>'<div class="finding '+x.tone+'"><b>'
    +(x.tone==="good"?"✅ ":x.tone==="warn"?"⚠️ ":"ℹ️ ")+esc(x.title)
    +'</b>'+readableHTML(x.detail,"finding-readable")+"</div>").join("")
  :'<p class="muted">まだ表示できる内容がありません。</p>';
 h+="</div></details>";
 /* カロリーオーバー合計 */
 const dow=(parseD(today()).getDay()+6)%7,weekFrom=addDays(today(),-dow),monthFrom=today().slice(0,8)+"01";
 const weekOver=calorieOverStats(weekFrom,today()),monthOver=calorieOverStats(monthFrom,today());
 h+='<details class="acc" open><summary>カロリーオーバー</summary><div class="inner">'
  +'<div class="row-gap-16"><div class="flex-1"><p class="muted u-m0" >今週</p><div class="big-number-30">'+num(weekOver.total)+'<small class="sub-16">kcal</small></div><p class="muted margin-top2">超えた日 '+weekOver.days+'日</p></div>'
  +'<div class="grow-right"><p class="muted u-m0" >今月</p><div class="big-number-30">'+num(monthOver.total)+'<small class="sub-16">kcal</small></div><p class="muted margin-top2">超えた日 '+monthOver.days+'日</p></div></div>'
  +'<p class="muted">目安を超えた分だけを足しています。例えば毎日500kcal超えると、30日で15,000kcalオーバーになります。</p></div></details>';
 /* 日ごとの記録 */
 if(f.ready){
  const rows=[...Array(Math.min(n,14))].map((_,i)=>addDays(today(),-i));
  h+='<details class="acc" open><summary>日ごとの記録</summary><div class="inner"><table>'
   +"<tr><th>日</th><th>体重</th><th>摂取</th><th>運動</th><th>差</th></tr>"
   +rows.map(ds=>{const r=balanceOn(ds);const we=data.weights.filter(x=>x.date===ds).pop();
     return "<tr><td>"+(+ds.slice(5,7))+"/"+(+ds.slice(8))+"</td><td>"+(we?we.kg.toFixed(1):"—")
      +"</td><td>"+(r.intake?num(r.intake):"—")+"</td><td>"+(r.exercise?num(r.exercise):"—")
      +"</td><td>"+(r.intake&&r.net!==null?(r.net>=0?"+":"−")+num(Math.abs(r.net)):"—")+"</td></tr>"}).join("")
   +"</table></div></details>";
 }
 return h;
}
const WEIGHT_PERIODS=[["week","週",7,"直近1週間"],["month","1ヶ月",30,"直近1ヶ月"],["m3","3ヶ月",90,"直近3ヶ月"],["m6","6ヶ月",180,"直近6ヶ月"],["year","年",365,"直近1年"]];
function weightChart(){
 const all=[...data.weights].sort((a,b)=>a.date.localeCompare(b.date));
 if(!all.length)return "";
 const goal=Number(data.profile.goalWeight)||null;
 const per=WEIGHT_PERIODS.find(x=>x[0]===ui.weightPeriod)||WEIGHT_PERIODS[1];
 const to=today(),from=addDays(to,-(per[2]-1));
 const pts=all.filter(x=>x.date>=from&&x.date<=to);
 const fmt=ds=>ds.replace(/-/g,"/");
 let h=weightSummaryHTML();
 h+='<div class="seg margin-note">'+WEIGHT_PERIODS.map(x=>
  '<button type="button" class="'+(x[0]===per[0]?"on":"")+'" onclick="ui.weightPeriod=\''+x[0]+'\';render()">'+x[1]+'</button>').join("")+"</div>";
 h+='<p class="muted center-bold">'+fmt(from)+" 〜 "+fmt(to)+"</p>";
 if(!pts.length){
  h+='<p class="muted center-pad">'+per[3]+'の記録はありません。</p>';
 }else{
  h+=weightGraphSVG(pts,goal,{from,to});
  const avg=pts.reduce((sum,x)=>sum+x.kg,0)/pts.length;
  const change=pts.length>=2?pts[pts.length-1].kg-pts[0].kg:null;
  h+='<p class="center-strong">'+per[3]+"の平均 "+kgText(avg)+"kg"
   +'<small class="muted weight-600">（'+pts.length+"件"
   +(change===null?"":"・期間の変化 "+kgDiffText(change))+"）</small></p>";
  h+='<p class="muted center-small">点をタップすると日付と体重が出ます。</p>';
 }
 return h;
}
function weightDateInputId(inputId){
 return inputId==="pf-weight"?"pf-weight-date":inputId==="morning-weight"?"":"weight-date";
}
function validWeightDate(ds){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(ds||""))return false;
 const d=parseD(ds);
 return !isNaN(d)&&dstr(d)===ds&&ds<=today();
}
/* 体重入力：733のように連続で打つと73.3と表示する。自分で小数点を打った場合はそのまま */
function formatWeightValue(raw){
 const v=String(raw??"").replace(/[^0-9.]/g,"");
 if(v.includes(".")){const[a,...rest]=v.split(".");return a+"."+rest.join("").slice(0,1)}
 if(v.length<=2)return v;
 return v.slice(0,-1)+"."+v.slice(-1);
}
function formatWeightInput(el){
 if(!el)return;
 const pos=el.selectionStart;
 const before=String(el.value||"");
 const after=formatWeightValue(before);
 if(after===before)return;
 el.value=after;
 try{const np=pos===null||pos===undefined?after.length:Math.min(after.length,pos+(after.length-before.length));el.setSelectionRange(np,np)}catch(e){}
}
function parseWeightValue(raw){
 const t=String(raw??"").replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)).trim();
 if(!/^\d+(\.\d+)?$/.test(t))return NaN;
 const v=parseFloat(formatWeightValue(t));
 return Number.isFinite(v)&&v>=20&&v<=300?v:NaN;
}
function addWeight(inputId){
 const id=inputId||"weight-input";
 const v=parseWeightValue($(id).value);
 if(!v||v<20||v>300){alert("体重を正しく入力してください");return}
 const dateId=weightDateInputId(id);
 const dateEl=dateId?$(dateId):null;
 const date=dateEl?dateEl.value:today();
 if(!validWeightDate(date)){alert("日付を正しく選んでください。未来の日付は記録できません。");return}
 const ex=data.weights.find(x=>x.date===date);
 if(ex&&ex.kg!==v&&date!==today()&&!cfm(dateLabel(date)+"には "+ex.kg+"kg の記録があります。"+v+"kg に上書きしますか？",()=>addWeight(inputId)))return;
 if(ex)ex.kg=v;else data.weights.push({id:uid(),date,kg:v});
 data.weights.sort((a,b)=>a.date.localeCompare(b.date));
 markStage(2,44);save();celebrate(date===today()?"体重を記録しました":dateLabel(date)+"の体重を記録しました");render();
}
function weightListHTML(limit){
 const w=[...data.weights].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,limit||14);
 if(!w.length)return '<p class="muted">体重の記録はまだありません。毎日入力するとグラフになります。</p>';
 return w.map(x=>{const swipeKey="weight:"+x.id;
  return '<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="体重を編集" onclick="ui._swipeOpenKey=null;editWeight(\''+x.id+'\')">編集</button><button type="button" class="swipe-act red" aria-label="この体重記録を削除" onclick="ui._swipeOpenKey=null;deleteWeight(\''+x.id+'\')">削除</button></div>'
  +'<div class="row rowtap swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'" onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}editWeight(\''+x.id+'\')" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'weight\',\''+x.id+'\')" ontouchcancel="rowSwipeCancel()"><span class="grow u-tal" ><b>'+x.kg+'kg</b><small>'+dateLabel(x.date)+'</small></span><span class="chev">›</span></div></div>'}).join("");
}
function editWeight(id){
 const x=byId(data.weights,id);if(!x)return;
 ui.weightForm={id:x.id,date:x.date,kg:x.kg};
 render();
}
function closeWeightSheet(){ui.weightForm=null;render()}
function weightSheetHTML(){
 const f=ui.weightForm;if(!f)return"";
 const inner='<label class="field"><span>日付</span><input type="date" id="wt-date" value="'+esc(f.date)+'"></label>'
  +'<label class="field"><span>体重（kg）</span><input type="text" inputmode="decimal" id="wt-kg" value="'+esc(f.kg)+'" oninput="formatWeightInput(this)"></label>'
  +'<p class="muted margin-bottom-4">733のように連続で打つと、73.3と自動で小数点が入ります。</p>'
  +'<button type="button" class="btn savebtn" onclick="saveWeightEdit()">保存</button>';
 return editSheetHTML("体重の記録を編集","closeWeightSheet()",inner,"deleteWeight('"+f.id+"')");
}
function saveWeightEdit(){
 const f=ui.weightForm;if(!f)return;
 const x=byId(data.weights,f.id);if(!x){ui.weightForm=null;render();return}
 const v=parseWeightValue($("wt-kg")?$("wt-kg").value:"");
 if(!v||v<20||v>300){alert("体重を正しく入力してください");return}
 const date=($("wt-date")?$("wt-date").value:"").trim();
 if(!validWeightDate(date)){alert("日付を正しく入力してください。未来の日付は記録できません。");return}
 const other=data.weights.find(w=>w.id!==f.id&&w.date===date);
 if(other&&date!==today()&&!cfm(dateLabel(date)+"には "+other.kg+"kg の記録があります。"+v+"kg に上書きして、元の記録を1件にまとめますか？",()=>saveWeightEdit()))return;
 if(other)data.weights=data.weights.filter(w=>w.id!==other.id);
 x.date=date;x.kg=v;
 data.weights.sort((a,b)=>a.date.localeCompare(b.date));
 ui.weightForm=null;
 markStage(45);save();toast("体重を修正しました");render();
}
function deleteWeight(id){
 const x=byId(data.weights,id);
 if(!confirmDelete(x?("体重記録 "+(isValidDateString(x.date)?dateLabel(x.date):"")+" "+x.kg+"kg"):"体重記録","その日の体重が消えます",false,()=>deleteWeight(id)))return;
 data.weights=data.weights.filter(x=>x.id!==id);
 if(ui.weightForm&&ui.weightForm.id===id)ui.weightForm=null;
 save();render();
}
/* ---------- 予定 ---------- */
function eraLabel(ds){const y=Number(ds.slice(0,4));if(y>=2019)return "令和"+(y-2018)+"年";if(y>=1989)return "平成"+(y-1988)+"年";return "昭和"+(y-1925)+"年"}
function stepOccurrence(s,d){
 const dt=parseD(d);
 if(s.repeat==="daily")dt.setDate(dt.getDate()+1);
 else if(s.repeat==="weekdays"){do{dt.setDate(dt.getDate()+1)}while(dt.getDay()===0||dt.getDay()===6)}
 else if(s.repeat==="weekly")dt.setDate(dt.getDate()+7);
 else if(s.repeat==="biweekly")dt.setDate(dt.getDate()+14);
 else if(s.repeat==="fourweekly")dt.setDate(dt.getDate()+28);
 else if(s.repeat==="monthly"){const anchor=Number(String(s.date||"").slice(8,10))||dt.getDate();const y=dt.getFullYear(),m=dt.getMonth()+1;const last=new Date(y,m+1,0).getDate();return dstr(new Date(y,m,Math.min(anchor,last)))}
 else if(s.repeat==="yearly"){const anchorM=Number(String(s.date||"").slice(5,7))||dt.getMonth()+1;const anchorD=Number(String(s.date||"").slice(8,10))||dt.getDate();const y=dt.getFullYear()+1;const last=new Date(y,anchorM,0).getDate();return dstr(new Date(y,anchorM-1,Math.min(anchorD,last)))}
 else return null;
 return dstr(dt);
}
function isOccurrenceDate(s,d){
 if(s.skipHolidays&&HOLIDAYS[d])return false;
 if(s.repeat==="weekdays"&&(parseD(d).getDay()===0||parseD(d).getDay()===6))return false;
 return true;
}
function nextOccurrence(s,from){
 if(s.deletedAt)return null;
 let d=s.date;const limit=addDays(from,800);
 for(let i=0;i<1200;i++){
  if(d>limit)return null;
  if(d>=from&&isOccurrenceDate(s,d))return d;
  if(s.repeat==="none")return null;
  const nd=stepOccurrence(s,d);
  if(!nd||nd<=d)return null;
  d=nd;
 }
 return null;
}
function occurrencesOn(date){
 return alive(data.schedules).filter(s=>nextOccurrence(s,date)===date)
  .map(s=>({sched:s,date})).sort((a,b)=>(a.sched.time||"99").localeCompare(b.sched.time||"99"));
}
/* 予定の回の終了日時。終日・時刻なしはその日の終わり、終了時刻なしは開始から1時間（nowNextSchedと同じ基準） */
function occurrenceEnd(o){
 const s=o.sched;
 const endD=s.endDate&&s.endDate>s.date?addDays(o.date,diffDays(s.date,s.endDate)):o.date;
 if(s.allDay||!s.time)return schedDateTime(addDays(endD,1),"00:00");
 if(s.endTime)return schedDateTime(endD,s.endTime);
 return new Date(schedDateTime(o.date,s.time).getTime()+60*60000);
}
function schedDone(s,date){return (s.doneDates||[]).includes(date)}
function countdownList(){
 const from=today(),until=addDays(from,366),out=[];
 for(const s of alive(data.schedules)){
  const cat=byId(data.schedCats,s.catId);
  if(!cat||!cat.countdown)continue;
  const d=nextOccurrence(s,from);
  if(d&&d<=until){
   out.push({sched:s,date:d,cat,done:schedDone(s,d)});
   /* 完了済みの回は表示に残し、繰り返しなら次の回も出す（「次：」は未完了を指す） */
   if(schedDone(s,d)&&s.repeat!=="none"){
    const nd=nextOccurrence(s,addDays(d,1));
    if(nd&&nd<=until)out.push({sched:s,date:nd,cat,done:schedDone(s,nd)});
   }
  }
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date)||((a.sched.time||"99").localeCompare(b.sched.time||"99")));
}
function schedColor(s){const cat=byId(data.schedCats,s.catId);return s.color||(cat?cat.color:"#8a99b0")}
function schedTimeText(o){
 const s=o.sched,endD=s.endDate&&s.endDate>s.date?addDays(o.date,diffDays(s.date,s.endDate)):"";
 let t=s.allDay?"終日":s.time?s.time+(s.endTime?"-"+s.endTime:""):"時刻なし";
 if(endD)t+="（〜"+(+endD.slice(5,7))+"/"+(+endD.slice(8,10))+"）";
 return t;
}
function schedRow(o){
 const s=o.sched;
 const done=(s.doneDates||[]).includes(o.date);
 const cat=byId(data.schedCats,s.catId);
 const swipeKey="sched:"+s.id+":"+o.date;
 return '<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="予定を編集" onclick="ui._swipeOpenKey=null;editSched(\''+s.id+'\')">編集</button><button type="button" class="swipe-act red" aria-label="この予定を削除" onclick="ui._swipeOpenKey=null;deleteSchedById(\''+s.id+'\')">削除</button></div>'
 +'<div class="row todoline2 swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+(done?" done scheddone":"")+'"'+lpAttrs("sched",s.id)+' ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'sched\',\''+s.id+'\',\''+o.date+'\')" ontouchcancel="rowSwipeCancel()">'
  +'<button type="button" class="todocheck'+(done?" done":"")+'" style="--checkc:'+schedColor(s)+'" aria-label="'+(done?"完了を取り消す":"完了にする")+'" '
  +'onclick="toggleDone(\''+s.id+"','"+o.date+"')\">"+(done?"✓":"")+"</button>"
  +'<span class="grow"><button type="button" class="todotap2" aria-label="予定を編集" onclick="editSched(\''+s.id+"')\">"
  +"<b>"+esc(s.title)+"</b>"
  +'<span class="duesmall">'+esc(schedTimeText(o))+(cat&&cat.name!=="ふつう"?"　"+esc(cat.name):"")
  +(()=>{const c=byId(data.contacts,s.contactId);return c?"　<button type=\"button\" class=\"chip\" onclick=\"event.stopPropagation();openContactDetail(\'"+c.id+"\')\">📇 "+esc(c.name)+"</button>"+(contactClosureWarning(c)?"　⚠️休業メモあり":""):""})()
  +(done?"　✓ 完了":"")+"</span></button></span>"
  +'<button type="button" class="sched-delbtn" aria-label="この予定を削除" onclick="deleteSchedById(\''+s.id+"')\">🗑</button></div></div>";
}
function openSchedDetail(id,date){
 const s=byId(data.schedules,id);if(!s||s.deletedAt)return;
 ui.schedDetail={id,date:date||s.date};ui.schedFormOpen=false;tab="schedule";render();window.scrollTo(0,0);
}
function closeSchedDetail(){ui.schedDetail=null;render();window.scrollTo(0,0)}
function fullDateLabel(ds){const d=parseD(ds);return d.getFullYear()+"年"+(d.getMonth()+1)+"月"+d.getDate()+"日（"+DOW[d.getDay()]+"）"}
function jpTime(t){if(!t)return"";const[h,m]=t.split(":").map(Number);return h+"時"+(m?m+"分":"")}
function schedDetailScreenHTML(){
 const d=ui.schedDetail,s=d&&byId(data.schedules,d.id);
 if(!s||s.deletedAt){ui.schedDetail=null;return scheduleHTML()}
 const cat=byId(data.schedCats,s.catId);
 const done=(s.doneDates||[]).includes(d.date);
 const endD=s.endDate&&s.endDate>s.date?addDays(d.date,diffDays(s.date,s.endDate)):"";
 const dateText=fullDateLabel(d.date)+(endD?" 〜 "+fullDateLabel(endD):"")+(HOLIDAYS[d.date]?"・🎌 "+HOLIDAYS[d.date]:"");
 const timeText=s.allDay?"終日":s.time?jpTime(s.time)+(s.endTime?"〜"+jpTime(s.endTime):""):"時刻なし";
 const repeatName={daily:"毎日",weekdays:"平日のみ",weekly:"毎週",biweekly:"2週間ごと",fourweekly:"4週間ごと",monthly:"毎月",yearly:"毎年"}[s.repeat]||"";
 let h=appHeadHTML({title:"予定の詳細",back:"closeSchedDetail()"});
 h+='<div class="card"><div class="scheddetail-head"><span class="schedbar" style="background:'+schedColor(s)+'"></span><div class="grow"><div class="scheddetail-title'+(done?" done-title":"")+'">'+esc(s.title)+'</div>'
  +'<div class="scheddetail-cat">'+(cat?esc(cat.name):"予定")+"</div></div></div>"
  +'<div class="scheddetail-row"><span>日付</span><b>'+esc(dateText)+"</b></div>"
  +'<div class="scheddetail-row"><span>時間</span><b>'+esc(timeText)+"</b></div>"
  +'<div class="scheddetail-row"><span>状態</span><b>'+(done?"完了":"未完了")+"</b></div>";
 if(repeatName)h+='<div class="scheddetail-row"><span>繰り返し</span><b>'+esc(repeatName)+(s.skipHolidays?"（祭日は表示しない）":"")+"</b></div>";
 const contact=byId(data.contacts,s.contactId);
 if(contact)h+='<div class="scheddetail-row"><span>連絡先</span><b>'+esc(contact.name)+"</b></div>";
 if(contact&&contactClosureWarning(contact))h+='<div class="banner">'+esc(contactClosureWarning(contact))+"</div>";
 if(s.memo)h+='<div class="scheddetail-row"><span>メモ</span><b>'+esc(s.memo)+"</b></div>";
 h+="</div>";
 h+='<button type="button" class="btn primary full" onclick="toggleDone(\''+s.id+"','"+d.date+"')\">"+(done?"✓ 完了を取り消す":"✓ 完了にする")+"</button>";
 h+='<button type="button" class="btn full" onclick="editSched(\''+s.id+"')\">編集する</button>";
 h+='<button type="button" class="btn full" onclick="deleteSchedById(\''+s.id+"')\">削除</button>";
 return h;
}
function toggleDone(id,date){
 const s=byId(data.schedules,id);if(!s)return;s.doneDates=s.doneDates||[];
 const i=s.doneDates.indexOf(date);
 if(i>=0)s.doneDates.splice(i,1);else{s.doneDates.push(date);markStage(5)}
 save();syncScheduleNotify(s);render();
 if(i<0)undoCompleteToast("完了にしました",{kind:"sched",id,date});
}
/* ---------- v5.5.0: Todoと予定の相互連動 ---------- */
/* ---------- v6.2.0: メモ・Todo一体化（期限つきメモはTodoにも出る） ---------- */
function isMemoTodoId(id){return typeof id==="string"&&id.startsWith("memo:")}
function noteDueValid(n){return !!n&&typeof n.due==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(n.due)}
function allTodoItems(){return []}
function clearMemoDue(id){
 const n=byId(data.notes,id);if(!n)return;
 if(n.locked){toast("ロック中のメモです。メモを開いて解除してください");return}
 n.due="";n.dueTime="";n.todoDone=false;n.updatedAt=Date.now();
 save();toast("期限を外しました（Todoから消えます）");render();
}
function todosForDay(date){
 const t=today();
 return sortTodos(allTodoItems().filter(x=>!x.done&&x.due&&(date===t?x.due<=t:x.due===date)));
}
function daySectionsHTML(date,occ,showEmpty){
 const todos=todosForDay(date);
 let h="";
 if(occ.length||showEmpty){
  h+='<div class="daysec sched">予定<span class="cnt">'+occ.length+'件</span></div>';
  if(occ.length){
   let seenDone=false,boundaryDone=false;
   h+=occ.map(o=>{
    const done=schedDone(o.sched,o.date);
    let line="";
    if(done)seenDone=true;
    else if(seenDone&&!boundaryDone){line='<div class="sched-boundary" role="separator" aria-label="完了済みとこれからの予定の境界"></div>';boundaryDone=true}
    return line+schedRow(o);
   }).join("");
  }else h+='<p class="muted margin-6-2">予定はありません。</p>';
 }
 if(todos.length||showEmpty){
  h+='<div class="daysec todo">Todo（期限）<span class="cnt">'+todos.length+'件</span></div>';
  h+=todos.length?"":'<p class="muted margin-6-2">期限のTodoはありません。</p>';
 }
 return h;
}
function relDayLabel(date){
 const days=diffDays(today(),date);
 return days===0?"今日":days===1?"明日":days===2?"明後日":"あと"+days+"日";
}
function schedDateTime(date,time){const d=parseD(date);if(time){const[a,b]=time.split(":").map(Number);d.setHours(a,b||0,0,0)}return d}
function nowNextSched(){
 const now=new Date();let ongoing=null,next=null;
 for(const s of alive(data.schedules)){
  for(const from of [today(),addDays(today(),1)]){
   const d=nextOccurrence(s,from);if(!d||schedDone(s,d))continue;
   const start=schedDateTime(d,s.time||"00:00");
   const endD=s.endDate&&s.endDate>s.date?addDays(d,diffDays(s.date,s.endDate)):d;
   const end=s.allDay?schedDateTime(addDays(endD,1),"00:00"):s.endTime?schedDateTime(endD,s.endTime):new Date(start.getTime()+60*60000);
   if(!s.allDay&&s.time&&start<=now&&now<end){if(!ongoing||start>ongoing.start)ongoing={sched:s,date:d,start,end}}
   else if(start>now){if(!next||start<next.start)next={sched:s,date:d,start,end}}
  }
 }
 return{ongoing,next};
}
function nowCardHTML(){
 const now=new Date();
 const{ongoing,next}=nowNextSched();
 let h='<div class="nowcard" role="button" tabindex="0" onclick="go(\'schedule\')"><div class="nowrow"><span class="nowlabel">NOW</span></div>';
 if(ongoing){
  const cat=byId(data.schedCats,ongoing.sched.catId);
  const remainMins=Math.max(0,Math.ceil((ongoing.end-now)/60000));
  const remain=remainMins>=1440?Math.floor(remainMins/1440)+"日"+Math.floor(remainMins%1440/60)+"時間":remainMins>=60?Math.floor(remainMins/60)+"時間"+(remainMins%60)+"分":remainMins+"分";
    h+='<div class="row-center-12"><button type="button" class="todocheck" style="--checkc:'+schedColor(ongoing.sched)+'" aria-label="完了にする" onclick="toggleDone(\''+ongoing.sched.id+"','"+ongoing.date+'\')"></button><div class="nowtitle u-flex1" >'+esc(ongoing.sched.title)+'</div><button type="button" class="rowtrash" aria-label="ゴミ箱へ" onclick="deleteSchedById(\''+ongoing.sched.id+'\')">🗑</button></div>' 
   +'<div class="nextbox">いまの予定です（あと'+remain+'）　'
   +(ongoing.sched.time||"")+(ongoing.sched.endTime?"〜"+ongoing.sched.endTime:"")+'</div>';
 }else{
  h+='<div class="nowtitle freetime">FREETIME</div>';
  if(next){
   const mins=Math.max(0,Math.round((next.start-now)/60000));
   const wait=mins>=1440?Math.floor(mins/1440)+"日"+Math.floor(mins%1440/60)+"時間":Math.floor(mins/60)+"時間"+(mins%60)+"分";
   h+='<div class="nextbox">次の予定（あと'+wait+'）<br><b>'+esc(next.sched.title)+'　です</b><br>'
    +dateLabel(next.date)+(next.sched.time?"　"+next.sched.time+(next.sched.endTime?"〜"+next.sched.endTime:""):"")+'</div>';
  }else h+='<div class="nextbox">次の予定はありません</div>';
 }
 return h+"</div>";
}
function schedRangeDates(range){
 if(range==="today")return[today()];
 if(range==="tomorrow")return[addDays(today(),1)];
 if(range==="week")return[...Array(7)].map((_,i)=>addDays(today(),i));
 const base=range==="month"?today():addDays(today().slice(0,8)+"01",32);
 const ym=base.slice(0,7);const[y,m]=ym.split("-").map(Number);
 const last=new Date(y,m,0).getDate();
 return[...Array(last)].map((_,i)=>ym+"-"+String(i+1).padStart(2,"0")).filter(x=>range!=="month"||x>=today());
}
function schedTrashHTML(){
 const items=data.schedules.filter(x=>x.deletedAt)
  .sort((a,b)=>String(b.deletedAt).localeCompare(String(a.deletedAt)));
 let h='<div class="todo-subbar"><button class="btn" onclick="ui.schedView=\'list\';render()">‹ 戻る</button>'
  +'<b>ゴミ箱 '+items.length+"件</b>"
  +(items.length?'<button class="btn" onclick="purgeAllSchedTrash()">全部削除</button>':"")+"</div>"
  +'<p class="muted">削除から30日たつと、自動で完全に削除されます。</p>'
  +(items.length?trashSelBarHTML("sched",items.length):"")+'<div class="todo-list">';
 if(!items.length)h+=emptyHTML("ゴミ箱は空です。");
 for(const x of items){
  const selKey="sched:sched:"+x.id;
  const swipeKey="strash:"+x.id;
  h+='<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="戻す" onclick="ui._swipeOpenKey=null;restoreSched(\''+x.id+'\')">戻す</button><button type="button" class="swipe-act red" aria-label="完全に削除" onclick="ui._swipeOpenKey=null;purgeSched(\''+x.id+'\')">削除</button></div>'
   +'<div class="row todoline2 swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'strash\',\''+x.id+'\')" ontouchcancel="rowSwipeCancel()"><input type="checkbox" class="trash-check" aria-label="選ぶ" '+(trashSelData()[selKey]?"checked":"")+' onchange="toggleTrashSel(\''+selKey+'\',this.checked)"><span class="grow u-tal" ><b>'+esc(x.title)+"</b>"
   +'<span class="duesmall">'+esc(String(x.deletedAt).slice(0,10))+" に削除</span></span>"
   +'<span class="todoacts"><button class="btn" onclick="restoreSched(\''+x.id+'\')">戻す</button>'
   +'<button class="btn" onclick="purgeSched(\''+x.id+'\')">完全に削除</button></span></div></div>';
 }
 return h+"</div>";
}
function restoreSched(id){const x=byId(data.schedules,id);if(!x)return;x.deletedAt=null;markStage(6);save();syncScheduleNotify(x);toast("復元しました");render()}
function purgeAllSchedTrash(){
 const n=data.schedules.filter(x=>x.deletedAt).length;
 if(!n){toast("ゴミ箱は空です");return}
 if(!cfm("ゴミ箱の予定 "+n+"件を全部完全に削除しますか？\n元に戻せません。",()=>purgeAllSchedTrash()))return;
 const _purged=data.schedules.filter(x=>x.deletedAt);
 data.schedules=data.schedules.filter(x=>!x.deletedAt);
 _purged.forEach(x=>syncScheduleNotify(x));
 save();toast("ゴミ箱を全部削除しました");render();
}
function purgeSched(id){
 const x=byId(data.schedules,id);if(!x)return;
 if(!cfm("「"+x.title+"」を完全に削除しますか？元に戻せません。",()=>purgeSched(id)))return;
 const _px=byId(data.schedules,id);
 data.schedules=data.schedules.filter(y=>y.id!==id);markStage(7);save();if(_px)syncScheduleNotify(_px);render();
}
/* ===== 画面: 予定 ===== */
