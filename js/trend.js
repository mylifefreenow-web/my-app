function trendHTML(){
 const n=ui.trendDays||7;
 const o=balanceOn(today()),plan=goalPlan(today()),wt=weightTrend(n),f=trendFindings(n);
 const goal=Number(data.profile.goalWeight)||null;
 let h=headerHTML("✨ 傾向と対策");
 h+='<button class="btn" onclick="go(\'home\')">‹ 戻る</button>';
 h+='<div class="card accent u-mt12" ><h2 class="h2 u-fs22" >傾向と対策'+helpBtn("trend")+'</h2>'+helpBox("trend")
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
 h+='<details class="acc" open><summary>今日のカロリー収支</summary><div class="inner">'+helpBtn("balance")+helpBox("balance");
 if(o.ready){
  h+=calorieBalanceHTML(o);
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
 h+='<div class="seg">'+[7,30].map(d=>'<button class="seg-btn'+(n===d?" on":"")+'" onclick="ui.trendDays='+d+';render()">直近'+d+"日</button>").join("")+"</div>";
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
  '<button type="button" class="seg-btn'+(x[0]===per[0]?" on":"")+'" onclick="ui.weightPeriod=\''+x[0]+'\';render()">'+x[1]+'</button>').join("")+"</div>";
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
 if(!v||v<20||v>300){toast("体重を正しく入力してください");return}
 const dateId=weightDateInputId(id);
 const dateEl=dateId?$(dateId):null;
 const date=dateEl?dateEl.value:today();
 if(!validWeightDate(date)){toast("日付を正しく選んでください。未来の日付は記録できません。");return}
 const ex=data.weights.find(x=>x.date===date);
 if(ex&&ex.kg!==v&&date!==today()&&!cfm(dateLabel(date)+"には "+ex.kg+"kg の記録があります。"+v+"kg に上書きしますか？",()=>addWeight(inputId)))return;
 if(ex)ex.kg=v;else data.weights.push({id:uid(),date,kg:v});
 data.weights.sort((a,b)=>a.date.localeCompare(b.date));
 save();celebrate(date===today()?"体重を記録しました":dateLabel(date)+"の体重を記録しました");render();
}
function weightListHTML(limit){
 const w=[...data.weights].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,limit||14);
 if(!w.length)return '<p class="muted">体重の記録はまだありません。毎日入力するとグラフになります。</p>';
 return w.map(x=>{const swipeKey="weight:"+x.id;
  return '<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="体重を編集" onclick="ui._swipeOpenKey=null;editWeight(\''+x.id+'\')">編集</button><button type="button" class="swipe-act red" aria-label="この体重記録を削除" onclick="ui._swipeOpenKey=null;deleteWeight(\''+x.id+'\')">削除</button></div>'
  +'<button type="button" class="row rowtap swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'" onclick="if(ui._swipeOpenKey){ui._swipeOpenKey=null;render();return}editWeight(\''+x.id+'\')" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'weight\',\''+x.id+'\')" ontouchcancel="rowSwipeCancel()"><span class="grow u-tal" ><b>'+x.kg+'kg</b><small>'+dateLabel(x.date)+'</small></span><span class="chev">›</span></button></div>'}).join("");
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
 if(!v||v<20||v>300){toast("体重を正しく入力してください");return}
 const date=($("wt-date")?$("wt-date").value:"").trim();
 if(!validWeightDate(date)){toast("日付を正しく入力してください。未来の日付は記録できません。");return}
 const other=data.weights.find(w=>w.id!==f.id&&w.date===date);
 if(other&&date!==today()&&!cfm(dateLabel(date)+"には "+other.kg+"kg の記録があります。"+v+"kg に上書きして、元の記録を1件にまとめますか？",()=>saveWeightEdit()))return;
 if(other)data.weights=data.weights.filter(w=>w.id!==other.id);
 x.date=date;x.kg=v;
 data.weights.sort((a,b)=>a.date.localeCompare(b.date));
 ui.weightForm=null;
 save();toast("体重を修正しました");render();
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
 +'<div class="row schedline2 swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+(done?" done scheddone":"")+'"'+lpAttrs("sched",s.id)+' ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'sched\',\''+s.id+'\',\''+o.date+'\')" ontouchcancel="rowSwipeCancel()">'
  +schedCheckHTML(done,schedColor(s),done?"完了を取り消す":"完了にする","toggleDone('"+s.id+"','"+o.date+"')")
  +'<span class="grow"><button type="button" class="schedtap2" aria-label="予定を編集" onclick="editSched(\''+s.id+"')\">"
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
 if(i>=0)s.doneDates.splice(i,1);else{s.doneDates.push(date)}
 save();syncScheduleNotify(s);render();
 if(i<0)undoCompleteToast("完了にしました",{kind:"sched",id,date});
}
function daySectionsHTML(date,occ,showEmpty){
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
    h+='<div class="row-center-12">'+schedCheckHTML(false,schedColor(ongoing.sched),"完了にする","toggleDone('"+ongoing.sched.id+"','"+ongoing.date+"')")+'<div class="nowtitle u-flex1" >'+esc(ongoing.sched.title)+'</div><button type="button" class="rowtrash" aria-label="ゴミ箱へ" onclick="deleteSchedById(\''+ongoing.sched.id+'\')">🗑</button></div>' 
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
 let h='<div class="sched-subbar"><button class="btn" onclick="ui.schedView=\'list\';render()">‹ 戻る</button>'
  +'<b>ゴミ箱 '+items.length+"件</b>"
  +(items.length?'<button class="btn" onclick="purgeAllSchedTrash()">全部削除</button>':"")+"</div>"
  +'<p class="muted">削除から30日たつと、自動で完全に削除されます。</p>'
  +(items.length?trashSelBarHTML("sched",items.length):"")+'<div class="sched-list">';
 if(!items.length)h+=emptyHTML("ゴミ箱は空です。");
 for(const x of items){
  const selKey="sched:sched:"+x.id;
  const swipeKey="strash:"+x.id;
  h+='<div class="swipe-wrap"><div class="swipe-actions"><button type="button" class="swipe-act gray" aria-label="戻す" onclick="ui._swipeOpenKey=null;restoreSched(\''+x.id+'\')">戻す</button><button type="button" class="swipe-act red" aria-label="完全に削除" onclick="ui._swipeOpenKey=null;purgeSched(\''+x.id+'\')">削除</button></div>'
   +'<div class="row schedline2 swipe-front'+(ui._swipeOpenKey===swipeKey?" swipe-open":"")+'" ontouchstart="rowSwipeStart(event)" ontouchmove="rowSwipeMove(event)" ontouchend="rowSwipeEnd(event,\'strash\',\''+x.id+'\')" ontouchcancel="rowSwipeCancel()"><input type="checkbox" class="trash-check" aria-label="選ぶ" '+(trashSelData()[selKey]?"checked":"")+' onchange="toggleTrashSel(\''+selKey+'\',this.checked)"><span class="grow u-tal" ><b>'+esc(x.title)+"</b>"
   +'<span class="duesmall">'+esc(String(x.deletedAt).slice(0,10))+" に削除</span></span>"
   +'<span class="schedacts"><button class="btn" onclick="restoreSched(\''+x.id+'\')">戻す</button>'
   +'<button class="btn" onclick="purgeSched(\''+x.id+'\')">完全に削除</button></span></div></div>';
 }
 return h+"</div>";
}
function restoreSched(id){const x=byId(data.schedules,id);if(!x)return;x.deletedAt=null;save();syncScheduleNotify(x);toast("復元しました");render()}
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
 data.schedules=data.schedules.filter(y=>y.id!==id);save();if(_px)syncScheduleNotify(_px);render();
}
/* ===== 画面: 予定 ===== */
/* パスワード保管庫（予備用）。中身は暗号化して保存し、マスター入力なしで自動で開く。
   鍵材料は端末内だけに別保存し、記録データとバックアップには入れない。
   旧方式の暗号文は壊さず、開けた時点で新方式へ移行する。 */
