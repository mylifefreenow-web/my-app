function scheduleHTML(){
 if(ui.schedDetail&&!ui.schedFormOpen)return schedDetailScreenHTML();
 let h=appHeadHTML({title:"📅 予定"});
 /* 上部タブ（今日・明日・1週間・今月・来月＋＋） */
 const ranges=[["today","今日"],["tomorrow","明日"],["week","1週間"],["month","今月"],["nextmonth","来月"]];
 h+='<div class="todo-tabs" role="tablist" aria-label="予定の期間">'
  +ranges.map(([id,name])=>{
    const n=schedRangeDates(id).reduce((a,d)=>a+occurrencesOn(d).length,0);
    return '<button type="button" class="todo-tab'+(ui.schedRange===id?" on":"")+'" '
     +'onclick="ui.schedRange=\''+id+'\';ui.schedView=\'list\';render()">'+name+"<b>"+n+"</b></button>";
   }).join("")
  +'</div>';
 if(ui.schedView==="trash")return h+schedTrashHTML()+(ui.schedFormOpen?schedSheetHTML():"");
 h+=nowCardHTML();
 /* 編集／その他 */
 h+='<div class="todo-subbar">'
  +'<button class="btn'+(ui.schedEditList?" blue":"")+'" aria-expanded="'+(!!ui.schedEditList)+'" onclick="ui.schedEditList=!ui.schedEditList;render()">編集</button>'
  +'<span class="sp"></span>'
  +'<button class="btn sched-trash-btn" onclick="ui.schedView=\'trash\';render()">ゴミ箱</button><button class="btn" onclick="go(\'timeline\')">タイムライン</button>'
  +'</div>';
 if(ui.schedEditList){
  h+='<button class="row card cursor-pointer" onclick="goManage(\'schedCats\')"><span class="grow u-tal" ><b>予定の種類</b><small>追加・名前の変更・カウントダウンの対象</small></span><span class="chev">›</span></button>'
  +'<button class="row card cursor-pointer" onclick="ui.schedView=\'trash\';render()"><span class="grow u-tal" ><b>ゴミ箱</b><small>'+data.schedules.filter(x=>x.deletedAt).length+'件</small></span><span class="chev">›</span></button>';
 }
 /* カウントダウンカード（要約＋開閉で1年先まで） */
 const cd=countdownList();
 const cdNames=data.schedCats.filter(c=>!c.archived&&c.countdown).map(c=>c.name).join("・");
 h+='<details class="acc"><summary>'+esc(cdNames||"カウントダウン")+helpBtn("countdown")
  +((()=>{const nx=cd.find(o=>!o.done);return nx?'<br><span class="muted u-fw700" >次：'+esc(nx.sched.title)+"　"+relDayLabel(nx.date)+"</span>"
             :cd.length?'<br><span class="muted u-fw700" >次：ありません（✓ 完了済み）</span>'
             :'<br><span class="muted u-fw700" >対象の予定はありません</span>'})())
  +'</summary><div class="inner">'+helpBox("countdown");
 const groups={};
 for(const o of cd){const ym=o.date.slice(0,7);(groups[ym]=groups[ym]||[]).push(o)}
 let first=true;
 for(const ym of Object.keys(groups).sort()){
  const[y,m]=ym.split("-");
  h+='<details class="acc card-outline" '+(first?"open":"")+'><summary>'+y+"年"+Number(m)+"月（"+groups[ym].length+'件）</summary><div class="inner">'
   +groups[ym].map(o=>{const days=diffDays(today(),o.date);
     return '<div class="row todoline2'+(o.done?" done scheddone":"")+'">'
      +todoCheckHTML(o.done,schedColor(o.sched),"完了の切替","toggleDone('"+o.sched.id+"','"+o.date+"')")
      +'<span class="grow"><button type="button" class="todotap2" aria-label="予定を編集" onclick="editSched(\''+o.sched.id+"')\">"
      +"<b>"+esc(o.sched.title)+"</b>"
      +'<span class="duesmall">'+esc(dateLabel(o.date))+"　"+esc(schedTimeText(o))
      +(o.done?"　✓ 完了":"　"+(days===0?"今日！":"あと"+days+"日"))+"</span></button></span>"
      +'<button type="button" class="rowtrash" aria-label="ゴミ箱へ" onclick="deleteSchedById(\''+o.sched.id+'\')">🗑</button></div>'}).join("")
   +"</div></details>";
  first=false;
 }
 h+="</div></details>";
 const dates=schedRangeDates(ui.schedRange);
 const rangeTitle={today:"今日の予定とTodo",tomorrow:"明日の予定とTodo",week:"1週間の予定とTodo",month:"今月の予定とTodo",nextmonth:"来月の予定とTodo"}[ui.schedRange];
 h+='<div class="todo-donehead"><span>'+rangeTitle+"</span>"+helpBtn("schedRange")+"</div>"+helpBox("schedRange");
 const singleDay=dates.length===1;
 let any=false,body="";
 for(const dd of dates){
  const occ=occurrencesOn(dd),todos=todosForDay(dd);
  if(!singleDay&&!occ.length&&!todos.length&&!HOLIDAYS[dd])continue;
  any=true;
  if(!singleDay)body+='<div class="daydate">'+dateLabel(dd)+(dd===today()?"（今日）":"")+"</div>";
  if(HOLIDAYS[dd]&&!singleDay)body+='<p class="muted error-bold">'+"🎌 "+HOLIDAYS[dd]+"</p>";
  body+=daySectionsHTML(dd,occ,singleDay);
 }
 if(!any)body=emptyHTML("まだ予定も期限のTodoもありません。",'<button class="btn primary" onclick="openSchedForm()">＋ 予定を追加</button>');
 h+='<div class="todo-list">'+body+"</div>";
 /* 下部：＋（左利き向けに左寄せ）とゴミ箱 */
 h+='<button type="button" class="btn add-row-btn" onclick="openSchedForm()">＋ 予定を追加</button>';
 if(ui.schedFormOpen)h+=schedSheetHTML();
 return h;
}
function schedSheetHTML(){
 ensureSchedForm();const f=ui.schedForm;
 return '<div class="app-sheet-back" onclick="closeSchedForm()"></div>'
  +'<div class="app-sheet sched-full" role="dialog" aria-label="'+(f.id?"予定を編集":"予定を追加")+'">'
  +'<div class="app-sheet-head"><button type="button" class="btn sheet-close" onclick="closeSchedForm()">‹ 戻る</button><span><b>'+(f.id?"予定を編集":"予定を追加")+'</b></span></div>'
  +'<div class="sched-today sub-bold-block">本日：'+esc(fullDateLabel(today()))+'</div>'
  +schedFormHTML().replace(/<button type="button" class="btn savebtn"[^>]*>[^<]*<\/button>/,m=>'<div class="sheet-actions-row-16">'+(f.id?'<button type="button" class="iconbtn" aria-label="この予定を削除" onclick="deleteSched()">🗑</button>':'')+m+'</div>')+"</div>";
}
function openSchedForm(){const _dr=getDraft("sched");const dr=_dr&&!_dr.form.id?_dr:null;ui.schedForm=dr?JSON.parse(JSON.stringify(dr.form)):null;ui._draftRestored=dr?"sched":"";ui.schedCalTarget="start";ui.schedCalOpen=false;ensureSchedForm();ui.schedFormOpen=true;ui.schedDetail=null;ui.calMonth=ui.schedForm.date.slice(0,7);ui.schedContactOpen=false;ui._focusId="sf-title";render()}
function closeSchedForm(){clearDraft("sched");ui.schedForm=null;ui.schedFormOpen=false;ui.schedCalOpen=false;ui.schedContactOpen=false;render()}
function toggleSchedContact(){syncSchedInputs();ui.schedContactOpen=!ui.schedContactOpen;render()}
function pickSchedContact(id){syncSchedInputs();ensureSchedForm();ui.schedForm.contactId=id;ui.schedContactOpen=false;render()}
function calendarHTML(selDate,cal){
 const month=(cal&&cal.month)||ui.calMonth,moveFn=(cal&&cal.move)||"moveCal",pickFn=(cal&&cal.pick)||"pickSchedDate",maxDate=(cal&&cal.max)||"",compact=!!(cal&&cal.compact);
 const[y,m]=month.split("-").map(Number);
 const first=new Date(y,m-1,1),last=new Date(y,m,0).getDate();
 /* v908: 年月は2026年を上・12月を下に積む（記録カレンダーの2026年12月と揃える。前後ボタンは縮んで切れない） */
 const ymLabel='<b class="month-label" aria-label="'+y+'年'+m+'月"><span aria-hidden="true">'+y+'年</span><span aria-hidden="true">'+m+'月</span></b>';
 let h=compact?'<div class="cal-nav"><button type="button" class="cal-nav-btn" onclick="'+moveFn+'(-1)">◀ 前の月</button>'+ymLabel+'<button type="button" class="cal-nav-btn" onclick="'+moveFn+'(1)">次の月 ▶</button></div>':'<div class="btns align-center"><button type="button" class="btn" onclick="'+moveFn+'(-1)">◀ 前の月</button>'+ymLabel+'<button type="button" class="btn" onclick="'+moveFn+'(1)">次の月 ▶</button></div>';
 h+='<div class="cal">'+[...DOW].map((d,i)=>'<span class="dow '+(i===0?"sun":i===6?"sat":"")+'">'+d+"</span>").join("");
 for(let i=0;i<first.getDay();i++)h+="<span></span>";
 for(let d=1;d<=last;d++){
  const ds=month+"-"+String(d).padStart(2,"0");
  const dow=parseD(ds).getDay();
  const hol=HOLIDAYS[ds];
  h+='<button type="button" title="'+(hol||"")+'"'+(maxDate&&ds>maxDate?" disabled":"")+' class="cal-day-btn'+(ds===selDate?" sel":"")+(ds===today()?" today":"")+(hol?" holiday":"")+(dow===0?" sun":dow===6?" sat":"")+'" onclick="'+pickFn+"('"+ds+"')\">"+d+(hol?'<span class="holname">'+esc(hol)+"</span>":"")+"</button>";
 }
 return h+"</div>";
}
function schedRepeatNameOf(id){return {none:"繰り返さない",daily:"毎日",weekdays:"平日のみ",weekly:"毎週",biweekly:"2週間ごと",fourweekly:"4週間ごと",monthly:"毎月",yearly:"毎年"}[id]||id}
function updateSchedRepeatSummary(){
 const el=document.getElementById("sched-repeat-summary");if(!el||!ui.schedForm)return;
 el.textContent="繰り返し："+schedRepeatNameOf(ui.schedForm.repeat)+(ui.schedForm.skipHolidays?"・祭日は表示しない":"");
}
function setSchedRepeat(id,el){
 syncSchedInputs();ui.schedRepeatOpen=true;ui.schedForm.repeat=id;
 document.querySelectorAll("[data-sched-repeat]").forEach(b=>b.classList.toggle("on",b.dataset.schedRepeat===id));
 updateSchedRepeatSummary();
}
function setSkipHolidays(el){
 syncSchedInputs();ui.schedRepeatOpen=true;ui.schedForm.skipHolidays=!!el.checked;
 const st=document.getElementById("skip-holidays-state");if(st)st.textContent=el.checked?"ON":"OFF";
 updateSchedRepeatSummary();
}
function syncSchedInputs(){if(!ui.schedForm)return;if($("sf-title"))ui.schedForm.title=$("sf-title").value;if($("sf-memo"))ui.schedForm.memo=$("sf-memo").value}
function moveCal(n){syncSchedInputs();const[y,m]=ui.calMonth.split("-").map(Number);const d=new Date(y,m-1+n,1);ui.calMonth=dstr(d).slice(0,7);render()}
function pickSchedDate(ds){syncSchedInputs();ensureSchedForm();const f=ui.schedForm;
 if(ui.schedCalTarget==="end"){f.endDate=ds;if(f.endDate<f.date)f.date=f.endDate}
 else{f.date=ds;if(!f.endDate||f.endDate<f.date)f.endDate=f.date}
 ui.calMonth=ds.slice(0,7);ui.schedCalOpen=false;render()}
