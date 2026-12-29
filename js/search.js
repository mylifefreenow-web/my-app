function timelineHTML(){
 const date=ui.timelineDate||today();
 const ym=(ui.timelineMonth||date.slice(0,7));
 const[y,m]=ym.split("-").map(Number);
 const first=new Date(y,m-1,1),lastDay=new Date(y,m,0).getDate(),startDow=first.getDay();
 const filter=ui.timelineFilter||"all";
 const items=timelineItemsFiltered(date,filter);
 const calMode=!!ui.timelineCalOpen;
 let h=appHeadHTML({title:"記録",sub:"1日のタイムラインと記録カレンダー"});
 h+='<div class="segment">'
  +'<button type="button" class="segment-btn'+(!calMode?" on":"")+'" onclick="ui.timelineCalOpen=false;render()">🕐 タイムライン</button>'
  +'<button type="button" class="segment-btn'+(calMode?" on":"")+'" onclick="ui.timelineCalOpen=true;render()">📅 カレンダー</button></div>';
 if(!calMode){
 h+='<label class="field"><span>絞り込み</span><select onchange="ui.timelineFilter=this.value;render()">'
  +TIMELINE_FILTERS.map(([id,name])=>'<option value="'+id+'"'+(filter===id?" selected":"")+'>'+name+'</option>').join("")
  +'</select></label>';
 const range=ui.timelineRange||"day";
 h+='<div class="card"><label>期間<select onchange="ui.timelineRange=this.value;render()">'
  +[["day","1日"],["week","1週間"],["month","1ヶ月"]].map(([id,name])=>'<option value="'+id+'"'+(range===id?" selected":"")+">"+name+"</option>").join("")
  +"</select></label>";
 if(range!=="day"){
  const days=range==="week"?7:30;
  for(let i=0;i<days;i++){
   const ds=addDays(date,i),its=timelineItems(ds);
   h+='<button type="button" class="row" onclick="ui.timelineDate=\''+ds+'\';ui.timelineRange=\'day\';render()"><span class="grow-left"><b>'+esc(dateLabel(ds))+'</b><br><small>'
    +(its.length?esc(its.map(x=>x.kind+"："+x.title).join("／")):"記録なし")+'</small></span><span>›</span></button>';
  }
  h+='</div>';
 }
 h+='<div class="card"><div class="timeline-nav">'
  +'<button type="button" class="btn" onclick="ui.timelineDate=addDays(\''+date+'\',-1);ui.timelineMonth=ui.timelineDate.slice(0,7);render()">‹ 前の日</button>'
  +'<div class="timeline-nav-title">'+esc(dateLabel(date))+(date===today()?"<small>今日</small>":"")+"</div>"
  +'<button type="button" class="btn" onclick="ui.timelineDate=addDays(\''+date+'\',1);ui.timelineMonth=ui.timelineDate.slice(0,7);render()">次の日 ›</button></div>';
 if(!items.length)h+='<button type="button" class="btn full u-mt12"  onclick="openSchedFormOn(\''+date+'\')">この日の記録はまだありません。<br>タップして予定を入力</button>';
 else{
  const nowHM=String(new Date().getHours()).padStart(2,"0")+":"+String(new Date().getMinutes()).padStart(2,"0");
  let nowShown=false;
  h+='<div class="timeline">'+items.map(it=>{
   let line="";
   if(date===today()&&!nowShown&&it.sort>nowHM){nowShown=true;line='<div class="now-line"><span class="now-label">現在 '+nowHM+'</span></div>'}
   return line+'<button type="button" class="timeline-item" onclick="go(\''+it.go+'\')">'
   +'<span class="timeline-time">'+esc(it.time)+"・"+esc(it.kind)+"</span>"
   +'<span class="timeline-title">'+esc(it.title)+"</span>"
   +(it.sub?'<span class="timeline-sub">'+esc(it.sub)+"</span>":"")
   +"</button>"}).join("")+(date===today()&&!nowShown?'<div class="now-line"><span class="now-label">現在 '+nowHM+'</span></div>':"")+"</div>";
 }
 h+="</div>";
 }
 if(ui.timelineCalOpen){h+='<div class="card"><div class="timeline-nav">'
  +'<button type="button" class="btn" onclick="ui.timelineMonth=addDays(\''+ym+'-01\',-1).slice(0,7);render()">‹ 前の月</button>'
  +'<div class="timeline-nav-title">'+y+"年"+m+'月<small>記録カレンダー</small></div>'
  +'<button type="button" class="btn" onclick="ui.timelineMonth=addDays(\''+ym+'-'+String(lastDay).padStart(2,"0")+'\',1).slice(0,7);render()">次の月 ›</button></div>'
  +'<p class="muted u-mt8">色の点は、食事・運動・お金・予定の記録です。日を押すと上のタイムラインが変わります。</p>'
  +'<div class="record-cal">'
  +["日","月","火","水","木","金","土"].map(d=>'<div class="dow">'+d+"</div>").join("")
  +Array.from({length:startDow},()=>"<div></div>").join("");
 for(let d=1;d<=lastDay;d++){
  const ds=ym+"-"+String(d).padStart(2,"0");
  const dots=recordDots(ds);
  const hol=HOLIDAYS[ds];
  h+='<button type="button" class="record-day'+(ds===date?" on":"")+(ds===today()?" today":"")+(hol?" holiday":"")+((startDow+d-1)%7===0?" sun":"")+'" title="'+esc(hol||"")+'" onclick="timelineDayTap(\''+ds+'\')">'+d+(ds===today()?'<span class="record-today-label">今日</span>':"")+(hol?'<span class="record-holiday-label">'+esc(hol)+'</span>':"")
   +'<span class="dots">'+dots.map(c=>'<span class="dot" style="background:'+(ds===today()?"#fff":c)+'"></span>').join("")+"</span></button>";
 }
 h+="</div></div>";
 }
 return h;
}
function searchHTML(){
 return appHeadHTML({title:"🔍 横断検索",sub:"メモ・予定・お金・連絡帳・パスワード・Todo"})
  +'<div class="card"><h2 class="h2">探す言葉'+helpBtn("globalSearch")+"</h2>"+helpBox("globalSearch")
  +'<input type="text" id="global-search" aria-label="探す言葉" placeholder="例：タバコ、病院、牛乳" value="'+esc(ui.searchQuery||"")+'" oninput="ui.searchQuery=this.value;renderSearchResults()">'
  +'<label>種類<select onchange="ui.searchKind=this.value;render()">'+[["all","全部"],["memotodo","メモ"],["schedule","予定"],["meal","食事"],["exercise","運動"],["transaction","お金"],["contact","連絡帳"],["vault","パスワード"]].map(([id,name])=>'<option value="'+id+'"'+((ui.searchKind||"all")===id?" selected":"")+'>'+name+"</option>").join("")+"</select></label>"
  +'<label>期間<select onchange="ui.searchPeriod=this.value;render()">'+[["all","期間：全部"],["week","今週"],["month","今月"],["3month","3ヶ月"],["half","半年"],["year","今年"]].map(([id,name])=>'<option value="'+id+'"'+((ui.searchPeriod||"all")===id?" selected":"")+'>'+name+"</option>").join("")+"</select></label></div>"
  +'<div id="search-results">'+searchResultsHTML()+"</div>";
}
function goSearchResult(kind,id){
 if(kind==="note")openNote(id);
 else if(kind==="schedule")editSched(id);
 else if(kind==="transaction")editFin(id);
 else if(kind==="contact")editContact(id);
 else if(kind==="todo")editTodo(id);
 else if(kind==="vault")go("vault");
}

/* ---------- v5.6.0: 弁当提案・引き落とし・前日お知らせ・睡眠 ---------- */
function bentoDismissedData(){
 if(!data.bentoDismissed||typeof data.bentoDismissed!=="object"||Array.isArray(data.bentoDismissed))data.bentoDismissed={};
 return data.bentoDismissed;
}
function isSagyoshoDay(date){
 return occurrencesOn(date).some(o=>{
  const cat=byId(data.schedCats,o.sched.catId);
  return (cat&&cat.name==="作業所")||String(o.sched.title||"").includes("作業所B");
 });
}
function bentoProposalVisible(now){
 now=now||new Date();
 const t=dstr(now);
 if(now.getHours()<10)return false;
 if(!isSagyoshoDay(t))return false;
 if(alive(data.meals).some(m=>m.date===t&&m.type==="lunch"))return false;
 if(bentoDismissedData()[t])return false;
 return true;
}