let _vaultKey=null,_vaultItems=null,_vaultCats=null,_vaultTags=null,_vaultFail=0,_vaultWaitUntil=0,_vaultAutoTried="",_vaultNeedsLegacy=false,_vaultDeviceMissing=false,_vaultOpenFailed=false;
const VAULT_DEFAULT_TAGS=[["一時的","#2E9E5B"],["古い","#8E8E93"],["よく使う","#007AFF"],["重要","#FF3B30"],["共有中","#FF9500"]];
function vaultEnc(s){return encodeURIComponent(s).replace(/'/g,'%27')}
const VAULT_CAT_ICONS={"すべて":["🗂","#8E8E93"],"銀行":["🏦","#007AFF"],"SNS":["💬","#AF52DE"],"ショッピング":["🛍","#FF9500"],"通信・電話":["📱","#30B0C7"],"飲食店・店舗":["🍽","#FF3B30"],"公共・行政":["🏛","#5856D6"],"サブスク・娯楽":["🎬","#FF2D55"],"カード・決済":["💳","#636366"],"その他":["🔖","#A2845E"]};
const VAULT_DEFAULT_CATS=["銀行","SNS","ショッピング","通信・電話","飲食店・店舗","公共・行政","サブスク・娯楽","カード・決済","その他"];
function vaultB64(buf){return btoa(String.fromCharCode(...new Uint8Array(buf)))}
function vaultUnb64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
async function vaultDerive(master,salt){
 const km=await crypto.subtle.importKey("raw",new TextEncoder().encode(master||""),"PBKDF2",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:210000,hash:"SHA-256"},km,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
function vaultDeviceSecret(create){
 try{
  let v=localStorage.getItem(STORAGE_KEYS.vaultDeviceKey)||"";
  if(!v&&create){v=vaultB64(crypto.getRandomValues(new Uint8Array(32)));localStorage.setItem(STORAGE_KEYS.vaultDeviceKey,v)}
  return v;
 }catch(e){return ""}
}
async function vaultSave(){
 if(!_vaultKey||!data.vault||!data.vault.salt)return false; /* v893: 鍵やsaltが無い時は無言で成功扱いせず、既存の暗号文を上書きしない */
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const plain=new TextEncoder().encode(JSON.stringify({items:_vaultItems,cats:_vaultCats,tags:_vaultTags||[]}));
 const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},_vaultKey,plain);
 const mode=data.vault.mode==="device"?"device":undefined;
 data.vault={v:mode?2:(data.vault.v||1),...(mode?{mode}:{}),salt:data.vault.salt,iv:vaultB64(iv),cipher:vaultB64(cipher),masterSet:mode?false:!!data.vault.masterSet};
 return save();
}
async function vaultMigrateToDevice(legacyKey){
 /* 開けた旧暗号文を、端末内だけの鍵材料で暗号化し直す。失敗したら旧暗号文と旧鍵へ戻す（鍵だけ新しい方式のまま残すと次の保存で開けなくなる）。 */
 const before=data.vault;
 const secret=vaultDeviceSecret(true);
 if(!secret)return false;
 try{
  _vaultKey=await vaultDerive(secret,vaultUnb64(before.salt));
  data.vault={v:2,mode:"device",salt:before.salt,masterSet:false};
  if(!await vaultSave())throw new Error("migrate-save");
  _vaultNeedsLegacy=false;_vaultDeviceMissing=false;_vaultOpenFailed=false;return true;
 }catch(e){data.vault=before;_vaultKey=legacyKey||null;return false}
}
async function vaultUnlock(master){
 master=master||"";
 const now=Date.now();
 if(master&&now<_vaultWaitUntil){toast("少し待ってから試してね");return false}
 try{
  if(data.vault&&(!data.vault.cipher||!data.vault.salt))throw new Error("vault-incomplete"); /* v893: 欠けた保管庫を空で初期化して上書きしない */
  if(!data.vault){
   const secret=vaultDeviceSecret(true);
   if(!secret)throw new Error("vault-device-key");
   const salt=crypto.getRandomValues(new Uint8Array(16));
   _vaultKey=await vaultDerive(secret,salt);
   _vaultItems=[];_vaultCats=[...VAULT_DEFAULT_CATS];_vaultTags=[];
   data.vault={v:2,mode:"device",salt:vaultB64(salt),masterSet:false};
   if(!await vaultSave()){_vaultKey=null;_vaultItems=null;_vaultCats=null;_vaultTags=null;data.vault=null;return false} /* 保存できていないのに開錠成功にしない */
   _vaultFail=0;_vaultNeedsLegacy=false;_vaultDeviceMissing=false;_vaultOpenFailed=false;return true;
  }
  let plain=null,legacyOpened=false;
  if(data.vault.mode==="device"){
   const secret=vaultDeviceSecret(false);
   if(!secret){_vaultDeviceMissing=true;_vaultKey=null;return false} /* 別端末・鍵材料なしでは開けない。暗号文は上書きしない */
   _vaultKey=await vaultDerive(secret,vaultUnb64(data.vault.salt));
   plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:vaultUnb64(data.vault.iv)},_vaultKey,vaultUnb64(data.vault.cipher));
  }else{
   const candidates=data.vault.masterSet?(master?[master]:[]):[master,"","null"].filter((x,i,a)=>a.indexOf(x)===i);
   if(!candidates.length){_vaultNeedsLegacy=true;_vaultKey=null;return false} /* 旧方式は初回だけ旧入力で開けて移行する */
   for(const cand of candidates){
    try{
     _vaultKey=await vaultDerive(cand,vaultUnb64(data.vault.salt));
     plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:vaultUnb64(data.vault.iv)},_vaultKey,vaultUnb64(data.vault.cipher));
     legacyOpened=true;break;
    }catch(e){plain=null}
   }
   if(!plain)throw new Error("decrypt");
  }
  const obj=JSON.parse(new TextDecoder().decode(plain));
  if(!Array.isArray(obj.items))throw new Error("vault-items"); /* v893: items欠落を空で上書きしない */
  _vaultItems=obj.items;_vaultCats=(Array.isArray(obj.cats)?obj.cats:[...VAULT_DEFAULT_CATS]).slice().sort((a,b)=>VAULT_DEFAULT_CATS.indexOf(a)-VAULT_DEFAULT_CATS.indexOf(b));
  _vaultTags=obj.tags||[];
  _vaultFail=0;_vaultDeviceMissing=false;_vaultOpenFailed=false;
  if(legacyOpened)await vaultMigrateToDevice(_vaultKey); /* 移行できなくても開けた中身は使え、旧暗号文は残る */
  return true;
 }catch(e){
  _vaultKey=null;
  if(!master&&!_vaultNeedsLegacy&&!_vaultDeviceMissing)_vaultOpenFailed=true; /* v943: 開けない時は「開いています…」で止めず理由と再試行を出す */
  if(master){_vaultFail++;if(_vaultFail>=4)_vaultWaitUntil=Date.now()+Math.min(60000,(_vaultFail-3)*15000)}
  return false;
 }
}
function vaultAutoOpen(){
 if(_vaultItems||typeof tab==="undefined"||tab!=="vault")return;
 const sig=data.vault?String(data.vault.mode||"legacy")+":"+(data.vault.iv||"")+":"+(data.vault.cipher||"").length:"new";
 if(_vaultAutoTried===sig)return;
 _vaultAutoTried=sig;
 setTimeout(async()=>{const ok=await vaultUnlock();if(ok&&typeof tab!=="undefined"&&tab==="vault")render();else if(!ok&&typeof tab!=="undefined"&&tab==="vault")render()},0);
}
function vaultLock(){_vaultOpenFailed=false;_vaultKey=null;_vaultItems=null;_vaultCats=null;_vaultTags=null;_vaultAutoTried="";ui.vaultOpen=null;ui.vaultEdit=null;ui.vaultPick=null;ui.vaultTab=null;ui.vaultTrash=false;ui.vaultFav=false;ui.vaultQ='';ui.vaultCatOpen=null;ui.vaultTagOpen=null;ui.vaultSelect=false;ui.vaultSel=null;ui.vaultCatEdit=false;ui.vaultTagEdit=false}
function vaultGen(len,symbols){
 const chars="abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789"+(symbols?"!@#$%&*+-=?":"");
 const a=crypto.getRandomValues(new Uint32Array(len||16));
 return [...a].map(n=>chars[n%chars.length]).join("");
}
function vaultCopy(text){
 navigator.clipboard?.writeText(text);toast("コピーしました");
 setTimeout(()=>{navigator.clipboard?.readText().then(t=>{if(t===text)navigator.clipboard.writeText("")}).catch(()=>{})},60000);
}
function vaultCatIcon(c){const p={"銀行": '<path d="M3 9l9-6 9 6M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18"/>', "SNS": '<path d="M4 5h16v11H9l-5 4z"/>', "ショッピング": '<path d="M6 8h12l-1 12H7zM9 8a3 3 0 0 1 6 0"/>', "通信・電話": '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>', "飲食店・店舗": '<path d="M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10"/>', "公共・行政": '<path d="M3 21h18M5 21V10M9.5 21V10M14.5 21V10M19 21V10M3 10l9-7 9 7z"/>', "サブスク・娯楽": '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M8 6l3 4M14 6l3 4"/>', "カード・決済": '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>', "その他": '<path d="M4 4h7l9 9-7 7-9-9z"/><circle cx="8" cy="8" r="1.5"/>',"ウェブ・アプリ":'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',"銀行口座":'<path d="M3 9l9-6 9 6M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18"/>',"カード":'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>',"メール":'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',"暗証番号":'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l2 2"/>',"会員番号":'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',"サブスクリプション":'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>',"Wi-Fi":'<path d="M5 10a10 10 0 0 1 14 0M8 13a6 6 0 0 1 8 0"/><circle cx="12" cy="17" r="1"/>',"クラウドサービス":'<path d="M7 18a4 4 0 1 1 1-8 6 6 0 0 1 11 2 3 3 0 0 1-1 6z"/>',"銀行":'<path d="M3 9l9-6 9 6M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18"/>',"クレジットカード":'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>',"モバイルアプリ":'<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',"業務ツール":'<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2M3 13h18"/>'}[c]||"";const col={"銀行": "#007AFF", "SNS": "#AF52DE", "ショッピング": "#FF9500", "通信・電話": "#30B0C7", "飲食店・店舗": "#FF3B30", "公共・行政": "#5856D6", "サブスク・娯楽": "#FF2D55", "カード・決済": "#636366", "その他": "#A2845E","ウェブ・アプリ":"#007AFF","銀行口座":"#007AFF","カード":"#636366","メール":"#FF9500","暗証番号":"#FF2D55","会員番号":"#30B0C7","サブスクリプション":"#FF2D55","Wi-Fi":"#30B0C7","クラウドサービス":"#5856D6","クレジットカード":"#636366","モバイルアプリ":"#8E8E93","業務ツール":"#5856D6"}[c]||"#8E8E93";return '<span class="vault-cat-icon" style="background:'+col+'"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg></span>'}
function vaultSearchInput(el){ui.vaultQ=el.value;ui._vaultQSel=[el.selectionStart,el.selectionEnd];if(ui._vaultComposing)return;clearTimeout(window._vq);window._vq=setTimeout(()=>{if(ui._vaultComposing)return;render();const e=document.querySelector('.vault-list-card input[type=search]');if(e){e.focus();const s=ui._vaultQSel||[e.value.length,e.value.length];try{e.setSelectionRange(Math.min(s[0],e.value.length),Math.min(s[1],e.value.length))}catch(err){}}},300)}
function vaultNavHTML(){
 return '<div class="vault-nav">'
 +'<button type="button" class="vault-nav-btn'+(!ui.vaultTab&&!ui.vaultFav&&!ui.vaultTrash?" on":"")+'" onclick="ui.vaultTab=null;ui.vaultFav=false;ui.vaultTrash=false;ui.vaultCat=\'すべて\';render();window.scrollTo(0,0)"><span>🔑</span>パスワード</button>'
 +'<button type="button" class="vault-nav-btn'+(ui.vaultFav?" on":"")+'" onclick="ui.vaultCatOpen=null;ui.vaultTagOpen=null;ui.vaultTab=null;ui.vaultFav=true;render();window.scrollTo(0,0)"><span>☆</span>お気に入り</button>'
 +'<button type="button" class="vault-nav-btn'+(ui.vaultTab==="cat"?" on":"")+'" onclick="ui.vaultTab=\'cat\';ui.vaultFav=false;render();window.scrollTo(0,0)"><span>📁</span>カテゴリ</button>'
 +'<button type="button" class="vault-nav-btn'+(ui.vaultTab==="tag"?" on":"")+'" onclick="ui.vaultTab=\'tag\';ui.vaultFav=false;render();window.scrollTo(0,0)"><span>🏷</span>タグ</button>'
 +'<button type="button" class="vault-nav-btn'+(ui.vaultTab==="set"?" on":"")+'" onclick="ui.vaultTab=\'set\';ui.vaultFav=false;render()"><span>⚙</span>設定</button>'
 +'<button type="button" class="vault-nav-btn'+(ui.vaultTrash?" on":"")+'" onclick="ui.vaultCatOpen=null;ui.vaultTagOpen=null;ui.vaultTab=null;ui.vaultFav=false;ui.vaultTrash=true;render();window.scrollTo(0,0)"><span>🗑</span>ゴミ箱</button></div>';
}