function ensureSchedForm(){if(!ui.schedForm){const def=data.schedCats.find(c=>!c.archived&&c.name==="ふつう")||data.schedCats.find(c=>!c.archived);
 ui.schedForm={id:"",title:"",date:today(),endDate:today(),time:"",endTime:"",allDay:false,color:"",catId:def?def.id:"",contactId:"",repeat:"none",skipHolidays:false,memo:""}}}
function pickCalTarget(which){syncSchedInputs();ensureSchedForm();if(ui.schedCalOpen&&ui.schedCalTarget===which){ui.schedCalOpen=false}else{ui.schedCalTarget=which;ui.schedCalOpen=true;ui.calMonth=(which==="end"?ui.schedForm.endDate:ui.schedForm.date).slice(0,7)}render()}
function selectSchedSide(which){syncSchedInputs();ensureSchedForm();ui.schedCalTarget=which;render()}
function parseTimeParts(t){const m=/^(\d{1,2}):(\d{2})$/.exec(t||"");return m?{h:Number(m[1])%24,m:Number(m[2])%60}:null}
function fmtTime(h,m){return String(((h%24)+24)%24).padStart(2,"0")+":"+String(m).padStart(2,"0")}
function hourScrollLeft(rowWidth,btnLeft,btnWidth){return Math.max(0,Math.round(btnLeft-rowWidth/2+btnWidth/2))}
function scrollHourRows(){
 const apply=()=>{try{document.querySelectorAll(".hourrow").forEach(row=>{
  const btn=row.querySelector('button[data-hour="'+row.dataset.focusHour+'"]');if(!btn)return;
  /* offsetLeftはシート基準になることがあるため、画面上の位置の差で計算する */
  if(btn.getBoundingClientRect&&row.getBoundingClientRect){
   const br=btn.getBoundingClientRect(),rr=row.getBoundingClientRect();
   row.scrollLeft=Math.max(0,Math.round(row.scrollLeft+(br.left-rr.left)-(row.clientWidth-btn.offsetWidth)/2));
  }else row.scrollLeft=hourScrollLeft(row.clientWidth,btn.offsetLeft,btn.offsetWidth);
 })}catch(e){}};
 apply();
 /* iPhoneでは描画直後に位置が確定していないことがあるため、次の描画でもう一度合わせる */
 if(typeof requestAnimationFrame==="function")requestAnimationFrame(()=>requestAnimationFrame(apply));
 else if(typeof setTimeout==="function")setTimeout(apply,60);
}
function timePickerHTML(curTime,hourFn,minFn,noneCall,pendingHour){
 const p=parseTimeParts(curTime);
 const selHour=p?p.h:(pendingHour===undefined||pendingHour===null?null:pendingHour);
 const focus=selHour===null?new Date().getHours():selHour;
 let h='<div class="scrollrow hourrow" data-focus-hour="'+focus+'">';
 for(let hh=0;hh<24;hh++)h+='<button type="button" data-hour="'+hh+'" class="chip'+(selHour===hh?" on":"")+' chip-purple" onclick="'+hourFn+hh+')">'+hh+'時</button>';
 h+='</div><div class="minrow">';
 for(const mm of[15,30,45])h+='<button type="button" class="chip'+(p&&p.m===mm?" on":"")+' chip-purple" onclick="'+minFn+mm+')">+ '+mm+'分</button>';
 h+='<button type="button" class="chip'+(!curTime&&pendingHour===undefined?" on":"")+' chip-gray" onclick="'+noneCall+'">時刻なし</button></div>';
 return h;
}
function pickSchedTime(which,t){syncSchedInputs();ensureSchedForm();if(which==="start")ui.schedForm.time=t;else ui.schedForm.endTime=t;render()}
function pickSchedHour(which,hh){ensureSchedForm();pickSchedTime(which,fmtTime(hh,0))}
function pickSchedMinute(which,mm){ensureSchedForm();const cur=which==="end"?ui.schedForm.endTime:ui.schedForm.time;const p=parseTimeParts(cur);pickSchedTime(which,fmtTime(p?p.h:new Date().getHours(),mm))}
const SCHED_COLORS=["#c05a55","#ff9500","#d3ae4e","#e8c15a","#3da97c","#3d9dbd","#3d9dbd","#8a76d6","#d97bb5","#8a99b0"];
function schedFormHTML(){
 ensureSchedForm();const f=ui.schedForm;
 if(!f.endDate)f.endDate=f.date;
 const cat=byId(data.schedCats,f.catId);
 const target=ui.schedCalTarget==="end"?"end":"start";
 let h=draftBannerHTML("sched")+'<div class="schedform">';
 h+='<label class="field"><span>予定名</span><input type="text" class="bigtitle" id="sf-title" value="'+esc(f.title)+'" placeholder="入力してください"></label>';
 h+='<div class="switchrow sched-allday"><span>終日</span><label class="switch"><input type="checkbox" aria-label="終日" '+(f.allDay?"checked":"")+' onchange="syncSchedInputs();ui.schedForm.allDay=this.checked;render()"><span class="track"></span></label></div>';
 const dtBox=(label,dateVal,timeVal,which)=>{
  let s='<div class="dtbox'+(target===which?" on":"")+'"><div class="dtlabel">'+label+'</div>';
  s+='<button type="button" class="dtdate'+(target===which?" on":"")+'" onclick="pickCalTarget(\''+which+"')\">"+dateLabel(dateVal)+"</button>";
  if(!f.allDay&&timeVal)s+='<button type="button" class="dttime'+(target===which?" on":"")+'" onclick="selectSchedSide(\''+which+"')\">🕐 "+timeVal+"</button>";
  return s+"</div>";
 };
 h+='<div class="field mb-2"><span>日付と時刻</span></div>';
 h+='<div class="dtgrid">'+dtBox("開始",f.date,f.time,"start")+dtBox("終了",f.endDate,f.endTime,"end")+"</div>";
 if(!f.allDay){
  const curTime=target==="end"?f.endTime:f.time;
  h+='<div class="field"><span>'+(target==="end"?"終了時刻":"開始時刻")+'（'+(curTime||"時刻なし")+'）</span>'
   +timePickerHTML(curTime,"pickSchedHour('"+target+"',","pickSchedMinute('"+target+"',","pickSchedTime('"+target+"','')")
   +"</div>";
 }
 if(ui.schedCalOpen)h+='<div class="field"><span>'+(target==="end"?"終了日を変更":"開始日を変更")+'（タップで選択）</span>'+calendarHTML(target==="end"?f.endDate:f.date)+"</div>";
 const repeatName={none:"繰り返さない",daily:"毎日",weekdays:"平日のみ",weekly:"毎週",biweekly:"2週間ごと",fourweekly:"4週間ごと",monthly:"毎月",yearly:"毎年"}[f.repeat]||f.repeat;
 h+='<details class="acc card-outline sched-repeat-acc" '+((ui.schedRepeatOpen||f.repeat!=="none"||f.skipHolidays)?"open":"")+' ontoggle="ui.schedRepeatOpen=this.open"><summary><span id="sched-repeat-summary">繰り返し：'+repeatName+(f.skipHolidays?"・祭日は表示しない":"")+'</span></summary><div class="inner">'
  +'<select onchange="setSchedRepeat(this.value,this)">'
  +[["none","繰り返さない"],["daily","毎日"],["weekdays","平日のみ"],["weekly","毎週"],["biweekly","2週間ごと"],["fourweekly","4週間ごと"],["monthly","毎月"],["yearly","毎年"]].map(([id,name])=>'<option value="'+id+'"'+(f.repeat===id?" selected":"")+">"+name+"</option>").join("")+"</select>"
  +'<div class="switchrow"><label class="switch"><input type="checkbox" '+(f.skipHolidays?"checked":"")+' onchange="setSkipHolidays(this)"><span class="track"></span></label>'
  +'<span>祭日は表示しない</span><span class="switch-state" id="skip-holidays-state">'+(f.skipHolidays?"ON":"OFF")+'</span></div>'
  +"</div></details>";
 h+='<div class="field"><span>色</span><div class="colorrow">'
  +'<button type="button" class="colorbtn auto'+(!f.color?" on":"")+'" title="種類の色" onclick="syncSchedInputs();ui.schedForm.color=\'\';render()">色</button>'
  +SCHED_COLORS.map((c,i)=>'<button type="button" class="colorbtn'+(f.color===c?" on":"")+' '+['sw-red','sw-orange','sw-gold','sw-yellow','sw-green','sw-teal','sw-blue','sw-purple','sw-pink','sw-gray'][i]+'" aria-label="色 '+['赤','オレンジ','金','黄','緑','青緑','青','紫','ピンク','灰'][i]+'" onclick="syncSchedInputs();ui.schedForm.color=\''+c+"';render()\"></button>").join("")
  +'</div></div>';
 h+='<label class="field"><span>種類</span><select onchange="pickSchedCat(this.value)">'+sortByUsage(data.schedCats.filter(c=>!c.archived),"schedCats").map(c=>'<option value="'+c.id+'"'+(f.catId===c.id?" selected":"")+">"+esc(c.name)+"</option>").join("")+"</select></label>";
 const contact=byId(data.contacts,f.contactId);
 const contactOpts=alive(data.contacts).filter(c=>!c.archived).sort((a,b)=>normJP(a.name).localeCompare(normJP(b.name),"ja"));
 h+='<div class="field"><span>連絡先（任意）</span>'
  +'<button type="button" class="sched-contact-btn" aria-expanded="'+(!!ui.schedContactOpen)+'" onclick="toggleSchedContact()"><span>'+esc(contact?contact.name:"選択してください")+'</span><span aria-hidden="true">⌄</span></button>';
 if(ui.schedContactOpen){
  h+='<div class="sched-contact-list" role="listbox" aria-label="連絡先を選択">'
   +'<button type="button" class="sched-contact-opt" onclick="pickSchedContact(\'\')">'+(!f.contactId?"✓ ":"")+'選択しない</button>'
   +(contactOpts.length?contactOpts.map(c=>'<button type="button" class="sched-contact-opt" onclick="pickSchedContact(\''+c.id+'\')">'+(f.contactId===c.id?"✓ ":"")+esc(c.name)+'</button>').join(""):'<div class="sched-contact-empty">連絡先がまだありません</div>')
   +'</div>';
 }
 h+='</div>';
 if(contact)h+='<button type="button" class="banner banner-left" onclick="openContactDetail(\''+contact.id+'\')">'+esc(contactClosureWarning(contact,f.date)||("連絡先："+contact.name+(contact.hours?"　時間："+contact.hours:"")))+"</button>";
 h+='<label class="field"><span>メモ（任意）</span><input type="text" id="sf-memo" value="'+esc(f.memo)+'"></label>';
 h+='<div class="formerr" id="sf-error" role="alert"></div>'
  +'<button type="button" class="btn savebtn" onclick="saveSched()">'+(f.id?"保存":"追加")+"</button>";
 return h+"</div>";
}
function pickSchedCat(id){syncSchedInputs();ensureSchedForm();ui.schedForm.catId=id;render()}
function closureWeekdays(c){
 const text=[c&&c.closure,c&&c.memo].filter(Boolean).join(" ");
 if(!/休業|定休|休み|閉ま|休診|休館/.test(text))return[];
 const days=[];const names=["日","月","火","水","木","金","土"];
 names.forEach((d,i)=>{if(text.includes(d+"曜")||text.includes(d+"・")||text.includes("・"+d)||text.includes(d+"休"))days.push(i)});
 return days;
}
function isClosureDay(c,date){
 if(!c||!date)return false;
 const days=closureWeekdays(c);if(!days.length)return false;
 return days.includes(new Date(date+"T00:00:00").getDay());
}
function contactClosureWarning(c,date){
 if(!c)return"";
 const text=[c.closure,c.memo,c.hours].filter(Boolean).join(" ");
 if(date&&closureWeekdays(c).length&&!isClosureDay(c,date))return"";
 return /休業|定休|休み|閉ま|休診|休館/.test(text)?"⚠️ "+c.name+"の休業メモ："+text:"";
}
function schedFormError(msg,focusId){
 const e=$("sf-error");if(e){e.textContent="⚠️ "+msg;e.classList.add("show")}
 toast(msg);
 const el=focusId?$(focusId):null;
 if(el){el.classList.add("invalid");el.setAttribute("aria-invalid","true");
  el.setAttribute("aria-describedby","sf-error");
  el.scrollIntoView({block:"center"});setTimeout(()=>el.focus(),60)}
}
function schedOverlapConfirm(date,time,endTime,excludeId,retry){
 if(!date||!time)return true;
 const end=endTime||time;
 const hit=occurrencesOn(date).find(o=>{
  const x=o.sched;
  if(excludeId&&x.id===excludeId)return false;
  if(!x.time)return false;
  const xe=x.endTime||x.time;
  return time<xe&&x.time<end||time===x.time;
 });
 if(!hit)return true;
 const x=hit.sched;
 return cfm("時間が重なっています。\n"+x.title+" "+x.time+(x.endTime?"〜"+x.endTime:"")+"\nこのまま登録しますか？",retry);
}
function saveSched(){
 ensureSchedForm();const f=ui.schedForm;
 const titleEl=$("sf-title"),memoEl=$("sf-memo");
 f.title=(titleEl?titleEl.value:(f.title||"")).trim();
 f.memo=(memoEl?memoEl.value:(f.memo||"")).trim();
 if(titleEl)titleEl.classList.remove("invalid");
 if(!f.title){schedFormError("予定の名前を入力してください","sf-title");return}
 if(!f.date)f.date=today();
 if(!f.endDate||f.endDate<f.date)f.endDate=f.date;
 if(f.allDay){f.time="";f.endTime=""}
 else if(f.time&&f.endTime&&f.endDate===f.date&&f.endTime<f.time){schedFormError("終了時刻は開始時刻より後にしてください");return}
 if(!f.id&&!ui.schedDupOk){
  const dup=(data.schedules||[]).find(x=>x&&!x.deletedAt&&x.title===f.title&&x.date===f.date&&(x.time||"")===(f.time||""));
  if(dup){
   const label=x=>x.title+"\n"+dateLabel(x.date)+(x.time?" "+x.time:"")+(x.memo?"\n"+x.memo:"");
   showDupCheck("同じ予定が既にあります",label(f),label(dup),()=>{ui.schedForm.id=dup.id;ui.schedDupOk=true;saveSched();ui.schedDupOk=false});
   return;
  }
 }
 const _contact=byId(data.contacts,f.contactId);
 if(_contact&&isClosureDay(_contact,f.date)&&!ui.schedClosureOk){
  if(!cfm("この日は"+_contact.name+"の休みの日です。\nそのまま追加しますか？",()=>{ui.schedClosureOk=true;saveSched()}))return;
  ui.schedClosureOk=true;
 }
 if(!schedOverlapConfirm(f.date,f.time,f.endTime,f.id,()=>saveSched())){ui.schedClosureOk=false;return}
 ui.schedClosureOk=false;
 if(f.id){Object.assign(byId(data.schedules,f.id),f)}
 else data.schedules.push({...f,id:uid(),doneDates:[],deletedAt:null});
 bumpUsage("schedCats",f.catId);clearDraft("sched");
 ui.schedForm=null;ui.schedFormOpen=false;
 syncScheduleNotify(f.id?byId(data.schedules,f.id):data.schedules[data.schedules.length-1]);
 save();celebrate("予定を保存しました");render(); /* v912: 今日・過去日の予定も保存する（未来日だけ保存していたため再読み込みで消えていた） */
}
function editSched(id){const s=byId(data.schedules,id);if(!s)return;ui.schedForm={skipHolidays:false,allDay:false,color:"",endDate:s.date,...s};draftSnapSet("sched",ui.schedForm);const _dr=draftForEdit("sched",id);if(_dr){ui.schedForm=_dr;ui._draftRestored="sched"}ui.schedCalTarget="start";ui.schedCalOpen=false;ui.schedFormOpen=true;ui.schedDetail=null;ui.calMonth=s.date.slice(0,7);tab="schedule";ui._focusId="sf-title";render()}
function deleteSched(){const x=ui.schedForm&&byId(data.schedules,ui.schedForm.id);if(!x)return;if(!confirmDelete("予定「"+x.title+"」"+(isValidDateString(x.date)?"（"+dateLabel(x.date)+(x.time?" "+x.time:"")+"）":""),"予定名と日時が消えます",undefined,()=>deleteSched()))return;x.deletedAt=new Date().toISOString();syncScheduleNotify(x);ui.schedForm=null;ui.schedFormOpen=false;ui.schedDetail=null;save();toast("ゴミ箱へ移しました");render()}
function deleteSchedById(id){const s=byId(data.schedules,id);if(!s||!cfm("「"+s.title+"」をゴミ箱へ移しますか？",()=>deleteSchedById(id)))return;s.deletedAt=new Date().toISOString();syncScheduleNotify(s);if(ui.schedForm&&ui.schedForm.id===id){ui.schedForm=null;ui.schedFormOpen=false}if(ui.schedDetail&&ui.schedDetail.id===id)ui.schedDetail=null;save();render();undoDeleteToast([{coll:"schedules",id}])}

/* ---------- 食事 ---------- */
const MEAL_TYPES=[["breakfast","朝ご飯"],["lunch","昼ご飯"],["dinner","夜ご飯"],["snack","間食"]];
const MEAL_META={breakfast:{icon:"🌅",short:"朝",name:"朝ごはん",color:"#d3ae4e"},lunch:{icon:"🍱",short:"昼",name:"昼ごはん",color:"#d3ae4e"},dinner:{icon:"🌙",short:"夜",name:"夜ごはん",color:"#8a76d6"},snack:{icon:"🍪",short:"間食",name:"間食",color:"#3da97c"}};
const mealTypeName=t=>(MEAL_TYPES.find(x=>x[0]===t)||[])[1]||t;
const mealKcalOf=m=>Math.round(m.items.reduce((s,i)=>s+i.kcal*i.qty,0));
function ensureMealForm(){if(!ui.mealForm)ui.mealForm={id:"",date:ui.mealDate,type:"lunch",items:[],photo:""}}
function mealFormKcal(){ensureMealForm();return Math.round(ui.mealForm.items.reduce((s,i)=>s+i.kcal*i.qty,0))}
/* ===== 画面: 食事 ===== */