/* v869: カテゴリ／タグ編集・選択の中身 */
function vaultAllTags(){const hidden=new Set((_vaultTags||[]).filter(g=>g.startsWith("!")).map(g=>g.slice(1)));const seen=new Set();const out=[];[...VAULT_DEFAULT_TAGS,...(_vaultTags||[]).filter(g=>!g.startsWith("!")).map(g=>[g,"#007AFF"]),..._vaultItems.flatMap(x=>(x.tags||[]).map(g=>[g,"#007AFF"]))].forEach(a=>{if(a[0]&&!hidden.has(a[0])&&!seen.has(a[0])){seen.add(a[0]);out.push(a)}});return out}
function vaultSelHas(kind,key){return ((ui.vaultSel&&ui.vaultSel[kind])||[]).includes(key)}
function vaultSelToggle(kind,key){ui.vaultSel=ui.vaultSel||{};const a=ui.vaultSel[kind]=ui.vaultSel[kind]||[];const i=a.indexOf(key);if(i>=0)a.splice(i,1);else a.push(key);render()}
function vaultSelClear(kind){ui.vaultSel=ui.vaultSel||{};ui.vaultSel[kind]=[]}
function vaultRenameCat(old){openTextPrompt({title:"カテゴリ名を変更",fields:[{id:"name",label:"カテゴリ名",value:old}]},async vals=>{if(!vals){render();return}const n=(vals.name||"").trim();if(!n||n===old){render();return}if(_vaultCats.includes(n)){toast("同じ名前があるよ");render();return}_vaultCats=_vaultCats.map(c=>c===old?n:c);_vaultItems.forEach(x=>{if(x.cat===old)x.cat=n});if(ui.vaultCat===old)ui.vaultCat=n;await vaultSave();toast("変更しました");render()})}
async function vaultDeleteCat(c){const n=_vaultItems.filter(x=>!x.deletedAt&&x.cat===c).length;if(!cfm("カテゴリ「"+c+"」を削除しますか？\n中の"+n+"件は「その他」へ移ります。",()=>vaultDeleteCat(c)))return;_vaultCats=_vaultCats.filter(x=>x!==c);const dest=_vaultCats.includes("その他")?"その他":(_vaultCats[0]||"");_vaultItems.forEach(x=>{if(x.cat===c)x.cat=dest});if(ui.vaultCat===c)ui.vaultCat="すべて";vaultSelClear("cat");await vaultSave();toast("削除しました");render()}
async function vaultMoveCat(c,dir){const i=_vaultCats.indexOf(c),j=i+dir;if(i<0||j<0||j>=_vaultCats.length)return;[_vaultCats[i],_vaultCats[j]]=[_vaultCats[j],_vaultCats[i]];await vaultSave();render()}
function vaultRenameTag(old){openTextPrompt({title:"タグ名を変更",fields:[{id:"name",label:"タグ名",value:old}]},async vals=>{if(!vals){render();return}const n=(vals.name||"").trim();if(!n||n===old){render();return}if(vaultAllTags().some(a=>a[0]===n)){toast("同じ名前があるよ");render();return}_vaultTags=(_vaultTags||[]).filter(g=>g!==old&&g!=="!"+n);if(VAULT_DEFAULT_TAGS.some(a=>a[0]===old))_vaultTags.push("!"+old);if(!_vaultTags.includes(n))_vaultTags.push(n);_vaultItems.forEach(x=>{x.tags=(x.tags||[]).map(g=>g===old?n:g)});await vaultSave();toast("変更しました");render()})}
async function vaultDeleteTag(g){const n=_vaultItems.filter(x=>!x.deletedAt&&(x.tags||[]).includes(g)).length;if(!cfm("タグ「"+g+"」を削除しますか？\n"+n+"件から外れます。",()=>vaultDeleteTag(g)))return;_vaultTags=(_vaultTags||[]).filter(x=>x!==g);if(VAULT_DEFAULT_TAGS.some(a=>a[0]===g)&&!_vaultTags.includes("!"+g))_vaultTags.push("!"+g);_vaultItems.forEach(x=>{x.tags=(x.tags||[]).filter(t=>t!==g)});vaultSelClear("tag");await vaultSave();toast("削除しました");render()}
async function vaultBulkDeleteCats(){const sel=[...((ui.vaultSel||{}).cat||[])];if(!sel.length){toast("選んでね");return}if(!cfm(sel.length+"個のカテゴリを削除しますか？\n中の項目は残りのカテゴリへ移ります。",()=>vaultBulkDeleteCats()))return;_vaultCats=_vaultCats.filter(c=>!sel.includes(c));const dest=_vaultCats.includes("その他")?"その他":(_vaultCats[0]||"");_vaultItems.forEach(x=>{if(sel.includes(x.cat))x.cat=dest});ui.vaultCat="すべて";vaultSelClear("cat");ui.vaultSelect=false;await vaultSave();toast("削除しました");render()}
async function vaultBulkDeleteTags(){const sel=[...((ui.vaultSel||{}).tag||[])];if(!sel.length){toast("選んでね");return}if(!cfm(sel.length+"個のタグを削除しますか？",()=>vaultBulkDeleteTags()))return;for(const g of sel){_vaultTags=(_vaultTags||[]).filter(x=>x!==g);if(VAULT_DEFAULT_TAGS.some(a=>a[0]===g)&&!_vaultTags.includes("!"+g))_vaultTags.push("!"+g);_vaultItems.forEach(x=>{x.tags=(x.tags||[]).filter(t=>t!==g)})}vaultSelClear("tag");ui.vaultSelect=false;await vaultSave();toast("削除しました");render()}
async function vaultBulkFav(){const sel=((ui.vaultSel||{}).item||[]);if(!sel.length){toast("選んでね");return}_vaultItems.forEach(x=>{if(sel.includes(x.id))x.fav=true});await vaultSave();toast(sel.length+"件をお気に入りにしました");render()}
async function vaultBulkTrash(){const sel=[...((ui.vaultSel||{}).item||[])];if(!sel.length){toast("選んでね");return}if(!cfm(sel.length+"件をゴミ箱に移動しますか？\n復元できます。",()=>vaultBulkTrash()))return;_vaultItems.forEach(x=>{if(sel.includes(x.id))x.deletedAt=Date.now()});vaultSelClear("item");ui.vaultSelect=false;await vaultSave();toast("ゴミ箱に移動しました");render()}
function vaultSelBarHTML(kind,total){const n=((ui.vaultSel||{})[kind]||[]).length;const bulk=kind==="item"?'<button type="button" class="vault-link" onclick="vaultBulkFav()">☆ お気に入り</button><button type="button" class="vault-link" onclick="vaultBulkTrash()">🗑 ゴミ箱へ</button>':kind==="cat"?'<button type="button" class="vault-link" onclick="vaultBulkDeleteCats()">🗑 削除</button>':'<button type="button" class="vault-link" onclick="vaultBulkDeleteTags()">🗑 削除</button>';return '<div class="vault-filter-row"><b>'+n+'件を選択中</b><button type="button" class="vault-link" onclick="vaultSelAll(\''+kind+'\')">すべて選ぶ</button><button type="button" class="vault-link" onclick="vaultSelClear(\''+kind+'\');render()">解除</button>'+bulk+'</div>'}
function vaultSelAll(kind){ui.vaultSel=ui.vaultSel||{};ui.vaultSel[kind]=kind==="item"?_vaultItems.filter(x=>!x.deletedAt).map(x=>x.id):kind==="cat"?[..._vaultCats]:vaultAllTags().map(a=>a[0]);render()}
function vaultCatListHTML(){
 const selMode=!!ui.vaultSelect,editMode=!!ui.vaultCatEdit;
 const rows=_vaultCats.map(c=>{const n=_vaultItems.filter(x=>!x.deletedAt&&x.cat===c).length;const enc=vaultEnc(c);
  if(editMode)return '<div class="vault-pick-row">'+vaultCatIcon(c)+'<span class="grow"><b>'+esc(c)+'</b><br><small class="muted">'+n+'件</small></span><button type="button" class="vault-link" aria-label="上へ" onclick="vaultMoveCat(decodeURIComponent(\''+enc+'\'),-1)">↑</button><button type="button" class="vault-link" aria-label="下へ" onclick="vaultMoveCat(decodeURIComponent(\''+enc+'\'),1)">↓</button><button type="button" class="vault-link" onclick="vaultRenameCat(decodeURIComponent(\''+enc+'\'))">名前</button><button type="button" class="vault-link" onclick="vaultDeleteCat(decodeURIComponent(\''+enc+'\'))">削除</button></div>';
  if(selMode)return '<button type="button" class="vault-pick-row" onclick="vaultSelToggle(\'cat\',decodeURIComponent(\''+enc+'\'))"><span class="vault-check">'+(vaultSelHas("cat",c)?"✓":"○")+'</span>'+vaultCatIcon(c)+'<span class="grow"><b>'+esc(c)+'</b></span><span class="muted">'+n+'件</span></button>';
  return '<button type="button" class="vault-pick-row" onclick="vaultOpenCat(decodeURIComponent(\''+enc+'\'))">'+vaultCatIcon(c)+'<span class="grow"><b>'+esc(c)+'</b></span><span class="muted">'+n+'件</span><span>›</span></button>'}).join("");
 return '<div class="card vault-list-card"><div class="vault-head"><h2 class="h2">カテゴリ</h2><span><button type="button" class="vault-link" onclick="ui.vaultCatEdit=!ui.vaultCatEdit;ui.vaultSelect=false;render()">'+(editMode?"完了":"編集")+'</button> <button type="button" class="vault-link" onclick="ui.vaultSelect=!ui.vaultSelect;ui.vaultCatEdit=false;if(!ui.vaultSelect)vaultSelClear(\'cat\');render()">'+(selMode?"完了":"選択")+'</button><button type="button" class="vault-link" onclick="ui.vaultPick=\'sort\';render()">↑↓</button><button type="button" class="vault-plus" onclick="ui.vaultEdit={cat:\'\',tags:[],fields:[]};ui.vaultPick=\'newcat\';render()">＋</button></span></div>'+(selMode?vaultSelBarHTML("cat"):"")+'<div class="vault-form-card">'+rows+'</div><button type="button" class="vault-add-field" onclick="ui.vaultEdit={cat:\'\',tags:[],fields:[]};ui.vaultPick=\'newcat\';render()">📁 カテゴリを追加</button>'+vaultNavHTML()+'</div>';
}
function vaultTagListHTML(){
 const selMode=!!ui.vaultSelect,editMode=!!ui.vaultTagEdit;
 const tags=vaultAllTags();
 const rows=tags.map(a=>{const n=_vaultItems.filter(x=>!x.deletedAt&&(x.tags||[]).includes(a[0])).length;const enc=vaultEnc(a[0]);
  if(editMode)return '<div class="vault-pick-row">'+vaultRowIconHTML(a[1],"🏷")+'<span class="grow"><b>'+esc(a[0])+'</b><br><small class="muted">'+n+'件</small></span><button type="button" class="vault-link" onclick="vaultRenameTag(decodeURIComponent(\''+enc+'\'))">名前</button><button type="button" class="vault-link" onclick="vaultDeleteTag(decodeURIComponent(\''+enc+'\'))">削除</button></div>';
  if(selMode)return '<button type="button" class="vault-pick-row" onclick="vaultSelToggle(\'tag\',decodeURIComponent(\''+enc+'\'))"><span class="vault-check">'+(vaultSelHas("tag",a[0])?"✓":"○")+'</span>'+vaultRowIconHTML(a[1],"🏷")+'<span class="grow"><b>'+esc(a[0])+'</b></span><span class="muted">'+n+'件</span></button>';
  return '<button type="button" class="vault-pick-row" onclick="vaultOpenTag(decodeURIComponent(\''+enc+'\'))">'+vaultRowIconHTML(a[1],"🏷")+'<span class="grow"><b>'+esc(a[0])+'</b></span><span class="muted">'+n+'件</span><span>›</span></button>'}).join("");
 return '<div class="card vault-list-card"><div class="vault-head"><h2 class="h2">タグ</h2><span><button type="button" class="vault-link" onclick="ui.vaultTagEdit=!ui.vaultTagEdit;ui.vaultSelect=false;render()">'+(editMode?"完了":"編集")+'</button> <button type="button" class="vault-link" onclick="ui.vaultSelect=!ui.vaultSelect;ui.vaultTagEdit=false;if(!ui.vaultSelect)vaultSelClear(\'tag\');render()">'+(selMode?"完了":"選択")+'</button><button type="button" class="vault-link" onclick="ui.vaultPick=\'sort\';render()">↑↓</button><button type="button" class="vault-plus" onclick="ui.vaultEdit={tags:[],fields:[]};ui.vaultPick=\'newtag\';render()">＋</button></span></div>'+(selMode?vaultSelBarHTML("tag"):"")+'<div class="vault-form-card">'+rows+'</div><button type="button" class="vault-add-field" onclick="ui.vaultEdit={tags:[],fields:[]};ui.vaultPick=\'newtag\';render()">＋ タグを追加</button>'+vaultNavHTML()+'</div>';
}
function vaultSettingsHTML(){
 const trash=_vaultItems.filter(x=>x.deletedAt).length;
 const row=(icon,color,label,right,fn)=>'<button type="button" class="vault-pick-row" onclick="'+fn+'">'+vaultRowIconHTML(color,icon)+'<span class="grow"><b>'+label+'</b></span><span class="muted">'+right+'</span><span>›</span></button>';
 return '<div class="card vault-list-card"><div class="vault-head"><h2 class="h2">設定</h2></div>'
 +'<p class="muted"><b>セキュリティ</b></p><div class="vault-form-card">'
 +row("🔒","#3A3A3C","暗号化保存","入力なしで自動で開く","toast('保存は暗号化され、この端末では入力なしで自動で開きます')")
 +row("🪄","#5856D6","パスワード生成","","toast(\'追加画面の生成ボタンから作れるよ\')")
 +row("🗂","#A2845E","テンプレート","10個","ui.vaultPick=\'templates\';render()")
 +'</div><p class="muted"><b>クリップボード</b></p><div class="vault-form-card">'
 +'<label class="vault-row"><span class="vault-row-icon vault-bg-orange">📋</span><span class="grow"><b>コピーしたら自動で消す</b></span><input type="checkbox" checked></label></div>'
 +'<p class="muted"><b>データ</b></p><div class="vault-form-card">'
 +row("🗑","#8E8E93","ゴミ箱",trash+"件","ui.vaultTab=null;ui.vaultTrash=true;render()")
 +row("ℹ","#8E8E93","バージョン",APP_VERSION,"")
 +'</div>'+vaultNavHTML()+'</div>';
}
function vaultEye(id){const e=document.getElementById(id);if(e)e.type=e.type==="password"?"text":"password"}

/* v887: カテゴリ／タグは中身画面へ開く（連絡帳v868と同型） */
function vaultOpenCat(c){ui.vaultTab=null;ui.vaultFav=false;ui.vaultTrash=false;ui.vaultTagOpen=null;ui.vaultCat=c;ui.vaultCatOpen=c;render();window.scrollTo(0,0)}
function vaultOpenTag(g){ui.vaultTab=null;ui.vaultFav=false;ui.vaultTrash=false;ui.vaultCatOpen=null;ui.vaultTagOpen=g;render();window.scrollTo(0,0)}
function vaultItemCardHTML(x){
 const old=x.updatedAt&&Date.now()-x.updatedAt>365*864e5;
 const open=ui.vaultOpen===x.id;
 return '<div class="vault-item-card"><div class="vault-item-head" role="button" tabindex="0" onclick="'+(ui.vaultSelect?"vaultSelToggle('item','"+x.id+"')":"ui.vaultOpen=ui.vaultOpen==='"+x.id+"'?null:'"+x.id+"';render()")+'">'+(ui.vaultSelect?'<span class="vault-check">'+(vaultSelHas("item",x.id)?"✓":"○")+'</span>':"")+vaultCatIcon(x.cat)
  +'<span class="grow"><b>'+esc(x.service||x.userId)+'</b><br><small class="muted">'+esc(x.userId||"")+(old?" ・更新おすすめ":"")+(_vaultItems.filter(y=>!y.deletedAt&&y.id!==x.id&&y.password&&y.password===x.password).length?" ・使い回し":"")+((x.password||"").length<8?" ・弱い":"")+'</small></span>'
  +'<button type="button" class="vault-link" onclick="event.stopPropagation();vaultEdit(\''+x.id+'\')">…</button></div>'
  +(open?'<div class="vault-item-boxes"><button type="button" class="vault-mini" onclick="vaultCopy(_vaultItems.find(y=>y.id===\''+x.id+'\').userId)"><span>アカウント・ID</span><b>'+esc(x.userId||"")+'</b></button>'
  +'<button type="button" class="vault-mini" onclick="vaultCopy(_vaultItems.find(y=>y.id===\''+x.id+'\').password)"><span>パスワード</span><b>'+esc("●".repeat(Math.min(12,(x.password||"").length)))+'</b></button></div>':"")+'</div>';
}
function vaultFilterViewHTML(kind,name){
 const list=_vaultItems.filter(x=>!x.deletedAt&&(kind==="cat"?x.cat===name:(x.tags||[]).includes(name))).slice().sort((a,b)=>String(a.service||"").localeCompare(String(b.service||""),"ja"));
 let h='<div class="card vault-list-card"><div class="vault-head"><button type="button" class="vault-link" onclick="ui.vaultCatOpen=null;ui.vaultTagOpen=null;ui.vaultCat=\'すべて\';render();window.scrollTo(0,0)">‹ 戻る</button><h2 class="h2">'+esc(name)+' <small class="muted">'+list.length+'件</small></h2>'
  +'<button type="button" class="vault-plus" aria-label="パスワードを追加" onclick="vaultNew(\''+vaultEnc(kind==="cat"?name:"")+'\')">＋</button></div>'
  +'<button type="button" class="btn primary full vault-add" onclick="vaultNew(\''+vaultEnc(kind==="cat"?name:"")+'\')">＋ パスワードを追加</button>';
 h+=list.length?list.map(vaultItemCardHTML).join(""):'<p class="muted">この'+(kind==="cat"?"カテゴリ":"タグ")+'のパスワードはまだありません。上の「＋ パスワードを追加」から登録できます。</p>';
 return h+vaultNavHTML()+'</div>';
}
function vaultHTML(){
 if(!_vaultItems){
  if(data.vault&&data.vault.mode!=="device"&&data.vault.masterSet){
   return '<div class="card"><h2 class="h2">パスワード</h2>'
    +'<p class="muted">以前の方式で保存されています。初回だけ以前の入力で開けると、次からは自動で開きます。</p>'
    +'<label class="field"><span>以前の入力</span><span class="vault-pass-wrap"><input type="password" id="vault-master" autocomplete="current-password"><button type="button" class="vault-eye" aria-label="表示切替" onclick="vaultEye(\'vault-master\')">👁</button></span></label>'
    +'<button type="button" class="btn primary full u-mt8" onclick="vaultOpen()">開く</button></div>';
  }
  if(_vaultDeviceMissing){
   return '<div class="card"><h2 class="h2">パスワード</h2>'
    +'<p class="muted">この端末では自動で開けません。保存されている中身は消していません。元の端末で開いてください。</p>'
    +'<button type="button" class="btn primary full u-mt8" onclick="_vaultAutoTried=\'\';_vaultDeviceMissing=false;render()">もう一度試す</button></div>';
  }
  if(_vaultOpenFailed){
   return '<div class="card"><h2 class="h2">パスワード</h2>'
    +'<p class="muted">この端末では開けませんでした。保存されている中身は消していません。元の端末で開くか、もう一度試してください。</p>'
    +'<button type="button" class="btn primary full u-mt8" onclick="_vaultAutoTried=\'\';_vaultOpenFailed=false;render()">もう一度試す</button></div>';
  }
  vaultAutoOpen();
  return '<div class="card"><h2 class="h2">パスワード</h2><p class="muted">開いています…</p></div>';
 }
 if(ui.vaultPick)return vaultPickHTML();
 if(ui.vaultTab==="cat")return vaultCatListHTML();
 if(ui.vaultTab==="tag")return vaultTagListHTML();
 if(ui.vaultTab==="set")return vaultSettingsHTML();
 if(ui.vaultEdit)return vaultEditHTML();
 if(ui.vaultCatOpen)return vaultFilterViewHTML("cat",ui.vaultCatOpen);
 if(ui.vaultTagOpen)return vaultFilterViewHTML("tag",ui.vaultTagOpen);
 const q=(ui.vaultQ||"").toLowerCase(),cat=ui.vaultCat||"すべて";
 const trash=_vaultItems.filter(x=>x.deletedAt);
 let list=_vaultItems.filter(x=>!x.deletedAt&&(!ui.vaultFav||x.fav)&&(cat==="すべて"||x.cat===cat)&&(!q||[x.service,x.userId,x.cat,x.url,x.memo,x.folder,...(x.tags||[]),...(x.fields||[]).map(f=>f.label) /* v870: 自由項目の値は検索対象外 */].join(" ").toLowerCase().includes(q)));
 list.sort((a,b)=>(b.fav?1:0)-(a.fav?1:0)||(a.order||0)-(b.order||0));
 const _sk=ui.vaultSort||"created",_sd=ui.vaultDir==="asc"?1:-1;
 list=list.slice().sort((a,b)=>_sd*(_sk==="name"?String(a.service||"").localeCompare(String(b.service||""),"ja"):_sk==="updated"?(a.updatedAt||0)-(b.updatedAt||0):_sk==="cat"?String(a.cat||"").localeCompare(String(b.cat||""),"ja"):_sk==="manual"?(a.order||0)-(b.order||0):(a.createdAt||0)-(b.createdAt||0)));
 const alive=_vaultItems.filter(x=>!x.deletedAt).length;
 const catCard=c=>{const n=_vaultItems.filter(x=>!x.deletedAt&&x.cat===c).length;return '<button type="button" class="vault-cat-card'+(cat===c?" on":"")+'" onclick="vaultOpenCat(decodeURIComponent(\''+vaultEnc(c)+'\'))">'+vaultCatIcon(c)+'<span>'+esc(c)+'</span><small class="muted">'+n+'件</small></button>'}; /* v887 */
 let h='<div class="card vault-list-card"><div class="vault-head"><h2 class="h2">'+(ui.vaultTrash?"ゴミ箱":"パスワード")+' <small class="muted">'+(ui.vaultTrash?trash.length:alive)+'件</small></h2><button type="button" class="vault-link" onclick="ui.vaultSelect=!ui.vaultSelect;if(!ui.vaultSelect)vaultSelClear(\'item\');render()">'+(ui.vaultSelect?"完了":"選択")+'</button><button type="button" class="vault-link" onclick="ui.vaultPick=\'sort\';render()">↑↓</button><button type="button" class="vault-plus" aria-label="パスワードを追加" onclick="vaultNew()">＋</button></div>'
  +(ui.vaultFav&&list.length===0?'<div class="vault-empty"><p class="vault-empty-icon">📄</p><p><b>条件に合うパスワードがありません</b></p><p class="muted">絞り込みを外すと、すべてのパスワードが表示されます。</p></div>':"")+'<input type="search" aria-label="検索" placeholder="検索" value="'+esc(ui.vaultQ||"")+'" oninput="vaultSearchInput(this)" oncompositionstart="ui._vaultComposing=true;clearTimeout(window._vq)" oncompositionend="ui._vaultComposing=false;vaultSearchInput(this)">'
  +'<div class="vault-filter-row"><button type="button" class="vault-filter-chip" onclick="ui.vaultTab=\'cat\';render()">カテゴリ ⌄</button><button type="button" class="vault-filter-chip" onclick="ui.vaultTab=\'tag\';render()">タグ ⌄</button><button type="button" class="vault-filter-chip'+(ui.vaultFav?" on":"")+'" onclick="ui.vaultFav=!ui.vaultFav;render()">☆ お気に入り</button></div>'
  +'<div class="vault-cats">'+_vaultCats.map(catCard).join("")+'</div>'
  +'<button type="button" class="btn primary full vault-add" onclick="vaultNew()">＋ パスワードを追加</button>'
 if(ui.vaultTrash){
  const _tf=ui.vaultTrashFilter||"all",_recent=trash.filter(x=>Date.now()-(x.deletedAt||0)<30*864e5),_tlist=(_tf==="recent"?_recent:trash).slice().sort((a,b)=>(b.deletedAt||0)-(a.deletedAt||0));
  h+='<p><b>ゴミ箱</b></p><div class="vault-filter-row"><button type="button" class="vault-filter-chip'+(_tf==="all"?" on":"")+'" onclick="ui.vaultTrashFilter=\'all\';render()">すべて '+trash.length+'</button><button type="button" class="vault-filter-chip'+(_tf==="recent"?" on":"")+'" onclick="ui.vaultTrashFilter=\'recent\';render()">最近削除 '+_recent.length+'</button></div><div class="card">'+(_tlist.length?_tlist.map(x=>'<div class="row"><span class="grow">'+esc(x.service)+'<br><small class="muted">'+esc(x.userId||"")+'</small></span><button type="button" class="btn" onclick="vaultRestore(\''+x.id+'\')">戻す</button><button type="button" class="btn" onclick="vaultPurge(\''+x.id+'\')">完全削除</button></div>').join(""):'<p class="muted">ゴミ箱は空です。</p>')+'</div><p class="muted">ゴミ箱の項目は自動では消えません。</p>';
  h+=vaultNavHTML()+'</div>';
  return h;
 }
 if(ui.vaultEdit)return vaultEditHTML();
 h+=(ui.vaultSelect?vaultSelBarHTML("item"):"")+'<p class="muted"><b>'+esc(ui.vaultFav?"お気に入り":cat)+'</b> '+list.length+'件</p>'
  +(list.length?list.map(vaultItemCardHTML).join(""):'<p class="muted">条件に合うパスワードはまだありません。上の「＋ パスワードを追加」から登録できます。</p>');
 h+=vaultNavHTML()+'</div>';
 return h;
}

const VAULT_TYPES=[["ウェブ・アプリ","Amazon・楽天・LINEなど"],["銀行口座","支店名・口座番号・暗証番号"],["カード","カード番号・有効期限・暗証番号"],["メール","Gmail・キャリアメールなど"],["暗証番号","家の鍵・ロッカー・スマホなど"],["会員番号","会員番号・登録電話番号"]];
const VAULT_TEMPLATES=["SNS","ショッピング","メール","モバイルアプリ","サブスクリプション","銀行","クレジットカード","Wi-Fi","業務ツール","クラウドサービス"];
const VAULT_PRESETS={"カード":[["カード番号","0000 0000 0000 0000"],["有効期限","MM / YY"],["暗証番号","入力"]],"メール":[["メールアドレス","例: name@gmail.com"]],"暗証番号":[["暗証番号","入力"]],"会員番号":[["会員番号",""],["登録電話番号",""]],"銀行口座":[["支店名",""],["口座番号",""],["暗証番号","入力"]],"サブスクリプション":[["登録メールアドレス","example@mail.com"],["プラン名（例：ファミリー）","入力"],["次回請求日","日付を選ぶ"]],"Wi-Fi":[["SSID","入力"],["Wi-Fiパスワード","入力"],["設置場所（例：リビング）","入力"]],"SNS":[["登録メールアドレス","example@mail.com"],["登録電話番号","入力"],["ユーザー名","入力"]],"ショッピング":[],"銀行":[["支店名",""],["口座番号",""]],"クレジットカード":[["カード番号","0000 0000 0000 0000"],["有効期限","MM / YY"]],"クラウドサービス":[["登録メールアドレス","example@mail.com"],["2段階認証設定方法","入力"],["リカバリーコード","入力"]]};
function vaultSetType(n){const x=ui.vaultEdit;x.cat=n;if(n&&!_vaultCats.includes(n))_vaultCats.push(n);const p=VAULT_PRESETS[n];if(p&&!(x.fields&&x.fields.length))x.fields=p.map(a=>({label:a[0],value:"",ph:a[1]}));ui.vaultPick=null;render()}
function vaultTypeHTML(){
 const cards=VAULT_TYPES.map(a=>'<button type="button" class="vault-type-card" onclick="vaultSetType(\''+a[0]+'\')">'+vaultCatIcon(a[0])+'<b>'+a[0]+'</b><span class="muted">'+a[1]+'</span></button>').join("");
 const tmpl=VAULT_TEMPLATES.map(n=>'<button type="button" class="vault-tmpl-card" onclick="vaultSetType(\''+n+'\')">'+vaultCatIcon(n)+'<b>'+n+'</b></button>').join("");
 return '<div class="card vault-edit"><div class="vault-edit-head"><span></span><span></span><button type="button" class="vault-x muted" onclick="ui.vaultPick=null;render()">×</button></div><h2 class="vault-type-title">何を登録しますか？</h2><p class="muted">選ぶと、必要な入力欄が最初から並びます。</p><div class="vault-type-grid">'+cards+'</div><div class="vault-head"><p class="muted"><b>テンプレート</b></p><button type="button" class="vault-link" onclick="ui.vaultPick=\'templates\';render()">管理</button></div><div class="vault-tmpl-grid">'+tmpl+'</div><button type="button" class="vault-pick-row vault-form-card" onclick="ui.vaultPick=null;render()"><span class="vault-row-icon vault-bg-gray">✎</span><span class="grow"><b>白紙から入力する</b><br><span class="muted">項目を自分で決める</span></span><span>›</span></button></div>';
}
function vaultFieldHTML(){
 return '<div class="card vault-edit"><div class="vault-edit-head"><button type="button" class="vault-x" onclick="ui.vaultPick=null;render()">戻る</button><b>項目を追加</b><span></span></div>'
 +'<div class="vault-form-card"><label class="vault-field"><span>項目名</span><input id="vf-label" placeholder="項目名を入力" value="'+esc(ui.vaultFieldLabel||"")+'"></label>'
 +'<label class="vault-row"><span class="grow"><b>種類</b></span><select id="vf-kind" class="vault-kind"><option>テキスト</option><option selected>パスワード</option><option>数字</option><option>日付</option></select><span>⌄</span></label></div>'
 +'<p class="muted"><b>内容</b></p><div class="vault-form-card"><label class="vault-field"><span>値</span><input id="vf-value" placeholder="入力" value="'+esc(ui.vaultFieldValue||"")+'"></label></div>'
 +'<button type="button" class="vault-add" onclick="vaultAddFieldDone()">追加する</button></div>';
}
function vaultAddFieldDone(){const x=ui.vaultEdit;x.fields=x.fields||[];x.fields.push({label:document.getElementById("vf-label").value||"項目",value:document.getElementById("vf-value").value,kind:document.getElementById("vf-kind").value});ui.vaultPick=null;render()}
function vaultKindHTML(){
 const kinds=[["テキスト","支店名・ユーザー名"],["パスワード","暗証番号・合言葉"],["数値","口座番号・会員番号"],["URL","ログインページ"],["メール","登録アドレス"],["電話番号","登録電話番号"],["日付","有効期限・更新日"],["メモ","長めの文章"],["2段階認証コード","6桁のログインコード"]];
 const cards=kinds.map(a=>'<button type="button" class="vault-kind-card'+((ui.vaultKind||"パスワード")===a[0]?" on":"")+'" onclick="ui.vaultKind=\''+a[0]+'\';ui.vaultPick=\'field\';render()"><b>'+a[0]+'</b><span class="muted">'+a[1]+'</span></button>').join("");
 const names=["暗証番号","秘密の質問","その答え","会員番号","登録メールアドレス","登録電話番号","リカバリーコード","有効期限"].map(n=>'<button type="button" class="vault-tag-chip" onclick="ui.vaultFieldLabel=\''+n+'\';ui.vaultPick=\'field\';render()">'+n+'</button>').join("");
 return '<div class="card vault-edit"><div class="vault-edit-head"><span></span><b>項目を追加</b><button type="button" class="vault-x muted" onclick="ui.vaultPick=\'field\';render()">×</button></div><p class="muted">種類を選ぶと、入力しやすいキーボードと表示になります。</p><div class="vault-type-grid">'+cards+'</div><p class="muted"><b>よく使う項目名から選ぶ</b></p><div class="vault-tag-wrap">'+names+'</div></div>';
}
function vaultNewCatHTML(){
 const colors=["#2F6FDE","#8E5BD6","#C13B5E","#C93A2E","#DE7A00","#C9A227","#2E9E5B","#0E8C8C","#3FA7C9","#4B4FC4","#8A6242","#8E8E93"];
 const dots=colors.map(c=>vaultColorDotHTML(c,(ui.vaultCatColor||colors[0])===c,"ui.vaultCatColor='"+c+"';ui.vaultCatName=document.getElementById('vc-name').value;render()")).join("");
 const icons=["📁","★","♥","🔖","⚑","🔔","🌐","🏠","👤","⚙"].map(i=>'<button type="button" class="vault-icon-pick'+((ui.vaultCatIcon||"📁")===i?" on":"")+'" onclick="ui.vaultCatIcon=\''+i+'\';ui.vaultCatName=document.getElementById(\'vc-name\').value;render()">'+i+'</button>').join("");
 return '<div class="card vault-edit"><div class="vault-edit-head"><button type="button" class="vault-x" onclick="vaultNewCatBack()">‹ 戻る</button><b>新規カテゴリ</b><button type="button" class="vault-save" onclick="vaultNewCatDone()">保存</button></div>'
 +'<div class="vault-cat-preview"><span class="vault-cat-big" style="background:'+(ui.vaultCatColor||colors[0])+'">'+(ui.vaultCatIcon||"📁")+'</span><b>'+esc(ui.vaultCatName||"新規カテゴリ")+'</b></div>'
 +'<p class="muted"><b>名前</b></p><div class="vault-form-card"><label class="vault-field"><span>カテゴリ名</span><input id="vc-name" placeholder="カテゴリ名を入力" value="'+esc(ui.vaultCatName||"")+'"></label></div>'
 +'<p class="muted"><b>色</b></p><div class="vault-form-card"><div class="vault-color-grid">'+dots+'</div></div>'
 +'<div class="vault-head"><p class="muted"><b>アイコン</b></p><span class="muted">10種類</span></div><div class="vault-tag-wrap">'+[["セキュリティ","🔒"],["金融","🏦"],["コミュニケーション","💬"]].map(a=>'<button type="button" class="vault-tag-chip'+((ui.vaultCatIcon||"📁")===a[1]?" on":"")+'" onclick="ui.vaultCatIcon=\''+a[1]+'\';ui.vaultCatName=document.getElementById(\'vc-name\').value;render()">'+a[0]+'</button>').join("")+'</div>'
 +'<div class="vault-form-card"><div class="vault-icon-grid">'+icons+'</div></div></div>';
}
function vaultNewCatBack(){if(ui.vaultEdit&&ui.vaultEdit.service===undefined){ui.vaultEdit=null;ui.vaultPick=null;ui.vaultTab='cat'}else ui.vaultPick='cat';render()}
async function vaultNewCatDone(){const n=document.getElementById("vc-name").value.trim();if(!n){toast("カテゴリ名を入れてね");return}const ed=ui.vaultEdit;if(!_vaultCats.includes(n))_vaultCats.push(n);await vaultSave();if(ed&&ed.service===undefined){if(ui.vaultEdit===ed){ui.vaultEdit=null;ui.vaultPick=null;ui.vaultTab='cat'}}else if(ed){ed.cat=n;if(ui.vaultEdit===ed)ui.vaultPick=null}render()}
function vaultNewTagHTML(){
 const colors=["#2F6FDE","#8E5BD6","#C13B5E","#C93A2E","#DE7A00","#C9A227","#2E9E5B","#0E8C8C","#3FA7C9","#4B4FC4","#8A6242","#8E8E93"];
 const dots=colors.map(c=>vaultColorDotHTML(c,(ui.vaultTagColor||colors[0])===c,"ui.vaultTagColor='"+c+"';ui.vaultTagName=document.getElementById('vt-name').value;render()")).join("");
 return '<div class="card vault-edit"><div class="vault-edit-head"><button type="button" class="vault-x" onclick="vaultNewTagBack()">‹ 戻る</button><b>新しいタグ</b><button type="button" class="vault-save" onclick="vaultNewTagDone()">保存</button></div>'
 +'<div class="vault-cat-preview"><span class="vault-tag-preview"><span class="vault-dot" style="background:'+(ui.vaultTagColor||colors[0])+'"></span>'+esc(ui.vaultTagName||"新しいタグ")+'</span></div>'
 +'<p class="muted"><b>名前</b></p><div class="vault-form-card"><label class="vault-field"><span>タグ名</span><input id="vt-name" placeholder="タグ名を入力" value="'+esc(ui.vaultTagName||"")+'"></label></div>'
 +'<p class="muted"><b>色</b></p><div class="vault-form-card"><div class="vault-color-grid">'+dots+'</div></div></div>';
}
function vaultNewTagBack(){if(ui.vaultEdit&&ui.vaultEdit.service===undefined){ui.vaultEdit=null;ui.vaultPick=null;ui.vaultTab='tag'}else ui.vaultPick='tag';render()}
async function vaultNewTagDone(){const n=document.getElementById("vt-name").value.trim();if(!n){toast("タグ名を入れてね");return}const ed=ui.vaultEdit;_vaultTags=(_vaultTags||[]).filter(g=>g!=="!"+n);if(!_vaultTags.includes(n))_vaultTags.push(n);await vaultSave();if(ed&&ed.service===undefined){if(ui.vaultEdit===ed){ui.vaultEdit=null;ui.vaultPick=null;ui.vaultTab='tag'}}else if(ed){ed.tags=ed.tags||[];if(!ed.tags.includes(n))ed.tags.push(n);if(ui.vaultEdit===ed)ui.vaultPick="tag"}render()}
function vaultGenHTML(){
 const g=ui.vaultGen||(ui.vaultGen={len:16,upper:true,lower:true,digit:true,symbol:true,avoid:true,pw:""});
 if(!g.pw)g.pw=vaultGenMake(g);
 const tog=(key,label)=>'<label class="vault-row"><span class="grow"><b>'+label+'</b></span><input type="checkbox" '+(g[key]?"checked":"")+' onchange="ui.vaultGen.'+key+'=this.checked;ui.vaultGen.pw=\'\';render()"></label>';
 return '<div class="card vault-edit"><div class="vault-edit-head"><span></span><b>パスワードを作る</b><button type="button" class="vault-x" onclick="ui.vaultPick=null;render()">✕</button></div>'
 +'<div class="vault-form-card"><p><b>'+esc(g.pw)+'</b></p>'+vaultStrengthHTML(g.pw)
 +'<button type="button" class="vault-link" onclick="vaultCopy(ui.vaultGen.pw)">コピー</button> <button type="button" class="vault-link" onclick="ui.vaultGen.pw=\'\';render()">作り直す</button></div>'
 +'<p class="muted"><b>種類</b></p><div class="vault-form-card"><p>通常</p></div>'
 +'<div class="vault-form-card"><label class="vault-field"><span>長さ '+g.len+'文字</span><input type="range" min="8" max="32" value="'+g.len+'" oninput="ui.vaultGen.len=+this.value;ui.vaultGen.pw=\'\';render()"></label>'
 +tog("upper","大文字 A–Z")+tog("lower","小文字 a–z")+tog("digit","数字 0–9")+tog("symbol","記号 !@#$%")
 +tog("avoid","見間違えやすい文字を除く")+'</div>'
 +'<button type="button" class="btn primary full vault-add" onclick="ui.vaultEdit.password=ui.vaultGen.pw;ui.vaultPick=null;render()">✓ このパスワードを使う</button></div>';
}
function vaultGenMake(g){
 let chars="";
 if(g.upper)chars+="ABCDEFGHJKLMNPQRSTUVWXYZ"+(g.avoid?"":"IO");
 if(g.lower)chars+="abcdefghjkmnpqrstuvwxyz"+(g.avoid?"":"lo");
 if(g.digit)chars+="23456789"+(g.avoid?"":"10");
 if(g.symbol)chars+="!@#$%&*+-=?";
 if(!chars)chars="abcdefghjkmnpqrstuvwxyz";
 const a=crypto.getRandomValues(new Uint32Array(g.len));
 return [...a].map(n=>chars[n%chars.length]).join("");
}
function vaultSortHTML(){
 const cur=ui.vaultSort||"created",dir=ui.vaultDir||"desc";
 const row=(k,label)=>'<button type="button" class="vault-row" onclick="ui.vaultSort=\''+k+'\';render()"><span class="grow">'+label+'</span>'+(cur===k?'<b>✓</b>':"")+'</button>';
 return '<div class="card vault-edit"><div class="vault-edit-head"><span></span><b>並び替え</b><button type="button" class="vault-x" onclick="ui.vaultPick=null;render()">✕</button></div>'
 +'<div class="vault-form-card"><button type="button" class="vault-row" onclick="ui.vaultDir=\'asc\';render()"><span class="grow">昇順</span>'+(dir==="asc"?'<b>✓</b>':"")+'</button>'
 +'<button type="button" class="vault-row" onclick="ui.vaultDir=\'desc\';render()"><span class="grow">降順</span>'+(dir==="desc"?'<b>✓</b>':"")+'</button></div>'
 +'<p class="muted"><b>並び替え</b></p><div class="vault-form-card">'
 +row("freq","使用頻度順")+row("name","名前順")+row("created","作成日順")+row("updated","更新日順")+row("cat","カテゴリ順")+row("manual","自分で並べた順")
 +'</div></div>';
}
function vaultTemplatesHTML(){
 return '<div class="card vault-edit"><div class="vault-edit-head"><button type="button" class="vault-x" onclick="ui.vaultPick=null;render()">‹ 設定</button><b>テンプレート</b><span></span></div>'
 +'<p class="muted">追加するときに、決まった項目を最初から並べておけます。</p><div class="vault-form-card">'
 +VAULT_TEMPLATES.map(n=>'<div class="vault-row">'+vaultCatIcon(n)+'<span class="grow"><b>'+n+'</b></span><span class="muted">3項目</span><span>›</span></div>').join("")
 +'</div></div>';
}
function vaultPickHTML(){
 if(ui.vaultPick==="templates")return vaultTemplatesHTML();
 if(ui.vaultPick==="sort")return vaultSortHTML();
 if(ui.vaultPick==="gen")return vaultGenHTML();
 if(ui.vaultPick==="newtag")return vaultNewTagHTML();
 if(ui.vaultPick==="newcat")return vaultNewCatHTML();
 if(ui.vaultPick==="kind")return vaultKindHTML();
 if(ui.vaultPick==="field")return vaultFieldHTML();
 if(ui.vaultPick==="type")return vaultTypeHTML();
 const x=ui.vaultEdit;
 if(ui.vaultPick==="cat"){
  const rows=["なし",..._vaultCats].map(c=>'<button type="button" class="vault-pick-row" onclick="ui.vaultEdit.cat=decodeURIComponent(\''+vaultEnc(c)+'\');ui.vaultPick=null;render()">'+(c==="なし"?'<span class="vault-row-icon vault-bg-sub2">−</span>':vaultCatIcon(c))+'<span class="grow">'+esc(c)+'</span>'+(x.cat===c||(c==="なし"&&!x.cat)?'<span class="vault-check">✓</span>':"")+'</button>').join("");
  return '<div class="card vault-edit"><div class="vault-edit-head"><button type="button" class="vault-x" onclick="ui.vaultPick=null;render()">‹ 戻る</button><b>カテゴリを選択</b><span></span></div><p class="muted"><b>カテゴリ</b></p><div class="vault-form-card">'+rows+'<button type="button" class="vault-pick-row vault-new" onclick="ui.vaultPick=\'newcat\';render()">＋ 新しいカテゴリ</button></div></div>';
 }
 const tags=[...new Set([...vaultAllTags().map(a=>a[0]),...(x.tags||[])])];
 const chips=tags.map((g,i)=>'<button type="button" class="vault-tag-chip'+((x.tags||[]).includes(g)?" on":"")+'" onclick="vaultToggleTag(decodeURIComponent(\''+vaultEnc(g)+'\'))"><span class="vault-dot vault-dot-c'+(i<5?i:0)+'"></span>'+esc(g)+'</button>').join("");
 return '<div class="card vault-edit"><div class="vault-edit-head"><button type="button" class="vault-x" onclick="ui.vaultPick=null;render()">‹ 戻る</button><b>タグを選択</b><span></span></div><p class="muted"><b>タグ（いくつでも）</b></p><div class="vault-tag-wrap">'+chips+'<button type="button" class="vault-tag-chip" onclick="ui.vaultPick=\'newtag\';render()">＋ 新しいタグ</button></div><button type="button" class="vault-add" onclick="ui.vaultPick=null;render()">決定</button></div>';
}
function vaultToggleTag(g){const x=ui.vaultEdit;x.tags=x.tags||[];const i=x.tags.indexOf(g);if(i>=0)x.tags.splice(i,1);else x.tags.push(g);render()}
function vaultStrengthHTML(pw){
 if(!pw)return "";
 let s=0;if(pw.length>=8)s++;if(pw.length>=12)s++;if(/[A-Z]/.test(pw)&&/[a-z]/.test(pw))s++;if(/[0-9]/.test(pw))s++;if(/[^A-Za-z0-9]/.test(pw))s++;
 const label=["弱い","弱い","ふつう","ふつう","強い","とても強い"][s];
 const bars=[0,1,2,3,4].map(i=>'<span class="vault-bar'+(i<s?" on":"")+'"></span>').join("");
 return '<div class="vault-strength">'+bars+'<span>'+label+'・'+pw.length+'文字・'+(/[^A-Za-z0-9]/.test(pw)?"記号あり":"記号なし")+'</span></div>';
}
function vaultEditHTML(){
 if(ui.vaultPick)return vaultPickHTML();
 const x=ui.vaultEdit;
 const ic=VAULT_CAT_ICONS[x.cat]||["🔖","#8E8E93"];
 return '<div class="card vault-edit">'
  +'<div class="vault-edit-head edit-head-common"><button type="button" class="vault-x" aria-label="閉じる" onclick="ui.vaultEdit=null;render()">✕</button>'
  +'<button type="button" class="vault-cat-pill" onclick="vaultCollect();ui.vaultPick=\'type\';render()">'+vaultCatIcon(x.cat)+'<b>'+esc(x.cat||"ウェブ・アプリ")+'</b><span>⌄</span></button><input type="hidden" id="v-cat" value="'+esc(x.cat||"")+'">'
  +'<button type="button" class="vault-save-top" onclick="vaultPreview()">保存</button></div>'
  +'<label class="vault-name"><span>名前</span><input id="v-service" placeholder="サービス名" value="'+esc(x.service||"")+'"></label>'
  +((x.fields||[]).length?'<div class="vault-form-card">'+(x.fields||[]).map((f,i)=>'<label class="vault-field"><span>'+esc(f.label)+'</span><input type="'+(/暗証|パスワード|合言葉/.test(f.label||"")||f.kind==="パスワード"?"password":"text")+'" id="v-field-value-'+i+'" placeholder="'+esc(f.ph||"入力")+'" value="'+esc(f.value||"")+'"><input type="hidden" id="v-field-label-'+i+'" value="'+esc(f.label||"")+'"></label>').join("")+'</div>':"")
  +'<div class="vault-form-card">'
  +'<label class="vault-field"><span>ID</span><input id="v-user" placeholder="メールアドレス・電話番号など" value="'+esc(x.userId||"")+'"></label>'
  +'<label class="vault-field"><span>パスワード</span><span class="vault-pass-row"><input type="password" id="v-pass" placeholder="自分で入力 ／ 自動で作る" value="'+esc(x.password||"")+'"><button type="button" class="vault-wand" aria-label="パスワードを生成" onclick="vaultCollect();ui.vaultPick=\'gen\';render()">🪄</button><button type="button" class="vault-eye" aria-label="表示切替" onclick="vaultEye(\'v-pass\')">👁</button></span></label>'
  +'<input type="hidden" id="v-url" value="'+esc(x.url||"")+'"><input type="hidden" id="v-memo" value="'+esc(x.memo||"")+'">'
  +'</div>'
  +'<button type="button" class="vault-add-field" onclick="vaultCollect();ui.vaultPick=\'field\';render()">＋ 項目を追加</button>'
  
  +'<p class="vault-sec">分類</p><div class="vault-form-card">'
  +'<button type="button" class="vault-row" onclick="vaultCollect();ui.vaultPick=\'cat\';render()"><span class="vault-row-icon vault-bg-gray">📁</span><span class="grow">カテゴリ</span><span class="muted">'+esc(x.cat||"未設定")+'</span><span>›</span></button>'
  +'<input type="hidden" id="v-folder" value="'+esc(x.folder||"")+'">'
  +'<button type="button" class="vault-row" onclick="vaultCollect();ui.vaultPick=\'tag\';render()"><span class="vault-row-icon vault-bg-amber">🏷</span><span class="grow">タグ</span><span class="muted">'+esc((x.tags||[]).join("、")||"未設定")+'</span><span>›</span></button><input type="hidden" id="v-tags" value="'+esc((x.tags||[]).join(","))+'">'
  +'<label class="vault-row"><span class="grow">☆ お気に入り</span><input type="checkbox" id="v-fav"'+(x.fav?" checked":"")+'></label>'
  +'</div>'
  +'<button type="button" class="btn primary full vault-add" onclick="vaultPreview()">保存する</button>'
  +(x.id?'<button type="button" class="vault-trash-btn" onclick="vaultDelete(\''+x.id+'\')">🗑 ゴミ箱に移動</button>':"")+'</div>';
}
async function vaultOpen(){
 const m=document.getElementById("vault-master")?.value||"";
 if(await vaultUnlock(m)){toast("開きました");render()}else toast(m?"入力が違います":"以前の入力を入れてね");
}
function vaultNew(encCat){ui.vaultEdit={service:"",userId:"",password:"",url:"",cat:(encCat?decodeURIComponent(encCat):"")||_vaultCats[0],folder:"",tags:[],memo:"",fields:[]};render()}
function vaultEdit(id){ui.vaultEdit=JSON.parse(JSON.stringify(_vaultItems.find(x=>x.id===id)));render()}
function vaultCollect(){
 const x=ui.vaultEdit;if(!x||!document.getElementById("v-service"))return;
 x.service=document.getElementById("v-service").value;
 x.userId=document.getElementById("v-user").value;
 x.password=document.getElementById("v-pass").value;
 x.url=document.getElementById("v-url").value;
 x.cat=document.getElementById("v-cat").value;
 x.folder=document.getElementById("v-folder").value;
 x.tags=document.getElementById("v-tags").value.split(",").map(s=>s.trim()).filter(Boolean);
 x.memo=document.getElementById("v-memo").value;
 x.fav=!!document.getElementById("v-fav").checked;
 x.fields=(x.fields||[]).map((f,i)=>({label:document.getElementById("v-field-label-"+i)?.value||"",value:document.getElementById("v-field-value-"+i)?.value||"",kind:f.kind||"",ph:f.ph||""})).filter(f=>f.label||f.value);
}
function vaultPreview(){
 const x=ui.vaultEdit;vaultCollect();
 x.service=document.getElementById("v-service").value.trim();
 x.userId=document.getElementById("v-user").value.trim();
 x.password=document.getElementById("v-pass").value;
 x.url=document.getElementById("v-url").value.trim();
 x.cat=document.getElementById("v-cat").value;
 x.folder=document.getElementById("v-folder").value.trim();
 x.tags=document.getElementById("v-tags").value.split(",").map(s=>s.trim()).filter(Boolean);
 x.memo=document.getElementById("v-memo").value;
 x.fav=document.getElementById("v-fav").checked;
 if(!x.service){toast("サービス名を入れてね");return}
 if(!cfm("この内容で登録しますか？\n"+x.service+" / "+x.userId,()=>vaultPreview()))return;
 vaultCommit();
}
async function vaultCommit(){
 const x=ui.vaultEdit,now=Date.now();
 if(x.cat&&x.cat!=="なし"&&!_vaultCats.includes(x.cat))_vaultCats.push(x.cat);
 _vaultTags=(_vaultTags||[]).filter(g=>!g.startsWith("!")||!(x.tags||[]).includes(g.slice(1)));(x.tags||[]).forEach(g=>{if(!_vaultTags.includes(g))_vaultTags.push(g)});
 if(x.id){Object.assign(_vaultItems.find(y=>y.id===x.id),x,{updatedAt:now})}
 else{_vaultItems.push({...x,id:"v"+now,createdAt:now,updatedAt:now,order:_vaultItems.length})}
 const ok=await vaultSave();if(!ok){toast("保存できませんでした");render();return}ui.vaultEdit=null;toast("保存完了");render();
}
async function vaultDelete(id){
 if(!cfm("パスワードを削除\nゴミ箱に移動します。復元できます。",()=>vaultDelete(id)))return;
 const x=_vaultItems.find(y=>y.id===id);if(!x)return;x.deletedAt=Date.now();
 await vaultSave();ui.vaultEdit=null;toast("削除しました");render();
}
async function vaultRestore(id){
 const x=_vaultItems.find(y=>y.id===id);if(!x)return;delete x.deletedAt;
 await vaultSave();toast("戻しました");render();
}
async function vaultPurge(id){if(!cfm("完全に削除しますか？\n戻せません。",()=>vaultPurge(id)))return;_vaultItems=_vaultItems.filter(y=>y.id!==id);await vaultSave();toast('完全に削除しました');render()}
